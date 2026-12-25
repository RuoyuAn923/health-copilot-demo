import { WATCH_PERSON_REPORTS } from './watchReports';
import type { WatchGrade } from '../types/watchReport';

/** 车端演示的视角代号：车端行程数据只属于这位演示乘员 */
export const DRIVER_CODE = 'DRIVER';

/** 全局视角清单项 */
export interface SubjectSummary {
  code: string;
  label: string;
  periodStart: string;
  periodEnd: string;
  formatLabel: string;
  grade: WatchGrade | 'demo';
  headline: string;
  /** 是否有车端行程数据（四个受试者均无，只有主驾演示有） */
  hasCarData: boolean;
  isDemo: boolean;
}

/** 七位真实受试者（数据来自脱敏后的穿戴周期报告） */
export const SUBJECTS: SubjectSummary[] = WATCH_PERSON_REPORTS.map((p) => ({
  code: p.code,
  label: p.label,
  periodStart: p.period.start,
  periodEnd: p.period.end,
  formatLabel: p.formatLabel,
  grade: p.grade,
  headline: p.copy.headline,
  hasCarData: false,
  isDemo: false,
}));

const DRIVER_PERSPECTIVE: SubjectSummary = {
  code: DRIVER_CODE,
  label: '车端演示 · 演示乘员',
  periodStart: '',
  periodEnd: '',
  formatLabel: '车端行程数据',
  grade: 'demo',
  headline: '车端能力演示数据',
  hasCarData: true,
  isDemo: true,
};

/** 顶栏可切换的全部视角：七位受试者 + 车端演示 */
export const PERSPECTIVES: SubjectSummary[] = [...SUBJECTS, DRIVER_PERSPECTIVE];

export function getSubject(code: string): SubjectSummary {
  return PERSPECTIVES.find((s) => s.code === code) ?? SUBJECTS[0];
}

/**
 * 视角标签（去掉演示措辞）。
 *
 * 真实模式下不该出现「演示」这类内部措辞，但**入口必须还在** ——
 * 视角切换是功能，不是文字标注。
 *
 * ⚠️ 七位受试者各自就是自己的「主驾」（本人档案），
 * 「主驾」这个词已经归他们所有 —— 演示那一项只能叫「车端演示」。
 */
export function perspectiveLabel(s: SubjectSummary, review: boolean): string {
  if (review) return s.label;
  return s.isDemo ? '车端演示' : s.label;
}

/** 是否为真实受试者（false = 车端演示） */
export function isRealSubject(code: string): boolean {
  return code !== DRIVER_CODE;
}
