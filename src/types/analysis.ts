/**
 * 固化的模型分析（7 位受试者 × 整周期/近 14 天/近 7 天，共 21 份）。
 *
 * 这份分析在站点侧生成并固化，demo 直接读取：打开就有结论，不依赖任何模型接口。
 */

/** 分析的统计窗口。 */
export type AnalysisWindowKey = 'whole' | 'd14' | 'd7';

/** 分析给出的总体状态，与分数档位一致。 */
export type AnalysisStatus = 'ok' | 'notice' | 'attention';

export interface AnalysisDim {
  key: string;
  title: string;
  status: string;
  /** 模型给的维度分（0–100）；不判定时为 null */
  score: number | null;
  reason: string;
  evidence: string[];
  /** 该维度的原始权重（0–1） */
  weight: number | null;
  /** 本次是否计入总分 */
  counted: boolean;
}

export interface AnalysisAdvice {
  title: string;
  text: string;
  basis: string;
}

export interface AnalysisWindow {
  key: AnalysisWindowKey;
  label: string;
  status: AnalysisStatus;
  /** 模型维度分按本次权重加权后的总分；不给总分时为 null */
  score: number | null;
  /** 总分怎么算出来的 */
  scoreReason: string;
  /** 该窗口的统计区间 */
  period: { start: string; end: string } | null;
  /** 计入总分的维度数 / 可判定维度数 */
  countedDims: number;
  dimCount: number;
  /** 有数据的维度原始权重合计（百分比） */
  coveragePct: number;
  summary: string;
  highlights: string[];
  concerns: string[];
  trend: string;
  dims: AnalysisDim[];
  advice: AnalysisAdvice[];
  model: string;
  createdAt: string;
}

/** 一位受试者的三个窗口，按整周期 → 近 14 天 → 近 7 天排序。 */
export type SubjectAnalyses = AnalysisWindow[];
