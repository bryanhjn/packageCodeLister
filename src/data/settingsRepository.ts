import { getDatabase } from './database';
import { ALL_FORMAT_IDS, isKnownFormatId } from './formats';
import type { AppSettings } from './types';

const MIN_AUTO_EXPIRE_DAYS = 0;
const MAX_AUTO_EXPIRE_DAYS = 30;

/** 默认设置（每次返回新对象，避免被外部意外修改） */
export function getDefaultSettings(): AppSettings {
  return {
    notificationEnabled: true,
    autoExpireDays: 3,
    enabledFormatIds: [...ALL_FORMAT_IDS],
  };
}

/** 读取全部设置；缺失或损坏的项自动回退默认值 */
export async function getSettings(): Promise<AppSettings> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<{ key: string; value: string }>(
    'SELECT key, value FROM settings',
  );
  const stored = new Map(rows.map((row) => [row.key, row.value]));
  const defaults = getDefaultSettings();

  return {
    notificationEnabled: readBoolean(stored, 'notificationEnabled', defaults.notificationEnabled),
    autoExpireDays: readNumber(
      stored,
      'autoExpireDays',
      defaults.autoExpireDays,
      MIN_AUTO_EXPIRE_DAYS,
      MAX_AUTO_EXPIRE_DAYS,
    ),
    enabledFormatIds: readFormatIds(stored, 'enabledFormatIds', defaults.enabledFormatIds),
  };
}

/** 更新（部分）设置；未知键与非法值将被忽略，返回更新后的完整设置 */
export async function updateSettings(patch: Partial<AppSettings>): Promise<AppSettings> {
  const db = await getDatabase();
  const now = Date.now();

  for (const [key, value] of Object.entries(patch)) {
    if (!isSettingKey(key)) {
      continue;
    }
    const serialized = serializeSetting(key, value);
    if (serialized === null) {
      continue;
    }
    await db.runAsync(
      'INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, ?)',
      [key, serialized, now],
    );
  }

  return getSettings();
}

/** 清空存储的设置，恢复全部默认值 */
export async function resetSettings(): Promise<AppSettings> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM settings');
  return getDefaultSettings();
}

function isSettingKey(key: string): key is keyof AppSettings {
  return (
    key === 'notificationEnabled' || key === 'autoExpireDays' || key === 'enabledFormatIds'
  );
}

function serializeSetting(key: keyof AppSettings, value: unknown): string | null {
  switch (key) {
    case 'notificationEnabled':
      return typeof value === 'boolean' ? JSON.stringify(value) : null;
    case 'autoExpireDays':
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        return null;
      }
      return String(clamp(Math.floor(value), MIN_AUTO_EXPIRE_DAYS, MAX_AUTO_EXPIRE_DAYS));
    case 'enabledFormatIds':
      if (
        !Array.isArray(value) ||
        !value.every((id) => typeof id === 'string' && isKnownFormatId(id))
      ) {
        return null;
      }
      return JSON.stringify(value);
    default:
      return null;
  }
}

function readBoolean(stored: Map<string, string>, key: string, fallback: boolean): boolean {
  const raw = stored.get(key);
  if (raw === 'true') {
    return true;
  }
  if (raw === 'false') {
    return false;
  }
  return fallback;
}

function readNumber(
  stored: Map<string, string>,
  key: string,
  fallback: number,
  min: number,
  max: number,
): number {
  const raw = stored.get(key);
  if (raw === undefined) {
    return fallback;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    return fallback;
  }
  return clamp(Math.floor(parsed), min, max);
}

function readFormatIds(stored: Map<string, string>, key: string, fallback: string[]): string[] {
  const raw = stored.get(key);
  if (raw === undefined) {
    return [...fallback];
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [...fallback];
  }

  if (!Array.isArray(parsed) || parsed.some((id) => typeof id !== 'string')) {
    return [...fallback];
  }
  const knownIds = parsed.filter((id): id is string => isKnownFormatId(id));
  // 存在未知格式 id 时视为脏数据，整体回退默认值
  return knownIds.length === parsed.length ? knownIds : [...fallback];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
