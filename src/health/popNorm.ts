/**
 * 公开人群常模库 + 与本人数据的对照判定。
 *
 * ══ 这一版为什么不再是「7 位受试者互比」══
 *   上一版把本人的位次/中位数跟同批次另外 6 位比，参照人群只有 7 个人，
 *   样本窄、也没有任何公开依据；这一版改成对照**公开人群常模**：
 *   每一项参考区间都来自公开指南或已发表研究，来源清单保留在本文件里可回溯，
 *   但报告页面不展示区间表与出处，只给一段话结论，口径写在报告说明末尾。
 *
 * ⚠️ 口径纪律：
 *   1. 只用**公开**参考区间，不引用任何未公开的内部数据；
 *   2. 参考人群是公开人群（成人总体或按年龄段），不是本批另外几个人；
 *   3. 年龄只来自**登记过的出生日期**（见 subjectProfile.ts），没登记就不猜，
 *      此时用成人总体常模，并在结论里写明对照的是哪个参考人群；
 *   4. 常模是「人群参考」，不是诊断线；超出区间只写事实与方向，不写病名。
 *
 * ══ 判定的三档语义 ══
 *   better = 优于常模（方向明确更好）
 *   ok     = 在常模范围内
 *   low    = 低于常模下限（需要留意）
 *   over   = 高于常模上限（需要留意）
 *   note   = 超出常模但方向中性（只作提示，例如睡得偏长、REM 略高）
 */
import { viewOf } from './model';
import type { PersonView } from './model';
import type { WindowKey } from './window';
import { ageAt, ageBandLabel, ageBandOf, profileOf, type AgeBandKey } from './subjectProfile';

/* ---------- 来源清单 ---------- */

export interface NormSource {
  id: string;
  /** 报告里展示的短名 */
  title: string;
  /** 报告里展示的具体口径 */
  detail: string;
}

/** 公开常模来源：编号与报告末尾的来源清单一一对应。 */
export const NORM_SOURCES: NormSource[] = [
  {
    id: 's1',
    title: '国家卫生健康委《中国公民健康素养——基本知识与技能（2024 年版）》',
    detail: '成年人一般每天需要 7~8 小时睡眠；平静呼吸 16–20 次/分；脉搏 60~100 次/分。',
  },
  {
    id: 's2',
    title: '美国睡眠医学会与睡眠研究学会 2015 年联合共识声明',
    detail: '成年人每晚睡眠应不少于 7 小时，不设上限（未设上限不代表睡得越久越好）。',
  },
  {
    id: 's3',
    title: 'Hirshkowitz 等，2015，Sleep Health（公众睡眠常模）',
    detail: '18–64 岁成人推荐睡眠 7–9 小时；睡眠分期占比 N1 2–5%、N2 44–51%、N3（深睡）13–23%、REM 20–25%。',
  },
  {
    id: 's4',
    title: 'Ohayon 等，2004，Sleep（全生命周期睡眠参数荟萃分析）',
    detail: '深睡占比随年龄显著下降（20 余岁约 20%，80 余岁约 6%）；REM 占比与睡眠效率同样随年龄下降。',
  },
  {
    id: 's5',
    title: 'Ohayon 等，2017，Sleep Health（睡眠质量参数共识）',
    detail: '睡眠效率 ≥85% 为好；入睡后觉醒时间 ≤20 分钟；入睡潜伏期 ≤30 分钟。',
  },
  {
    id: 's6',
    title: 'Gries 与 Brooks，1996，Chest（正常睡眠者的夜间血氧）',
    detail: '350 名睡眠检查正常者：夜间血氧中位约 96.5%，单夜最低值平均约 90%。',
  },
  {
    id: 's7',
    title: 'Paluch 等，2022，Lancet Public Health（15 个队列、47,471 名成人）',
    detail: '日步数的获益平台：60 岁以下约 8,000–10,000 步；60 岁及以上约 6,000–8,000 步。',
  },
  {
    id: 's8',
    title: '世界卫生组织 2020 年身体活动指南；《中国人群身体活动指南（2021）》',
    detail: '成人每周 150–300 分钟中等强度有氧活动（折算日均约 21 分钟以上）。',
  },
  {
    id: 's9',
    title: 'Nunan、Sandercock 与 Brodie，2010，Pacing and Clinical Electrophysiology',
    detail: '健康成人短时（5 分钟）SDNN：均值 50 ms、中位 32 ms、范围 32–93 ms。',
  },
  {
    id: 's10',
    title: 'Task Force of ESC/NASPE，1996，Circulation（HRV 测量标准）',
    detail: '24 小时记录的健康成人 SDNN 为 141±39 ms；短时记录与长时记录不可混用。',
  },
];

/** 按编号取来源。 */
export function sourceById(id: string): NormSource | null {
  return NORM_SOURCES.find((s) => s.id === id) ?? null;
}

/** 来源编号 → 展示序号（按 NORM_SOURCES 顺序）。 */
export function sourceIndex(id: string): number {
  return NORM_SOURCES.findIndex((s) => s.id === id) + 1;
}

/* ---------- 判定口径 ---------- */

export type NormVerdict = 'better' | 'ok' | 'low' | 'over' | 'note';

const VERDICT_LABEL: Record<NormVerdict, string> = {
  better: '优于常模',
  ok: '在常模范围内',
  low: '低于常模下限',
  over: '高于常模上限',
  note: '高于常模上限',
};

/** 需要留意的判定。 */
function isConcern(v: NormVerdict): boolean {
  return v === 'low' || v === 'over';
}

interface Bound {
  /** 展示用的区间文本 */
  label: string;
  lo: number;
  hi: number;
  /** 低于下限时怎么判 */
  loVerdict: NormVerdict;
  /** 高于上限时怎么判 */
  hiVerdict: NormVerdict;
  /** 边界容差：差得比它还小就按「在范围内」算，避免 0.4 bpm 这种噪声 */
  tolerance: number;
  /** 归一化用的区间宽度（用于排序「最严重的」） */
  width: number;
}

interface NormCtx {
  age: number | null;
  band: AgeBandKey | null;
  /** 是否登记过出生日期 */
  ageKnown: boolean;
}

interface RowSpec {
  key: string;
  label: string;
  unit: string;
  digits: number;
  /** 取本人值 */
  get: (v: PersonView) => number | null;
  /** 参考区间（可按年龄段切换） */
  range: (ctx: NormCtx) => Bound;
  sourceIds: string[];
  /** 该指标是否随年龄明显变化 */
  ageSensitive: boolean;
  /** 表格顺序 */
  order: number;
}

/** 从视图里读一行指标的聚合值。 */
function rowValue(view: PersonView, field: string): number | null {
  for (const dim of view.person.dims) {
    const row = dim.rows.find((r) => r.field === field);
    if (row && typeof row.value === 'number' && Number.isFinite(row.value)) return row.value;
  }
  return null;
}

/** 占比型指标：分段时长 ÷ 睡眠时长。 */
function pctOf(partField: string): (v: PersonView) => number | null {
  return (v) => {
    const part = rowValue(v, partField);
    const total = rowValue(v, 'sleepMin');
    if (part == null || total == null || !(total > 0)) return null;
    return (part / total) * 100;
  };
}

/** 心率变异性：不同导出的字段名不同，但都是短时 SDNN 口径。 */
function sdnnValue(v: PersonView): number | null {
  return rowValue(v, 'sdnn') ?? rowValue(v, 'hrvMs');
}

const MIN = -Infinity;
const MAX = Infinity;

const ROWS: RowSpec[] = [
  {
    key: 'sleepMin',
    label: '睡眠时长',
    unit: '分钟',
    digits: 0,
    get: (v) => rowValue(v, 'sleepMin'),
    range: () => ({
      label: '420–540 分钟',
      lo: 420,
      hi: 540,
      loVerdict: 'low',
      hiVerdict: 'note',
      tolerance: 10,
      width: 120,
    }),
    sourceIds: ['s1', 's2', 's3'],
    ageSensitive: false,
    order: 1,
  },
  {
    key: 'deepPct',
    label: '深睡占比',
    unit: '%',
    digits: 1,
    get: pctOf('deepMin'),
    range: () => ({
      label: '13–23 %',
      lo: 13,
      hi: 23,
      loVerdict: 'low',
      hiVerdict: 'better',
      tolerance: 0.5,
      width: 10,
    }),
    sourceIds: ['s3', 's4'],
    ageSensitive: true,
    order: 2,
  },
  {
    key: 'remPct',
    label: 'REM 占比',
    unit: '%',
    digits: 1,
    get: pctOf('remMin'),
    range: () => ({
      label: '20–25 %',
      lo: 20,
      hi: 25,
      loVerdict: 'low',
      hiVerdict: 'note',
      tolerance: 0.5,
      width: 5,
    }),
    sourceIds: ['s3', 's4'],
    ageSensitive: true,
    order: 3,
  },
  {
    key: 'awakeMin',
    label: '睡眠中清醒',
    unit: '分钟',
    digits: 1,
    get: (v) => rowValue(v, 'awakeMin'),
    range: () => ({
      label: '≤ 20 分钟',
      lo: MIN,
      hi: 20,
      loVerdict: 'note',
      hiVerdict: 'over',
      tolerance: 2,
      width: 20,
    }),
    sourceIds: ['s5'],
    ageSensitive: true,
    order: 4,
  },
  {
    key: 'spo2Avg',
    label: '平均血氧',
    unit: '%',
    digits: 1,
    get: (v) => rowValue(v, 'spo2Avg'),
    range: () => ({
      label: '≥ 95 %',
      lo: 95,
      hi: MAX,
      loVerdict: 'low',
      hiVerdict: 'note',
      tolerance: 0.3,
      width: 5,
    }),
    sourceIds: ['s6'],
    ageSensitive: false,
    order: 5,
  },
  {
    key: 'spo2Min',
    label: '最低血氧',
    unit: '%',
    digits: 1,
    get: (v) => rowValue(v, 'spo2Min'),
    range: () => ({
      label: '≥ 90 %',
      lo: 90,
      hi: MAX,
      loVerdict: 'low',
      hiVerdict: 'note',
      tolerance: 0.5,
      width: 10,
    }),
    sourceIds: ['s6'],
    ageSensitive: false,
    order: 6,
  },
  {
    key: 'rhr',
    label: '静息心率',
    unit: '次/分',
    digits: 1,
    get: (v) => rowValue(v, 'rhr'),
    range: () => ({
      label: '60–100 次/分',
      lo: 60,
      hi: 100,
      loVerdict: 'low',
      hiVerdict: 'over',
      tolerance: 2,
      width: 40,
    }),
    sourceIds: ['s1'],
    ageSensitive: false,
    order: 7,
  },
  {
    key: 'respRate',
    label: '呼吸率',
    unit: '次/分',
    digits: 1,
    get: (v) => rowValue(v, 'respRate'),
    range: () => ({
      label: '12–20 次/分',
      lo: 12,
      hi: 20,
      loVerdict: 'low',
      hiVerdict: 'over',
      tolerance: 0.5,
      width: 8,
    }),
    sourceIds: ['s1'],
    ageSensitive: false,
    order: 8,
  },
  {
    key: 'steps',
    label: '日步数',
    unit: '步',
    digits: 0,
    get: (v) => rowValue(v, 'steps'),
    range: (ctx) => {
      if (ctx.band === 'a60') {
        return {
          label: '6,000–8,000 步',
          lo: 6000,
          hi: 8000,
          loVerdict: 'low',
          hiVerdict: 'better',
          tolerance: 300,
          width: 2000,
        };
      }
      if (ctx.ageKnown) {
        return {
          label: '8,000–10,000 步',
          lo: 8000,
          hi: 10000,
          loVerdict: 'low',
          hiVerdict: 'better',
          tolerance: 300,
          width: 2000,
        };
      }
      // 未登记年龄：只用成人总体的获益区间
      return {
        label: '6,000–10,000 步',
        lo: 6000,
        hi: 10000,
        loVerdict: 'low',
        hiVerdict: 'better',
        tolerance: 300,
        width: 4000,
      };
    },
    sourceIds: ['s7'],
    ageSensitive: true,
    order: 9,
  },
  {
    key: 'exerciseMin',
    label: '日均锻炼时长',
    unit: '分钟',
    digits: 0,
    get: (v) => rowValue(v, 'exerciseMin'),
    range: () => ({
      label: '≥ 21 分钟/天',
      lo: 21,
      hi: MAX,
      loVerdict: 'low',
      hiVerdict: 'note',
      tolerance: 1.5,
      width: 15,
    }),
    sourceIds: ['s8'],
    ageSensitive: false,
    order: 10,
  },
  {
    key: 'sdnn',
    label: '心率变异性（短时 SDNN）',
    unit: 'ms',
    digits: 1,
    get: sdnnValue,
    range: () => ({
      label: '32–93 ms',
      lo: 32,
      hi: 93,
      loVerdict: 'low',
      hiVerdict: 'better',
      tolerance: 2,
      width: 61,
    }),
    sourceIds: ['s9', 's10'],
    ageSensitive: true,
    order: 11,
  },
];

/* ---------- 判定 ---------- */

export interface NormRowResult {
  key: string;
  label: string;
  unit: string;
  digits: number;
  /** 本人值（无数据为 null） */
  value: number | null;
  /** 参考区间展示文本 */
  rangeLabel: string;
  verdict: NormVerdict;
  /** 判定展示文本 */
  verdictLabel: string;
  /** 距区间边界的差：低于下限为负，高于上限为正；在范围内为 null */
  gap: number | null;
  /** 相对区间宽度的偏离程度，用于排序 */
  severity: number;
  sourceIds: string[];
  ageSensitive: boolean;
}

function judge(value: number, b: Bound): { verdict: NormVerdict; gap: number | null; severity: number } {
  if (value < b.lo - b.tolerance) {
    const gap = value - b.lo;
    return { verdict: b.loVerdict, gap, severity: Math.abs(gap) / b.width };
  }
  if (Number.isFinite(b.hi) && value > b.hi + b.tolerance) {
    const gap = value - b.hi;
    return { verdict: b.hiVerdict, gap, severity: Math.abs(gap) / b.width };
  }
  return { verdict: 'ok', gap: null, severity: 0 };
}

/* ---------- 对照结果 ---------- */

export interface NormComparison {
  code: string;
  windowKey: WindowKey;
  /** 统计期末年龄（未登记为 null） */
  age: number | null;
  /** 年龄档（未登记为 null） */
  band: AgeBandKey | null;
  /** 参考人群的一句话说明 */
  refLabel: string;
  rows: NormRowResult[];
  compared: number;
  okCount: number;
  concernCount: number;
  betterCount: number;
}

export function buildNormComparison(code: string, windowKey: WindowKey): NormComparison {
  const view = viewOf(code, windowKey);
  const profile = profileOf(code);
  const age = ageAt(code, view.person.period.end);
  const band = ageBandOf(age);
  const ctx: NormCtx = { age, band, ageKnown: profile.birthDate != null };

  const rows: NormRowResult[] = [];
  for (const spec of [...ROWS].sort((a, b) => a.order - b.order)) {
    const value = spec.get(view);
    const bound = spec.range(ctx);
    if (value == null) {
      rows.push({
        key: spec.key,
        label: spec.label,
        unit: spec.unit,
        digits: spec.digits,
        value: null,
        rangeLabel: bound.label,
        verdict: 'ok',
        verdictLabel: '本窗口无数据',
        gap: null,
        severity: 0,
        sourceIds: spec.sourceIds,
        ageSensitive: spec.ageSensitive,
      });
      continue;
    }
    const { verdict, gap, severity } = judge(value, bound);
    rows.push({
      key: spec.key,
      label: spec.label,
      unit: spec.unit,
      digits: spec.digits,
      value,
      rangeLabel: bound.label,
      verdict,
      verdictLabel: VERDICT_LABEL[verdict],
      gap,
      severity,
      sourceIds: spec.sourceIds,
      ageSensitive: spec.ageSensitive,
    });
  }

  const judged = rows.filter((r) => r.value != null);
  const refLabel = ctx.ageKnown
    ? `同龄常模（${ageBandLabel(band)}）`
    : '成人总体常模';

  return {
    code,
    windowKey,
    age,
    band,
    refLabel,
    rows,
    compared: judged.length,
    okCount: judged.filter((r) => r.verdict === 'ok').length,
    concernCount: judged.filter((r) => isConcern(r.verdict)).length,
    betterCount: judged.filter((r) => r.verdict === 'better').length,
  };
}

/* ---------- 建议 ---------- */

export interface NormAdvice {
  /** 一段话总结：相比同龄人的建议 */
  paragraph: string;
}

/** 数值文本（千分位 + 固定小数位）。 */
function numTxt(v: number, digits: number): string {
  return v.toLocaleString('zh-CN', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** 一项的偏离描述：只说方向与差多少，不复述参考区间本身。 */
function gapPhrase(r: NormRowResult): string {
  const gap = r.gap ?? 0;
  const txt = `${numTxt(Math.abs(gap), r.digits)} ${r.unit}`;
  return gap < 0 ? `低于参考下限 ${txt}` : `高于参考上限 ${txt}`;
}

/** 每个指标对应的可执行动作。 */
function actionFor(row: NormRowResult): string {
  const gap = row.gap ?? 0;
  const abs = Math.abs(gap);
  switch (row.key) {
    case 'sleepMin':
      return `固定起床时间，把就寝时间逐步提前，把每晚睡眠时长补上来（当前约 ${((row.value ?? 0) / 60).toFixed(1)} 小时）`;
    case 'deepPct':
      return '把入睡时间往前挪一点，先把深睡占比提上来';
    case 'remPct':
      return '保证每晚睡满 6 小时以上，REM 主要集中在后半夜，睡够才拿得到';
    case 'awakeMin':
      return '排查睡眠环境（噪音、光线、睡前刺激），把夜间觉醒时间压下来';
    case 'spo2Avg':
    case 'spo2Min':
      return '留意夜间血氧是否持续偏低，必要时带设备复测一次';
    case 'rhr':
      return gap < 0
        ? '静息心率低于成人常见区间下限，长期规律训练人群常见；若近期伴随乏力，再留意恢复是否充足'
        : '静息心率高于成人常见区间上限，先排查发热、紧张与咖啡因摄入';
    case 'respRate':
      return '留意是否有呼吸不适，必要时做一次肺功能检查';
    case 'steps':
      return `每天补上这 ${Math.round(abs).toLocaleString('zh-CN')} 步，就能进入公开健康队列推荐的日活动量`;
    case 'exerciseMin':
      return `每周补 ${Math.ceil(abs * 7)} 分钟中等强度活动（每周至少 150 分钟）`;
    case 'sdnn':
      return '固定作息与恢复节奏，先看 7 天里的趋势是否稳定';
    default:
      return '先把这一项调到常见水平，再复测看变化';
  }
}

/**
 * 生成「相比同龄人」建议：**一段话**总结。
 *
 * 结论只来自 buildNormComparison 的判定：
 *   - 需要留意的（low / over）按偏离程度排序，全部写出来，保证与首句计数一致；
 *   - 优于常模的（better）与方向中性的（note）也全部写出来；
 *   - 末尾给一条可执行动作。
 * 正文只写方向与差多少，不列参考区间与出处，避免这一节变成一张对照表。
 */
export function buildNormAdvice(cmp: NormComparison): NormAdvice {
  const judged = cmp.rows.filter((r) => r.value != null);
  const strengths = judged.filter((r) => r.verdict === 'better');
  const concerns = judged
    .filter((r) => isConcern(r.verdict))
    .sort((a, b) => b.severity - a.severity);
  const notes = judged.filter((r) => r.verdict === 'note');

  const item = (r: NormRowResult): string => {
    const val = `${numTxt(r.value ?? 0, r.digits)} ${r.unit}`;
    // 单位是符号或字母（%、ms）时留一个空格；「分钟」「步」是词，紧贴着更自然
    const sep = /[A-Za-z%]$/.test(r.unit) ? ' ' : '';
    return `${r.label} ${val}${sep}${gapPhrase(r)}`;
  };

  // 首句点名落在常模范围内的指标，读者不用去猜是哪几项
  const okNames = judged
    .filter((r) => r.verdict === 'ok')
    .map((r) => r.label)
    .join('、');

  let head = `对照${cmp.refLabel}，纳入对比的 ${cmp.compared} 项指标里 ${cmp.okCount} 项在常模范围内`;
  if (cmp.okCount > 0) head += `（${okNames}）`;
  if (cmp.concernCount > 0) head += `，${cmp.concernCount} 项需要留意`;
  if (cmp.betterCount > 0) head += `，${cmp.betterCount} 项优于常模`;
  if (notes.length > 0) head += `，${notes.length} 项高于参考上限`;

  const sentences: string[] = [head + '。'];
  if (concerns.length > 0) sentences.push(concerns.map(item).join('；') + '。');
  if (strengths.length > 0) sentences.push(strengths.map(item).join('；') + '，方向更好。');
  if (notes.length > 0) sentences.push(notes.map(item).join('；') + '，只作提示。');

  if (concerns.length > 0) {
    let action = `建议：${actionFor(concerns[0])}`;
    if (strengths.length > 0) action += `；同时保持${strengths[0].label}的现有水平`;
    sentences.push(action + '。');
  } else {
    sentences.push('建议：保持当前作息与活动节奏，按周期复测看趋势。');
  }

  return { paragraph: sentences.join('') };
}
