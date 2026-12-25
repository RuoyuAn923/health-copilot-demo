/**
 * 指标明细分（0–100）：把维度分拆到每一项指标，解释「这个维度为什么是这个分」。
 *
 * 口径声明（同时写在页面上）：
 * 1. 只用数据说明里已经声明的常见区间，共 5 项（静息心率 / 睡眠时长 / 平均血氧 / 日步数 / 呼吸率）；
 *    其余指标没有通用区间，区间项一律不扣分，只做个人纵向比较，绝不自造参考区间。
 * 2. 区间项：在区间内不扣分；区间外按所属维度的状态档位扣分——维度为「提示」扣 10 分，
 *    维度为「关注」扣 22 分，与维度状态扣分完全一致（指标分只用于解释维度分，不能与维度分打架）。
 *    维度状态不是提示 / 关注时，退回按偏离幅度分档：偏离 ≤ 区间宽度 25% 扣 10 分，超过扣 22 分。
 * 3. 趋势项：后半段较前半段变化 ≥10% 且方向不利，扣 8 分（与维度分的阈值、分值一致）；
 *    方向含义需结合场景的只作观察不扣分；反方向视为改善不扣分；未达 10% 不计。
 *    个人基线是整周期全部有效天的均值（指标行数值），与「前半段 → 后半段」的变化不是一回事。
 * 4. 指标分 = 100 − 区间项 − 趋势项，限制在 0–100。
 * 5. 所属维度不判定 / 数据不足 / 未接入时，该维度下所有指标一律「不判定」，不给分。
 * 6. 指标分只用于解释维度分，不重复计入总分；总分仍由维度分按权重加权得到。
 */
import type { WatchPersonReport } from '../../src/types/watchReport';
import type { PersonScore } from '../../src/engine/watchScore';

/** 数据说明中已声明的常见区间：只收录数据文件里明确写出的 5 项。 */
export const KNOWN_RANGES: Record<string, { lo: number; hi: number; source: string }> = {
  rhr: { lo: 60, hi: 100, source: '成人静息心率常见区间（60–100 bpm）' },
  sleepMin: { lo: 420, hi: 540, source: '成人每晚常见建议区间 7–9 小时（420–540 分钟）' },
  spo2Avg: { lo: 95, hi: 100, source: '夜间平均血氧常见区间（95–100 %）' },
  steps: { lo: 6000, hi: 10000, source: '常见日活动量参考（6,000–10,000 步）' },
  respRate: { lo: 12, hi: 20, source: '成人静息呼吸率常见区间（12–20 次/分）' },
};

/** 区间项的单位：偏离量要带单位，读者才知道差了多少。 */
const RANGE_UNIT: Record<string, string> = {
  rhr: 'bpm',
  sleepMin: '分钟',
  spo2Avg: '%',
  steps: '步',
  respRate: '次/分',
};

/**
 * 指标变化方向的好坏判断，与 engine/watchScore.ts 的 FIELD_POLARITY 保持一致。
 * 'up' / 'down'：只有该方向的变化才扣分；'none'：方向含义需结合场景，只作观察。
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

export const RANGE_PENALTY_MILD = 10;
export const RANGE_PENALTY_STRONG = 22;
export const RANGE_STRONG_RATIO = 0.25;
export const TREND_THRESHOLD_PCT = 10;
export const TREND_PENALTY = 8;

export type RangeVerdict = 'in' | 'below' | 'above' | 'none';
export type TrendVerdict = 'penalty' | 'watch' | 'improve' | 'small';

export interface RangePart {
  lo: number;
  hi: number;
  source: string;
  verdict: RangeVerdict;
  penalty: number;
  deviation: number;
  /** 偏离量占区间宽度的比例 */
  ratio: number;
}

export interface TrendPart {
  first: number;
  second: number;
  diffPct: number;
  direction: 'up' | 'down' | 'flat';
  verdict: TrendVerdict;
  penalty: number;
  firstRange: [string, string];
  secondRange: [string, string];
}

export interface IndicatorScore {
  field: string;
  label: string;
  dimKey: string;
  dimTitle: string;
  value: number | null;
  days?: number;
  min?: number;
  max?: number;
  /** null = 不判定，不给分 */
  score: number | null;
  judged: boolean;
  skipReason?: string;
  range: RangePart | null;
  trend: TrendPart | null;
  /** 逐条依据，页面上原样展示 */
  basis: string[];
}

const fmt = (v: number): string => (Number.isInteger(v) ? String(v) : v.toFixed(1));

/** 趋势判定：与维度分同阈值同分值。页面在「有趋势但没有对应指标行」时也用它。 */
export function judgeTrend(
  field: string,
  diffPct: number,
): { direction: 'up' | 'down' | 'flat'; verdict: TrendVerdict; penalty: number } {
  const abs = Math.abs(diffPct);
  const direction: 'up' | 'down' | 'flat' = diffPct > 0 ? 'up' : diffPct < 0 ? 'down' : 'flat';
  const polarity = FIELD_POLARITY[field] ?? 'none';
  if (abs < TREND_THRESHOLD_PCT || direction === 'flat') {
    return { direction, verdict: 'small', penalty: 0 };
  }
  if (polarity === 'none') return { direction, verdict: 'watch', penalty: 0 };
  const unfavorable = polarity === 'up' ? direction === 'up' : direction === 'down';
  return unfavorable
    ? { direction, verdict: 'penalty', penalty: TREND_PENALTY }
    : { direction, verdict: 'improve', penalty: 0 };
}

export function buildIndicatorScores(
  person: WatchPersonReport,
  score: PersonScore,
): IndicatorScore[] {
  const out: IndicatorScore[] = [];

  for (const dim of person.dims) {
    const dimScore = score.dims.find((d) => d.key === dim.key);
    const counted = !!dimScore?.counted;
    // 「未接入」= 这份导出里根本没有这项指标的数据，措辞直白写，不沿用引擎里的「未接入」
    const skipReason =
      dimScore?.status === 'missing'
        ? '无数据'
        : (dimScore?.skipReason ?? dim.reason);

    for (const row of dim.rows) {
      const base: IndicatorScore = {
        field: row.field,
        label: row.label,
        dimKey: dim.key,
        dimTitle: dim.title,
        value: row.value,
        days: row.days,
        min: row.min,
        max: row.max,
        score: null,
        judged: false,
        range: null,
        trend: null,
        basis: [],
      };

      // 不判定：不给分，也不给区间 / 趋势判定，避免与维度口径打架
      if (!counted || row.value == null) {
        base.skipReason = !counted
          ? (skipReason ?? '本周期不计分')
          : '本周期该指标没有有效数值';
        base.basis = [`${base.skipReason}；该指标本周期不判定、不计分`];
        out.push(base);
        continue;
      }

      // 区间项
      const known = KNOWN_RANGES[row.field];
      if (known) {
        const width = known.hi - known.lo;
        const below = row.value < known.lo ? known.lo - row.value : 0;
        const above = row.value > known.hi ? row.value - known.hi : 0;
        const deviation = below > 0 ? below : above;
        const ratio = width > 0 ? deviation / width : 0;
        const verdict: RangeVerdict = below > 0 ? 'below' : above > 0 ? 'above' : 'in';
        // 档位跟所属维度状态走：维度「关注」扣 22、「提示」扣 10，避免同一件事在两处扣分不一致
        const dimTier =
          dimScore?.status === 'attention'
            ? RANGE_PENALTY_STRONG
            : dimScore?.status === 'notice'
              ? RANGE_PENALTY_MILD
              : null;
        const penalty =
          deviation === 0
            ? 0
            : (dimTier ??
              (ratio > RANGE_STRONG_RATIO ? RANGE_PENALTY_STRONG : RANGE_PENALTY_MILD));
        base.range = {
          lo: known.lo,
          hi: known.hi,
          source: known.source,
          verdict,
          penalty,
          deviation,
          ratio,
        };
        if (verdict === 'in') {
          base.basis.push(`在${known.source}内`);
        } else {
          // 只写偏离了多少，不写「占区间宽度 X%」这种内部归一化口径
          const unit = RANGE_UNIT[row.field] ? ` ${RANGE_UNIT[row.field]}` : '';
          base.basis.push(
            `${verdict === 'below' ? '低于' : '高于'}${known.source}，偏离 ${fmt(deviation)}${unit}`,
          );
        }
      } else {
        base.basis.push('没有通用的参考区间，只做个人纵向比较');
      }

      // 趋势项
      const t = dim.trends.find((x) => x.field === row.field);
      if (t) {
        const abs = Math.abs(t.diffPct);
        const { direction, verdict, penalty } = judgeTrend(t.field, t.diffPct);
        base.trend = {
          first: t.first,
          second: t.second,
          diffPct: t.diffPct,
          direction,
          verdict,
          penalty,
          firstRange: t.firstRange,
          secondRange: t.secondRange,
        };
        const dirText = direction === 'up' ? '上升' : direction === 'down' ? '下降' : '变化';
        const head = `后半段较前半段${dirText} ${abs.toFixed(1)}%（${fmt(t.first)} → ${fmt(t.second)}）`;
        if (verdict === 'penalty') {
          base.basis.push(`${head}，方向不利`);
        } else if (verdict === 'watch') {
          base.basis.push(`${head}；方向含义需结合场景`);
        } else if (verdict === 'improve') {
          base.basis.push(`${head}，方向为改善`);
        } else {
          base.basis.push(`${head}，变化不明显`);
        }
      }

      const raw = 100 - (base.range?.penalty ?? 0) - (base.trend?.penalty ?? 0);
      base.score = Math.max(0, Math.min(100, Math.round(raw)));
      base.judged = true;
      out.push(base);
    }
  }

  return out;
}
