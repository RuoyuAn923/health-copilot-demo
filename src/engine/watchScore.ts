/**
 * 周期报告的可解释评分：总分 → 维度得分 → 扣分因子，层层可拆。
 *
 * 口径声明（写在页面与导出文件里）：
 * - 分数只作个人周期内的趋势参考，不作诊断依据，也不与他人横向比较。
 * - 只有「可判定」的维度参与计算；不判定 / 数据不足 / 未接入的维度一律不参与，
 *   既不加分也不扣分，避免「数据差的人分数低」。
 * - 数据质量问题（异常值、口径缺口）不扣健康分，单独列在「口径与数据质量」里。
 */
import type { WatchDimStatus, WatchPersonReport } from '../types/watchReport';

/** 维度权重（公开写死在页面上，便于核对）。合计 1.0。 */
export const DIM_WEIGHTS: Record<string, number> = {
  cardio: 0.24,
  sleep: 0.2,
  activity: 0.16,
  hrv: 0.14,
  spo2: 0.1,
  respiration: 0.08,
  stress: 0.05,
  temp: 0.03,
};

/** 维度状态扣分：只看「相对常见区间 / 个人趋势」的偏离档位。 */
const STATUS_PENALTY: Record<string, number> = {
  ok: 0,
  notice: 10,
  attention: 22,
};

/** 趋势变化达到该幅度才计入清单（百分比）。 */
export const TREND_THRESHOLD_PCT = 10;
/** 单条趋势因子扣分。 */
const TREND_PENALTY = 8;
/** 单个维度内趋势扣分封顶，避免某一条曲线把整个维度压垮。 */
const TREND_PENALTY_CAP = 24;
/** 参与维度权重不足该比例时不给总分。 */
const MIN_WEIGHT_FOR_TOTAL = 0.4;

/**
 * 指标变化方向的好坏判断。
 * - 'up' / 'down'：只有该方向的变化才扣分，反方向视为改善，不列入清单。
 * - 'none'：方向含义需结合场景（如静息心率下降、日均心率、呼吸率），只列为观察项，不扣分。
 */
const FIELD_POLARITY: Record<string, 'up' | 'down' | 'none'> = {
  rhr: 'none',
  hrAvg: 'none',
  hrMin: 'none',
  hrMax: 'none',
  sleepMin: 'down',
  deepMin: 'down',
  remMin: 'down',
  awakeMin: 'up',
  steps: 'down',
  exerciseMin: 'down',
  workoutMin: 'down',
  sdnn: 'down',
  spo2Avg: 'down',
  spo2Min: 'down',
  respRate: 'none',
  wristTempMin: 'none',
  wristTempMax: 'none',
  stressAvg: 'up',
  stressRelaxMin: 'down',
  stressNormalMin: 'down',
};

export interface ScoreFactor {
  key: string;
  dimKey: string;
  dimTitle: string;
  label: string;
  /** status = 维度整体偏离；trend = 明确不利方向的趋势变化；watch = 方向需结合场景的观察项 */
  kind: 'status' | 'trend' | 'watch';
  /** 扣分值（正数表示扣了多少分；观察项为 0） */
  impact: number;
  basis: string;
}

export interface QualityFactor {
  key: string;
  label: string;
  kind: 'anomaly' | 'excluded' | 'note' | 'gap';
  detail: string;
}

export interface DimScore {
  key: string;
  title: string;
  status: WatchDimStatus;
  /** null = 未参与计算 */
  score: number | null;
  weight: number;
  counted: boolean;
  factors: ScoreFactor[];
  /** 未参与计算的原因 */
  skipReason?: string;
}

export interface PersonScore {
  /** null = 本周期不给总分 */
  total: number | null;
  totalReason: string;
  /** 可判定维度的权重覆盖（0–100） */
  coveragePct: number;
  countedDims: number;
  dimCount: number;
  dims: DimScore[];
  /** 汇总扣分因子，按影响从大到小 */
  factors: ScoreFactor[];
  /** 口径与数据质量（不扣分） */
  quality: QualityFactor[];
}

const isCounted = (status: WatchDimStatus): boolean =>
  status === 'ok' || status === 'notice' || status === 'attention';

const skipReasonOf = (status: WatchDimStatus): string => {
  if (status === 'not_judged') return '本维度不判定，不参与计算';
  if (status === 'insufficient') return '有效天数不足，不参与计算';
  if (status === 'missing') return '本次未接入该维度数据';
  return '';
};

export function buildPersonScore(person: WatchPersonReport): PersonScore {
  const dims: DimScore[] = [];
  const factors: ScoreFactor[] = [];
  const quality: QualityFactor[] = [];

  for (const dim of person.dims) {
    const weight = DIM_WEIGHTS[dim.key] ?? 0;
    const counted = isCounted(dim.status);

    if (!counted) {
      dims.push({
        key: dim.key,
        title: dim.title,
        status: dim.status,
        score: null,
        weight,
        counted: false,
        factors: [],
        skipReason: dim.reason ?? skipReasonOf(dim.status),
      });
      quality.push({
        key: `gap-${dim.key}`,
        label: `${dim.title}未参与计算`,
        kind: 'gap',
        detail: dim.reason ?? skipReasonOf(dim.status),
      });
      continue;
    }

    const dimFactors: ScoreFactor[] = [];
    const statusPenalty = STATUS_PENALTY[dim.status] ?? 0;
    if (statusPenalty > 0) {
      // 依据优先取该维度里实际给出判定说明的指标，避免「趋势变化」这类笼统措辞
      const noted = dim.rows.find(
        (r) => r.note && (r.note.includes('低于') || r.note.includes('高于')),
      );
      const basis = noted?.note
        ? `${noted.label}：${noted.note}`
        : dim.status === 'attention'
          ? '该维度有指标低于常见参考区间'
          : '该维度有指标偏离常见参考或出现趋势变化';
      dimFactors.push({
        key: `status-${dim.key}`,
        dimKey: dim.key,
        dimTitle: dim.title,
        label: `${dim.title}整体偏离常见参考`,
        kind: 'status',
        impact: statusPenalty,
        basis,
      });
    }

    let trendPenalty = 0;
    for (const t of dim.trends) {
      if (Math.abs(t.diffPct) < TREND_THRESHOLD_PCT) continue;
      const polarity = FIELD_POLARITY[t.field] ?? 'none';
      const direction = t.diffPct > 0 ? 'up' : 'down';
      const basis = `前半段 ${t.first.toFixed(1)}（${t.firstRange[0]} ~ ${t.firstRange[1]}）→ 后半段 ${t.second.toFixed(1)}（${t.secondRange[0]} ~ ${t.secondRange[1]}）`;
      const label = `${t.label}后半段较前半段${direction === 'up' ? '上升' : '下降'} ${Math.abs(t.diffPct).toFixed(1)}%`;

      // 方向明确不利 → 扣分；方向含义需结合场景 → 只列为观察项
      const unfavorable =
        polarity === 'up' ? direction === 'up' : polarity === 'down' ? direction === 'down' : false;

      if (polarity !== 'none' && !unfavorable) continue; // 反方向视为改善，不列入清单

      if (!unfavorable) {
        dimFactors.push({
          key: `watch-${dim.key}-${t.field}`,
          dimKey: dim.key,
          dimTitle: dim.title,
          label,
          kind: 'watch',
          impact: 0,
          basis: `${basis}；该指标的方向含义需结合场景判断，本报告只作观察，不扣分`,
        });
        continue;
      }

      if (trendPenalty + TREND_PENALTY > TREND_PENALTY_CAP) continue;
      trendPenalty += TREND_PENALTY;
      dimFactors.push({
        key: `trend-${dim.key}-${t.field}`,
        dimKey: dim.key,
        dimTitle: dim.title,
        label,
        kind: 'trend',
        impact: TREND_PENALTY,
        basis,
      });
    }

    const raw = 100 - statusPenalty - trendPenalty;
    const score = Math.max(0, Math.min(100, Math.round(raw)));

    dims.push({
      key: dim.key,
      title: dim.title,
      status: dim.status,
      score,
      weight,
      counted: true,
      factors: dimFactors,
    });
    factors.push(...dimFactors);
  }

  factors.sort((a, b) => b.impact - a.impact);

  for (const a of person.anomalies) {
    quality.push({
      key: `anom-${a.field}`,
      label: `${a.label} · ${a.count} 次`,
      kind: 'anomaly',
      detail: `${a.issue}（${a.firstDate} ~ ${a.lastDate}）`,
    });
  }
  for (const e of person.excluded) {
    quality.push({
      key: `excl-${e.field}`,
      label: `未采用 · ${e.field}`,
      kind: 'excluded',
      detail: e.reason,
    });
  }
  for (const n of person.notes) {
    quality.push({ key: `note-${n}`, label: '口径说明', kind: 'note', detail: n });
  }

  const countedWeight = dims.filter((d) => d.counted).reduce((s, d) => s + d.weight, 0);
  const coveragePct = Math.round(countedWeight * 100);
  const countedDims = dims.filter((d) => d.counted).length;

  let total: number | null = null;
  let totalReason: string;
  if (person.grade === 'insufficient') {
    totalReason = '本周期可判定维度有限，不给总分，只给维度覆盖度';
  } else if (countedWeight < MIN_WEIGHT_FOR_TOTAL) {
    totalReason = `可判定维度权重仅 ${coveragePct}%，不足 ${Math.round(MIN_WEIGHT_FOR_TOTAL * 100)}%，不给总分`;
  } else {
    const weighted = dims
      .filter((d) => d.counted && d.score != null)
      .reduce((s, d) => s + (d.score as number) * d.weight, 0);
    total = Math.round(weighted / countedWeight);
    totalReason = `由 ${countedDims} 个可判定维度按权重加权得到，覆盖 ${coveragePct}%`;
  }

  return {
    total,
    totalReason,
    coveragePct,
    countedDims,
    dimCount: dims.length,
    dims,
    factors,
    quality,
  };
}

/** 个人周期参考带：P25–P75 + 中位数。仅作个人周期内参考，不是临床参考区间。 */
export interface PersonalBand {
  median: number;
  p25: number;
  p75: number;
  n: number;
}

export function personalBand(values: number[]): PersonalBand | null {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (v.length < 5) return null;
  const q = (p: number): number => {
    const pos = (v.length - 1) * p;
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    if (lo === hi) return v[lo];
    return v[lo] + (v[hi] - v[lo]) * (pos - lo);
  };
  return { median: q(0.5), p25: q(0.25), p75: q(0.75), n: v.length };
}
