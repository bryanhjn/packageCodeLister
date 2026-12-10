import { CODE_FORMATS, DEFAULT_ENABLED_FORMAT_IDS, DEFAULT_LOCATION_KEYWORDS } from '../constants/formats';

/** 匹配引擎配置（来自用户设置） */
export interface MatchConfig {
  /** 启用的格式 id 列表 */
  enabledFormatIds: string[];
  /** 取件地址关键词列表 */
  locationKeywords: string[];
}

/** 单条短信提取结果 */
export interface ExtractedCode {
  /** 取件码 */
  code: string;
  /** 命中的格式 id */
  formatId: string;
  /** 识别出的取件地点 */
  location: string;
}

/** 无法识别地点时的兜底名称 */
export const UNKNOWN_LOCATION = '未知地点';

/**
 * 内置地点品牌锚点（与用户关键词取并集，命中多个时取最长者）。
 * 仅用于「地点名提取」，不参与短信粗筛；粗筛只看用户关键词。
 */
const BUILTIN_LOCATION_BRANDS: string[] = [
  '菜鸟驿站',
  '妈妈驿站',
  '兔喜快递',
  '兔喜生活',
  '兔喜',
  '中通快递超市',
  '快递超市',
  '丰巢智能柜',
  '丰巢',
  '智能快递柜',
  '快递柜',
  '智能快件箱',
  '快件箱',
  '京东派',
  '熊猫快收',
];

/**
 * 关键词粗筛：短信正文包含任一关键词才算候选。
 * 关键词列表为空时视为不过滤（全部参与正则提取）。
 */
export function passesKeywordFilter(body: string, keywords: string[]): boolean {
  const normalized = keywords.filter((k) => k.length > 0);
  if (normalized.length === 0) {
    return true;
  }
  return normalized.some((k) => body.includes(k));
}

/**
 * 地点提取：品牌锚点 ∪ 用户关键词 中找出全部出现位置，
 * 合并重叠/相邻区间形成候选段（如「丰巢」+「快递柜」→「丰巢快递柜」、
 * 「兔喜快递」+「快递超市」→「兔喜快递超市」），
 * 段尾紧跟括号短语（如「菜鸟驿站(幸福里店)」）则拼接门店名；
 * 多段时优先选择带括号门店名的最长段。
 */
export function extractLocation(body: string, userKeywords: string[]): string {
  const anchors = [...BUILTIN_LOCATION_BRANDS, ...userKeywords].filter(
    (a) => a.length > 0 && body.includes(a),
  );
  if (anchors.length === 0) {
    return UNKNOWN_LOCATION;
  }

  // 1. 收集所有锚点的全部出现区间
  const intervals: Array<[number, number]> = [];
  for (const anchor of anchors) {
    let from = 0;
    for (let guard = 0; guard < 10; guard++) {
      const idx = body.indexOf(anchor, from);
      if (idx === -1) {
        break;
      }
      intervals.push([idx, idx + anchor.length]);
      from = idx + 1;
    }
  }

  // 2. 按起点排序后合并重叠/相邻区间
  intervals.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const segments: Array<[number, number]> = [];
  for (const [start, end] of intervals) {
    const last = segments[segments.length - 1];
    if (last && start <= last[1]) {
      last[1] = Math.max(last[1], end);
    } else {
      segments.push([start, end]);
    }
  }

  // 3. 评分选段：带括号门店名优先，其次取更长段
  let best: { text: string; score: number } | null = null;
  for (const [start, end] of segments) {
    const text = body.slice(start, end);
    const rest = body.slice(end);
    const m = rest.match(/^[（(]\s*([^)（）]{1,20}?)\s*[)）]/);
    const full = m ? `${text}(${m[1].trim()})` : text;
    const score = (m ? 100 : 0) + text.length;
    if (!best || score > best.score) {
      best = { text: full, score };
    }
  }
  return best ? best.text : UNKNOWN_LOCATION;
}

/**
 * 取件码提取：按格式定义顺序（优先级）遍历已启用格式，
 * 取第一个命中的格式，并提取该格式在短信中的全部匹配（同码去重）。
 */
export function extractFromSms(body: string, config: MatchConfig): ExtractedCode[] {
  for (const format of CODE_FORMATS) {
    if (!config.enabledFormatIds.includes(format.id)) {
      continue;
    }
    const globalPattern = new RegExp(
      format.pattern.source,
      format.pattern.flags.includes('g') ? format.pattern.flags : `${format.pattern.flags}g`,
    );
    const codes: string[] = [];
    let match: RegExpExecArray | null;
    while ((match = globalPattern.exec(body)) !== null) {
      if (match[1] && !codes.includes(match[1])) {
        codes.push(match[1]);
      }
    }
    if (codes.length > 0) {
      const location = extractLocation(body, config.locationKeywords);
      return codes.map((code) => ({ code, formatId: format.id, location }));
    }
  }
  return [];
}

/** 默认匹配配置（设置未初始化时使用） */
export function defaultMatchConfig(): MatchConfig {
  return {
    enabledFormatIds: DEFAULT_ENABLED_FORMAT_IDS,
    locationKeywords: DEFAULT_LOCATION_KEYWORDS,
  };
}

/** 校验并规整外部传入的格式 id 列表（过滤已下线 id，空列表回退默认） */
export function normalizeEnabledFormatIds(ids: string[]): string[] {
  const valid = ids.filter((id) => CODE_FORMATS.some((f) => f.id === id));
  return valid.length > 0 ? valid : [...DEFAULT_ENABLED_FORMAT_IDS];
}
