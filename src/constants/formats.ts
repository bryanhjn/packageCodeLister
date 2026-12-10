/**
 * 预设取件码格式定义
 *
 * 正则均为 Hermes 引擎兼容写法：
 * - 不使用 lookbehind（用「前置非捕获组 + 捕获组」替代左边界）
 * - 捕获组 1 即取件码本体
 *
 * 数组顺序即匹配优先级（匹配引擎按此顺序取第一个命中的格式）。
 */
export interface CodeFormat {
  /** 格式唯一标识，持久化于 settings 表 */
  id: string;
  /** 显示名称 */
  name: string;
  /** 格式说明（设置弹窗中展示） */
  desc: string;
  /** 示例取件码 */
  example: string;
  /** 提取正则（捕获组 1 为取件码） */
  pattern: RegExp;
}

export const CODE_FORMATS: CodeFormat[] = [
  {
    id: 'shelf-code',
    name: 'x-x-xxxx',
    desc: '数字-数字-四位数字，如 1-2-3040（必选格式）',
    example: '1-2-3040',
    // 前后不能紧跟数字或连字符，避免从长数字串/日期中截取
    pattern: /(?:^|[^\d-])(\d{1,2}-\d{1,2}-\d{4})(?![\d-])/,
  },
  {
    id: 'phrase-code',
    name: '取件码短语 + 编号',
    desc: '「取件码 / 取货码 / 提取码」等短语后跟 4-8 位数字或字母',
    example: '取件码: 385921',
    // 末尾的「凭」覆盖「可凭:5733」这类省略写法（长词在前，避免短词抢先）
    pattern: /(?:取件码|取货码|提货码|提取码|取件密码|凭取件码|凭码|凭)[:：\s]*([A-Za-z0-9]{4,8})/,
  },
  {
    id: 'alpha-mixed',
    name: '字母数字混合',
    desc: '同时含字母和数字的 4-8 位组合，常见于丰巢 / 快递柜',
    example: 'A3F9K2',
    // 双 lookahead 保证「必含字母」且「必含数字」，排除纯英文单词与纯数字
    pattern:
      /(?:^|[^A-Za-z0-9])(?=[A-Za-z0-9]*[A-Za-z])(?=[A-Za-z0-9]*\d)([A-Za-z0-9]{4,8})(?![A-Za-z0-9])/,
  },
  {
    id: 'pure-digits',
    name: '独立数字 4-8 位',
    desc: '前后无其他数字的 4-8 位数字（范围较宽，可能误匹配订单号等）',
    example: '385921',
    // 右边界同时排除「-」与「.」：规避日期(2026-08-22)与金额(1299.00)被截断误提取
    pattern: /(?:^|\D)(\d{4,8})(?=[^\d.\-]|$)/,
  },
];

/** 根据 id 查找格式定义 */
export function findFormatById(id: string): CodeFormat | undefined {
  return CODE_FORMATS.find((f) => f.id === id);
}

/** 默认启用的格式 id 列表（初版全部启用） */
export const DEFAULT_ENABLED_FORMAT_IDS: string[] = CODE_FORMATS.map((f) => f.id);

/** 默认取件地址关键词 */
export const DEFAULT_LOCATION_KEYWORDS: string[] = ['菜鸟驿站', '丰巢', '快递柜', '驿站'];

/** settings 表键名常量 */
export const SETTINGS_KEYS = {
  enabledFormats: 'enabledFormats',
  locationKeywords: 'locationKeywords',
} as const;
