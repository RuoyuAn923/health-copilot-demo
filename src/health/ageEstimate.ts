/**
 * 年龄估算：由深睡占比反推**实际年龄段**（10 岁一档）。
 *
 * ══ 当前状态：算法保留，**不在界面上展示**，也不参与任何判定 ══
 *   报告里的「相比同龄人」现在走的是**公开人群常模**（见 src/health/popNorm.ts），
 *   参照人群是公开人群，不是本批另外几个人；年龄只取登记过的出生日期
 *   （见 src/health/subjectProfile.ts），没有登记就不猜、不反推。
 *
 *   保留这个模块是因为：将来对方提供出生日期或人群常模时，
 *   它仍可作为「由生理信号做粗分档」的辅助口径；现在不接进界面。
 *
 * ══ 为什么给「区间」而不是点估计（历史口径，仅供将来参考）══
 * 本批只有 D（zlc）有真实出生日期（1999-07-16，在其数据周期 2025-09 时 26.2 岁），
 * 是唯一的校验点。1 个校验点不足以拟合任何多参数模型（那样不可证伪），
 * 所以这里只做**单信号、10 岁一档**的粗分档。
 *
 * ══ 信号选择：深睡占比 ══
 * 成人深睡占比随年龄下降是文献里相对稳的一条量级关系，
 * 且 D 这一位能校验通过（深睡占比 30.2% → 落在 20–29 档，与真实 26.2 岁一致）。
 *
 * 其余信号在本批数据里要么缺失、要么互相矛盾，因此**不参与**：
 *   · VO2max：只有 zzh / huanghexiao / zhuyonggang 的原始导出里有，
 *     people.json 聚合层未带入；且 G 的高体能（819 条跑步记录）说明
 *     「VO2max 高 = 年轻」不成立。
 *   · SDNN：A=50.7 / B=42.0 / G=24.1 —— G 的 SDNN 按文献外推偏老，
 *     但他有大量跑步记录，是体能好而不是年轻。信号自相矛盾，不可用。
 *   · 步速：1.0–1.4 m/s 是健康成人的正常区间，7 位全落在里面，无区分度。
 *   · 静息心率：随年龄上升，但本批 7 位的静息心率跨度（53.6–76.2）里
 *     C=53.6 更像是「睡眠质量好/训练多」而非「年轻」，不足以单独定档。
 *
 * ══ 与常模对照（popNorm.ts）的关系 ══
 *   · 本模块 = 由生理信号反推**实际年龄段**（独立于他人）
 *   · popNorm.ts = 本人数据对照**公开人群常模**（参照人群是公开人群）
 * 两者口径不同，界面上不要混用。
 */
import { viewOf } from './model';
import type { WindowKey } from './window';

/* ---------- 估算结果类型 ---------- */

/** 年龄档（10 岁一档）。 */
export interface AgeBand {
  /** 展示用，如「20–29 岁」 */
  label: string;
  /** 下界（含） */
  min: number;
  /** 上界（含） */
  max: number;
}

/** 估算结果。 */
export interface AgeEstimate {
  /** 'ok' = 可估算；'insufficient' = 数据不足 */
  status: 'ok' | 'insufficient';
  /** 年龄档（status='ok' 时有值） */
  band?: AgeBand;
  /** 估算依据（照抄真实数值） */
  basis: string;
  /** 用了多少夜的有效睡眠分期 */
  nights: number;
  /** 数据不足的原因 */
  reason?: string;
}

/* ---------- 分档规则 ---------- */

/** 有效睡眠分期至少要这么多夜才够估（少于这个数，深睡占比波动太大）。 */
export const MIN_NIGHTS = 7;

/**
 * 深睡占比 → 年龄档的映射。
 *
 * ⚠️ 这是**文献量级**的粗映射，不是回归模型 ——
 * 只有 1 个校验点，拟合多参数模型会变得不可证伪。
 *
 * 依据（成人深睡占比随年龄下降的常见量级）：
 *   20s: 20–30%   30s: 15–20%   40s: 12–15%   50s: 9–12%   60s+: 6–9%
 */
export function bandForDeepPct(deepPct: number): AgeBand {
  if (deepPct >= 20) return { label: '20–29 岁', min: 20, max: 29 };
  if (deepPct >= 15) return { label: '30–39 岁', min: 30, max: 39 };
  if (deepPct >= 12) return { label: '40–49 岁', min: 40, max: 49 };
  if (deepPct >= 9) return { label: '50–59 岁', min: 50, max: 59 };
  return { label: '60 岁以上', min: 60, max: 79 };
}

/** 分档依据表：页面上原样列出，让人能自己核对这一档是怎么来的。 */
export const AGE_BAND_TABLE: { label: string; range: string }[] = [
  { label: '20–29 岁', range: '20–30%' },
  { label: '30–39 岁', range: '15–20%' },
  { label: '40–49 岁', range: '12–15%' },
  { label: '50–59 岁', range: '9–12%' },
  { label: '60 岁以上', range: '6–9%' },
];

/** 估算精度（岁）。单信号 + 10 岁一档，实际误差量级在这个范围。 */
export const AGE_ESTIMATE_TOLERANCE = '±10–15 岁';

/**
 * 估算某人的年龄区间。
 *
 * @param deepPct 深睡占比（%）—— 由调用方从 daily 数据算好传进来，
 *                这样本模块不依赖 daily 的字段名。
 * @param deepNights 有有效睡眠分期的夜数
 */
export function estimateAgeBand(deepPct: number | null, deepNights: number): AgeEstimate {
  if (deepNights < MIN_NIGHTS) {
    return {
      status: 'insufficient',
      basis: '睡眠分期不足',
      nights: deepNights,
      reason: `需 ≥ ${MIN_NIGHTS} 夜有效睡眠分期，当前 ${deepNights} 夜`,
    };
  }
  if (deepPct == null || !Number.isFinite(deepPct) || deepPct <= 0) {
    return {
      status: 'insufficient',
      basis: '无深睡数据',
      nights: deepNights,
      reason: '无有效深睡记录',
    };
  }
  return {
    status: 'ok',
    band: bandForDeepPct(deepPct),
    basis: `深睡占比 ${deepPct.toFixed(1)}%`,
    nights: deepNights,
  };
}

/* ---------- 逐夜睡眠数据 ---------- */

/** daily 里可能的深睡/睡眠字段名（不同导出平台命名不同）。 */
const DEEP_KEYS = ['deepMin', 'deepSleepMin', 'deepSleepDurationMin'] as const;
const SLEEP_KEYS = ['sleepMin', 'sleepDurationMin', 'asleepMin'] as const;

function firstNum(row: Record<string, unknown>, keys: readonly string[]): number | null {
  for (const k of keys) {
    const v = row[k];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
  }
  return null;
}

/**
 * 从受试者的 daily 数据算深睡占比 + 有效夜数。
 *
 * ⚠️ 只有**有真实睡眠分期**的夜才计入 ——
 *    A（mg）虽然有 31 夜 sleepMin，但只有 2 夜有真实分期，
 *    睡眠时长是「手机在床段」，深睡占比算出来没有意义。
 *    这里靠「有深睡且有睡眠时长且睡眠时长 > 0」过滤，A 只会剩 2 夜 →
 *    自动判为数据不足。
 */
export function deepSleepStats(person: {
  daily: Array<Record<string, unknown>> | null | undefined;
}): { deepPct: number | null; nights: number } {
  const daily = person.daily ?? [];
  let deepSum = 0;
  let sleepSum = 0;
  let nights = 0;
  for (const row of daily) {
    const sleep = firstNum(row, SLEEP_KEYS);
    const deep = firstNum(row, DEEP_KEYS);
    if (deep == null || sleep == null || sleep <= 0) continue;
    deepSum += deep;
    sleepSum += sleep;
    nights += 1;
  }
  if (nights === 0 || sleepSum <= 0) return { deepPct: null, nights: 0 };
  return { deepPct: (deepSum / sleepSum) * 100, nights };
}

/* ---------- 出生日期（唯一校验点） ---------- */

export interface SubjectBirth {
  /** 出生日期 YYYY-MM-DD */
  birth: string;
  sex: string;
  /** 档案来源，写在报告里 */
  source: string;
}

/**
 * 已知的真实出生日期（**只用于校验**，产品界面里只写「实际年龄」与对照结论）。
 *
 * ⚠️ 只有 D（zlc）的 member_profile.csv 里有真实出生日期：
 *    Sex=male, Birth=1999-07-16, Height=169, Weight=65
 *    其余 6 位：导出文件里 profile 字段全空（E）、只有表头（C），
 *              或完全不含档案字段（A/B/G/F）。
 */
export const SUBJECT_BIRTHS: Record<string, SubjectBirth> = {
  D: { birth: '1999-07-16', sex: '男', source: '受试者档案导出（member_profile）' },
};

const DAYS_PER_YEAR = 365.2425;

function toUtcMs(date: string): number {
  const [y, m, d] = date.split('-').map(Number);
  return Date.UTC(y || 1970, (m || 1) - 1, d || 1);
}

/** 某人在某一天的实际年龄（岁，保留一位小数）；日期非法返回 NaN。 */
export function ageAt(birthDate: string, atDate: string): number {
  const ms = toUtcMs(atDate) - toUtcMs(birthDate);
  if (!Number.isFinite(ms) || ms < 0) return NaN;
  return Math.round((ms / (DAYS_PER_YEAR * 86400000)) * 10) / 10;
}

/* ---------- 对外主入口 ---------- */

export interface AgeEstimateResult {
  code: string;
  label: string;
  /** 统计窗口名（整周期 / 近 14 天 / 近 7 天） */
  windowLabel: string;
  estimate: AgeEstimate;
  /** 有出生日期记录时的实际年龄（岁）；没有为 null */
  actualAge: number | null;
  /** 出生日期来源 */
  actualAgeSource: string | null;
  /** 估算档是否包含实际年龄（只有有出生日期记录时才有结论） */
  bandMatch: boolean | null;
}

/**
 * 算出某位受试者在某个统计窗口下的年龄估算。
 * 纯函数：同样的输入永远给同样的输出。
 */
export function buildAgeEstimate(code: string, windowKey: WindowKey = 'whole'): AgeEstimateResult {
  const view = viewOf(code, windowKey);
  return estimateFromDaily(view.person.daily, {
    code,
    label: view.person.label,
    periodEnd: view.person.period.end,
    windowLabel: windowKey === 'whole' ? '整周期' : windowKey === 'd14' ? '近 14 天' : '近 7 天',
  });
}

/**
 * 直接从一份逐日数据算年龄估算。
 *
 * 车端报告页读的是 WATCH_PERSON_REPORTS，站点报告读的是 people.json，
 * 两边的逐日睡眠数据已核对为同一批导出（深睡占比逐位一致），
 * 所以这里给一个不依赖具体数据源的入口，两边共用同一套算法与同一套口径。
 */
export function estimateFromDaily(
  daily: Array<Record<string, unknown>> | null | undefined,
  meta: { code: string; label: string; periodEnd: string; windowLabel: string },
): AgeEstimateResult {
  const stats = deepSleepStats({ daily });
  const estimate = estimateAgeBand(stats.deepPct, stats.nights);

  const birth = SUBJECT_BIRTHS[meta.code] ?? null;
  let actualAge: number | null = null;
  let bandMatch: boolean | null = null;
  if (birth) {
    const a = ageAt(birth.birth, meta.periodEnd);
    if (Number.isFinite(a)) {
      actualAge = a;
      if (estimate.band) bandMatch = a >= estimate.band.min && a <= estimate.band.max;
    }
  }

  return {
    code: meta.code,
    label: meta.label,
    windowLabel: meta.windowLabel,
    estimate,
    actualAge,
    actualAgeSource: birth ? birth.source : null,
    bandMatch,
  };
}
