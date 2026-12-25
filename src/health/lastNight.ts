/**
 * 「最近一晚」提示。
 *
 * 移植自 demo 主驾侧的上车前提示（PreTripView）的行为约定：**不主动打扰** ——
 * 只有最近一晚明显短于这个人自己的基线时才给一条，其余情况什么都不显示。
 *
 * 基线取整周期个人中位数（项目一贯的「个人基线」口径），
 * 不引入任何外部人群参考值，也不做横向比较。
 */
import { viewOf, type PersonView } from './model';

/** 少于这个差值（分钟）就不提示 —— 免得把正常波动说成问题 */
const TRIGGER_DIFF = -60;
/** 整周期里至少要有这么多有效夜，才能算个人基线 */
const MIN_BASELINE_NIGHTS = 5;

export interface LastNightTip {
  date: string;
  sleepMin: number;
  baselineMin: number;
  diffMin: number;
  text: string;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}

/**
 * 当前统计窗口里最后一晚睡眠，与整周期个人基线比较。
 * 没有异常就返回 null（页面不显示这一块）。
 */
export function lastNightTip(view: PersonView): LastNightTip | null {
  const nights = view.person.daily.filter(
    (d): d is typeof d & { sleepMin: number } => typeof d.sleepMin === 'number',
  );
  if (nights.length === 0) return null;
  const last = nights[nights.length - 1];

  const baselineNights = viewOf(view.person.code, 'whole')
    .person.daily.map((d) => d.sleepMin)
    .filter((v): v is number => typeof v === 'number');
  if (baselineNights.length < MIN_BASELINE_NIGHTS) return null;

  const base = median(baselineNights);
  const diff = last.sleepMin - base;
  if (diff > TRIGGER_DIFF) return null;

  return {
    date: last.date,
    sleepMin: Math.round(last.sleepMin),
    baselineMin: Math.round(base),
    diffMin: Math.round(diff),
    text:
      `最近一晚（${last.date}）睡眠 ${Math.round(last.sleepMin)} 分钟，` +
      `比你这个周期自己的中位数 ${Math.round(base)} 分钟少 ${Math.round(-diff)} 分钟。` +
      '今天建议降低强度、保证休息。',
  };
}
