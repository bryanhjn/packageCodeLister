import { SETTINGS_KEYS } from '../constants/formats';
import { getRecentCodesSince, getSetting, insertPackage } from '../db/packageRepo';
import type { PackageRecord } from '../db/packageRepo';
import { checkSmsPermissions, fetchCapturedNotifications, fetchRecentSms } from './smsReader';
import type { SmsMessage } from './smsReader';
import {
  extractFromSms,
  normalizeEnabledFormatIds,
  passesKeywordFilter,
  defaultMatchConfig,
} from './matchEngine';
import type { MatchConfig } from './matchEngine';

/** 扫描窗口：近 3 天 */
export const SCAN_WINDOW_DAYS = 3;

/** 扫描结果 */
export interface ScanOutcome {
  ok: boolean;
  /** 失败原因：权限缺失 / 其他错误 */
  reason?: 'permission' | 'error';
  message?: string;
  /** 参与匹配的短信数（粗筛后） */
  matched: number;
  /** 本次新入库的包裹 */
  inserted: PackageRecord[];
}

/** 从 settings 表加载匹配配置（含默认值兜底与格式 id 规整） */
export function loadMatchConfig(): MatchConfig {
  const rawIds = getSetting<string[]>(SETTINGS_KEYS.enabledFormats, []);
  const rawKeywords = getSetting<string[]>(SETTINGS_KEYS.locationKeywords, []);
  if (rawIds.length === 0 && rawKeywords.length === 0) {
    return defaultMatchConfig();
  }
  return {
    enabledFormatIds: normalizeEnabledFormatIds(rawIds),
    locationKeywords: rawKeywords
      .filter((k) => typeof k === 'string' && k.trim().length > 0)
      .map((k) => k.trim()),
  };
}

/**
 * 批量处理短信：关键词粗筛 → 正则提取 → 地点识别 → 去重入库。
 * @returns 新入库的包裹列表（已去重）
 */
export function ingestSmsMessages(
  messages: SmsMessage[],
  config: MatchConfig,
  seenCodes: Set<string> = new Set<string>(),
): { matched: number; inserted: PackageRecord[] } {
  const inserted: PackageRecord[] = [];
  let matched = 0;
  for (const msg of messages) {
    if (!passesKeywordFilter(msg.body, config.locationKeywords)) {
      continue;
    }
    const extractedList = extractFromSms(msg.body, config);
    if (extractedList.length === 0) {
      continue;
    }
    matched++;
    const smsTime = msg.date || Date.now();
    for (const extracted of extractedList) {
      // 同一取件码近 3 天只入库一次：短信原文与通知正文可能各带一条
      if (seenCodes.has(extracted.code)) {
        continue;
      }
      seenCodes.add(extracted.code);
      const id = insertPackage({
        smsId: msg.id || null,
        code: extracted.code,
        location: extracted.location,
        body: msg.body,
        smsTime,
      });
      if (id !== null) {
        inserted.push({
          id,
          smsId: msg.id || null,
          code: extracted.code,
          location: extracted.location,
          body: msg.body,
          smsTime,
          note: '',
          status: 'pending',
          doneTime: null,
        });
      }
    }
  }
  return { matched, inserted };
}

/** 合并短信原文与通知捕获，按「送达时间 + 正文」去重 */
function mergeSmsMessages(...groups: SmsMessage[][]): SmsMessage[] {
  const seen = new Set<string>();
  const merged: SmsMessage[] = [];
  for (const group of groups) {
    for (const message of group) {
      const key = `${message.date}\u0000${message.body}`;
      if (seen.has(key)) {
        continue;
      }
      seen.add(key);
      merged.push(message);
    }
  }
  return merged;
}

/**
 * 完整扫描管线：权限检查 → 读取近 N 天短信 → 匹配入库。
 * 失败不抛异常，通过 outcome 传递原因供 UI 提示。
 */
export async function scanRecentSms(days = SCAN_WINDOW_DAYS): Promise<ScanOutcome> {
  const fail = (reason: 'permission' | 'error', message: string): ScanOutcome => ({
    ok: false,
    reason,
    message,
    matched: 0,
    inserted: [],
  });

  try {
    const permission = await checkSmsPermissions();
    if (!permission.readSms) {
      return fail('permission', '缺少短信读取权限，请在授权后重试');
    }

    const [smsMessages, notificationMessages] = await Promise.all([
      fetchRecentSms(days),
      fetchCapturedNotifications(days),
    ]);
    const messages = mergeSmsMessages(smsMessages, notificationMessages);
    const config = loadMatchConfig();
    const seenCodes = getRecentCodesSince(Date.now() - days * 24 * 60 * 60 * 1000);
    const { matched, inserted } = ingestSmsMessages(messages, config, seenCodes);
    return { ok: true, matched, inserted };
  } catch (error) {
    console.error('[scanPipeline] 扫描失败:', error);
    return fail('error', error instanceof Error ? error.message : '扫描短信时出现未知错误');
  }
}
