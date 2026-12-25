/**
 * 周期窗口：把一份导出按「整周期 / 近 14 天 / 近 7 天」重新统计，得到同一形状的报告数据。
 *
 * 口径（与离线判定管线保持一致）：
 * - 整周期（whole）原样返回已发布的数据，不做任何重算，避免与已发布口径出现偏差。
 * - 窗口视图只统计窗口内最后 N 天的逐日数据：均值、最小、最大、有效天数都按窗口重算。
 * - 常见区间沿用数据说明里已声明的那几项（静息心率、睡眠时长、平均血氧、最低血氧、日步数、呼吸率），
 *   区间外按同一档位判「提示 / 关注」；没有通用区间的指标（心率变异性、体温、压力等）只给数值，不给区间判定。
 * - 窗口内有效天数不足门槛（窗口天数的 40%，7 天需 ≥3 天、14 天需 ≥6 天）时，该维度判为「数据不足，不判定」，
 *   宁可空着也不拿一两天数据下结论。
 * - 整周期里本来就不判定 / 无数据的维度，窗口里保持不判定，不会因为窗口短而「升级」成有结论。
 * - 窗口太短，不给「前半段 vs 后半段」趋势：只有窗口内有效点 ≥6 天（两半各 ≥3 天）才给。
 */
import type { WatchDim, WatchDimRow, WatchDimStatus, WatchGrade, WatchTrend } from '../../src/types/watchReport';
import type { DailyPoint, PersonRecord } from './types';

export type WindowKey = 'whole' | 'd14' | 'd7';

export const WINDOWS: { key: WindowKey; label: string; days: number | null }[] = [
  { key: 'whole', label: '整周期', days: null },
  { key: 'd14', label: '近 14 天', days: 14 },
  { key: 'd7', label: '近 7 天', days: 7 },
];

export const MIN_DAY_RATIO = 0.4;
/** 窗口内至少要有几天有效数据才给结论。 */
export const minDaysFor = (days: number): number => Math.max(3, Math.ceil(days * MIN_DAY_RATIO));

export function windowDef(key: WindowKey): { key: WindowKey; label: string; days: number | null } {
  return WINDOWS.find((w) => w.key === key) ?? WINDOWS[0];
}

/** 数据说明里已声明的常见区间；其余指标没有通用区间。 */
const REF: Record<string, { lo: number; hi: number; unit: string; desc: string }> = {
  rhr: { lo: 60, hi: 100, unit: 'bpm', desc: '成人静息心率常见区间' },
  sleepMin: { lo: 420, hi: 540, unit: '分钟', desc: '成人每晚常见建议区间 7–9 小时' },
  spo2Avg: { lo: 95, hi: 100, unit: '%', desc: '夜间平均血氧常见区间' },
  spo2Min: { lo: 90, hi: 100, unit: '%', desc: '夜间最低血氧关注线' },
  steps: { lo: 6000, hi: 100000, unit: '步', desc: '常见日活动量参考' },
  respRate: { lo: 12, hi: 20, unit: '次/分', desc: '成人静息呼吸率常见区间' },
};

/** 判定整体档位时用到的「明确不利方向」趋势。 */
const ADVERSE: Record<string, 'up' | 'down'> = {
  rhr: 'up',
  sdnn: 'down',
  hrvMs: 'down',
  steps: 'down',
  spo2Min: 'down',
};
const TREND_FIELDS: [string, string][] = [
  ['rhr', 'cardio'],
  ['sdnn', 'hrv'],
  ['hrvMs', 'hrv'],
  ['steps', 'activity'],
  ['spo2Min', 'spo2'],
];

const isJudged = (s: WatchDimStatus): boolean => s === 'ok' || s === 'notice' || s === 'attention';

/**
 * 继承自整周期的说明里如果带「多少夜 / 多少天 / 多少个周期」这类数字，
 * 在窗口视图里会被读成窗口自己的数字，所以统一标成整周期口径，其余原样保留。
 */
const WHOLE_SCOPE = /\d+\s*(?:夜|天|次|个完整周期)/;
function markWholeScope(text: string | undefined): string | undefined {
  if (!text) return text;
  return WHOLE_SCOPE.test(text) ? `整周期口径：${text}` : text;
}

interface Agg {
  days: number;
  mean: number;
  min: number;
  max: number;
}

const round1 = (v: number): number => Math.round(v * 10) / 10;

function aggOf(daily: DailyPoint[], field: string): Agg | null {
  const vals: number[] = [];
  for (const p of daily) {
    const v = p[field];
    if (typeof v === 'number' && Number.isFinite(v)) vals.push(v);
  }
  if (vals.length === 0) return null;
  const sum = vals.reduce((s, v) => s + v, 0);
  return {
    days: vals.length,
    mean: round1(sum / vals.length),
    min: round1(Math.min(...vals)),
    max: round1(Math.max(...vals)),
  };
}

/** 窗口内前后半段趋势：有效点太少（<6 天）就不给，避免拿两三天数据说「变化」。 */
function trendOf(daily: DailyPoint[], field: string, label: string): WatchTrend | null {
  const s = daily
    .map((p) => ({ date: p.date, v: p[field] }))
    .filter((x): x is { date: string; v: number } => typeof x.v === 'number' && Number.isFinite(x.v));
  if (s.length < 6) return null;
  const h = Math.floor(s.length / 2);
  const a = s.slice(0, h);
  const b = s.slice(h);
  const ma = a.reduce((sum, x) => sum + x.v, 0) / a.length;
  const mb = b.reduce((sum, x) => sum + x.v, 0) / b.length;
  const pct = ma ? ((mb - ma) / ma) * 100 : 0;
  return {
    field,
    label,
    first: round1(ma),
    second: round1(mb),
    diffPct: round1(pct),
    direction: pct >= 5 ? 'up' : pct <= -5 ? 'down' : 'flat',
    firstRange: [a[0].date, a[a.length - 1].date],
    secondRange: [b[0].date, b[b.length - 1].date],
  };
}

function windowDims(person: PersonRecord, daily: DailyPoint[], winDays: number): WatchDim[] {
  const need = minDaysFor(winDays);
  return person.dims.map((dim) => {
    const rows: WatchDimRow[] = dim.rows.map((r) => {
      const a = aggOf(daily, r.field);
      return {
        field: r.field,
        label: r.label,
        value: a ? a.mean : null,
        days: a ? a.days : 0,
        min: a ? a.min : undefined,
        max: a ? a.max : undefined,
        note: '',
      };
    });

    // 整周期里就不判定 / 无数据 / 数据不足的维度：窗口里保持原样，不给新结论
    if (!isJudged(dim.status)) {
      return { ...dim, reason: markWholeScope(dim.reason), rows, trends: [] };
    }

    const anyData = rows.some((r) => r.value != null);
    if (!anyData) {
      return { ...dim, status: 'missing' as WatchDimStatus, reason: '本窗口没有这项指标的数据', rows, trends: [] };
    }

    const primaryDays = rows[0]?.days ?? 0;
    if (primaryDays < need) {
      return {
        ...dim,
        status: 'insufficient' as WatchDimStatus,
        reason: `本窗口只有 ${primaryDays} 天有效记录，不足 ${need} 天，本维度不判定`,
        rows,
        trends: [],
      };
    }

    let status: WatchDimStatus = 'ok';
    for (const r of rows) {
      const ref = REF[r.field];
      if (!ref || r.value == null) continue;
      if (r.value < ref.lo) {
        r.note = `低于${ref.desc}（${ref.lo}–${ref.hi} ${ref.unit}）`;
        if (status === 'ok') status = r.field === 'rhr' ? 'notice' : 'attention';
      } else if (r.value > ref.hi) {
        r.note = `高于${ref.desc}（${ref.lo}–${ref.hi} ${ref.unit}）`;
        status = 'attention';
      } else {
        r.note = `在${ref.desc}内（${ref.lo}–${ref.hi} ${ref.unit}）`;
      }
    }

    const trends = rows
      .map((r) => trendOf(daily, r.field, r.label))
      .filter((t): t is WatchTrend => t !== null);

    return { ...dim, reason: markWholeScope(dim.reason), status, rows, trends };
  });
}

function windowGrade(dims: WatchDim[]): WatchGrade {
  if (dims.some((d) => d.status === 'attention')) return 'attention';
  const byKey = new Map(dims.map((d) => [d.key, d]));
  let adverse = 0;
  for (const [field, dimKey] of TREND_FIELDS) {
    const dim = byKey.get(dimKey);
    if (!dim || !isJudged(dim.status)) continue;
    const t = dim.trends.find((x) => x.field === field);
    if (t && t.direction === ADVERSE[field]) adverse += 1;
  }
  if (adverse > 0) return 'notice';
  const notJudged = dims.filter((d) => !isJudged(d.status)).length;
  return notJudged >= 4 ? 'insufficient' : 'ok';
}

function windowCopy(
  person: PersonRecord,
  dims: WatchDim[],
  label: string,
  start: string,
  end: string,
  winDays: number,
) {
  const off = dims
    .flatMap((d) =>
      d.rows.filter((r) => {
        const note = r.note ?? '';
        return note.startsWith('低于') || note.startsWith('高于');
      }),
    )
    .slice(0, 2)
    .map((r) => `${r.label} ${r.value}，${r.note}`);
  const headline = off.length > 0 ? `${label}：${off.join('；')}。` : `${label}各维度未见明显偏离。`;

  // 整周期里按「周期共 N 天」写的覆盖度说明在窗口里不适用，重新按窗口写
  const keptBoundary = person.copy.boundary
    .filter((b) => !/只有 \d+ 天有记录|周期共 \d+ 天/.test(b))
    .map((b) => markWholeScope(b) as string);
  const coverage = dims
    .filter((d) => isJudged(d.status))
    .map((d) => ({ d, days: d.rows[0]?.days ?? 0 }))
    .filter((x) => x.days > 0 && x.days < 0.6 * winDays)
    .map((x) => `${x.d.title}在本窗口只有 ${x.days} 天有记录（窗口共 ${winDays} 天），结论只代表这 ${x.days} 天`);

  // 数据来源里的「周期 X 至 Y，共 N 天」在窗口视图里要换成窗口范围；全跨度说明是整周期口径，去掉
  const sourceNote = person.copy.sourceNote
    .replace(/；导出全跨度[^。]*。?/, '。')
    .replace(
      /周期\s*\d{4}-\d{2}-\d{2}\s*至\s*\d{4}-\d{2}-\d{2}，共\s*\d+\s*天/,
      `${label} ${start} 至 ${end}，共 ${winDays} 天`,
    );

  return {
    headline,
    summary: [] as string[],
    advice: [] as PersonRecord['copy']['advice'],
    boundary: [
      `本视图只统计${label}，窗口共 ${winDays} 天；数值、有效天数与结论都按这个窗口给出。`,
      ...keptBoundary,
      ...coverage,
      '数值异常与片段记录按整周期统计，本窗口视图不重算，这里不列；需要看请切回整周期。',
    ],
    sourceNote,
  };
}

/** 按窗口重算一份报告数据；整周期原样返回。 */
export function buildWindowPerson(person: PersonRecord, key: WindowKey): PersonRecord {
  const def = windowDef(key);
  if (def.days == null) return person;

  const daily = person.daily.slice(-def.days);
  const winDays = daily.length;
  const dims = windowDims(person, daily, winDays);
  const validDays = daily.filter((p) =>
    Object.entries(p).some(([k, v]) => k !== 'date' && typeof v === 'number'),
  ).length;
  const start = daily[0]?.date ?? person.period.start;
  const end = daily[daily.length - 1]?.date ?? person.period.end;

  return {
    ...person,
    grade: windowGrade(dims),
    period: { start, end, days: winDays, validDays },
    dims,
    daily,
    // 长期序列与平台专有指标都是整周期口径，窗口视图里不展示，避免把整周期数字当成窗口数字
    longDaily: [],
    span: null,
    extras: [],
    // 数值异常与片段记录是按整周期预统计的，窗口里不重算，直接不列（报告说明里会写明）
    anomalies: [],
    notes: [
      ...person.notes
        .filter((n) => !/只有 \d+ 天有记录（周期共 \d+ 天）/.test(n))
        .map((n) => markWholeScope(n) as string),
      `本视图只统计${def.label}（${start} ~ ${end}，共 ${winDays} 天）`,
    ],
    copy: windowCopy(person, dims, def.label, start, end, winDays),
  };
}
