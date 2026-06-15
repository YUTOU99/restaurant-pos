/**
 * 数据库连接配置 - SQLite 版
 * 零配置，自动建库，无需安装 MySQL
 */
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const dbPath = process.env.DB_PATH || path.join(DATA_DIR, 'restaurant.db');
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

/**
 * 执行查询（返回多行）
 */
function query(sql, params = []) {
  const stmt = db.prepare(sql);
  const upper = sql.trim().toUpperCase();
  if (upper.startsWith('SELECT') || upper.startsWith('WITH') || upper.startsWith('PRAGMA')) {
    return stmt.all(...params);
  }
  const result = stmt.run(...params);
  return { affectedRows: result.changes, insertId: result.lastInsertRowid };
}

/**
 * 查询单行
 */
function get(sql, params = []) {
  return db.prepare(sql).get(...params);
}

/**
 * 执行任意 SQL（DDL）
 */
function exec(sql) {
  return db.exec(sql);
}

/**
 * 事务封装 - 同步事务
 */
function transaction(fn) {
  const txn = db.transaction(() => fn());
  return txn();
}

/**
 * 查询单行（别名）
 */
function queryOne(sql, params = []) {
  return db.prepare(sql).get(...params);
}

/**
 * 插入并返回 insertId
 */
function insert(sql, params = []) {
  const result = db.prepare(sql).run(...params);
  return result.lastInsertRowid;
}

/**
 * 更新并返回 affectedRows
 */
function update(sql, params = []) {
  const result = db.prepare(sql).run(...params);
  return result.changes;
}

/**
 * 原始 db 实例
 */
function raw() { return db; }

module.exports = { db, query, get, exec, transaction, queryOne, insert, update, raw };
