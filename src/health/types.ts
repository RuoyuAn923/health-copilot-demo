/** 本页自有的数据类型。A–D 与已发布版本同构；E–G 增加了平台专有指标、来源与长期序列。 */
import type {
  WatchDailyPoint,
  WatchDimStatus,
  WatchGrade,
  WatchPersonReport,
} from '../../src/types/watchReport';

export type { WatchDailyPoint, WatchDimStatus, WatchGrade, WatchPersonReport };

export interface FieldSourceInfo {
  label: string;
  file: string;
  note?: string;
}

export interface UnusedExport {
  label: string;
  file: string;
  why: string;
}

export interface ExtraMetric {
  label: string;
  value?: number | null;
  unit?: string;
  days?: number;
  note?: string;
  source?: string;
}

export interface Span {
  start: string;
  end: string;
  days: number;
}

/** 逐日点：date 之外都是「指标字段 → 数值或 null」。 */
export interface DailyPoint {
  date: string;
  [field: string]: number | string | null;
}

export interface PersonRecord extends Omit<WatchPersonReport, 'daily'> {
  daily: DailyPoint[];
  /** 导出全跨度（报告周期只是其中一段时才有） */
  span: Span | null;
  /** 全跨度的逐日序列，仅用于长期趋势 */
  longDaily: DailyPoint[];
  /** 平台专有指标：只作说明与纵向比较，不参与任何评分 */
  extras: ExtraMetric[];
  sources: Record<string, FieldSourceInfo>;
  unused: UnusedExport[];
}
