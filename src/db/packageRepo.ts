import { getDatabase } from './database';

export type PackageStatus = 'pending' | 'done';

/** packages 表完整记录（应用层驼峰命名） */
export interface PackageRecord {
  id: number;
  smsId: string | null;
  code: string;
  location: string;
  /** 短信原文（手动添加时为空字符串） */
  body: string;
  smsTime: number;
  note: string;
  status: PackageStatus;
  doneTime: number | null;
}

/** 新增包裹入参 */
export interface NewPackage {
  /** 短信原生 id；手动添加时为 null */
  smsId: string | null;
  code: string;
  location: string;
  /** 短信原文；手动添加时为空字符串 */
  body: string;
  /** 短信送达时间（毫秒时间戳） */
  smsTime: number;
  /** 备注（手动添加时可选） */
  note?: string;
}

/** 数据库原始行（蛇形命名） */
interface PackageRow {
  id: number;
  sms_id: string | null;
  code: string;
  location: string;
  body: string;
  sms_time: number;
  note: string;
  status: PackageStatus;
  done_time: number | null;
}

function toRecord(row: PackageRow): PackageRecord {
  return {
    id: row.id,
    smsId: row.sms_id,
    code: row.code,
    location: row.location,
    body: row.body ?? '',
    smsTime: row.sms_time,
    note: row.note,
    status: row.status,
    doneTime: row.done_time,
  };
}

/**
 * 插入包裹（按 sms_id + code 唯一约束去重）。
 * @returns 新记录 id；若已存在（被忽略）返回 null
 */
export function insertPackage(data: NewPackage): number | null {
  const db = getDatabase();
  const result = db.runSync(
    `INSERT OR IGNORE INTO packages (sms_id, code, location, body, sms_time, note, status, done_time)
     VALUES (?, ?, ?, ?, ?, ?, 'pending', NULL)`,
    [data.smsId, data.code, data.location, data.body, data.smsTime, data.note ?? ''],
  );
  if (result.changes > 0) {
    return Number(result.lastInsertRowId);
  }
  // 已存在：补写缺失的短信原文（升级前入库的历史记录）
  if (data.body && data.smsId) {
    db.runSync(`UPDATE packages SET body = ? WHERE sms_id = ? AND code = ? AND body = ''`, [
      data.body,
      data.smsId,
      data.code,
    ]);
  }
  return null;
}

/** 某时间之后已入库的取件码集合（用于跨来源去重） */
export function getRecentCodesSince(since: number): Set<string> {
  const rows = getDatabase().getAllSync<{ code: string }>(
    `SELECT code FROM packages WHERE sms_time >= ?`,
    [since],
  );
  return new Set(rows.map((row) => row.code));
}

/** 全部待取包裹，按地点名升序、送达时间升序 */
export function getPendingPackages(): PackageRecord[] {
  return getDatabase()
    .getAllSync<PackageRow>(
      `SELECT * FROM packages WHERE status = 'pending' ORDER BY location ASC, sms_time ASC`,
    )
    .map(toRecord);
}

/** 最近已取包裹，按取件操作时间降序（库中全量保留，仅查询层截断） */
export function getDonePackages(limit = 30): PackageRecord[] {
  return getDatabase()
    .getAllSync<PackageRow>(
      `SELECT * FROM packages WHERE status = 'done' ORDER BY done_time DESC LIMIT ?`,
      [limit],
    )
    .map(toRecord);
}

/** 勾选 1.5 秒倒计时结束后调用：移入已取 */
export function markDone(id: number): void {
  getDatabase().runSync(`UPDATE packages SET status = 'done', done_time = ? WHERE id = ?`, [
    Date.now(),
    id,
  ]);
}

/** 误操作后从已取恢复为待取（详情弹窗使用） */
export function markPending(id: number): void {
  getDatabase().runSync(`UPDATE packages SET status = 'pending', done_time = NULL WHERE id = ?`, [
    id,
  ]);
}

/** 更新备注（直接显示在取件码后方） */
export function updateNote(id: number, note: string): void {
  getDatabase().runSync(`UPDATE packages SET note = ? WHERE id = ?`, [note, id]);
}

/** 删除单条记录（手动添加的记录清理用） */
export function deletePackage(id: number): void {
  getDatabase().runSync(`DELETE FROM packages WHERE id = ?`, [id]);
}

/**
 * 读取设置项（JSON 反序列化）。
 * 解析失败时返回 fallback，不抛异常。
 */
export function getSetting<T>(key: string, fallback: T): T {
  const row = getDatabase().getFirstSync<{ value: string }>(
    `SELECT value FROM settings WHERE key = ?`,
    [key],
  );
  if (!row) {
    return fallback;
  }
  try {
    return JSON.parse(row.value) as T;
  } catch (error) {
    console.error(`[packageRepo] settings 键 "${key}" 值解析失败:`, error);
    return fallback;
  }
}

/** 写入设置项（JSON 序列化，upsert） */
export function setSetting(key: string, value: unknown): void {
  getDatabase().runSync(
    `INSERT INTO settings (key, value) VALUES (?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
    [key, JSON.stringify(value)],
  );
}
