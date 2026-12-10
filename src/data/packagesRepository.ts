import { getDatabase } from './database';
import type { NewPackage, PackageListFilter, PackageRecord, PackageStatus } from './types';

/** 统一的列选取与别名（snake_case -> camelCase） */
const SELECT_COLUMNS = `
  id,
  sms_id AS smsId,
  sender,
  body,
  code,
  format_id AS formatId,
  station,
  courier,
  received_at AS receivedAt,
  picked_at AS pickedAt,
  status,
  created_at AS createdAt,
  updated_at AS updatedAt
`;

const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 500;

/**
 * 插入一条包裹记录。
 * 当 smsId 与已有记录重复（同一条短信重复入库）时忽略写入并返回 null，
 * 否则返回插入后的完整记录。
 */
export async function insertPackage(pkg: NewPackage): Promise<PackageRecord | null> {
  const db = await getDatabase();
  const now = Date.now();
  const result = await db.runAsync(
    `INSERT OR IGNORE INTO packages
       (sms_id, sender, body, code, format_id, station, courier, received_at, status, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      pkg.smsId ?? null,
      pkg.sender,
      pkg.body,
      pkg.code,
      pkg.formatId ?? null,
      pkg.station ?? null,
      pkg.courier ?? null,
      pkg.receivedAt,
      pkg.status ?? 'pending',
      now,
      now,
    ],
  );
  if (result.changes === 0) {
    return null;
  }
  return getPackageById(result.lastInsertRowId);
}

export async function getPackageById(id: number): Promise<PackageRecord | null> {
  const db = await getDatabase();
  return db.getFirstAsync<PackageRecord>(
    `SELECT ${SELECT_COLUMNS} FROM packages WHERE id = ?`,
    [id],
  );
}

export async function getPackageBySmsId(smsId: string): Promise<PackageRecord | null> {
  const db = await getDatabase();
  return db.getFirstAsync<PackageRecord>(
    `SELECT ${SELECT_COLUMNS} FROM packages WHERE sms_id = ?`,
    [smsId],
  );
}

/** 按接收时间倒序查询包裹列表 */
export async function listPackages(
  filter: PackageListFilter = {},
): Promise<PackageRecord[]> {
  const db = await getDatabase();
  const limit = clamp(filter.limit ?? DEFAULT_LIMIT, 1, MAX_LIMIT);
  const offset = Math.max(0, filter.offset ?? 0);
  const where = filter.status ? 'WHERE status = ?' : '';

  return db.getAllAsync<PackageRecord>(
    `SELECT ${SELECT_COLUMNS} FROM packages
     ${where}
     ORDER BY received_at DESC, id DESC
     LIMIT ? OFFSET ?`,
    filter.status ? [filter.status, limit, offset] : [limit, offset],
  );
}

/**
 * 更新包裹状态并返回更新后的记录（id 不存在时返回 null）。
 * 标记为 picked 时记录取件时间；改回 pending 时清空取件时间；其余状态保留原取件时间。
 */
export async function updatePackageStatus(
  id: number,
  status: PackageStatus,
): Promise<PackageRecord | null> {
  const db = await getDatabase();
  const now = Date.now();
  await db.runAsync(
    `UPDATE packages
     SET status = ?,
         picked_at = CASE
           WHEN ? = 'picked' THEN ?
           WHEN ? = 'pending' THEN NULL
           ELSE picked_at
         END,
         updated_at = ?
     WHERE id = ?`,
    [status, status, now, status, now, id],
  );
  return getPackageById(id);
}

/** 将 cutoffMs 之前仍未取件的包裹标记为过期，返回受影响的行数 */
export async function markPackagesExpiredBefore(cutoffMs: number): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `UPDATE packages
     SET status = 'expired', updated_at = ?
     WHERE status = 'pending' AND received_at < ?`,
    [Date.now(), cutoffMs],
  );
  return result.changes;
}

export async function deletePackage(id: number): Promise<boolean> {
  const db = await getDatabase();
  const result = await db.runAsync('DELETE FROM packages WHERE id = ?', [id]);
  return result.changes > 0;
}

/** 统计包裹数量；传入 status 时仅统计该状态 */
export async function countPackages(status?: PackageStatus): Promise<number> {
  const db = await getDatabase();
  const row = status
    ? await db.getFirstAsync<{ total: number }>(
        'SELECT COUNT(*) AS total FROM packages WHERE status = ?',
        [status],
      )
    : await db.getFirstAsync<{ total: number }>('SELECT COUNT(*) AS total FROM packages');
  return row?.total ?? 0;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
