import { chartColors } from '../design/canvasPalette';
import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import { ChevronDown, ChevronUp, Dices, RotateCcw, Wind } from 'lucide-react';
import { EChartsBox } from './EChartsBox';
import {
  RESP_AGE_BANDS,
  RESP_SEXES,
  RESP_STATES,
  synthesizeRespiration,
  type RespSynthParams,
} from '../engine/respirationSynth';
import type { SignalPoint, ThemeMode, ViewportMode } from '../types/health';

interface RespirationSynthPanelProps {
  /** 当前剧本的原始信号点（预览与合成都以它为骨架） */
  points: SignalPoint[];
  params: RespSynthParams;
  applied: boolean;
  /** 剧本本身是否已带呼吸通道 */
  scenarioHasRr: boolean;
  scenarioId: string;
  theme: ThemeMode;
  viewport: ViewportMode;
  onChangeParams: (next: RespSynthParams) => void;
  onApply: () => void;
  onReset: () => void;
}

/**
 * 呼吸数据合成器（主界面入口）。
 * 合成数据，非实测：用于给无独立呼吸通道的样本补一条可参数化的呼吸通道，
 * 演示与验证呼吸模块降级、同向共现就医条件与 RFI 呼吸分节逻辑。
 */
export function RespirationSynthPanel({
  points,
  params,
  applied,
  scenarioHasRr,
  scenarioId,
  theme,
  viewport,
  onChangeParams,
  onApply,
  onReset,
}: RespirationSynthPanelProps) {
  const isDark = theme === 'dark';
  // ⚠️ ECharts 走 canvas 2D —— 不认 CSS 变量（非法值被静默忽略 → 渲染成黑色）
  const cc = chartColors(isDark);
  const isMobile = viewport === 'mobile_portrait';
  const [expanded, setExpanded] = useState(false);

  const preview = useMemo(() => synthesizeRespiration(points, params), [points, params]);

  const cardSurface = isDark
    ? 'border-hc-d-line bg-hc-d-card text-slate-100'
    : 'border-hc-line bg-white text-hc-ink dark:text-hc-d-ink shadow-card';
  const subSurface = isDark ? 'bg-slate-900/60' : 'bg-slate-50';
  const muted = 'text-ink-soft dark:text-ink-muted';

  const chartOption = useMemo<EChartsOption>(() => {
    const timestamps = preview.points.map((p) => p.timestamp);
    const textColor = cc.text;
    const gridLine = isDark ? 'rgba(51,65,85,0.5)' : 'rgba(226,232,240,0.85)';
    const rrSeries: Record<string, unknown> = {
      name: '呼吸频率（合成）',
      type: 'line',
      yAxisIndex: 0,
      data: preview.values,
      smooth: 0.3,
      showSymbol: false,
      lineStyle: { color: '#B54708', width: 2.2 },
      itemStyle: { color: '#B54708' },
    };
    if (preview.rrCoThreshold != null) {
      rrSeries.markLine = {
        silent: true,
        symbol: 'none',
        lineStyle: { type: 'dashed', color: '#B54708' },
        label: {
          formatter: `呼吸起始段 +10%（${preview.rrCoThreshold}）`,
          fontSize: 16,
          color: '#B54708',
          position: 'insideEndTop',
        },
        data: [{ yAxis: preview.rrCoThreshold }],
      };
    }
    const hrSeries: Record<string, unknown> = {
      name: '心率（当前剧本）',
      type: 'line',
      yAxisIndex: 1,
      data: preview.points.map((p) => p.hr),
      smooth: 0.25,
      showSymbol: false,
      lineStyle: { color: '#1D6EA5', width: 1.6, type: 'dashed' },
      itemStyle: { color: '#1D6EA5' },
    };
    if (preview.hrCoThreshold != null) {
      hrSeries.markLine = {
        silent: true,
        symbol: 'none',
        lineStyle: { type: 'dashed', color: '#1D6EA5' },
        label: {
          formatter: `心率起始段 +10%（${preview.hrCoThreshold}）`,
          fontSize: 16,
          color: '#1D6EA5',
          position: 'insideEndBottom',
        },
        data: [{ yAxis: preview.hrCoThreshold }],
      };
    }

    return {
      backgroundColor: 'transparent',
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: textColor, fontSize: 18 },
        itemWidth: 14,
        itemHeight: 8,
      },
      grid: { left: isMobile ? 38 : 44, right: isMobile ? 38 : 46, top: 34, bottom: 26 },
      tooltip: { trigger: 'axis' },
      xAxis: {
        type: 'category',
        data: timestamps,
        boundaryGap: false,
        axisLine: { lineStyle: { color: gridLine } },
        axisLabel: { color: textColor, fontSize: 16, hideOverlap: true },
      },
      yAxis: [
        {
          type: 'value',
          name: '次/分',
          scale: true,
          /* 轴名放轴中部 —— 默认的 'end'（顶端）会撞上 legend */
          nameLocation: 'middle',
          nameRotate: 90,
          nameGap: 34,
          nameTextStyle: { color: textColor, fontSize: 16 },
          splitLine: { lineStyle: { color: gridLine, type: 'dashed' } },
          axisLabel: { color: textColor, fontSize: 16, hideOverlap: true },
        },
        {
          type: 'value',
          name: 'bpm',
          scale: true,
          nameLocation: 'middle',
          nameRotate: 90,
          nameGap: 34,
          nameTextStyle: { color: textColor, fontSize: 16 },
          splitLine: { show: false },
          axisLabel: { color: textColor, fontSize: 16, hideOverlap: true },
        },
      ],
      series: [rrSeries, hrSeries] as EChartsOption['series'],
    };
  }, [preview, isDark, isMobile]);

  const chipCls = (active: boolean) =>
    `rounded-pill border px-3 py-1 text-tag font-semibold transition ${
      active
        ? 'border-hc-brand bg-hc-brand text-white'
        : isDark
          ? 'border-hc-d-line bg-slate-900/60 text-slate-200 hover:border-hc-brand-ink'
          : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft hover:border-hc-brand/50'
    }`;

  const fmt = (v: number | null, digits = 1) => (v == null ? '—' : v.toFixed(digits));

  return (
    <div className={`rounded-card border p-3.5 ${cardSurface}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-body font-bold text-hc-brand dark:text-sky-300">
            <Wind className="h-4 w-4 text-hc-brand-ink" />
            呼吸数据合成器
          </span>
          <span className="rounded-pill bg-amber-500/15 px-2.5 py-0.5 text-tag font-semibold text-amber-800 dark:text-amber-300">
            演示数据源 · 合成数据非实测
          </span>
          <span
            className={`rounded-pill px-2.5 py-0.5 text-tag font-semibold ${
              applied
                ? 'bg-hc-brand/15 text-hc-brand-ink'
                : 'bg-slate-200/70 text-ink-soft dark:bg-slate-700 dark:text-ink-muted'
            }`}
          >
            {applied ? `已注入：${preview.label}` : '未注入 · 使用剧本自带数据'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {applied && (
            <button
              type="button"
              onClick={onReset}
              className={`inline-flex items-center gap-1 rounded-btn border px-3 py-1.5 text-tag font-semibold transition ${
                isDark
                  ? 'border-hc-d-line bg-slate-900/60 text-slate-200 hover:border-hc-brand-ink'
                  : 'border-hc-line bg-white text-hc-brand hover:border-hc-brand/50'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              恢复原数据
            </button>
          )}
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-btn border px-3 py-1.5 text-tag font-semibold transition ${
              isDark
                ? 'border-hc-d-line bg-slate-900/60 text-slate-200 hover:border-hc-brand-ink'
                : 'border-hc-line bg-white text-hc-brand hover:border-hc-brand/50'
            }`}
          >
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
            {expanded ? '收起' : '展开合成器'}
          </button>
        </div>
      </div>

      {!expanded && (
        <p className={`mt-2 text-note ${muted}`}>
          {scenarioHasRr
            ? `当前剧本 ${scenarioId} 自带合成呼吸通道；可在此改用「年龄段 × 性别 × 状态」参数重新合成并注入。`
            : `当前剧本 ${scenarioId} 无独立呼吸通道（实测样本），呼吸模块处于诚实降级；可在此合成一条呼吸通道并注入。`}
        </p>
      )}

      {expanded && (
        <div className="mt-3 space-y-3">
          {/* 年龄段 */}
          <div>
            <div className={`mb-1.5 text-tag font-semibold ${muted}`}>年龄段</div>
            <div className="flex flex-wrap gap-1.5">
              {RESP_AGE_BANDS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => onChangeParams({ ...params, ageBand: a.id })}
                  className={chipCls(params.ageBand === a.id)}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </div>

          {/* 性别 */}
          <div>
            <div className={`mb-1.5 text-tag font-semibold ${muted}`}>性别</div>
            <div className="flex flex-wrap gap-1.5">
              {RESP_SEXES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onChangeParams({ ...params, sex: s.id })}
                  className={chipCls(params.sex === s.id)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* 状态 */}
          <div>
            <div className={`mb-1.5 text-tag font-semibold ${muted}`}>状态</div>
            <div className="flex flex-wrap gap-1.5">
              {RESP_STATES.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onChangeParams({ ...params, state: s.id })}
                  className={chipCls(params.state === s.id)}
                >
                  {s.label}
                </button>
              ))}
            </div>
            <p className={`mt-1.5 text-note ${muted}`}>{preview.stateDesc}</p>
          </div>

          {/* 预览图 */}
          <div className={`rounded-btn p-3 ${subSurface}`}>
            <EChartsBox option={chartOption} className={isMobile ? 'h-52 w-full' : 'h-56 w-full'} />
          </div>

          {/* 读数
              ⚠️ 第五阶段：`sm:grid-cols-3` 是**媒体查询** —— 演示时窗口 1680px
              会误命中，3 列挤进设备框。改用容器查询。 */}
          <div className="hc-grid-wrap">
            <div className="hc-grid-auto hc-cols-3 gap-2">
              <div className={`rounded-btn px-3 py-2 ${subSurface}`}>
                <div className="font-mono text-body font-bold text-hc-brand dark:text-white">
                  {fmt(preview.baselineRr)} 次/分
                </div>
                <div className="text-tag text-ink-muted">合成个人呼吸基线</div>
              </div>
              <div className={`rounded-btn px-3 py-2 ${subSurface}`}>
                <div className="font-mono text-body font-bold text-hc-brand dark:text-white">
                  {fmt(preview.meanRr)} 次/分
                </div>
                <div className="text-tag text-ink-muted">
                  本次均值（{fmt(preview.minRr)}–{fmt(preview.maxRr)}）
                </div>
              </div>
              <div className={`rounded-btn px-3 py-2 ${subSurface}`}>
                <div className="font-mono text-body font-bold text-hc-brand-ink">
                  {preview.coSecEstimate} 秒
                </div>
                <div className="text-tag text-ink-muted">同向共现估算（门槛 300 秒）</div>
              </div>
            </div>
          </div>

          {/* 动作 */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onApply}
              disabled={applied}
              className="inline-flex h-11 items-center gap-1.5 rounded-btn bg-hc-brand px-4 text-body font-semibold text-white transition hover:bg-hc-brand-hover disabled:opacity-50"
            >
              {applied ? '已注入本次演示' : '应用到本次演示'}
            </button>
            <button
              type="button"
              onClick={onReset}
              disabled={!applied}
              className={`inline-flex h-11 items-center gap-1.5 rounded-btn border px-4 text-body font-semibold transition disabled:opacity-50 ${
                isDark
                  ? 'border-hc-d-line bg-slate-900/60 text-slate-200 hover:border-hc-brand-ink'
                  : 'border-hc-line bg-white text-hc-brand hover:border-hc-brand/50'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              恢复剧本原数据
            </button>
            <button
              type="button"
              onClick={() => onChangeParams({ ...params, seed: params.seed + 1 })}
              className={`inline-flex h-11 items-center gap-1.5 rounded-btn border px-3 text-body font-semibold transition ${
                isDark
                  ? 'border-hc-d-line bg-slate-900/60 text-slate-200 hover:border-hc-brand-ink'
                  : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft hover:border-hc-brand/50'
              }`}
            >
              <Dices className="h-3.5 w-3.5" />
              换一组随机细节（种子 #{params.seed}）
            </button>
          </div>

          <p className={`text-tag leading-relaxed ${muted}`}>
            口径：全部为合成数据，非实测。基线与状态偏移为演示用经验参数，不是临床常模，不得用于任何医学判断；
            呼吸通道按独立通道处理，不由 HRV / PRV 反推；心率为空的点不编造呼吸值，前 30
            秒按冷启动爬坡处理。
            注入后报告与页面会标注「呼吸通道：合成数据」，可用「恢复剧本原数据」一键还原。
          </p>
        </div>
      )}
    </div>
  );
}
