'use strict';

const { randomBytes, randomUUID, createHash } = require('node:crypto');
const { query } = require('../server/curation-store.cjs');
const { normaliseName, validName, nationalMobile, validMobile } = require('../src/js/contact-validation.js');
const cookieName = 'mayfair_collection';
const consentVersion = '2026-12-collection-v2';
const availableUnits = new Set([1201,1601,2001,1401,1501,1801,1006,1007,1207,
  901,1001,1101,1301,1701,1901,2101,2201,2301,2207,2307,2006,2205,2305,
  903,1003,1103,1303,1403,1503,1703,1903,2003,2203,2303]);
const registrations = new Map();
const hash = value => createHash('sha256').update(value).digest('hex');
const trimmed = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';

function reply(res, status, value) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Vary', 'Cookie');
  res.end(JSON.stringify(value));
}

function cookie(req, res, token, clear = false) {
  const secure = process.env.VERCEL || req.socket?.encrypted;
  res.setHeader('Set-Cookie', `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${clear ? 0 : 7776000}${secure ? '; Secure' : ''}`);
}

async function readBody(req) {
  if (!String(req.headers['content-type'] || '').startsWith('application/json')) throw Object.assign(new Error('Expected JSON'), { status: 415 });
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) {
    if (JSON.stringify(req.body).length > 8192) throw Object.assign(new Error('Request too large'), { status: 413 });
    return req.body;
  }
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 8192) throw Object.assign(new Error('Request too large'), { status: 413 });
  }
  try { return JSON.parse(body); }
  catch { throw Object.assign(new Error('Invalid JSON'), { status: 400 }); }
}

function context(req, input = {}) {
  if (!input || typeof input !== 'object') input = {};
  const trustedGeo = Boolean(process.env.VERCEL);
  const location = header => {
    try { return decodeURIComponent(trimmed(req.headers[header], 100)); } catch { return ''; }
  };
  return JSON.stringify({
    browser: trimmed(req.headers['user-agent'], 500),
    language: trimmed(input.language, 60), timezone: trimmed(input.timezone, 100),
    screen: trimmed(input.screen, 30), device: trimmed(req.headers['sec-ch-ua-mobile'], 10),
    floor: Number.isInteger(input.floor) && input.floor >= 9 && input.floor <= 23 ? input.floor : null,
    unit: availableUnits.has(input.unit) ? input.unit : null,
    city: trustedGeo ? location('x-vercel-ip-city') : '',
    region: trustedGeo ? location('x-vercel-ip-country-region') : '',
    country: trustedGeo ? location('x-vercel-ip-country') : ''
  });
}

async function session(req) {
  const token = String(req.headers.cookie || '').split(';').map(part => part.trim())
    .find(part => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const [visitor] = await query('SELECT id, name, created_at FROM mayfair_visitors WHERE token_hash = $1', [hash(token)]);
  if (!visitor || Date.now() - Date.parse(visitor.created_at) > 90 * 86400000) return null;
  return visitor;
}

async function profile(visitor) {
  const favourites = await query('SELECT unit FROM mayfair_favourites WHERE visitor_id = $1 ORDER BY created_at', [visitor.id]);
  return { name: visitor.name, favourites: favourites.map(row => row.unit) };
}

module.exports = async function handler(req, res) {
  try {
    if (!['GET','POST','PATCH','DELETE'].includes(req.method)) {
      res.setHeader('Allow', 'GET, POST, PATCH, DELETE');
      return reply(res, 405, { error: 'Method not allowed' });
    }
    if (req.method !== 'GET') {
      const origin = req.headers.origin;
      const host = process.env.VERCEL ? req.headers['x-forwarded-host'] || req.headers.host : req.headers.host;
      if (!origin || new URL(origin).host !== host) return reply(res, 403, { error: 'Please submit from this website.' });
    }
    const visitor = await session(req);
    if (req.method === 'GET') {
      const [user,settings]=await Promise.all([visitor?profile(visitor):null,
        query('SELECT dimension_mode FROM mayfair_settings WHERE id=1')]);
      return reply(res,200,{profile:user,dimensionMode:settings[0]?.dimension_mode??null});
    }
    if (req.method === 'DELETE') {
      if (visitor) await query('DELETE FROM mayfair_visitors WHERE id = $1', [visitor.id]);
      cookie(req, res, '', true);
      return reply(res, 200, { profile: null });
    }
    const body = await readBody(req);
    if (!body || typeof body !== 'object' || Array.isArray(body)) return reply(res, 400, { error: 'Invalid request' });
    if (req.method === 'POST') {
      if (visitor) return reply(res, 200, { profile: await profile(visitor) });
      const name = normaliseName(body.name);
      if (!validName(name)) return reply(res, 400, { error: 'Enter your name using letters, spaces, apostrophes or hyphens.' });
      if (!validMobile(body.phone)) return reply(res, 400, { error: 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8 or 9. Repeated and obvious dummy numbers are not accepted.' });
      if (body.consent !== true) return reply(res, 400, { error: 'Please agree to the favourites data-use notice to continue.' });
      const phone = '+91' + nationalMobile(body.phone);
      const ip = trimmed(process.env.VERCEL ? req.headers['x-forwarded-for'] : req.socket?.remoteAddress, 100);
      const key = hash(ip), now = Date.now();
      if (registrations.size > 1000) for (const [key, value] of registrations) if (now - value.start > 3600000) registrations.delete(key);
      const limit = registrations.get(key);
      if (limit && now - limit.start < 3600000 && limit.count >= 12) return reply(res, 429, { error: 'Please try again later.' });
      registrations.set(key, limit && now - limit.start < 3600000 ? { start: limit.start, count: limit.count + 1 } : { start: now, count: 1 });
      const token = randomBytes(32).toString('hex'), id = randomUUID(), created = new Date().toISOString();
      await query(`INSERT INTO mayfair_visitors
        (id, token_hash, name, phone, callback_requested, consent_version, created_at, context)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [id, hash(token), name, phone, 0, consentVersion, created, context(req, body.context)]);
      cookie(req, res, token);
      return reply(res, 201, { profile: { name, favourites: [] } });
    }
    if (!visitor) return reply(res, 401, { error: 'Set up your favourites to continue.' });
    if(body.action==='unitClick'){
      if(!availableUnits.has(body.unit))return reply(res,400,{error:'Invalid unit.'});
      await query('INSERT INTO mayfair_unit_clicks (id,visitor_id,unit,floor,occurred_at) VALUES ($1,$2,$3,$4,$5)',
        [randomUUID(),visitor.id,body.unit,Math.floor(body.unit/100),new Date().toISOString()]);
      return reply(res,200,{ok:true});
    }
    if (body.action === 'activity') {
      const a = body.activity || {}, c = JSON.parse(context(req, body.context));
      if (!/^[a-f0-9-]{36}$/.test(a.id || '') || !/^[a-f0-9-]{36}$/.test(a.sessionId || '') || !['tower','plan','gallery'].includes(a.page))
        return reply(res, 400, {error:'Invalid activity record.'});
      const clicks = Number.isInteger(a.clicks) && a.clicks >= 0 && a.clicks <= 100000 ? a.clicks : 0;
      const seconds = Number.isInteger(a.seconds) && a.seconds >= 0 && a.seconds <= 86400 ? a.seconds : 0;
      const ua = String(req.headers['user-agent'] || '');
      const match = ua.match(/(Edg|OPR)\/([\d.]+)/) || ua.match(/(Firefox|Chrome|Version)\/([\d.]+)/);
      const browser = match ? ({Edg:'Edge',OPR:'Opera',Version:'Safari'}[match[1]] || match[1]) : 'Other';
      const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Other';
      const device = /iPad|Tablet/.test(ua) || /Android/.test(ua) && !/Mobile/.test(ua) ? 'Tablet' : /Mobile|iPhone/.test(ua) ? 'Mobile' : 'Desktop';
      const now = new Date().toISOString();
      await query(`INSERT INTO mayfair_activity
        (id,visitor_id,session_id,floor,unit,page,browser,browser_version,operating_system,device_type,
         screen_width,screen_height,language,timezone,city,region,country,started_at,last_seen_at,click_count,active_seconds)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
        ON CONFLICT (id) DO UPDATE SET last_seen_at=excluded.last_seen_at,
        click_count=CASE WHEN excluded.click_count > mayfair_activity.click_count THEN excluded.click_count ELSE mayfair_activity.click_count END,
        active_seconds=CASE WHEN excluded.active_seconds > mayfair_activity.active_seconds THEN excluded.active_seconds ELSE mayfair_activity.active_seconds END
        WHERE mayfair_activity.visitor_id=excluded.visitor_id`,
      [a.id,visitor.id,a.sessionId,c.floor,c.unit,a.page,browser,match?.[2] || '',os,device,
        Math.max(0,Math.min(20000,Number(a.screenWidth)||0)),Math.max(0,Math.min(20000,Number(a.screenHeight)||0)),
        c.language,c.timezone,c.city,c.region,c.country,
        new Date(Date.parse(now)-Math.min(86400000,Math.max(0,Number(a.elapsedMs)||0))).toISOString(),now,clicks,seconds]);
      return reply(res,200,{ok:true});
    } else if (body.action === 'visit') {
      await query('INSERT INTO mayfair_visits (id,visitor_id,created_at,context) VALUES ($1,$2,$3,$4)',
        [randomUUID(), visitor.id, new Date().toISOString(), context(req, body.context)]);
    } else if (body.action === 'favourite' && availableUnits.has(body.unit) && typeof body.saved === 'boolean') {
      if (body.saved) await query('INSERT INTO mayfair_favourites (visitor_id,unit,created_at) VALUES ($1,$2,$3) ON CONFLICT (visitor_id,unit) DO NOTHING',
        [visitor.id, body.unit, new Date().toISOString()]);
      else await query('DELETE FROM mayfair_favourites WHERE visitor_id = $1 AND unit = $2', [visitor.id, body.unit]);
      await query('INSERT INTO mayfair_favourite_events (id,visitor_id,unit,floor,action,occurred_at) VALUES ($1,$2,$3,$4,$5,$6)',
        [randomUUID(),visitor.id,body.unit,Math.floor(body.unit/100),body.saved ? 'favourite' : 'unfavourite',new Date().toISOString()]);
    } else return reply(res, 400, { error: 'Invalid favourites action.' });
    return reply(res, 200, { profile: await profile(visitor) });
  } catch (error) {
    if (error.status) return reply(res, error.status, { error: error.message });
    // Never expose database connection strings or submitted contact details.
    console.error('Curation API failed:', error.code || 'STORAGE_UNAVAILABLE');
    return reply(res, 503, { error: 'Your favourites are temporarily unavailable. Please try again shortly.' });
  }
};
