import { chartColors } from '../design/canvasPalette';
import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { EChartsBox } from './EChartsBox';
import { ResponsiveTable } from '../design/components/ResponsiveTable';
import { DemoNote } from '../design/ReviewMode';
import {
  TRIP_HISTORY_BY_FACE,
  buildCurrentTrip,
  judgeTrip,
  type TripBaseline,
  type TripJudgement,
  type TripRecord,
} from '../data/tripHistory';
import type { DemoScenario, ThemeMode, ViewportMode } from '../types/health';

interface CrossTripPanelProps {
  scenario: DemoScenario;
  theme: ThemeMode;
  viewport: ViewportMode;
}

type MetricKey = 'hr' | 'rmssd' | 'sdnn' | 'rr';
type PeriodKey = 'day' | 'week' | 'month';

const METRICS: { key: MetricKey; label: string; unit: string; color: string }[] = [
  { key: 'hr', label: '心率', unit: 'bpm', color: '#1D6EA5' },
  { key: 'rmssd', label: 'PRV (RMSSD)', unit: 'ms', color: '#208EB6' },
  { key: 'sdnn', label: 'SDNN', unit: 'ms', color: '#7B6FE8' },
  { key: 'rr', label: '呼吸频率', unit: '次/分', color: '#B54708' },
];

const PERIODS: { key: PeriodKey; label: string; days: number }[] = [
  { key: 'day', label: '今日', days: 0 },
  { key: 'week', label: '近 7 天', days: 7 },
  { key: 'month', label: '近 30 天', days: 30 },
];

const fmt = (v: number | null, digits = 1): string =>
  v == null || Number.isNaN(v) ? '—' : v.toFixed(digits);

function gradeClass(grade: TripJudgement['grade']): string {
  if (grade === '需就医') return 'bg-red-500/15 text-red-700 dark:text-red-300';
  if (grade === '关注') return 'bg-amber-500/15 text-amber-800 dark:text-amber-300';
  return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
}

/**
 * 全部行程横向比较 + 周期汇总（移植自上一版 demo 的「趋势」页）。
 * 口径：逐行程先判定，再在行程之间做频次与分布汇总；不把多段行程的样本拼接后计算 HRV。
 */
export function CrossTripPanel({ scenario, theme, viewport }: CrossTripPanelProps) {
  const isDark = theme === 'dark';
  // ⚠️ ECharts 走 canvas 2D —— 不认 CSS 变量（非法值被静默忽略 → 渲染成黑色）
  const cc = chartColors(isDark);
  const isMobile = viewport === 'mobile_portrait';
  const [metric, setMetric] = useState<MetricKey>('hr');
  const [period, setPeriod] = useState<PeriodKey>('week');
  const [selectedId, setSelectedId] = useState<string>('current');

  const cardSurface = isDark
    ? 'border-hc-d-line bg-hc-d-card text-slate-100'
    : 'border-hc-line bg-white text-hc-ink dark:text-hc-d-ink shadow-card';

  const { judged, baseline } = useMemo(() => {
    const b: TripBaseline = {
      hr: scenario.user.baselineHR,
      rmssd: scenario.user.baselineRMSSD,
      rr: scenario.user.baselineRR ?? null,
      days: scenario.user.baselineDays,
      building: scenario.user.baselineDays < 7,
      respiratoryHistory: scenario.user.medicalHistory.some((h) => /慢阻肺|哮喘/.test(h)),
    };
    const history = TRIP_HISTORY_BY_FACE[scenario.user.faceId] ?? [];
    const trips: TripRecord[] = [...history, buildCurrentTrip(scenario)];
    return { baseline: b, judged: trips.map((t) => ({ trip: t, j: judgeTrip(t, b) })) };
  }, [scenario]);

  const metricMeta = METRICS.find((m) => m.key === metric) ?? METRICS[0];

  // ResponsiveTable 的行数据是 Record<string, unknown>，用这两个取回原始对象。
  const tripsOf = (row: Record<string, unknown>): TripRecord => row.__trip as TripRecord;
  const judgeOf = (row: Record<string, unknown>): TripJudgement => row.__judge as TripJudgement;

  const chart = useMemo(() => {
    const cats: string[] = [];
    const vals: (number | null)[] = [];
    const meta: { name: string; min: number }[] = [];
    const boundaryIdx: number[] = [];
    // markArea 的二元组在 ECharts 类型里对 label.position 约束较窄，这里按运行时结构构造
    const areas: any[] = [];

    const textColor = cc.text;
    const gridLine = isDark ? 'rgba(51, 65, 85, 0.6)' : 'rgba(226, 232, 240, 0.9)';

    judged.forEach(({ trip }, ti) => {
      const start = cats.length;
      trip.samples.forEach((s) => {
        cats.push(`${s.min}分`);
        vals.push(s[metric]);
        meta.push({ name: `${trip.name}（${trip.date.slice(5)}）`, min: s.min });
      });
      const end = cats.length - 1;
      if (ti > 0) boundaryIdx.push(start);
      areas.push([
        {
          name: `${trip.name} ${trip.date.slice(5)}`,
          xAxis: start,
          itemStyle: { color: ti % 2 ? 'rgba(148,163,184,0.16)' : 'rgba(148,163,184,0.05)' },
          /* ⚠️ 第七阶段：markArea 标签「市区通勤 11-26」也会互相叠 ——
             每段行程一个 insideTop 标签，窄容器里 3 段行程的标签
             在顶部糊成一片（实测手机竖屏）。
             修法：窄容器（≤520px）时**不画 markArea 标签** ——
             行程分段已经有 x 轴刻度（0分/10分/20分）说明，
             顶部的标签在窄屏是纯噪音。宽容器保留。 */
          label: {
            color: textColor,
            fontSize: 16,
            position: 'insideTop',
            show: !isMobile,
          },
        },
        { xAxis: end },
      ]);
    });

    const option: EChartsOption = {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: cc.card,
        borderColor: cc.line,
        textStyle: { color: cc.ink, fontSize: 18 },
        formatter: (params: any) => {
          const arr = Array.isArray(params) ? params : [params];
          const idx = arr[0]?.dataIndex ?? 0;
          const m = meta[idx];
          const v = vals[idx];
          const valueText = v == null ? '本行程无此通道' : `${v} ${metricMeta.unit}`;
          return `${m?.name ?? ''} · 第 ${m?.min ?? 0} 分钟<br/>${metricMeta.label}：${valueText}`;
        },
      },
      grid: { left: 42, right: 16, top: 28, bottom: 26 },
      xAxis: {
        type: 'category',
        data: cats,
        axisLine: { lineStyle: { color: gridLine } },
        /* ⚠️ 第七阶段 G-7 修正：原来 `interval: 3`（固定跳过 3 个）。
           实测手机竖屏（386px）里这张图有 **33 个采样点**，
           绘图区 358px → 每点槽位只有 11px，
           而「10分」这样的标签要 23px —— **每个标签都超宽 2 倍**。
           固定 interval 救不了（它不按像素宽算，只按个数跳），
           必须用 `interval: 'auto'` + `hideOverlap: true` ——
           ECharts 会按**实际文字宽度**决定跳过哪些。
           ⚠️ 上次我用正则只改了「axisLabel: { color, fontSize }」这种写法，
           漏掉了带 interval 的 —— 所以这张图没修到。 */
        axisLabel: { color: textColor, fontSize: 16, interval: 'auto', hideOverlap: true },
        axisTick: { show: false },
      },
      yAxis: {
        type: 'value',
        name: metricMeta.unit,
        nameTextStyle: { color: textColor, fontSize: 16 },
        splitLine: { lineStyle: { color: gridLine, type: 'dashed' } },
        axisLabel: { color: textColor, fontSize: 16, hideOverlap: true },
        scale: true,
      },
      series: [
        {
          name: metricMeta.label,
          type: 'line',
          data: vals,
          connectNulls: false,
          smooth: 0.25,
          symbolSize: 5,
          lineStyle: { color: metricMeta.color, width: 2 },
          itemStyle: { color: metricMeta.color },
          markLine: {
            symbol: 'none',
            silent: true,
            label: { show: false },
            lineStyle: { type: 'dashed', color: gridLine },
            data: boundaryIdx.map((i) => ({ xAxis: i })),
          },
          markArea: { silent: true, data: areas },
        },
      ],
    };

    return option;
  }, [judged, metric, metricMeta, isDark]);

  const selected = useMemo(
    () => judged.find((x) => x.trip.id === selectedId) ?? judged[judged.length - 1],
    [judged, selectedId],
  );

  // 基线刻度条：在个人基线 ±10% 区间内的相对位置（仅作相对偏离，不作绝对阈值判病）
  const scale = useMemo(() => {
    if (!selected || baseline.building || selected.j.hrMean == null) return null;
    const lo = baseline.hr * 0.9;
    const hi = baseline.hr * 1.1;
    const ext = (hi - lo) * 0.38;
    const aLo = lo - ext;
    const aHi = hi + ext;
    const pos = Math.max(0, Math.min(100, ((selected.j.hrMean - aLo) / (aHi - aLo)) * 100));
    const bandLeft = ((lo - aLo) / (aHi - aLo)) * 100;
    const bandWidth = ((hi - lo) / (aHi - aLo)) * 100;

    const hrSamples = judged
      .map((x) => x.j.hrMean)
      .filter((v): v is number => v != null)
      .sort((a, b) => a - b);
    const pct =
      hrSamples.length >= 3
        ? Math.round(
            (hrSamples.filter((v) => v < (selected.j.hrMean as number)).length /
              (hrSamples.length - 1)) *
              100,
          )
        : null;

    return { lo, hi, pos, bandLeft, bandWidth, pct, sampleCount: hrSamples.length };
  }, [selected, baseline, judged]);

  const periodRows = useMemo(() => {
    const cur = new Date(scenario.tripDate).getTime();
    const span = PERIODS.find((p) => p.key === period)?.days ?? 7;
    return judged.filter(({ trip }) => {
      const diff = Math.round((cur - new Date(trip.date).getTime()) / 86400000);
      return diff >= 0 && diff <= span;
    });
  }, [judged, period, scenario.tripDate]);

  const summary = useMemo(() => {
    const totalMin = periodRows.reduce((a, x) => a + x.trip.durationMin, 0);
    const hrs = periodRows.map((x) => x.j.hrMean).filter((v): v is number => v != null);
    const rms = periodRows.map((x) => x.j.rmssdMean).filter((v): v is number => v != null);
    const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);

    const grades: Record<string, number> = { 正常: 0, 关注: 0, 需就医: 0 };
    const dirCount: Record<string, number> = {};
    const condCount: Record<string, number> = {};
    const naCount: Record<string, number> = {};
    let undecidable = 0;

    periodRows.forEach(({ j }) => {
      if (j.undecidable) undecidable += 1;
      else grades[j.grade] = (grades[j.grade] ?? 0) + 1;
      j.directions.forEach((d) => {
        dirCount[d] = (dirCount[d] ?? 0) + 1;
      });
      j.conditions.forEach((c) => {
        if (c.state === 'hit') condCount[c.name] = (condCount[c.name] ?? 0) + 1;
        if (c.state === 'na') naCount[c.name] = (naCount[c.name] ?? 0) + 1;
      });
    });

    return {
      count: periodRows.length,
      totalMin,
      hrAvg: avg(hrs),
      rmssdAvg: avg(rms),
      careTrips: grades['需就医'] ?? 0,
      outOfBase: periodRows.filter((x) => x.j.outOfBaseline).length,
      grades,
      dirCount,
      condCount,
      naCount,
      undecidable,
    };
  }, [periodRows]);

  return (
    <section className={`rounded-card border p-4 ${cardSurface}`}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-verdict font-bold text-hc-brand dark:text-white">
            全部行程横向比较（跨行程）
          </h2>
          <p className="text-xs text-ink-soft dark:text-ink-muted">
            把各段行程按时间顺序横向拼接比较；逐行程先判定，再在行程之间做频次与分布汇总，不把多段行程的样本拼在一起计算
          </p>
        </div>
        <div
          className={`flex flex-wrap items-center rounded-xl p-1 ${
            isDark ? 'bg-slate-800' : 'bg-slate-100'
          }`}
        >
          {METRICS.map((m) => {
            const active = metric === m.key;
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => setMetric(m.key)}
                aria-pressed={active}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  active
                    ? 'bg-hc-brand text-white shadow-sm'
                    : 'text-ink-soft hover:text-slate-800 dark:text-ink-muted dark:hover:text-white'
                }`}
              >
                {/* ⚠️ 第七阶段：选中项**不放大字号**，改用字重区分。
                    原来选中项 text-emph（26px）比未选中 text-meta（20px）大 31%，
                    选中「PRV (RMSSD)」时切换器总宽从 326.6px 涨到 **348px**，
                    超出容器 → flex-wrap 换行，选中项独占第二行（用户截图）。
                    字号放大是「段控件没有层级」的错解 ——
                    段控件的层级本来就由**背景色**表达（选中 = 品牌色实心块），
                    再加字重就够了，不需要动字号。
                    好处：切换器宽度恒定，永远一行。 */}
                <span className={active ? 'font-semibold' : ''}>{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {judged.length < 2 && (
        <div
          className={`mb-3 rounded-xl border border-dashed p-3 text-xs ${
            isDark
              ? 'border-slate-700 bg-slate-900/30 text-ink-muted'
              : 'border-slate-300 bg-slate-50/60 text-ink-soft'
          }`}
        >
          当前档案仅 1 段行程，跨行程比较需 ≥2 段；本页暂只展示本次行程。
        </div>
      )}

      <EChartsBox option={chart} className={isMobile ? 'h-52 w-full' : 'h-60 w-full'} />

      <p className="mt-1 text-note text-ink-muted">
        虚线为行程分隔，底色交替区分各段行程；采样粒度 2 分钟。
        <DemoNote as="span">
          历史行程为演示样本（合成数据，非实测），呼吸频率为人群分布合成值。
        </DemoNote>
      </p>

      {/* 各次行程对比表。
          8 列的宽表格在手机上会横向溢出（实测 min-w-[560px] > 视口 390px），
          改用 ResponsiveTable：窄容器变卡片列表，宽容器仍是表格。 */}
      <div className="mt-3">
        <ResponsiveTable
          columns={[
            {
              key: 'name',
              label: '行程',
              cardTitle: true,
              render: (_v, row) => {
                const t = tripsOf(row);
                return (
                  <div>
                    <div className="font-semibold text-ink">
                      {t.name}
                      {t.isCurrent && (
                        <span className="ml-1.5 rounded-full bg-hc-brand-tint px-1.5 py-0.5 font-semibold text-hc-brand">
                          本次
                        </span>
                      )}
                    </div>
                    <div className="text-note text-ink-muted">{t.route}</div>
                  </div>
                );
              },
            },
            {
              key: 'date',
              label: '日期',
              render: (_v, row) => {
                const t = tripsOf(row);
                return (
                  <span className="font-mono text-ink-soft">
                    {t.date.slice(5)}
                    <div className="text-note text-ink-muted">{t.startTime}</div>
                  </span>
                );
              },
            },
            {
              key: 'duration',
              label: '时长',
              align: 'right',
              render: (_v, row) => {
                const t = tripsOf(row);
                return <span className="font-mono text-ink-soft">{t.durationMin} 分</span>;
              },
            },
            {
              key: 'hrMean',
              label: '心率均值',
              align: 'right',
              render: (_v, row) => (
                <span className="font-mono text-ink-soft">{fmt(judgeOf(row).hrMean)}</span>
              ),
            },
            {
              key: 'hrRange',
              label: '心率区间',
              align: 'right',
              render: (_v, row) => {
                const j = judgeOf(row);
                return (
                  <span className="font-mono text-ink-soft">
                    {fmt(j.hrMin)}–{fmt(j.hrMax)}
                  </span>
                );
              },
            },
            {
              key: 'prv',
              label: 'PRV 均值',
              align: 'right',
              render: (_v, row) => {
                const j = judgeOf(row);
                return (
                  <span className="font-mono text-ink-soft">
                    {j.rmssdMean == null ? '—' : fmt(j.rmssdMean, 0)}
                  </span>
                );
              },
            },
            {
              key: 'events',
              label: '事件',
              align: 'right',
              render: (_v, row) => (
                <span className="font-mono text-ink-soft">{tripsOf(row).eventCount}</span>
              ),
            },
            {
              key: 'grade',
              label: '档位',
              render: (_v, row) => {
                const j = judgeOf(row);
                return j.undecidable ? (
                  <span className="rounded-full bg-hc-sunken px-2 py-0.5 font-semibold text-ink-soft">
                    无法判定
                  </span>
                ) : (
                  <span className={`rounded-full px-2 py-0.5 font-semibold ${gradeClass(j.grade)}`}>
                    {j.grade}
                  </span>
                );
              },
            },
          ]}
          rows={judged.map(({ trip, j }) => ({
            __trip: trip,
            __judge: j,
          }))}
          onRowClick={(row) => setSelectedId(tripsOf(row).id)}
        />
      </div>

      {/* 选中行程：纵向基线刻度 */}
      {selected && (
        <div
          className={`mt-3 rounded-xl border p-3 ${
            isDark ? 'border-slate-700/80 bg-slate-900/40' : 'border-slate-200/80 bg-slate-50/70'
          }`}
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            {/* ⚠️ 第六阶段：原来整卡 11 个文本全是 text-xs（20px）——
                标题「纵向基线对比」、刻度数字 58 / 70、「基线 64 bpm ±10%」、
                结论段完全一样大。改三段式：
                  标题 26px（emph）
                  刻度数字 20px 等宽（meta）
                  结论段 20px（body）
            */}
            <span className="text-emph font-semibold text-hc-brand dark:text-sky-300">
              纵向基线对比 · {selected.trip.name}（{selected.trip.date}）
            </span>
            {selected.j.directions.length > 0 && (
              <span className="text-meta text-ink-soft dark:text-ink-muted">
                命中方向：{selected.j.directions.join('、')}
              </span>
            )}
          </div>

          {baseline.building ? (
            <p className="text-body text-ink-muted">
              个人基线建档中（已累计 {baseline.days} 天，不足 7 天），本段不做纵向对比。
            </p>
          ) : scale ? (
            <>
              <div className="relative h-3 w-full rounded-full bg-slate-200/70 dark:bg-slate-700">
                <div
                  className="absolute top-0 h-3 rounded-full bg-hc-brand/25"
                  style={{ left: `${scale.bandLeft}%`, width: `${scale.bandWidth}%` }}
                />
                <div
                  className="absolute -top-1 h-5 w-1 rounded-full bg-hc-brand dark:bg-sky-400"
                  style={{ left: `${scale.pos}%` }}
                />
              </div>
              <div className="mt-1 flex justify-between font-mono text-meta tabular-nums text-ink-muted">
                <span>{scale.lo.toFixed(0)}</span>
                <span>基线 {baseline.hr} bpm ±10%</span>
                <span>{scale.hi.toFixed(0)}</span>
              </div>
              <p className="mt-1.5 text-body leading-relaxed text-ink-soft dark:text-ink-muted">
                本段心率均值 {fmt(selected.j.hrMean)} bpm，落在个人基线区间 {scale.lo.toFixed(0)}–
                {scale.hi.toFixed(0)} bpm {selected.j.outOfBaseline ? '之外' : '之内'}
                {scale.pct != null
                  ? `；在本人近 ${scale.sampleCount} 段行程样本中的分位为 P${scale.pct}`
                  : `；本人行程样本仅 ${scale.sampleCount} 段（需 ≥3 段），不给分位`}
                。基线只用于判断相对偏离，不作绝对阈值判病。
              </p>
            </>
          ) : (
            <p className="text-body text-ink-muted">本段无心率有效数据，无法做纵向对比。</p>
          )}

          {/* 需就医条件逐条状态 */}
          <div className="mt-2.5 space-y-1">
            {selected.j.conditions.map((c) => (
              <div
                key={c.name}
                className="flex flex-wrap items-baseline justify-between gap-2 text-xs"
              >
                <span className="text-ink-soft dark:text-ink-muted">{c.name}</span>
                <span
                  className={`font-semibold ${
                    c.state === 'hit'
                      ? 'text-red-600 dark:text-red-400'
                      : c.state === 'na'
                        ? 'text-ink-muted'
                        : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {c.state === 'hit' ? '命中' : c.state === 'na' ? '无法判定' : '未命中'}
                  <span className="ml-1 font-normal text-ink-muted">（{c.why}）</span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 周期汇总 */}
      <div className="mt-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-verdict font-bold text-hc-brand dark:text-white">周期汇总</h3>
          <div
            className={`flex items-center rounded-xl p-1 ${
              isDark ? 'bg-slate-800' : 'bg-slate-100'
            }`}
          >
            {PERIODS.map((p) => {
              const active = period === p.key;
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => setPeriod(p.key)}
                  aria-pressed={active}
                  className={`rounded-lg px-2.5 py-1 font-medium transition ${
                    active
                      ? 'bg-hc-brand text-white shadow-sm'
                      : 'text-ink-soft hover:text-slate-800 dark:text-ink-muted dark:hover:text-white'
                  }`}
                >
                  {/* ⚠️ 第七阶段：同上面 —— 选中项不放大字号，只加字重。
                      否则选中长选项时切换器变宽 → 换行。 */}
                  <span className={active ? 'font-semibold' : ''}>{p.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {summary.count === 0 ? (
          <p className="text-xs text-ink-muted">本周期暂无行程数据。</p>
        ) : (
          <>
            {/* ⚠️ 第五阶段：原来 `lg:grid-cols-6` 是**媒体查询** ——
               它评估浏览器窗口宽度（演示 1680px）而不是设备框宽度，
               6 列挤进手机框（每列 ~65px）。改用容器查询：
               <320px → 1 列 | ≥320px → 2 列 | ≥640px → 3 列 | ≥900px → 4 列 | ≥1100px → 6 列 */}
            <div className="hc-grid-wrap">
              <div className="hc-grid-auto hc-cols-6 gap-2">
                {[
                  { v: String(summary.count), l: '行程段数' },
                  { v: String(summary.totalMin), l: '累计分钟' },
                  { v: fmt(summary.hrAvg), l: '心率跨行程均值' },
                  {
                    v: summary.rmssdAvg == null ? '—' : fmt(summary.rmssdAvg, 0),
                    l: 'PRV 跨行程均值',
                  },
                  { v: String(summary.careTrips), l: '需就医行程' },
                  { v: String(summary.outOfBase), l: '心率越出基线区间' },
                ].map((it) => (
                  <div
                    key={it.l}
                    className={`rounded-xl border px-3 py-2 ${
                      isDark
                        ? 'border-slate-700/80 bg-slate-900/40'
                        : 'border-slate-200/80 bg-slate-50/70'
                    }`}
                  >
                    <div className="font-mono text-sm font-bold text-hc-brand dark:text-white">
                      {it.v}
                    </div>
                    <div className="text-xs text-ink-muted">{it.l}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-ink-muted">档位分布</span>
              {(['正常', '关注', '需就医'] as const).map((g) => (
                <span key={g} className={`rounded-full px-2 py-0.5 font-semibold ${gradeClass(g)}`}>
                  {g} {summary.grades[g] ?? 0}
                </span>
              ))}
              {summary.undecidable > 0 && (
                <span className="rounded-full bg-slate-200/70 px-2 py-0.5 font-semibold text-ink-soft dark:bg-slate-700 dark:text-ink-muted">
                  无法判定 {summary.undecidable}
                </span>
              )}
            </div>

            {/* ⚠️ 第五阶段：原来 `sm:grid-cols-2`（媒体查询）——
               演示时窗口 1680px 会误命中，2 列挤进手机框（每列 ~200px），
               文字逐字换行（用户截图「驾驶负荷与紧张：出现于 2 段行程」被拆成竖排）。
               改用容器查询：容器 <320px → 1 列，≥320px → 2 列。 */}
            <div className="hc-grid-wrap mt-2.5">
              <div className="hc-grid-auto hc-cols-2 gap-2">
                <div
                  className={`rounded-xl border p-3 text-xs ${
                    isDark
                      ? 'border-slate-700/80 bg-slate-900/40'
                      : 'border-slate-200/80 bg-slate-50/70'
                  }`}
                >
                  <div className="mb-1 font-semibold text-hc-brand dark:text-sky-300">
                    命中方向频次
                  </div>
                  {Object.keys(summary.dirCount).length ? (
                    <ul className="space-y-0.5 text-ink-soft dark:text-ink-muted">
                      {Object.entries(summary.dirCount).map(([k, v]) => (
                        <li key={k}>
                          {k}：出现于 {v} 段行程
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-ink-muted">本周期各行程均未命中方向。</p>
                  )}
                </div>

                <div
                  className={`rounded-xl border p-3 text-xs ${
                    isDark
                      ? 'border-slate-700/80 bg-slate-900/40'
                      : 'border-slate-200/80 bg-slate-50/70'
                  }`}
                >
                  <div className="mb-1 font-semibold text-hc-brand dark:text-sky-300">
                    需就医条件命中频次
                  </div>
                  {Object.keys(summary.condCount).length ? (
                    <ul className="space-y-0.5 text-ink-soft dark:text-ink-muted">
                      {Object.entries(summary.condCount).map(([k, v]) => (
                        <li key={k}>
                          {k}：{v} 次
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-ink-muted">
                      本周期未命中需就医条件；「未命中」不等于「正常」，数据时长或通道不足的条件仍为无法判定。
                    </p>
                  )}
                  {Object.keys(summary.naCount).length > 0 && (
                    <p className="mt-1 text-ink-muted">
                      无法判定：
                      {Object.entries(summary.naCount)
                        .map(([k, v]) => `${k}（${v} 段）`)
                        .join('；')}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* 口径边界 */}
      <div
        className={`mt-3 rounded-xl border p-3 text-xs leading-relaxed ${
          isDark
            ? 'border-slate-700/80 bg-slate-900/40 text-ink-muted'
            : 'border-slate-200/80 bg-slate-50/70 text-ink-soft'
        }`}
      >
        <div className="mb-1 font-semibold text-hc-brand dark:text-sky-300">跨行程口径与边界</div>
        跨行程比较只在同一指标、同一测量口径下成立；逐拍数据来自不同通道或不同标定方式时，绝对值不可直接相减。HRV
        为短窗指标，跨行程不可拼接求均值，本汇总只做逐行程判定后的频次与分布统计。需就医条件按行程分别判定后再累计次数，档位取各段行程的最高档。呼吸与心率同向共现条件命中时，仅在已知呼吸系统慢病史下升为需就医，否则按关注级处理；条件命中状态如实展示。结论只作风险参考，不作疾病诊断与用药建议。
      </div>
    </section>
  );
}
