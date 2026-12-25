import type { DemoScenario } from '../types/health';

/**
 * 跨行程横向比较用的行程样本（移植自上一版 demo 的「全部行程趋势」）。
 *
 * 口径纪律（与旧 demo 一致，勿随意放宽）：
 * 1. 跨行程比较只在同一指标、同一测量口径下成立；不同通道 / 不同标定方式的绝对值不可直接相减。
 * 2. HRV 为短窗指标，跨行程不可拼接求均值，只做逐行程判定后的频次与分布统计。
 * 3. 需就医条件按行程分别判定后再累计次数；数据时长或通道不足时标「无法判定」，「未命中」不等于「正常」。
 * 4. 档位取各段行程的最高档。
 *
 * 本文件中的历史行程为演示样本（合成数据，非实测），呼吸频率为人群分布合成值，
 * 仅用于演示聚合口径；当前行程由 scenario.signals 实时降采样得到。
 */

export interface TripSamplePoint {
  min: number; // 行程内分钟
  hr: number | null;
  rmssd: number | null;
  sdnn: number | null;
  rr: number | null;
}

export interface TripRecord {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  durationMin: number;
  route: string;
  eventCount: number; // 心率绝对不规则事件数
  sleepHours?: number; // 知情输入 / 穿戴来源
  rrSynthetic?: boolean; // 呼吸频率为人群分布合成值（非实测）
  isCurrent?: boolean;
  samples: TripSamplePoint[];
}

export interface TripBaseline {
  hr: number;
  rmssd: number;
  rr: number | null;
  days: number;
  building: boolean; // 建档 < 7 天，不做纵向偏离判定
  respiratoryHistory: boolean; // 慢阻肺 / 哮喘等呼吸系统慢病史（知情输入）
}

export type CondState = 'hit' | 'no' | 'na';

export interface TripCondition {
  name: string;
  state: CondState;
  why: string;
}

export interface TripJudgement {
  hrMean: number | null;
  hrMin: number | null;
  hrMax: number | null;
  rmssdMean: number | null;
  sdnnMean: number | null;
  rrMean: number | null;
  hasRr: boolean;
  outOfBaseline: boolean;
  directions: string[];
  conditions: TripCondition[];
  grade: '正常' | '关注' | '需就医';
  undecidable: boolean; // 三条就医条件全部无法判定
}

/** 采样粒度：2 分钟 1 点（持续时长按采样粒度折算） */
export const STEP_MIN = 2;
const STEP_SEC = STEP_MIN * 60;

function mean(vals: number[]): number | null {
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

function nums(samples: TripSamplePoint[], key: 'hr' | 'rmssd' | 'sdnn' | 'rr'): number[] {
  return samples.map((s) => s[key]).filter((v): v is number => v != null);
}

function longestRunSec(samples: TripSamplePoint[], pred: (s: TripSamplePoint) => boolean): number {
  let best = 0;
  let cur = 0;
  for (const s of samples) {
    if (pred(s)) {
      cur += STEP_SEC;
      if (cur > best) best = cur;
    } else {
      cur = 0;
    }
  }
  return best;
}

function round1(v: number): number {
  return Math.round(v * 10) / 10;
}

/** 旧版规则引擎阈值：呼吸与心率各自高于起始段 10% 才计为同向共现；不规则事件门限 3 次 */
const CO_BAND = 1.1;
const EVENT_THRESHOLD = 3;
/** 偏离基线的就医门槛 30 秒；本演示按 2 分钟采样，任意连续 1 个采样点即满足 */
const SUSTAIN_MIN_SEC = 30;

/** 逐行程判定：统计量 → 方向 → 三条需就医条件 → 档位 */
export function judgeTrip(trip: TripRecord, baseline: TripBaseline): TripJudgement {
  const hrVals = nums(trip.samples, 'hr');
  const rmssdVals = nums(trip.samples, 'rmssd');
  const sdnnVals = nums(trip.samples, 'sdnn');
  const rrVals = nums(trip.samples, 'rr');

  const hrMean = mean(hrVals);
  const rrMean = mean(rrVals);
  const hasRr = rrVals.length > 0;
  const durationSec = trip.durationMin * 60;

  const lo = baseline.hr * 0.9;
  const hi = baseline.hr * 1.1;

  const hrAbnormalSec = longestRunSec(
    trip.samples,
    (s) => s.hr != null && (s.hr > 120 || s.hr < 40),
  );
  const devSec = baseline.building
    ? 0
    : longestRunSec(trip.samples, (s) => s.hr != null && (s.hr < lo || s.hr > hi));

  const head = trip.samples.slice(0, 3);
  const hrStart = mean(nums(head, 'hr'));
  const rrStart = mean(nums(head, 'rr'));
  const coSec =
    hrStart != null && rrStart != null
      ? longestRunSec(
          trip.samples,
          (s) =>
            s.hr != null && s.rr != null && s.hr > hrStart * CO_BAND && s.rr > rrStart * CO_BAND,
        )
      : 0;

  const durOk = durationSec >= 600;
  const conditions: TripCondition[] = [
    {
      name: '心率持续高于 120 或低于 40 且超过 10 分钟',
      state: !durOk ? 'na' : hrAbnormalSec >= 600 ? 'hit' : 'no',
      why: !durOk
        ? `本次数据时长 ${durationSec} 秒 < 600 秒，无法判定`
        : `本次最长持续 ${hrAbnormalSec} 秒（门槛 600 秒）`,
    },
    {
      name: '心率绝对不规则反复出现且心率持续偏离基线',
      state: baseline.building
        ? 'na'
        : trip.eventCount >= EVENT_THRESHOLD && devSec >= SUSTAIN_MIN_SEC
          ? 'hit'
          : 'no',
      why: baseline.building
        ? '个人基线建档中（<7 天），不做纵向偏离判定'
        : `${trip.eventCount} 次事件（门限 ${EVENT_THRESHOLD} 次），心率偏离基线最长连续 ${devSec} 秒（门槛 ${SUSTAIN_MIN_SEC} 秒）`,
    },
    {
      name: '呼吸频率持续升高并与心率同向升高',
      state: !hasRr ? 'na' : !durOk ? 'na' : coSec >= 300 ? 'hit' : 'no',
      why: !hasRr
        ? '本次无呼吸频率通道，无法判定'
        : !durOk
          ? `本次数据时长 ${durationSec} 秒 < 600 秒，无法判定`
          : `同向共现 ${coSec} 秒（需 ≥300 秒）`,
    },
  ];

  const directions: string[] = [];
  const half = Math.floor(trip.samples.length / 2);
  if (half >= 2) {
    const firstHalf = mean(nums(trip.samples.slice(0, half), 'hr'));
    const secondHalf = mean(nums(trip.samples.slice(half), 'hr'));
    if (firstHalf != null && secondHalf != null && secondHalf >= firstHalf * 1.03) {
      directions.push('驾驶负荷与紧张');
    }
  }
  if (trip.sleepHours != null && trip.sleepHours < 6) {
    directions.push('睡眠不足与日间警觉性下降（状态类，非疾病种类）');
  }
  if (hasRr && coSec >= 300) {
    directions.push('呼吸频率持续升高（提示级）');
  }

  // 档位取各模块最高档：心率类条件命中直接进需就医；
  // 呼吸同向共现条件命中时，仅在已知呼吸系统慢病史下升为需就医，否则按关注级处理（与旧版模块口径一致）
  const careHit =
    conditions[0].state === 'hit' ||
    conditions[1].state === 'hit' ||
    (conditions[2].state === 'hit' && baseline.respiratoryHistory);
  const grade = careHit ? '需就医' : directions.length > 0 ? '关注' : '正常';

  return {
    hrMean,
    hrMin: hrVals.length ? Math.min(...hrVals) : null,
    hrMax: hrVals.length ? Math.max(...hrVals) : null,
    rmssdMean: mean(rmssdVals),
    sdnnMean: mean(sdnnVals),
    rrMean,
    hasRr,
    outOfBaseline: !baseline.building && hrMean != null && (hrMean < lo || hrMean > hi),
    directions,
    conditions,
    grade,
    undecidable: conditions.every((c) => c.state === 'na'),
  };
}

/** 由当前剧本实时生成「本次行程」记录（按 2 分钟窗口降采样） */
export function buildCurrentTrip(scenario: DemoScenario): TripRecord {
  const totalSec = scenario.tripDurationMin * 60;
  const samples: TripSamplePoint[] = [];

  for (let start = 0; start < totalSec; start += STEP_SEC) {
    const bucket = scenario.signals.filter((p) => p.sec >= start && p.sec < start + STEP_SEC);
    const pick = (key: 'hr' | 'rmssd' | 'sdnn' | 'rr') => {
      const vals = bucket.map((p) => p[key]).filter((v): v is number => v != null);
      const m = mean(vals);
      return m == null ? null : round1(m);
    };
    samples.push({
      min: Math.round(start / 60),
      hr: pick('hr'),
      rmssd: pick('rmssd'),
      sdnn: pick('sdnn'),
      rr: pick('rr'),
    });
  }

  if (!samples.length) {
    samples.push({ min: 0, hr: null, rmssd: null, sdnn: null, rr: null });
  }

  return {
    id: 'current',
    name: '本次行程',
    date: scenario.tripDate,
    startTime: scenario.tripTimeRange.split('–')[0]?.trim() ?? '',
    durationMin: scenario.tripDurationMin,
    route: scenario.tripRoute,
    eventCount: 0,
    sleepHours: scenario.user.watchData?.avgSleepHours,
    isCurrent: true,
    samples,
  };
}

interface SampleSpec {
  durationMin: number;
  hr: [number, number];
  rmssd: [number, number];
  rr?: [number, number];
  seed: number;
}

function makeSamples(spec: SampleSpec): TripSamplePoint[] {
  const n = Math.max(2, Math.round(spec.durationMin / STEP_MIN));
  const out: TripSamplePoint[] = [];
  for (let i = 0; i < n; i++) {
    const p = i / (n - 1);
    const ease = p * p * (3 - 2 * p);
    const wave = Math.sin(i * 0.9 + spec.seed) * 0.8 + Math.cos(i * 0.37 + spec.seed * 1.7) * 0.5;
    const hr = spec.hr[0] + (spec.hr[1] - spec.hr[0]) * ease + wave;
    const rmssd = spec.rmssd[0] + (spec.rmssd[1] - spec.rmssd[0]) * ease - wave * 0.9;
    const rr = spec.rr ? spec.rr[0] + (spec.rr[1] - spec.rr[0]) * ease + wave * 0.25 : null;
    out.push({
      min: i * STEP_MIN,
      hr: round1(hr),
      rmssd: round1(rmssd),
      sdnn: round1(rmssd * 1.18 + 4.2),
      rr: rr == null ? null : round1(rr),
    });
  }
  return out;
}

const ZHOU_TRIPS: TripRecord[] = [
  {
    id: 'z1',
    name: '早高峰通勤',
    date: '2026-11-18',
    startTime: '08:12',
    durationMin: 32,
    route: '科技园南区 → 滨海大道 → 南山家',
    eventCount: 0,
    sleepHours: 7.1,
    rrSynthetic: true,
    samples: makeSamples({
      durationMin: 32,
      hr: [71.2, 73.4],
      rmssd: [49.4, 47.6],
      rr: [15.0, 15.5],
      seed: 1,
    }),
  },
  {
    id: 'z2',
    name: '晚高峰通勤',
    date: '2026-11-20',
    startTime: '18:20',
    durationMin: 41,
    route: '科技园南区 → 滨海大道 → 南山家',
    eventCount: 1,
    sleepHours: 6.4,
    rrSynthetic: true,
    samples: makeSamples({
      durationMin: 41,
      hr: [72.0, 78.2],
      rmssd: [47.0, 42.4],
      rr: [15.2, 16.4],
      seed: 2,
    }),
  },
  {
    id: 'z3',
    name: '周末短途',
    date: '2026-11-23',
    startTime: '10:05',
    durationMin: 8,
    route: '南山家 → 海岸城（短途）',
    eventCount: 0,
    sleepHours: 7.6,
    rrSynthetic: true,
    samples: makeSamples({
      durationMin: 8,
      hr: [70.8, 71.9],
      rmssd: [50.2, 49.4],
      rr: [14.9, 15.2],
      seed: 3,
    }),
  },
  {
    id: 'z4',
    name: '晚高峰通勤',
    date: '2026-11-25',
    startTime: '18:35',
    durationMin: 38,
    route: '科技园南区 → 滨海大道 → 南山家',
    eventCount: 1,
    sleepHours: 5.8,
    rrSynthetic: true,
    samples: makeSamples({
      durationMin: 38,
      hr: [72.8, 79.6],
      rmssd: [46.2, 40.4],
      rr: [15.3, 16.9],
      seed: 4,
    }),
  },
  {
    id: 'z5',
    name: '早高峰通勤',
    date: '2026-11-28',
    startTime: '08:05',
    durationMin: 29,
    route: '科技园南区 → 滨海大道 → 南山家',
    eventCount: 0,
    sleepHours: 6.9,
    rrSynthetic: true,
    samples: makeSamples({
      durationMin: 29,
      hr: [71.6, 73.0],
      rmssd: [48.6, 47.2],
      rr: [15.0, 15.4],
      seed: 5,
    }),
  },
];

const LI_TRIPS: TripRecord[] = [
  {
    id: 'l1',
    name: '早高峰通勤',
    date: '2026-11-24',
    startTime: '08:10',
    durationMin: 26,
    route: '福田香蜜湖 → 深南大道 → 市民中心',
    eventCount: 0,
    sleepHours: 6.2,
    rrSynthetic: true,
    samples: makeSamples({
      durationMin: 26,
      hr: [71.0, 74.2],
      rmssd: [38.6, 36.8],
      rr: [15.8, 16.4],
      seed: 6,
    }),
  },
  {
    id: 'l2',
    name: '早高峰通勤',
    date: '2026-11-27',
    startTime: '08:02',
    durationMin: 28,
    route: '福田香蜜湖 → 深南大道 → 市民中心',
    eventCount: 1,
    sleepHours: 5.9,
    rrSynthetic: true,
    samples: makeSamples({
      durationMin: 28,
      hr: [72.4, 77.6],
      rmssd: [36.4, 33.8],
      rr: [16.0, 17.0],
      seed: 7,
    }),
  },
  {
    id: 'l3',
    name: '早高峰通勤（晨峰波动）',
    date: '2026-11-30',
    startTime: '08:05',
    durationMin: 27,
    route: '福田香蜜湖 → 深南大道 → 市民中心',
    eventCount: 3,
    sleepHours: 5.6,
    rrSynthetic: true,
    samples: makeSamples({
      durationMin: 27,
      hr: [73.5, 84.2],
      rmssd: [35.0, 30.8],
      rr: [16.2, 18.4],
      seed: 8,
    }),
  },
];

const FAMILY_TRIPS: TripRecord[] = [
  {
    id: 'f1',
    name: '市区通勤',
    date: '2026-11-26',
    startTime: '17:40',
    durationMin: 24,
    route: '西湖文教区 → 紫之隧道 → 城西家',
    eventCount: 0,
    sleepHours: 7.4,
    rrSynthetic: true,
    samples: makeSamples({
      durationMin: 24,
      hr: [64.2, 65.6],
      rmssd: [54.6, 53.2],
      rr: [14.4, 14.8],
      seed: 9,
    }),
  },
  {
    id: 'f2',
    name: '市区通勤',
    date: '2026-11-29',
    startTime: '09:20',
    durationMin: 19,
    route: '西湖文教区 → 紫之隧道 → 城西家',
    eventCount: 0,
    sleepHours: 7.2,
    rrSynthetic: true,
    samples: makeSamples({
      durationMin: 19,
      hr: [63.8, 65.0],
      rmssd: [55.0, 53.8],
      rr: [14.3, 14.7],
      seed: 10,
    }),
  },
];

/** 按 FACE ID 严格隔离：不同档案的行程绝不混算 */
export const TRIP_HISTORY_BY_FACE: Record<string, TripRecord[]> = {
  FACE_ID_02: ZHOU_TRIPS,
  FACE_ID_03: LI_TRIPS,
  FACE_ID_02_FAMILY: FAMILY_TRIPS,
};
