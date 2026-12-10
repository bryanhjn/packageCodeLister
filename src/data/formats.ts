/**
 * 预设取件码格式常量（内置 4 种）。
 *
 * 每种格式对应一个正则，捕获组 1 即从短信中提取的取件码原文。
 * 数组顺序即匹配优先级：越靠前的格式越具体，应优先尝试。
 */

export interface PickupCodeFormat {
  /** 唯一标识（持久化到 packages.format_id 与 settings.enabledFormatIds） */
  id: string;
  /** 显示名称 */
  name: string;
  /** 格式说明与示例 */
  description: string;
  /** 匹配正则，捕获组 1 为取件码 */
  pattern: RegExp;
}

/** 短信中常见的取件码引导词 */
const CODE_KEYWORDS = '取件码|取货码|提取码|凭此码|凭码|口令';

/** 引导词与取件码之间允许的间隔：最多 4 个非字母数字字符（如「：」「，」「为」「 」） */
const GAP = '[^0-9A-Za-z]{0,4}';

export const PICKUP_CODE_FORMATS: readonly PickupCodeFormat[] = [
  {
    id: 'dash-group',
    name: '分组数字取件码',
    description: '「货架-层-码」形式的分组数字，如 6-1-2036（菜鸟驿站常用）',
    pattern: new RegExp(`(?:${CODE_KEYWORDS})${GAP}([0-9]{1,3}-[0-9]{1,3}-[0-9]{2,8})(?![0-9])`),
  },
  {
    id: 'letter-digits',
    name: '字母数字组合取件码',
    description: '1~3 位字母开头的组合码，如 A3026、AD-1234（部分丰巢/速递易）',
    pattern: new RegExp(`(?:${CODE_KEYWORDS})${GAP}([A-Za-z]{1,3}-?[0-9]{3,8})(?![0-9])`),
  },
  {
    id: 'long-digits',
    name: '长数字取件码',
    description: '8~12 位连续长数字，如 1234567890（京东/丰巢长码）',
    pattern: new RegExp(`(?:${CODE_KEYWORDS})${GAP}([0-9]{8,12})(?![0-9])`),
  },
  {
    id: 'digits',
    name: '纯数字取件码',
    description: '4~8 位连续数字，如 830245（丰巢/快递柜常用）',
    pattern: new RegExp(`(?:${CODE_KEYWORDS})${GAP}([0-9]{4,8})(?![0-9])`),
  },
];

/** 全部预设格式 id（按匹配优先级排序） */
export const ALL_FORMAT_IDS: readonly string[] = PICKUP_CODE_FORMATS.map((format) => format.id);

export function getFormatById(id: string): PickupCodeFormat | undefined {
  return PICKUP_CODE_FORMATS.find((format) => format.id === id);
}

export function isKnownFormatId(id: string): boolean {
  return getFormatById(id) !== undefined;
}
