/** 周期健康报告（手表导出数据）的数据结构。与车端行程报告完全独立。 */

export type WatchDimStatus =
  'ok' | 'attention' | 'notice' | 'not_judged' | 'insufficient' | 'missing';

export type WatchGrade = 'ok' | 'notice' | 'attention' | 'insufficient';

export interface WatchDimRow {
  field: string;
  label: string;
  value: number | null;
  days?: number;
  min?: number;
  max?: number;
  note?: string;
}

export interface WatchTrend {
  field: string;
  label: string;
  first: number;
  second: number;
  diffPct: number;
  direction: 'up' | 'down' | 'flat';
  firstRange: [string, string];
  secondRange: [string, string];
}

export interface WatchDim {
  key: string;
  title: string;
  status: WatchDimStatus;
  reason?: string;
  rows: WatchDimRow[];
  trends: WatchTrend[];
}

export interface WatchAnomaly {
  field: string;
  label: string;
  count: number;
  issue: string;
  firstDate: string;
  lastDate: string;
  valueRange?: [number, number] | null;
}

export interface WatchAdvice {
  title: string;
  text: string;
  basis: string;
  actionLabel: string;
}

export interface WatchDailyPoint {
  date: string;
  rhr: number | null;
  hrAvg: number | null;
  steps: number | null;
  sleepMin: number | null;
  spo2Avg: number | null;
  spo2Min: number | null;
  respRate: number | null;
  sdnn: number | null;
  exerciseMin: number | null;
  /**
   * 其余逐日字段（深睡、REM、在床时长、压力、平台专有指标……）。
   *
   * 不同平台的导出字段差异很大（7 位受试者从 5 种到 41 种不等），
   * 这里用索引签名兜住，页面按需取用 —— 没取到的字段就不参与任何结论。
   */
  [field: string]: number | string | null;
}

/** 平台专有指标：只作说明与纵向比较，不参与任何评分。 */
export interface WatchExtra {
  label: string;
  value?: number | null;
  unit?: string;
  days?: number;
  note?: string;
  source?: string;
}

export interface WatchPersonReport {
  code: string;
  label: string;
  formatLabel: string;
  grade: WatchGrade;
  period: { start: string; end: string; days: number; validDays: number };
  dims: WatchDim[];
  anomalies: WatchAnomaly[];
  excluded: { field: string; reason: string }[];
  notes: string[];
  daily: WatchDailyPoint[];
  copy: {
    headline: string;
    summary: string[];
    advice: WatchAdvice[];
    boundary: string[];
    sourceNote: string;
  };
  /** 平台专有指标：只作说明与纵向比较，不参与任何评分 */
  extras?: WatchExtra[];
}
