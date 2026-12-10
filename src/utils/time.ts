/**
 * 轻量时间格式化（不引入 dayjs/moment，控制体积）
 */

function pad(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/** 相对当前年省略年份：8月22日 14:30 / 2025年8月22日 14:30 */
export function formatDateTime(ts: number): string {
  if (!ts || Number.isNaN(ts)) {
    return '未知时间';
  }
  const d = new Date(ts);
  const now = new Date();
  const monthDay = `${d.getMonth() + 1}月${d.getDate()}日`;
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return d.getFullYear() === now.getFullYear() ? `${monthDay} ${time}` : `${d.getFullYear()}年${monthDay} ${time}`;
}

/** 短日期：8月22日 */
export function formatDate(ts: number): string {
  if (!ts || Number.isNaN(ts)) {
    return '';
  }
  const d = new Date(ts);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

/** 今日标题日期：2026年8月22日 周六 */
const WEEK_NAMES = ['日', '一', '二', '三', '四', '五', '六'];
export function todayTitle(): string {
  const d = new Date();
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 周${WEEK_NAMES[d.getDay()]}`;
}
