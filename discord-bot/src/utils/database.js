const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dataDir = path.join(__dirname, '../../data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const dbPath = path.join(dataDir, 'bot.db');

// ---------------------------------------------------------------------------
// Async SQLite wrapper
//
// better-sqlite3 uses a synchronous API; sqlite3 is callback/promise-based.
// This module exposes the same db.prepare(sql).get/run/all interface but
// returns Promises so callers must await each call.
// ---------------------------------------------------------------------------

const _db = new sqlite3.Database(dbPath, (err) => {
  if (err) console.error('[DB] Failed to open database:', err.message);
});

// Serialise all queries so concurrent calls don't interleave
_db.serialize();

// Run schema migrations on startup
_db.exec(`
  CREATE TABLE IF NOT EXISTS economy (
    user_id TEXT NOT NULL,
    guild_id TEXT NOT NULL,
    balance INTEGER DEFAULT 0,
    last_daily TEXT,
    last_beg TEXT,
    last_crime TEXT,
    PRIMARY KEY (user_id, guild_id)
  );

  CREATE TABLE IF NOT EXISTS inventory (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    guild_id TEXT NOT NULL,
    item_name TEXT NOT NULL,
    quantity INTEGER DEFAULT 1,
    price INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS shop (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    item_name TEXT NOT NULL,
    price INTEGER NOT NULL,
    description TEXT,
    role_id TEXT
  );

  CREATE TABLE IF NOT EXISTS moderation (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    moderator_id TEXT NOT NULL,
    action TEXT NOT NULL,
    reason TEXT,
    timestamp TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    status TEXT DEFAULT 'open',
    created_at TEXT DEFAULT (datetime('now')),
    closed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS birthdays (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    guild_id TEXT NOT NULL,
    birthday TEXT NOT NULL,
    UNIQUE(user_id, guild_id)
  );

  CREATE TABLE IF NOT EXISTS birthday_channels (
    guild_id TEXT PRIMARY KEY,
    channel_id TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS autoroles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    role_id TEXT NOT NULL,
    UNIQUE(guild_id, role_id)
  );

  CREATE TABLE IF NOT EXISTS autoverify (
    guild_id TEXT PRIMARY KEY,
    channel_id TEXT,
    role_id TEXT,
    enabled INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS applications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    position TEXT NOT NULL,
    answers TEXT NOT NULL,
    status TEXT DEFAULT 'pending',
    submitted_at TEXT DEFAULT (datetime('now')),
    reviewed_by TEXT,
    reviewed_at TEXT
  );

  CREATE TABLE IF NOT EXISTS app_config (
    guild_id TEXT PRIMARY KEY,
    review_channel_id TEXT,
    questions TEXT DEFAULT '[]'
  );

  CREATE TABLE IF NOT EXISTS countdowns (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    message_id TEXT,
    event_name TEXT NOT NULL,
    end_time TEXT NOT NULL
  );
`, (err) => {
  if (err) console.error('[DB] Schema error:', err.message);
});

// ── Public API (async, mirrors better-sqlite3 method names) ─────────────────

const db = {
  /**
   * Execute one or more SQL statements with no result.
   * @returns {Promise<void>}
   */
  exec(sql) {
    return new Promise((resolve, reject) => {
      _db.exec(sql, (err) => (err ? reject(err) : resolve()));
    });
  },

  /**
   * Returns a statement object whose methods return Promises.
   * Usage: await db.prepare(sql).get(p1, p2, ...)
   *        await db.prepare(sql).run(p1, p2, ...)
   *        await db.prepare(sql).all(p1, p2, ...)
   */
  prepare(sql) {
    return {
      /** Fetch a single row (or null). */
      get(...params) {
        return new Promise((resolve, reject) => {
          _db.get(sql, params.flat(), (err, row) =>
            err ? reject(err) : resolve(row || null)
          );
        });
      },

      /** Execute a write statement. Resolves with { lastID, changes }. */
      run(...params) {
        return new Promise((resolve, reject) => {
          _db.run(sql, params.flat(), function (err) {
            err ? reject(err) : resolve({ lastID: this.lastID, changes: this.changes });
          });
        });
      },

      /** Fetch all matching rows. */
      all(...params) {
        return new Promise((resolve, reject) => {
          _db.all(sql, params.flat(), (err, rows) =>
            err ? reject(err) : resolve(rows || [])
          );
        });
      },
    };
  },
};

module.exports = db;
