'use strict';

const { mkdirSync } = require('node:fs');
const { dirname } = require('node:path');
let connection;
let ready;

const schema = [
  `CREATE TABLE IF NOT EXISTS mayfair_activity (
    id TEXT PRIMARY KEY, visitor_id TEXT NOT NULL REFERENCES mayfair_visitors(id) ON DELETE CASCADE,
    session_id TEXT NOT NULL, floor INTEGER, unit INTEGER, page TEXT NOT NULL,
    browser TEXT NOT NULL, browser_version TEXT NOT NULL, operating_system TEXT NOT NULL,
    device_type TEXT NOT NULL, screen_width INTEGER NOT NULL, screen_height INTEGER NOT NULL,
    language TEXT NOT NULL, timezone TEXT NOT NULL, city TEXT NOT NULL, region TEXT NOT NULL, country TEXT NOT NULL,
    started_at TEXT NOT NULL, last_seen_at TEXT NOT NULL,
    click_count INTEGER NOT NULL DEFAULT 0, active_seconds INTEGER NOT NULL DEFAULT 0
  )`,
  `CREATE TABLE IF NOT EXISTS mayfair_visitors (
    id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL, phone TEXT NOT NULL,
    callback_requested INTEGER NOT NULL DEFAULT 0,
    consent_version TEXT NOT NULL, created_at TEXT NOT NULL,
    context TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS mayfair_favourites (
    visitor_id TEXT NOT NULL REFERENCES mayfair_visitors(id) ON DELETE CASCADE,
    unit INTEGER NOT NULL, created_at TEXT NOT NULL,
    PRIMARY KEY (visitor_id, unit)
  )`,
  `CREATE TABLE IF NOT EXISTS mayfair_visits (
    id TEXT PRIMARY KEY,
    visitor_id TEXT NOT NULL REFERENCES mayfair_visitors(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL, context TEXT NOT NULL
  )`
];
schema.push(`CREATE TABLE IF NOT EXISTS mayfair_favourite_events (
  id TEXT PRIMARY KEY, visitor_id TEXT NOT NULL REFERENCES mayfair_visitors(id) ON DELETE CASCADE,
  unit INTEGER NOT NULL, floor INTEGER NOT NULL, action TEXT NOT NULL, occurred_at TEXT NOT NULL
)`);
schema.push(`CREATE TABLE IF NOT EXISTS mayfair_admin_sessions (
  token_hash TEXT PRIMARY KEY, password_version TEXT NOT NULL, expires_at TEXT NOT NULL
)`);
schema.push(`CREATE TABLE IF NOT EXISTS mayfair_admin_limits (
  key TEXT PRIMARY KEY, bucket INTEGER NOT NULL, attempts INTEGER NOT NULL
)`);

schema.push(`CREATE TABLE IF NOT EXISTS mayfair_settings (
  id INTEGER PRIMARY KEY, dimension_mode INTEGER NOT NULL CHECK (dimension_mode IN (1,2,3))
)`,`CREATE TABLE IF NOT EXISTS mayfair_unit_clicks (
  id TEXT PRIMARY KEY, visitor_id TEXT NOT NULL REFERENCES mayfair_visitors(id) ON DELETE CASCADE,
  unit INTEGER NOT NULL, floor INTEGER NOT NULL, occurred_at TEXT NOT NULL
)`);

async function store() {
  if (!ready) ready = (async () => {
    if (process.env.DATABASE_URL) {
      const { Pool } = require('pg');
      const url = new URL(process.env.DATABASE_URL);
      if (['prefer', 'require', 'verify-ca'].includes(url.searchParams.get('sslmode'))) url.searchParams.set('sslmode', 'verify-full');
      const pool = new Pool({ connectionString: url.toString(),
        max: 3, connectionTimeoutMillis: 8000, idleTimeoutMillis: 10000 });
      connection = async (sql, params = []) => (await pool.query(sql, params)).rows;
    } else if (process.env.MAYFAIR_LOCAL_DB && !process.env.VERCEL) {
      const { DatabaseSync } = require('node:sqlite');
      mkdirSync(dirname(process.env.MAYFAIR_LOCAL_DB), { recursive: true });
      const db = new DatabaseSync(process.env.MAYFAIR_LOCAL_DB);
      db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
      connection = async (sql, params = []) => {
        const statement = db.prepare(sql.replace(/\$\d+/g, '?'));
        return /^\s*SELECT/i.test(sql) || /RETURNING\s/i.test(sql) ? statement.all(...params) : (statement.run(...params), []);
      };
    } else {
      const error = new Error('Collection storage is not configured');
      error.code = 'NOT_CONFIGURED';
      throw error;
    }
    const summaryView = `CREATE VIEW IF NOT EXISTS mayfair_visitor_summary AS
      SELECT v.id,v.name,v.phone,v.created_at,v.callback_requested,
        (SELECT COALESCE(SUM(a.click_count),0) FROM mayfair_activity a WHERE a.visitor_id=v.id) AS total_clicks,
        (SELECT COALESCE(SUM(a.active_seconds),0) FROM mayfair_activity a WHERE a.visitor_id=v.id) AS total_active_seconds,
        (SELECT COUNT(*) FROM mayfair_activity a WHERE a.visitor_id=v.id) AS page_views,
        (SELECT COUNT(*) FROM mayfair_favourites f WHERE f.visitor_id=v.id) AS favourite_count
      FROM mayfair_visitors v`;
    const statements=[...schema.slice(1), schema[0],
      ...['activity','visits','unit_clicks','favourite_events'].map(name=>
        `CREATE INDEX IF NOT EXISTS mayfair_${name}_visitor ON mayfair_${name}(visitor_id)`),
      'CREATE INDEX IF NOT EXISTS mayfair_activity_date ON mayfair_activity(started_at)'];
    if(process.env.DATABASE_URL){
      // Batch cold-start DDL and avoid locking the summary view on every new instance.
      await connection([`SELECT pg_advisory_xact_lock(26042026)`,...statements,
        `DO $$ BEGIN IF to_regclass('mayfair_visitor_summary') IS NULL THEN
         ${summaryView.replace('CREATE VIEW IF NOT EXISTS','CREATE VIEW')}; END IF; END $$`].join(';\n'));
    }else for(const sql of [...statements,summaryView])await connection(sql);
    return connection;
  })().catch(error => { ready = null; throw error; });
  return ready;
}

exports.query = async (sql, params) => (await store())(sql, params);
