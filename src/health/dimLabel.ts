/**
 * 维度状态文案：没有通用参考区间的维度（心率变异性 / 体温 / 压力）不写「在常见区间」。
 *
 * 这些维度只按个人周期内趋势判定，状态为 ok 时含义是「本周期没有不利变化」，
 * 而不是「落在某个常见区间里」——后者会让人误以为存在参考人群区间。
 */
import { DIM_STATUS_LABEL } from '../../src/components/ReportVisuals';
import type { WatchDimStatus } from '../../src/types/watchReport';
import { KNOWN_RANGES } from './indicatorScore';

export function dimStatusLabel(status: WatchDimStatus, fields: string[]): string {
  if (status === 'missing') return '无数据';
  if (status === 'ok' && fields.length > 0 && !fields.some((f) => KNOWN_RANGES[f])) {
    return '无不利变化';
  }
  return DIM_STATUS_LABEL[status];
}

/**
 * 维度不给分时的说明。状态为「未接入」时一律只写「无数据」：
 * 这份导出里根本没有这项指标的数据（不是有数据但没判定）。
 */
export function dimSkipText(status: WatchDimStatus, fallback?: string | null): string {
  if (status === 'missing') return '无数据';
  return fallback ?? '本周期不计分';
}
