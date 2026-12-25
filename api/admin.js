'use strict';
const {randomBytes,createHash,scrypt,timingSafeEqual}=require('node:crypto');
const {promisify}=require('node:util');
const {query}=require('../server/curation-store.cjs');
const derive=promisify(scrypt), digest=value=>createHash('sha256').update(value).digest('hex');
const cookieName='mayfair_admin';
function reply(res,status,body){res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(body));}
function cookie(req,res,token,age=28800){res.setHeader('Set-Cookie',`${cookieName}=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${process.env.VERCEL||req.socket?.encrypted?'; Secure':''}`);}
async function body(req){
  if(!String(req.headers['content-type']||'').startsWith('application/json'))throw Object.assign(new Error('Expected JSON'),{status:415});
  if(req.body&&typeof req.body==='object'){if(JSON.stringify(req.body).length>1024)throw Object.assign(new Error('Request too large'),{status:413});return req.body;}
  let data='';for await(const chunk of req){data+=chunk;if(data.length>1024)throw Object.assign(new Error('Request too large'),{status:413});}
  try{return JSON.parse(data);}catch{throw Object.assign(new Error('Invalid request'),{status:400});}
}
async function authorised(req,hash){
  const token=String(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  if(!/^[a-f0-9]{64}$/.test(token||''))return null;
  const [session]=await query('SELECT token_hash FROM mayfair_admin_sessions WHERE token_hash=$1 AND password_version=$2 AND expires_at>$3',[digest(token),digest(hash),new Date().toISOString()]);
  return session?.token_hash;
}
async function checkPassword(password,hash){
  const [kind,n,r,p,salt,key]=hash.split('$');
  if(kind!=='scrypt'||n!=='32768'||r!=='8'||p!=='1'||!/^[a-f0-9]{32}$/.test(salt||'')||!/^[a-f0-9]{128}$/.test(key||''))throw new Error('Invalid admin hash configuration');
  const result=await derive(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024});
  return timingSafeEqual(result,Buffer.from(key,'hex'));
}
const parse=value=>{try{return JSON.parse(value||'{}');}catch{return {};}};
function cleanVisitor(row){const {context,...safe}=row;return {...safe,initial_context:parse(context)};}
function environment(ua=''){
  const match=ua.match(/(Edg|OPR)\/([\d.]+)/)||ua.match(/(Firefox|Chrome|Version)\/([\d.]+)/);
  return {browser:match?`${({Edg:'Edge',OPR:'Opera',Version:'Safari'}[match[1]]||match[1])} ${match[2]}`:'Unknown',device:/iPad|Tablet/.test(ua)||/Android/.test(ua)&&!/Mobile/.test(ua)?'Tablet':/Mobile|iPhone/.test(ua)?'Mobile':'Desktop'};
}
async function data(search='',limit=50,offset=0){
  const term='%'+search.toLowerCase()+'%';
  const where='WHERE LOWER(s.name) LIKE $1 OR s.phone LIKE $2';
  const [visitors,[totals]]=await Promise.all([
    query(`SELECT s.*,v.context,v.consent_version FROM mayfair_visitor_summary s JOIN mayfair_visitors v ON v.id=s.id ${where} ORDER BY s.created_at DESC,s.id LIMIT $3 OFFSET $4`,[term,term,limit,offset]),
    query(`SELECT COUNT(*) AS visitors,COALESCE(SUM(total_clicks),0) AS clicks,COALESCE(SUM(total_active_seconds),0) AS seconds,COALESCE(SUM(favourite_count),0) AS favourites FROM mayfair_visitor_summary s ${where}`,[term,term])]);
  if(!visitors.length)return {visitors:[],totals};
  const ids=visitors.map(v=>v.id), placeholders=ids.map((_,i)=>'$'+(i+1)).join(',');
  const [favourites,activity,visits]=await Promise.all([
    query(`SELECT visitor_id,unit FROM mayfair_favourites WHERE visitor_id IN (${placeholders}) ORDER BY unit`,ids),
    query(`SELECT visitor_id,floor,browser,device_type,city,country,last_seen_at FROM mayfair_activity WHERE visitor_id IN (${placeholders}) ORDER BY last_seen_at DESC`,ids),
    query(`SELECT visitor_id,created_at,context FROM mayfair_visits WHERE visitor_id IN (${placeholders}) ORDER BY created_at DESC`,ids)]);
  return {totals,visitors:visitors.map(row=>{
    const records=activity.filter(a=>a.visitor_id===row.id), old=visits.filter(a=>a.visitor_id===row.id);
    const initial=parse(row.context), latest=records[0], inferred=environment(initial.browser);
    return {...cleanVisitor(row),favourites:favourites.filter(f=>f.visitor_id===row.id).map(f=>Number(f.unit)),
      floors:[...new Set([...records.map(a=>a.floor),...old.map(a=>parse(a.context).floor),initial.floor].filter(f=>f>=9&&f<=23))].sort((a,b)=>a-b),
      browser:latest?.browser||inferred.browser,device:latest?.device_type||inferred.device,
      city:latest?.city||initial.city||'',country:latest?.country||initial.country||'',
      last_seen:latest?.last_seen_at||old[0]?.created_at||row.created_at};
  })};
}
async function overview(){
  const since=new Date(Date.now()-364*86400000).toISOString().slice(0,10);
  const [daily,units,[totals]]=await Promise.all([
    query(`SELECT substr(started_at,1,10) AS day, COUNT(DISTINCT visitor_id) AS visitors,
      SUM(click_count) AS clicks,SUM(active_seconds) AS seconds,COUNT(*) AS views
      FROM mayfair_activity WHERE started_at >= $1 GROUP BY substr(started_at,1,10) ORDER BY day`,[since]),
    query(`SELECT unit,floor,COUNT(*) AS views,SUM(active_seconds) AS seconds FROM mayfair_activity
      WHERE started_at >= $1 AND floor IS NOT NULL GROUP BY floor,unit`,[since]),
    query(`SELECT (SELECT dimension_mode FROM mayfair_settings WHERE id=1) AS mode,
      (SELECT COUNT(*) FROM mayfair_visitors) AS visitors,
      (SELECT COUNT(*) FROM mayfair_favourites) AS favourites,
      COALESCE(SUM(click_count),0) AS clicks,COALESCE(SUM(active_seconds),0) AS seconds FROM mayfair_activity`)
  ]);
  return {daily,units,totals,dimensionMode:totals.mode};
}
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','no-store, private');res.setHeader('Vary','Cookie');res.setHeader('X-Robots-Tag','noindex, nofollow');
  try{
    if(!['GET','POST','DELETE'].includes(req.method)){res.setHeader('Allow','GET, POST, DELETE');return reply(res,405,{error:'Method not allowed'});}
    const hash=process.env.ADMIN_PASSWORD_HASH?.trim();
    if(!hash)return reply(res,503,{error:'Admin sign-in is not configured.'});
    if(req.method!=='GET'){
      const host=process.env.VERCEL?req.headers['x-forwarded-host']||req.headers.host:req.headers.host;
      if(!req.headers.origin||new URL(req.headers.origin).host!==host)return reply(res,403,{error:'Please use this website to sign in.'});
    }
    const action=new URL(req.url,'http://localhost').searchParams.get('action')||'list';
    if(req.method==='POST'&&action==='settings'){
      if(!await authorised(req,hash))return reply(res,401,{error:'Sign in to continue.'});
      const {mode}=await body(req);
      if(![1,2,3].includes(mode))return reply(res,400,{error:'Invalid dimension mode.'});
      await query('INSERT INTO mayfair_settings (id,dimension_mode) VALUES (1,$1) ON CONFLICT (id) DO UPDATE SET dimension_mode=excluded.dimension_mode',[mode]);
      return reply(res,200,{dimensionMode:mode});
    }
    if(req.method==='POST'){
      const input=await body(req);
      const bucket=Math.floor(Date.now()/900000);
      const address=process.env.VERCEL?String(req.headers['x-forwarded-for']||'').split(',')[0]:req.socket?.remoteAddress||'local';
      for(const [key,maximum] of [[digest(hash+address)+':'+bucket,5],['global:'+bucket,30]]){
        const [limit]=await query('INSERT INTO mayfair_admin_limits (key,bucket,attempts) VALUES ($1,$2,1) ON CONFLICT (key) DO UPDATE SET attempts=mayfair_admin_limits.attempts+1 RETURNING attempts',[key,bucket]);
        if(Number(limit.attempts)>maximum){res.setHeader('Retry-After',String(900-Math.floor(Date.now()/1000)%900));return reply(res,429,{error:'Too many sign-in attempts. Please try again in 15 minutes.'});}
      }
      if(typeof input?.password!=='string'||input.password.length>128||!await checkPassword(input.password,hash))return reply(res,401,{error:'Incorrect password.'});
      const token=randomBytes(32).toString('hex');
      await Promise.all([
        query('DELETE FROM mayfair_admin_sessions WHERE expires_at<$1',[new Date().toISOString()]),
        query('DELETE FROM mayfair_admin_limits WHERE bucket<$1',[bucket-1]),
        query('INSERT INTO mayfair_admin_sessions (token_hash,password_version,expires_at) VALUES ($1,$2,$3)',[digest(token),digest(hash),new Date(Date.now()+28800000).toISOString()])]);
      cookie(req,res,token);return reply(res,200,{authenticated:true});
    }
    const session=await authorised(req,hash);
    if(!session)return reply(res,401,{error:'Sign in to continue.'});
    if(req.method==='DELETE'){await query('DELETE FROM mayfair_admin_sessions WHERE token_hash=$1',[session]);cookie(req,res,'',0);return reply(res,200,{authenticated:false});}
    const url=new URL(req.url,'http://localhost');
    if(action==='overview')return reply(res,200,await overview());
    if(action==='settings'){
      const [settings]=await query('SELECT dimension_mode FROM mayfair_settings WHERE id=1');
      return reply(res,200,{dimensionMode:settings?.dimension_mode??null});
    }
    if(action==='directory'){
      const page=Math.max(1,Math.floor(Number(url.searchParams.get('page'))||1));
      const term='%'+(url.searchParams.get('search')||'').slice(0,100).toLowerCase()+'%';
      const rows=await query(`SELECT v.*,f.unit FROM (
        SELECT id,name,phone,created_at,COUNT(*) OVER() AS total FROM mayfair_visitors
        WHERE LOWER(name) LIKE $1 OR phone LIKE $2 ORDER BY created_at DESC,id LIMIT 50 OFFSET $3
      ) v LEFT JOIN mayfair_favourites f ON f.visitor_id=v.id ORDER BY v.created_at DESC,v.id,f.unit`,[term,term,(page-1)*50]);
      const people=new Map();
      for(const {id,name,phone,unit} of rows){
        if(!people.has(id))people.set(id,{id,name,phone,favourites:[]});
        if(unit)people.get(id).favourites.push(unit);
      }
      return reply(res,200,{visitors:[...people.values()],total:Number(rows[0]?.total||0)});
    }
    if(action==='detail'){
      const id=url.searchParams.get('id');if(!/^[a-f0-9-]{36}$/.test(id||''))return reply(res,400,{error:'Invalid visitor.'});
      const [visitor]=await query('SELECT s.*,v.context,v.consent_version FROM mayfair_visitor_summary s JOIN mayfair_visitors v ON v.id=s.id WHERE s.id=$1',[id]);
      if(!visitor)return reply(res,404,{error:'Visitor no longer exists.'});
      const [activity,favourites,history,visits,selections]=await Promise.all([
        query('SELECT * FROM mayfair_activity WHERE visitor_id=$1 ORDER BY started_at DESC',[id]),
        query('SELECT unit,created_at FROM mayfair_favourites WHERE visitor_id=$1 ORDER BY unit',[id]),
        query('SELECT unit,floor,action,occurred_at FROM mayfair_favourite_events WHERE visitor_id=$1 ORDER BY occurred_at DESC',[id]),
        query('SELECT created_at,context FROM mayfair_visits WHERE visitor_id=$1 ORDER BY created_at DESC',[id]),
        query('SELECT unit,floor,occurred_at FROM mayfair_unit_clicks WHERE visitor_id=$1 ORDER BY occurred_at DESC',[id])]);
      return reply(res,200,{visitor:cleanVisitor(visitor),activity,favourites,history,selections,visits:visits.map(v=>({...v,context:parse(v.context)}))});
    }
    const search=(url.searchParams.get('search')||'').slice(0,100);
    if(action==='export'){
      const result=await data(search,10001,0);
      if(result.visitors.length>10000)return reply(res,413,{error:'More than 10,000 visitors. Narrow the search before exporting.'});
      if(url.searchParams.get('format')==='pdf'){
        const pdf=await require('../server/visitor-report.cjs')(result);
        if(pdf.length>4400000)return reply(res,413,{error:'Report too large. Narrow the search and try again.'});
        res.statusCode=200;
        res.setHeader('Content-Type','application/pdf');
        res.setHeader('Content-Disposition','attachment; filename="mayfair-visitors.pdf"');
        return res.end(pdf);
      }
      const ExcelJS=require('exceljs');const book=new ExcelJS.Workbook();book.creator='Mayfair Admin';book.created=new Date();
      function sheet(name,rows,columns){const s=book.addWorksheet(name,{views:[{state:'frozen',ySplit:1}],pageSetup:{paperSize:9,orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0}});s.columns=columns.map(([key,header,width])=>({key,header,width:width||22}));s.addRows(rows);s.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};s.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF203E45'}};s.autoFilter={from:{row:1,column:1},to:{row:Math.max(1,s.rowCount),column:columns.length}};}
      sheet('Visitors',result.visitors.map(v=>({...v,favourites:v.favourites.join(', '),floors:v.floors.join(', '),initial_context:JSON.stringify(v.initial_context)})),[['id','Visitor ID',38],['name','Name'],['phone','Mobile'],['created_at','Registered (UTC)',28],['favourites','Favourite units',30],['floors','Floors checked',28],['total_clicks','Clicks'],['total_active_seconds','Active seconds'],['page_views','Tracked views'],['browser','Browser',30],['device','Device'],['city','City'],['country','Country'],['last_seen','Last seen (UTC)',28],['callback_requested','Callback requested'],['consent_version','Consent version',28],['initial_context','Initial visit context',70]]);
      const ids=new Set(result.visitors.map(v=>v.id));
      for(const [table,title] of [['mayfair_activity','Activity'],['mayfair_favourite_events','Favourite history'],['mayfair_visits','Legacy visits'],['mayfair_unit_clicks','Unit selections']]){
        const all=await query(`SELECT * FROM ${table}`);const rows=all.filter(r=>ids.has(r.visitor_id));
        const contacts=new Map(result.visitors.map(v=>[v.id,v]));
        const detailed=rows.map(row=>({name:contacts.get(row.visitor_id).name,phone:contacts.get(row.visitor_id).phone,...row}));
        const keys=Object.keys(detailed[0]||{name:'',phone:'',visitor_id:'',created_at:''});sheet(title,detailed,keys.map(key=>[key,key.replaceAll('_',' '),key==='context'?70:24]));
      }
      const buffer=await book.xlsx.writeBuffer();if(buffer.length>4400000)return reply(res,413,{error:'Export is too large. Narrow the search and try again.'});
      res.statusCode=200;res.setHeader('Content-Type','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');res.setHeader('Content-Disposition',`attachment; filename="mayfair-visitors-${new Date().toISOString().slice(0,10)}.xlsx"`);return res.end(Buffer.from(buffer));
    }
    if(action!=='list')return reply(res,400,{error:'Unknown action.'});
    const page=Math.max(1,Math.min(100000,Number(url.searchParams.get('page'))||1));return reply(res,200,{...await data(search,50,(Math.floor(page)-1)*50),page:Math.floor(page)});
  }catch(error){console.error('Admin API:',error.code||'REQUEST_FAILED');reply(res,error.status||503,{error:error.status?error.message:'The dashboard is temporarily unavailable. Please try again.'});}
};
