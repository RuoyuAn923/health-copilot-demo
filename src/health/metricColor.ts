/**
 * 指标配色：趋势图用指标本身的颜色（心率红、睡眠靛蓝、血氧蓝、步数青绿、心率变异性紫），
 * 而不是维度的状态色——状态色只用在徽标与分数上，两者不混。
 */
import { CARD_SPECS } from './meta';

const COLOR_OF_FIELD: Record<string, string> = Object.fromEntries(
  CARD_SPECS.map((s) => [s.field, s.color]),
);

/** 该指标的颜色；没有登记的指标退回传入的兜底色。 */
export function metricColor(field: string | undefined | null, fallback: string): string {
  if (!field) return fallback;
  return COLOR_OF_FIELD[field] ?? fallback;
}
