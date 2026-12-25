import { describe, expect, it } from 'vitest';
import { DIM_WEIGHTS, TREND_THRESHOLD_PCT, buildPersonScore, personalBand } from './watchScore';
import type { WatchDim, WatchPersonReport } from '../types/watchReport';

/** 造一个最小可用的受试者报告，dims 可覆盖。 */
function makePerson(overrides: Partial<WatchPersonReport> = {}): WatchPersonReport {
  return {
    code: 'T',
    label: '测试受试者',
    formatLabel: '测试导出',
    grade: 'ok',
    period: { start: '2026-09-01', end: '2026-09-30', days: 30, validDays: 30 },
    dims: [],
    anomalies: [],
    excluded: [],
    notes: [],
    daily: [],
    copy: { headline: '', summary: [], advice: [], boundary: [], sourceNote: '' },
    ...overrides,
  };
}

function dim(key: string, status: WatchDim['status'], extra: Partial<WatchDim> = {}): WatchDim {
  return { key, title: key, status, rows: [], trends: [], ...extra };
}

describe('DIM_WEIGHTS', () => {
  it('合计为 1', () => {
    const sum = Object.values(DIM_WEIGHTS).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 10);
  });

  it('每项都是正数', () => {
    for (const [k, w] of Object.entries(DIM_WEIGHTS)) {
      expect(w, `${k} 权重应为正`).toBeGreaterThan(0);
    }
  });
});

describe('buildPersonScore — 覆盖率与总分', () => {
  it('全维度可判定时给出总分，且覆盖率 100%', () => {
    const dims = Object.keys(DIM_WEIGHTS).map((k) => dim(k, 'ok'));
    const s = buildPersonScore(makePerson({ dims }));
    expect(s.total).not.toBeNull();
    expect(s.coveragePct).toBe(100);
    expect(s.countedDims).toBe(dims.length);
  });

  it('全部维度不可判定时不给总分，覆盖率 0%', () => {
    const dims = Object.keys(DIM_WEIGHTS).map((k) => dim(k, 'missing'));
    const s = buildPersonScore(makePerson({ dims }));
    expect(s.total).toBeNull();
    expect(s.coveragePct).toBe(0);
    expect(s.totalReason).toContain('不给总分');
  });

  it('覆盖率低于 40% 时不给总分', () => {
    // 只有 temp（0.03）与 stress（0.05），合计 8% < 40%
    const dims = Object.keys(DIM_WEIGHTS).map((k) =>
      k === 'temp' || k === 'stress' ? dim(k, 'ok') : dim(k, 'missing'),
    );
    const s = buildPersonScore(makePerson({ dims }));
    expect(s.total).toBeNull();
    expect(s.coveragePct).toBeLessThan(40);
    expect(s.totalReason).toContain('40%');
  });

  it('覆盖率刚好达到 40% 时给总分', () => {
    // cardio 0.24 + sleep 0.20 = 0.44 ≥ 0.40
    const dims = Object.keys(DIM_WEIGHTS).map((k) =>
      k === 'cardio' || k === 'sleep' ? dim(k, 'ok') : dim(k, 'missing'),
    );
    const s = buildPersonScore(makePerson({ dims }));
    expect(s.total).not.toBeNull();
    expect(s.coveragePct).toBe(44);
  });

  it('grade 为 insufficient 时无论覆盖率都不给总分', () => {
    const dims = Object.keys(DIM_WEIGHTS).map((k) => dim(k, 'ok'));
    const s = buildPersonScore(makePerson({ dims, grade: 'insufficient' }));
    expect(s.total).toBeNull();
    expect(s.totalReason).toContain('可判定维度有限');
  });

  it('不可判定的维度既不加分也不扣分', () => {
    const all = Object.keys(DIM_WEIGHTS).map((k) => dim(k, 'ok'));
    const withMissing = Object.keys(DIM_WEIGHTS).map((k) =>
      k === 'temp' ? dim(k, 'missing') : dim(k, 'ok'),
    );
    // 少一个 temp（0.03）后总分应上升，因为分母变小而分子不变
    const a = buildPersonScore(makePerson({ dims: all }));
    const b = buildPersonScore(makePerson({ dims: withMissing }));
    expect(b.total).toBeGreaterThanOrEqual(a.total!);
    expect(b.dims.find((d) => d.key === 'temp')?.score).toBeNull();
    expect(b.dims.find((d) => d.key === 'temp')?.counted).toBe(false);
  });
});

describe('buildPersonScore — 不判定原因', () => {
  it.each([
    ['not_judged', '本维度不判定'],
    ['insufficient', '有效天数不足'],
    ['missing', '本次未接入'],
  ] as const)('%s 状态给出对应说明', (status, expected) => {
    const s = buildPersonScore(makePerson({ dims: [dim('cardio', status)] }));
    const d = s.dims.find((x) => x.key === 'cardio');
    expect(d?.skipReason).toContain(expected);
    expect(d?.counted).toBe(false);
  });

  it('维度自带 reason 时优先用它', () => {
    const s = buildPersonScore(
      makePerson({ dims: [dim('cardio', 'not_judged', { reason: '睡眠分期不足，改用在床时长' })] }),
    );
    expect(s.dims[0].skipReason).toBe('睡眠分期不足，改用在床时长');
  });

  it('未参与的维度进 quality 列表且不扣分', () => {
    const s = buildPersonScore(
      makePerson({ dims: [dim('cardio', 'missing', { title: '心血管与心率' })] }),
    );
    const gap = s.quality.find((q) => q.kind === 'gap');
    expect(gap).toBeDefined();
    expect(gap?.label).toContain('心血管与心率');
  });
});

describe('buildPersonScore — 扣分因子', () => {
  it('attention 状态扣 22 分，notice 扣 10 分，ok 不扣', () => {
    const a = buildPersonScore(makePerson({ dims: [dim('cardio', 'attention')] }));
    const n = buildPersonScore(makePerson({ dims: [dim('cardio', 'notice')] }));
    const o = buildPersonScore(makePerson({ dims: [dim('cardio', 'ok')] }));
    expect(a.dims[0].score).toBe(78);
    expect(n.dims[0].score).toBe(90);
    expect(o.dims[0].score).toBe(100);
  });

  it('依据优先取维度里说明了「低于/高于」的指标行', () => {
    const s = buildPersonScore(
      makePerson({
        dims: [
          dim('cardio', 'notice', {
            rows: [
              {
                field: 'rhr',
                label: '静息心率 (bpm)',
                value: 53.6,
                note: '低于成人静息心率常见区间（60–100 bpm）',
              },
            ],
          }),
        ],
      }),
    );
    expect(s.factors[0].basis).toContain('静息心率');
    expect(s.factors[0].basis).toContain('低于');
  });

  it('扣分因子按影响从大到小排序', () => {
    const s = buildPersonScore(
      makePerson({
        dims: [dim('cardio', 'attention'), dim('sleep', 'notice'), dim('activity', 'ok')],
      }),
    );
    const impacts = s.factors.map((f) => f.impact);
    expect(impacts).toEqual([...impacts].sort((x, y) => y - x));
  });
});

describe('buildPersonScore — 趋势与极性', () => {
  const trend = (field: string, diffPct: number) => ({
    field,
    label: field,
    first: 100,
    second: 100 * (1 + diffPct / 100),
    diffPct,
    direction: diffPct > 0 ? ('up' as const) : ('down' as const),
    firstRange: ['2026-09-01', '2026-09-15'] as [string, string],
    secondRange: ['2026-09-16', '2026-09-30'] as [string, string],
  });

  it('变化幅度低于阈值时不计入', () => {
    const s = buildPersonScore(
      makePerson({
        dims: [dim('sleep', 'ok', { trends: [trend('sleepMin', TREND_THRESHOLD_PCT - 1)] })],
      }),
    );
    expect(s.factors).toHaveLength(0);
  });

  it('不利方向的变化扣分', () => {
    // sleepMin 极性为 down，下降是不利方向
    const s = buildPersonScore(
      makePerson({ dims: [dim('sleep', 'ok', { trends: [trend('sleepMin', -20)] })] }),
    );
    expect(s.factors).toHaveLength(1);
    expect(s.factors[0].kind).toBe('trend');
    expect(s.factors[0].impact).toBe(8);
  });

  it('有利方向的变化不列入清单', () => {
    // sleepMin 上升是改善，不应扣分也不应列出
    const s = buildPersonScore(
      makePerson({ dims: [dim('sleep', 'ok', { trends: [trend('sleepMin', 20)] })] }),
    );
    expect(s.factors).toHaveLength(0);
  });

  it('极性为 none 的指标只作观察，不扣分', () => {
    // rhr 极性 none，方向含义需结合场景
    const s = buildPersonScore(
      makePerson({ dims: [dim('cardio', 'ok', { trends: [trend('rhr', -20)] })] }),
    );
    expect(s.factors).toHaveLength(1);
    expect(s.factors[0].kind).toBe('watch');
    expect(s.factors[0].impact).toBe(0);
    expect(s.factors[0].basis).toContain('不扣分');
    expect(s.dims[0].score).toBe(100);
  });

  it('单维度趋势扣分封顶 24 分', () => {
    const trends = ['sleepMin', 'deepMin', 'remMin', 'awakeMin'].map((f) => trend(f, -20));
    const s = buildPersonScore(makePerson({ dims: [dim('sleep', 'ok', { trends })] }));
    const total = s.factors.reduce((a, f) => a + f.impact, 0);
    expect(total).toBeLessThanOrEqual(24);
  });

  it('分数夹在 0 到 100', () => {
    const s = buildPersonScore(
      makePerson({
        dims: [
          dim('sleep', 'attention', {
            trends: ['sleepMin', 'deepMin', 'remMin'].map((f) => trend(f, -30)),
          }),
        ],
      }),
    );
    expect(s.dims[0].score).toBeGreaterThanOrEqual(0);
    expect(s.dims[0].score).toBeLessThanOrEqual(100);
  });
});

describe('buildPersonScore — 数据质量不扣健康分', () => {
  it('异常值与未采用字段进 quality，不影响维度分', () => {
    const s = buildPersonScore(
      makePerson({
        dims: [dim('cardio', 'ok')],
        anomalies: [
          {
            field: 'spo2',
            label: '血氧',
            count: 3,
            issue: '单日低于 90%',
            firstDate: '2026-09-05',
            lastDate: '2026-09-20',
          },
        ],
        excluded: [{ field: 'respRate', reason: '原始值 130–145，疑似单位放大 10 倍' }],
        notes: ['睡眠时长为在床时长，不等于实际睡眠时长'],
      }),
    );
    expect(s.dims[0].score).toBe(100);
    expect(s.quality.some((q) => q.kind === 'anomaly')).toBe(true);
    expect(s.quality.some((q) => q.kind === 'excluded')).toBe(true);
    expect(s.quality.some((q) => q.kind === 'note')).toBe(true);
  });
});

describe('personalBand', () => {
  it('少于 5 个点返回 null', () => {
    expect(personalBand([1, 2, 3, 4])).toBeNull();
  });

  it('过滤非有限值', () => {
    // 6 个值里 2 个非有限，剩 4 个 < 5 → 返回 null
    expect(personalBand([1, 2, NaN, 3, Infinity, 4])).toBeNull();
    // 7 个值里 2 个非有限，剩 5 个 → 刚好够
    const b = personalBand([1, 2, NaN, 3, Infinity, 4, 5]);
    expect(b).not.toBeNull();
    expect(b!.n).toBe(5);
  });

  it('给出中位数与四分位', () => {
    const b = personalBand([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(b).not.toBeNull();
    expect(b!.median).toBe(5);
    expect(b!.p25).toBeCloseTo(3, 5);
    expect(b!.p75).toBeCloseTo(7, 5);
    expect(b!.n).toBe(9);
  });

  it('p25 ≤ median ≤ p75', () => {
    const b = personalBand([3, 1, 4, 1, 5, 9, 2, 6, 5, 3, 5]);
    expect(b!.p25).toBeLessThanOrEqual(b!.median);
    expect(b!.median).toBeLessThanOrEqual(b!.p75);
  });
});
