import * as SQLite from 'expo-sqlite';

const DB_NAME = 'pickcode.db';
const DB_VERSION = 2;

let dbInstance: SQLite.SQLiteDatabase | null = null;

/**
 * 获取数据库单例（首次调用时打开并执行迁移）。
 * 迁移幂等：通过 PRAGMA user_version 控制，重复调用无副作用。
 */
export function getDatabase(): SQLite.SQLiteDatabase {
  if (!dbInstance) {
    dbInstance = SQLite.openDatabaseSync(DB_NAME);
    migrate(dbInstance);
  }
  return dbInstance;
}

/** 仅供测试使用：重置单例（不删除数据） */
export function resetDatabaseInstance(): void {
  dbInstance = null;
}

function migrate(db: SQLite.SQLiteDatabase): void {
  db.execSync('PRAGMA journal_mode = WAL;');

  const row = db.getFirstSync<{ user_version: number }>('PRAGMA user_version;');
  const currentVersion = row?.user_version ?? 0;
  if (currentVersion >= DB_VERSION) {
    return;
  }

  if (currentVersion < 1) {
    db.execSync(`
      CREATE TABLE IF NOT EXISTS packages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sms_id TEXT,
        code TEXT NOT NULL,
        location TEXT NOT NULL,
        body TEXT NOT NULL DEFAULT '',
        sms_time INTEGER NOT NULL,
        note TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending',
        done_time INTEGER,
        UNIQUE (sms_id, code)
      );
      CREATE INDEX IF NOT EXISTS idx_packages_status ON packages (status);
      CREATE INDEX IF NOT EXISTS idx_packages_location_status ON packages (location, status);

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);
  }

  // v1 → v2：补存短信原文，供详情弹窗展示
  if (currentVersion === 1) {
    db.execSync(`ALTER TABLE packages ADD COLUMN body TEXT NOT NULL DEFAULT '';`);
  }

  db.execSync(`PRAGMA user_version = ${DB_VERSION};`);
}
