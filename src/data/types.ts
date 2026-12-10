/** 包裹取件状态 */
export type PackageStatus = 'pending' | 'picked' | 'expired' | 'archived';

/** packages 表记录（camelCase 视图模型） */
export interface PackageRecord {
  id: number;
  /** Android 短信 _id，用于去重；手动录入时为 null */
  smsId: string | null;
  /** 短信发件人 */
  sender: string;
  /** 短信原文 */
  body: string;
  /** 提取到的取件码 */
  code: string;
  /** 命中的取件码格式 id（见 formats.ts） */
  formatId: string | null;
  /** 驿站 / 快递柜名称（可从短信解析，暂可为空） */
  station: string | null;
  /** 快递公司（可从短信解析，暂可为空） */
  courier: string | null;
  /** 短信接收时间（毫秒时间戳） */
  receivedAt: number;
  /** 取件时间（毫秒时间戳），未取件为 null */
  pickedAt: number | null;
  status: PackageStatus;
  createdAt: number;
  updatedAt: number;
}

/** 新增包裹入参 */
export interface NewPackage {
  /** Android 短信 _id；手动录入时省略 */
  smsId?: string | null;
  sender: string;
  body: string;
  code: string;
  /** 命中的取件码格式 id（见 formats.ts） */
  formatId?: string | null;
  station?: string | null;
  courier?: string | null;
  /** 短信接收时间（毫秒时间戳） */
  receivedAt: number;
  status?: PackageStatus;
}

/** 包裹列表查询条件 */
export interface PackageListFilter {
  status?: PackageStatus;
  /** 默认 100，最大 500 */
  limit?: number;
  offset?: number;
}

/** 应用设置 */
export interface AppSettings {
  /** 检测到新取件码时发送本地提醒 */
  notificationEnabled: boolean;
  /** 超过 N 天未取件自动标记过期；0 表示不自动过期 */
  autoExpireDays: number;
  /**
   * 启用的取件码格式 id 列表（见 formats.ts）。
   * 注意：数组顺序不代表匹配优先级，优先级由 PICKUP_CODE_FORMATS 定义顺序决定。
   */
  enabledFormatIds: string[];
}
