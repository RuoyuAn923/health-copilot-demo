import type { SignalPoint } from '../types/health';

/**
 * 呼吸频率合成器（演示数据源）。
 *
 * 用途：为没有独立呼吸通道的样本（如 example.csv 实测样本）补一条可参数化的合成呼吸通道，
 * 用来演示与验证「呼吸模块降级 / 同向共现就医条件 / RFI 呼吸分节」等逻辑。
 *
 * 口径纪律：
 * 1. 全部为合成数据，非实测；参数为演示用经验值，不是临床常模，不得用于任何医学判断。
 * 2. 呼吸通道只做「独立通道」处理，严禁由 HRV / PRV 反推。
 * 3. 同一组参数 + 同一种子完全可复现；换种子只换随机细节，不换基线与状态趋势。
 */

export type RespAgeBand = '18-29' | '30-44' | '45-59' | '60-74' | '75+';
export type RespSex = 'male' | 'female';
export type RespState = 'rest' | 'cruise' | 'congestion' | 'fatigue' | 'stress' | 'post_exercise';

export interface RespSynthParams {
  ageBand: RespAgeBand;
  sex: RespSex;
  state: RespState;
  seed: number;
}

export const RESP_AGE_BANDS: { id: RespAgeBand; label: string }[] = [
  { id: '18-29', label: '18–29 岁' },
  { id: '30-44', label: '30–44 岁' },
  { id: '45-59', label: '45–59 岁' },
  { id: '60-74', label: '60–74 岁' },
  { id: '75+', label: '75 岁以上' },
];

export const RESP_SEXES: { id: RespSex; label: string }[] = [
  { id: 'female', label: '女' },
  { id: 'male', label: '男' },
];

/** 静息呼吸频率基线（次/分）· 演示用经验参数，非临床常模 */
const BASELINE_RR: Record<RespAgeBand, { male: number; female: number }> = {
  '18-29': { male: 14.5, female: 15.5 },
  '30-44': { male: 14.5, female: 15.5 },
  '45-59': { male: 15.0, female: 16.0 },
  '60-74': { male: 15.5, female: 16.5 },
  '75+': { male: 16.5, female: 17.5 },
};

type Shape = 'flat' | 'linear' | 'ease_in' | 'ease_io' | 'decay' | 'rise';

interface StateProfile {
  label: string;
  desc: string;
  /** 行程起点 / 终点相对个人基线的偏移（次/分） */
  deltaStart: number;
  deltaEnd: number;
  shape: Shape;
  /** 逐点随机抖动幅度（次/分） */
  noise: number;
  /** 深叹气事件频率（次/小时） */
  sighPerHour: number;
}

const STATE_PROFILES: Record<RespState, StateProfile> = {
  rest: {
    label: '驻车静息',
    desc: '停车状态，呼吸平稳无负荷诱发抬升',
    deltaStart: 0,
    deltaEnd: 0,
    shape: 'flat',
    noise: 0.3,
    sighPerHour: 2,
  },
  cruise: {
    label: '平稳驾驶',
    desc: '巡航路段，呼吸轻度加快且全程稳定',
    deltaStart: 0.6,
    deltaEnd: 1.0,
    shape: 'linear',
    noise: 0.4,
    sighPerHour: 2,
  },
  congestion: {
    label: '拥堵高负荷',
    desc: '拥堵路段，呼吸频率在行程后段持续抬升',
    deltaStart: 0.8,
    deltaEnd: 3.4,
    shape: 'ease_in',
    noise: 0.5,
    sighPerHour: 1,
  },
  fatigue: {
    label: '疲劳累积',
    desc: '长时间驾驶，呼吸略升且波动变小',
    deltaStart: 0.5,
    deltaEnd: 2.2,
    shape: 'ease_io',
    noise: 0.25,
    sighPerHour: 0.5,
  },
  stress: {
    label: '紧张应激',
    desc: '突发状况诱发呼吸加快，并伴间歇性深叹气',
    deltaStart: 2.5,
    deltaEnd: 5.0,
    shape: 'rise',
    noise: 0.9,
    sighPerHour: 4,
  },
  post_exercise: {
    label: '运动后恢复',
    desc: '上车前刚运动完，呼吸先快后逐步回落',
    deltaStart: 7.0,
    deltaEnd: 0.8,
    shape: 'decay',
    noise: 0.6,
    sighPerHour: 3,
  },
};

export const RESP_STATES: { id: RespState; label: string; desc: string }[] = (
  Object.keys(STATE_PROFILES) as RespState[]
).map((id) => ({ id, label: STATE_PROFILES[id].label, desc: STATE_PROFILES[id].desc }));

/** 确定性伪随机（mulberry32），保证同参数同种子可复现 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashParams(p: RespSynthParams): number {
  const s = `${p.ageBand}|${p.sex}|${p.state}|${p.seed}`;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function shapeValue(shape: Shape, p: number): number {
  const x = Math.min(1, Math.max(0, p));
  switch (shape) {
    case 'flat':
      return 0;
    case 'linear':
      return x;
    case 'ease_in':
      return Math.pow(x, 1.8);
    case 'ease_io':
      return x * x * (3 - 2 * x);
    case 'rise':
      return 0.4 + 0.6 * x;
    case 'decay': {
      const k = 3.2;
      const end = Math.exp(-k);
      return (Math.exp(-k * x) - end) / (1 - end);
    }
  }
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

export interface RespSynthResult {
  params: RespSynthParams;
  /** 合成个人呼吸基线（次/分） */
  baselineRr: number;
  /** 与入参 points 等长；心率为空的点保持为空（不编造） */
  values: (number | null)[];
  points: SignalPoint[];
  meanRr: number | null;
  minRr: number | null;
  maxRr: number | null;
  /** 起始段均值与 +10% 阈值（与旧版同向共现规则同口径） */
  rrStart: number | null;
  rrCoThreshold: number | null;
  hrStart: number | null;
  hrCoThreshold: number | null;
  /** 按同向共现规则估算的最长持续秒数（门槛 300 秒） */
  coSecEstimate: number;
  label: string;
  stateDesc: string;
}

export function respSynthLabel(p: RespSynthParams): string {
  const age = RESP_AGE_BANDS.find((a) => a.id === p.ageBand)?.label ?? p.ageBand;
  const sex = RESP_SEXES.find((s) => s.id === p.sex)?.label ?? p.sex;
  return `${age} · ${sex} · ${STATE_PROFILES[p.state].label}`;
}

function mean(vals: number[]): number | null {
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

/** 按入参点列合成呼吸频率序列（保留原有心率 / PRV 通道不变） */
export function synthesizeRespiration(
  points: SignalPoint[],
  params: RespSynthParams,
): RespSynthResult {
  const profile = STATE_PROFILES[params.state];
  const baselineRr = BASELINE_RR[params.ageBand][params.sex];
  const rand = mulberry32(hashParams(params));

  const maxSec = points.length ? Math.max(...points.map((p) => p.sec)) : 0;
  const stepSec = points.length > 1 ? Math.max(1, points[1].sec - points[0].sec) : 1;
  const durationSec = Math.max(1, maxSec);

  // 慢漂移（数分钟周期）与抖动相位
  const driftPeriodSec = 240 + rand() * 150;
  const driftPhase = rand() * Math.PI * 2;
  const driftAmp = 0.2 + profile.noise * 0.35;

  // 深叹气事件：按小时频率撒点，落在最近的一个采样点上
  const sighCount = Math.max(
    0,
    Math.round((durationSec / 3600) * profile.sighPerHour + (rand() - 0.5)),
  );
  const sighAt = new Map<number, number>();
  for (let i = 0; i < sighCount; i++) {
    const sec = Math.floor(rand() * durationSec);
    const idx = Math.min(points.length - 1, Math.max(0, Math.round(sec / stepSec)));
    sighAt.set(idx, 2.4 + rand() * 1.6);
  }

  const values: (number | null)[] = points.map((pt, i) => {
    if (pt.hr === null) return null; // 心率为空处不编造呼吸值
    const p = maxSec > 0 ? pt.sec / maxSec : 0;
    const delta =
      profile.deltaStart + (profile.deltaEnd - profile.deltaStart) * shapeValue(profile.shape, p);
    const drift = Math.sin((2 * Math.PI * pt.sec) / driftPeriodSec + driftPhase) * driftAmp;
    const jitter = (rand() - 0.5) * 2 * profile.noise * 0.6;
    const sigh = sighAt.get(i) ?? 0;
    const tail = sighAt.get(i - 1) != null ? (sighAt.get(i - 1) as number) * 0.35 : 0;
    let v = baselineRr + delta + drift + jitter + sigh + tail;
    if (pt.sec <= 30) {
      // 冷启动爬坡段：与车端冷启动过滤口径一致，数值略低
      v *= 0.9 + 0.1 * (pt.sec / 30);
    }
    return round1(Math.min(32, Math.max(8, v)));
  });

  const merged: SignalPoint[] = points.map((pt, i) => ({ ...pt, rr: values[i] }));

  const valid = values.filter((v): v is number => v != null);
  const hrValid = merged.filter((p) => p.hr !== null && p.rr !== null);

  const rrStart = mean(hrValid.slice(0, 3).map((p) => p.rr as number));
  const hrStart = mean(hrValid.slice(0, 3).map((p) => p.hr as number));

  // 同向共现估算：呼吸与心率各自高于起始段 10% 的最长连续时长（规则口径见 tripHistory.judgeTrip）
  let coSecEstimate = 0;
  if (rrStart != null && hrStart != null) {
    let runStart: number | null = null;
    let runEnd: number;
    for (const p of merged) {
      const hit = p.hr !== null && p.rr !== null && p.hr > hrStart * 1.1 && p.rr > rrStart * 1.1;
      if (hit) {
        if (runStart === null) runStart = p.sec;
        runEnd = p.sec;
        coSecEstimate = Math.max(coSecEstimate, runEnd - runStart + stepSec);
      } else {
        runStart = null;
      }
    }
  }

  return {
    params,
    baselineRr,
    values,
    points: merged,
    meanRr: mean(valid),
    minRr: valid.length ? Math.min(...valid) : null,
    maxRr: valid.length ? Math.max(...valid) : null,
    rrStart,
    rrCoThreshold: rrStart != null ? round1(rrStart * 1.1) : null,
    hrStart,
    hrCoThreshold: hrStart != null ? round1(hrStart * 1.1) : null,
    coSecEstimate,
    label: respSynthLabel(params),
    stateDesc: profile.desc,
  };
}
