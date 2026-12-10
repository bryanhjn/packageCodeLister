import * as SQLite from 'expo-sqlite';

/** 数据库文件名 */
const DATABASE_NAME = 'pickcode.db';

/** 当前数据库结构版本（对应 PRAGMA user_version），新增结构变更时递增并补充增量迁移 */
export const DATABASE_VERSION = 1;

let databasePromise: Promise<SQLite.SQLiteDatabase> | null = null;

/**
 * 获取全局数据库连接（单例）。
 * 首次调用时打开数据库、开启 WAL 并执行迁移。
 */
export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!databasePromise) {
    databasePromise = openDatabase();
  }
  return databasePromise;
}

async function openDatabase(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DATABASE_NAME);
  try {
    await db.execAsync('PRAGMA journal_mode = WAL;');
    await migrateDbIfNeeded(db);
  } catch (error) {
    // 打开或迁移失败时重置单例，允许下次调用重试
    databasePromise = null;
    await db.closeAsync().catch(() => undefined);
    throw error;
  }
  return db;
}

/**
 * 基于 PRAGMA user_version 的阶梯式迁移。
 * 参考 https://docs.expo.dev/versions/v57.0.0/sdk/sqlite/
 */
export async function migrateDbIfNeeded(db: SQLite.SQLiteDatabase): Promise<void> {
  const result = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let currentVersion = result?.user_version ?? 0;

  if (currentVersion >= DATABASE_VERSION) {
    return;
  }

  if (currentVersion === 0) {
    // v1：包裹表 + 设置表
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS packages (
        id INTEGER PRIMARY KEY NOT NULL,
        sms_id TEXT UNIQUE,
        sender TEXT NOT NULL,
        body TEXT NOT NULL,
        code TEXT NOT NULL,
        format_id TEXT,
        station TEXT,
        courier TEXT,
        received_at INTEGER NOT NULL,
        picked_at INTEGER,
        status TEXT NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'picked', 'expired', 'archived')),
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_packages_status_received_at
        ON packages (status, received_at DESC);

      CREATE INDEX IF NOT EXISTS idx_packages_sms_id
        ON packages (sms_id);

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY NOT NULL,
        value TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      );
    `);
    currentVersion = 1;
  }

  // 后续版本在此追加增量迁移，例如：
  // if (currentVersion === 1) { ...; currentVersion = 2; }

  if (currentVersion < DATABASE_VERSION) {
    await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
  }
}
