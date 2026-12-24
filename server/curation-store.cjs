'use strict';

const { mkdirSync } = require('node:fs');
const { dirname } = require('node:path');
let connection;
let ready;

const schema = [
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
        return /^\s*SELECT/i.test(sql) ? statement.all(...params) : (statement.run(...params), []);
      };
    } else {
      const error = new Error('Collection storage is not configured');
      error.code = 'NOT_CONFIGURED';
      throw error;
    }
    for (const sql of schema) await connection(sql);
    return connection;
  })().catch(error => { ready = null; throw error; });
  return ready;
}

exports.query = async (sql, params) => (await store())(sql, params);
