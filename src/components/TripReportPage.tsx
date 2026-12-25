import { chartColors } from '../design/canvasPalette';
import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Info,
  RefreshCw,
  Route,
  Send,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { EChartsBox } from './EChartsBox';
import { MEDICAL_GUIDELINES } from '../data/guidelines';
import { buildTripReport } from '../engine/tripReportBuilder';
import { ReportModulesSection } from './ReportModulesSection';
import { ReportExportModal } from './ReportExportModal';
import type {
  DemoScenario,
  ModelTier,
  SignalPoint,
  SignalQualityReport,
  StructuredAIReport,
  ThemeMode,
  ViewportMode,
} from '../types/health';

interface TripReportPageProps {
  scenario: DemoScenario;
  processedPoints: SignalPoint[];
  signalReport: SignalQualityReport;
  activeReport: StructuredAIReport;
  modelTier: ModelTier;
  watchConnected: boolean;
  /** 呼吸通道为合成注入时的标注（年龄段 · 性别 · 状态） */
  respSynthNote?: string;
  isRegenerating: boolean;
  streamingFactsPreview: string | null;
  onRegenerateReport: () => void;
  viewport: ViewportMode;
  theme: ThemeMode;
}

export function TripReportPage({
  scenario,
  processedPoints,
  signalReport,
  activeReport,
  modelTier,
  watchConnected,
  respSynthNote,
  isRegenerating,
  streamingFactsPreview,
  onRegenerateReport,
  viewport,
  theme,
}: TripReportPageProps) {
  const isDark = theme === 'dark';
  // ⚠️ ECharts 走 canvas 2D —— 不认 CSS 变量（非法值被静默忽略 → 渲染成黑色）
  const cc = chartColors(isDark);
  const isMobile = viewport === 'mobile_portrait';
  const isS1 = scenario.id === 'S1';

  const [showPrvOverlay, setShowPrvOverlay] = useState(true);
  const [showRespOverlay, setShowRespOverlay] = useState(false);
  const [showFrozenHighlight, setShowFrozenHighlight] = useState(true);
  const [showPhaseLagCurve, setShowPhaseLagCurve] = useState(true);
  const [expandedCitationId, setExpandedCitationId] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);

  const reportData = useMemo(
    () =>
      buildTripReport(
        scenario,
        signalReport,
        activeReport,
        modelTier,
        watchConnected,
        respSynthNote,
      ),
    [scenario, signalReport, activeReport, modelTier, watchConnected, respSynthNote],
  );

  const cardSurface = isDark
    ? 'border-hc-d-line bg-hc-d-card text-slate-100'
    : 'border-hc-line bg-white text-hc-ink dark:text-hc-d-ink shadow-card';

  const chartOption = useMemo<EChartsOption>(() => {
    const timestamps = processedPoints.map((p) => p.timestamp);
    const hrSeries = processedPoints.map((p) => p.hr);
    const rmssdSeries = processedPoints.map((p) => p.rmssd);
    const rrSeries = processedPoints.map((p) => p.rr);
    const nnDerivedHrSeries = processedPoints.map((p) =>
      p.meanNN && p.meanNN > 0 ? Math.round((60000 / p.meanNN) * 100) / 100 : null,
    );

    const hasBaselineBand = scenario.user.baselineDays >= 7;
    const baseLow = Math.round(scenario.user.baselineHR * 0.9 * 10) / 10;
    const baseHigh = Math.round(scenario.user.baselineHR * 1.1 * 10) / 10;

    // 寻找冷启动结束对应的横轴标签
    let coldStartEndLabel = timestamps[0];
    for (const pt of processedPoints) {
      if (pt.sec <= 30) coldStartEndLabel = pt.timestamp;
    }

    // 组装 markArea：0-30s 冷启动区 + 个人基线 ±10% 安全带 + S1 69-73s 冻结帧高亮
    const markAreaData: Array<Array<Record<string, unknown>>> = [];
    if (timestamps.length > 1) {
      markAreaData.push([
        {
          name: '0–30s 冷启动过滤区',
          xAxis: timestamps[0],
          itemStyle: {
            color: isDark ? 'rgba(148, 163, 184, 0.14)' : 'rgba(148, 163, 184, 0.18)',
          },
          label: {
            color: cc.text,
            fontSize: 16,
            /* ⚠️ 原来用 insideTop —— 冷启动区贴在时间轴**左端**，
               它的顶部正好落在 y 轴刻度旁边，文字和刻度叠在一起
               （实测「30」和「冷启动过滤区」重叠）。
               改到 insideBottom：文字落在阴影区内部，远离坐标轴。 */
            position: 'insideBottom',
            offset: [0, -4],
          },
        },
        { xAxis: coldStartEndLabel },
      ]);
    }

    if (hasBaselineBand) {
      markAreaData.push([
        {
          name: `个人基线 ±10% (${baseLow}–${baseHigh})`,
          yAxis: baseLow,
          itemStyle: {
            color: isDark ? 'rgba(13, 148, 136, 0.14)' : 'rgba(13, 148, 136, 0.10)',
          },
          label: {
            color: '#208EB6',
            fontSize: 16,
            position: 'insideTopRight',
          },
        },
        { yAxis: baseHigh },
      ]);
    }

    if (isS1 && showFrozenHighlight) {
      const longestFrozen = [...signalReport.hrFrozenSegments].sort(
        (a, b) => b.durationSec - a.durationSec,
      )[0];
      if (longestFrozen) {
        const startPt = processedPoints.find((p) => p.sec === longestFrozen.startSec);
        const endPt = processedPoints.find((p) => p.sec === longestFrozen.endSec);
        if (startPt && endPt) {
          markAreaData.push([
            {
              name: `${longestFrozen.startSec}–${longestFrozen.endSec}s 冻结帧`,
              xAxis: startPt.timestamp,
              itemStyle: {
                color: 'rgba(220, 38, 38, 0.18)',
                borderColor: 'rgba(220, 38, 38, 0.5)',
                borderWidth: 1,
              },
              label: {
                color: '#B42318',
                fontSize: 16,
                fontWeight: 'bold',
                position: 'insideTop',
              },
            },
            { xAxis: endPt.timestamp },
          ]);
        }
      }
    }

    const series: EChartsOption['series'] = [
      {
        name: '心率 (bpm)',
        type: 'line',
        yAxisIndex: 0,
        data: hrSeries,
        smooth: 0.25,
        showSymbol: false,
        lineStyle: { color: '#1D6EA5', width: 2.4 },
        itemStyle: { color: '#1D6EA5' },
        areaStyle: {
          color: {
            type: 'linear',
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: 'rgba(7, 58, 120, 0.18)' },
              { offset: 1, color: 'rgba(7, 58, 120, 0.01)' },
            ],
          },
        },
        markArea: {
          silent: true,
          data: markAreaData as never,
        },
      },
    ];

    if (isS1 && showFrozenHighlight) {
      const frozenScatterData = processedPoints
        .filter((p) => p.isFrozen && p.hr !== null)
        .map((p) => [p.timestamp, p.hr]);
      series.push({
        name: '冻结帧点位',
        type: 'scatter',
        yAxisIndex: 0,
        data: frozenScatterData,
        symbolSize: 6,
        itemStyle: { color: '#B42318' },
      });
    }

    if (isS1 && showPhaseLagCurve) {
      series.push({
        name: `MeanNN 推算心率 (滞后 ~${signalReport.phaseLagSec ?? 22}s)`,
        type: 'line',
        yAxisIndex: 0,
        data: nnDerivedHrSeries,
        smooth: 0.2,
        showSymbol: false,
        lineStyle: { color: '#7B6FE8', width: 1.6, type: 'dashed' },
        itemStyle: { color: '#7B6FE8' },
      });
    }

    if (showPrvOverlay) {
      series.push({
        name: 'PRV (RMSSD · 个人纵向)',
        type: 'line',
        yAxisIndex: 1,
        data: rmssdSeries,
        smooth: 0.3,
        showSymbol: false,
        lineStyle: { color: '#208EB6', width: 1.8 },
        itemStyle: { color: '#208EB6' },
      });
    }

    if (showRespOverlay && signalReport.hasRespiratoryChannel) {
      series.push({
        name: '呼吸频率 (次/分)',
        type: 'line',
        yAxisIndex: 1,
        data: rrSeries,
        smooth: 0.3,
        showSymbol: false,
        lineStyle: { color: '#B54708', width: 1.6, type: 'dotted' },
        itemStyle: { color: '#B54708' },
      });
    }

    const textColor = cc.text;
    const gridLine = isDark ? 'rgba(51, 65, 85, 0.5)' : 'rgba(226, 232, 240, 0.85)';

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: cc.card,
        borderColor: cc.line,
        textStyle: { color: cc.ink, fontSize: 18 },
        formatter: (params: unknown) => {
          const items = Array.isArray(params) ? params : [];
          if (items.length === 0) return '';
          const idx = (items[0] as { dataIndex?: number }).dataIndex ?? 0;
          const pt = processedPoints[idx];
          if (!pt) return '';
          const hrDelta =
            pt.hr !== null && hasBaselineBand
              ? (((pt.hr - scenario.user.baselineHR) / scenario.user.baselineHR) * 100).toFixed(1)
              : null;
          const lines = [
            `<div style="font-weight:700;margin-bottom:4px;">时间 ${pt.timestamp}（第 ${pt.sec}s）</div>`,
            `<div>心率：<b>${pt.hr !== null ? `${pt.hr.toFixed(1)} bpm` : '空值 (冷启动)'}</b>${
              hrDelta !== null
                ? ` <span style="color:var(--hc-data-1);">(${Number(hrDelta) >= 0 ? '+' : ''}${hrDelta}%)</span>`
                : ''
            }</div>`,
            `<div>PRV (RMSSD)：<b>${pt.rmssd !== null ? `${pt.rmssd.toFixed(1)} ms` : '--'}</b> <span style="font-size:10px;color:var(--hc-ink-mute);">个人纵向</span></div>`,
            `<div>呼吸率：<b>${pt.rr !== null ? `${pt.rr.toFixed(1)} 次/分` : '未接入呼吸通道'}</b></div>`,
            `<div>信号质量 SQI：<b>${pt.sqi !== undefined ? `${Math.round(pt.sqi * 100)}%` : '--'}</b>${
              pt.isColdStart ? ' · <span style="color:#B54708;">冷启动过滤区</span>' : ''
            }${pt.isFrozen ? ' · <span style="color:var(--hc-risk);">冻结帧</span>' : ''}</div>`,
          ];
          return lines.join('');
        },
      },
      legend: {
        top: 0,
        left: 0,
        textStyle: { color: textColor, fontSize: isMobile ? 10 : 11 },
        itemWidth: 14,
        itemHeight: 8,
      },
      grid: {
        left: isMobile ? 38 : 46,
        right: showPrvOverlay || showRespOverlay ? (isMobile ? 38 : 48) : 18,
        top: isMobile ? 48 : 38,
        bottom: 28,
      },
      xAxis: {
        type: 'category',
        data: timestamps,
        boundaryGap: false,
        axisLine: { lineStyle: { color: gridLine } },
        /* ⚠️ 第七阶段 G-7：加 hideOverlap + interval:'auto'。
           实测手机竖屏（386px 框）里 7 个时间标签
           （01:36:01 / 01:36:21 / 01:36:41 …）**全部叠在一起**，
           曲线图上方糊成一片黑。
           ⚠️ 桌面端的 `interval: 2`（固定跳过 2 个）也要换成 'auto' ——
              固定 interval 只按**个数**跳，不按**像素宽**算，
              窄容器里照样叠。ECharts 的 hideOverlap 按**实际文字宽度**判断。 */
        axisLabel: {
          color: textColor,
          fontSize: 16,
          hideOverlap: true,
          interval: 'auto',
        },
      },
      yAxis: [
        {
          type: 'value',
          name: 'bpm',
          /* ⚠️ 轴名默认在轴的顶端（nameLocation 'end'），会**和 legend 重叠**
             —— 实测「心率 (bpm)」和 legend 叠在一起。
             改成轴中部（middle）+ 旋转 90°，既避开 legend 也是常规做法。 */
          nameLocation: 'middle',
          nameGap: isMobile ? 30 : 42,
          nameRotate: 90,
          nameTextStyle: { color: textColor, fontSize: 16 },
          min: (v) => Math.max(45, Math.floor(v.min - 4)),
          max: (v) => Math.ceil(v.max + 4),
          splitLine: { lineStyle: { color: gridLine, type: 'dashed' } },
          axisLabel: { color: textColor, fontSize: 16, hideOverlap: true },
        },
        {
          type: 'value',
          name: showRespOverlay && !showPrvOverlay ? '次/分' : 'ms',
          show: showPrvOverlay || (showRespOverlay && signalReport.hasRespiratoryChannel),
          nameLocation: 'middle',
          nameGap: isMobile ? 26 : 38,
          nameRotate: 90,
          nameTextStyle: { color: textColor, fontSize: 16 },
          splitLine: { show: false },
          axisLabel: { color: textColor, fontSize: 16, hideOverlap: true },
        },
      ],
      series,
    };
  }, [
    processedPoints,
    scenario.user.baselineDays,
    scenario.user.baselineHR,
    isDark,
    isMobile,
    isS1,
    showFrozenHighlight,
    showPhaseLagCurve,
    showPrvOverlay,
    showRespOverlay,
    signalReport.hasRespiratoryChannel,
    signalReport.hrFrozenSegments,
    signalReport.phaseLagSec,
  ]);

  return (
    <>
      <div className="space-y-4">
        {/* 行程元信息头 */}
        <div className={`rounded-card border p-4 ${cardSurface}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-hc-brand dark:text-white">
                  单次行程健康报告
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-tag font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  行车全程静默采集，未弹出干扰提示
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-soft dark:text-ink-muted">
                <span className="flex items-center gap-1">
                  <CalendarClock className="h-3.5 w-3.5 text-hc-brand-ink" />
                  {scenario.tripDate} {scenario.tripTimeRange}（{scenario.tripDurationMin} 分钟）
                </span>
                <span className="flex items-center gap-1">
                  <Route className="h-3.5 w-3.5 text-hc-brand dark:text-sky-400" />
                  {scenario.tripRoute}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <div
                className={`rounded-xl border px-3 py-1.5 ${
                  isDark ? 'border-slate-700 bg-slate-900/60' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="text-meta text-ink-muted">心率有效覆盖率</div>
                {/* ⚠️ 第六阶段：数值 text-sm（24px）比标签 text-meta（20px）只大 20%，
                    分不出主次。改：数值 text-emph（26px）+ 等宽数字。 */}
                <div className="font-mono text-emph font-bold tabular-nums text-hc-brand dark:text-sky-300">
                  {signalReport.hrCoveragePct}%（{signalReport.validHrCount}/
                  {signalReport.totalPoints}）
                </div>
              </div>
              <div
                className={`rounded-xl border px-3 py-1.5 ${
                  isDark ? 'border-slate-700 bg-slate-900/60' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="text-meta text-ink-muted">有效心率均值</div>
                <div className="font-mono text-emph font-bold tabular-nums text-hc-brand-ink">
                  {signalReport.meanHrValid ?? '--'} bpm
                </div>
              </div>

              <button
                type="button"
                onClick={() => setExportOpen(true)}
                className="inline-flex items-center gap-1.5 self-center rounded-btn bg-hc-brand px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-hc-brand-hover"
              >
                <Send className="h-3.5 w-3.5" />
                <span>生成并发送健康报告</span>
              </button>
            </div>
          </div>
        </div>

        {/* ECharts 多通道趋势图卡片 */}
        <div className={`rounded-card border p-4 ${cardSurface}`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              {/* ⚠️ 第六阶段：标题 text-sm（24px）比说明 text-xs（20px）只大 20%。
                  改：标题 text-verdict（30px），说明 text-meta（20px）。 */}
              <h3 className="text-verdict font-bold text-hc-brand dark:text-white">
                行程多通道生命体征趋势
              </h3>
              <p className="text-meta text-ink-soft dark:text-ink-muted">
                {isS1
                  ? '真实加载 example.csv（181s）：已自动标注 0–30s 冷启动区、69–73s 冻结帧与 22s 滑窗相位差'
                  : '绿色阴影为个人静息心率 ±10% 安全带，浅灰区为前 30s 冷启动过滤区'}
              </p>
              {respSynthNote && (
                <p className="mt-1 inline-block rounded-full bg-amber-500/15 px-2.5 py-0.5 text-meta font-semibold text-amber-800 dark:text-amber-300">
                  呼吸通道：{respSynthNote}
                </p>
              )}
            </div>

            {/* 通道叠加控制项 */}
            <div className="flex flex-wrap items-center gap-2 text-meta">
              <label className="flex cursor-pointer items-center gap-1.5 rounded-btn border border-slate-200 px-2.5 py-1 dark:border-slate-700">
                <input
                  type="checkbox"
                  checked={showPrvOverlay}
                  onChange={(e) => setShowPrvOverlay(e.target.checked)}
                  className="accent-hc-data-1"
                />
                <span>PRV (RMSSD)</span>
              </label>

              <label
                title={
                  signalReport.hasRespiratoryChannel
                    ? '叠加独立呼吸率通道'
                    : '当前样本未接入独立呼吸通道（严禁由 HRV 反推）'
                }
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 ${
                  signalReport.hasRespiratoryChannel
                    ? 'cursor-pointer border-slate-200 dark:border-slate-700'
                    : 'cursor-not-allowed border-slate-200/60 text-ink-muted dark:border-slate-800'
                }`}
              >
                <input
                  type="checkbox"
                  disabled={!signalReport.hasRespiratoryChannel}
                  checked={showRespOverlay && signalReport.hasRespiratoryChannel}
                  onChange={(e) => setShowRespOverlay(e.target.checked)}
                  className="accent-amber-600"
                />
                <span>{signalReport.hasRespiratoryChannel ? '呼吸频率' : '无呼吸通道'}</span>
              </label>

              {isS1 && (
                <>
                  <label className="flex cursor-pointer items-center gap-1.5 rounded-btn border border-red-200 bg-red-50/60 px-2.5 py-1 text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
                    <input
                      type="checkbox"
                      checked={showFrozenHighlight}
                      onChange={(e) => setShowFrozenHighlight(e.target.checked)}
                      className="accent-red-600"
                    />
                    <span>69–73s 冻结帧</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-1.5 rounded-btn border border-indigo-200 bg-indigo-50/60 px-2.5 py-1 text-indigo-700 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-300">
                    <input
                      type="checkbox"
                      checked={showPhaseLagCurve}
                      onChange={(e) => setShowPhaseLagCurve(e.target.checked)}
                      className="accent-indigo-600"
                    />
                    <span>22s 相位差对照</span>
                  </label>
                </>
              )}
            </div>
          </div>

          <EChartsBox option={chartOption} className={isMobile ? 'h-64 w-full' : 'h-72 w-full'} />

          {/* 口径提示：浅橙底 + 橙色小标题（短标签），正文走 L2 */}
          {signalReport.rmssdExceedsEcgNorm && (
            <div className="mt-2.5 flex items-start gap-2 rounded-btn bg-amber-500/10 px-3 py-2 text-xs text-hc-ink-soft dark:text-hc-d-ink-soft">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                <strong className="text-amber-800 dark:text-amber-300">PRV 口径提示：</strong>
                本样本短窗 PRV 均值 RMSSD = {signalReport.meanRmssdValid} ms， 受非接触 rPPG
                短窗与滑窗滤波特性影响，
                <strong>不宜直接对标 5 分钟 ECG 常模，仅作个人纵向对比</strong>。
              </span>
            </div>
          )}
        </div>

        {/* 四段式受控端侧医疗大模型解读卡片 */}
        <div className={`rounded-card border p-5 ${cardSurface}`}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Sparkles className="h-4 w-4 text-hc-brand-ink" />
              {/* ⚠️ 第六阶段：标题 text-sm（24px），两个徽标 text-tag（22px）——
                  徽标只比标题小 2px，等于没有层级。
                  改：标题 text-verdict（30px），两个徽标 text-meta（20px）。 */}
              <h3 className="text-verdict font-bold text-hc-brand dark:text-white">
                HealthCopilot 四段式受控解读
              </h3>
              <span className="rounded-full bg-hc-brand/10 px-2 py-0.5 text-meta font-semibold text-hc-brand dark:bg-sky-500/15 dark:text-sky-300">
                {modelTier === '10B_STANDARD' ? '基础 7B 蒸馏版' : '选装 30B 增强版'} ·{' '}
                {activeReport.latencyMs}ms
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-meta font-semibold ${
                  activeReport.safetyAudit.unverifiedGates.length > 0
                    ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300'
                    : 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                <ShieldCheck className="h-3 w-3" />
                {activeReport.safetyAudit.unverifiedGates.length > 0
                  ? `门控未验证（${activeReport.safetyAudit.unverifiedGates.length} 道）`
                  : `门控 ${activeReport.safetyAudit.gatesPassed.length} 道通过`}
              </span>
            </div>

            <button
              type="button"
              disabled={isRegenerating}
              onClick={onRegenerateReport}
              className="inline-flex items-center gap-1.5 rounded-btn border border-hc-brand/30 bg-hc-brand/5 px-3 py-1.5 text-xs font-semibold text-hc-brand transition hover:bg-hc-brand/10 disabled:opacity-50 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-300"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isRegenerating ? 'animate-spin' : ''}`} />
              <span>{isRegenerating ? '端侧流式生成中...' : '重新生成解读'}</span>
            </button>
          </div>

          <div className="space-y-4 text-xs leading-relaxed">
            {/* 1. 数据客观事实 */}
            <div className={`rounded-xl p-3.5 ${isDark ? 'bg-slate-900/60' : 'bg-slate-50/90'}`}>
              <div className="mb-1 text-xs font-bold text-hc-brand dark:text-sky-300">
                ① 数据客观事实
              </div>
              <p className="text-hc-ink-soft dark:text-slate-200">
                {streamingFactsPreview !== null ? streamingFactsPreview : activeReport.facts}
                {isRegenerating && (
                  <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse bg-hc-brand align-middle" />
                )}
              </p>
            </div>

            {/* 2. 可能原因分析 */}
            <div>
              <div className="mb-1.5 text-xs font-bold text-hc-brand dark:text-sky-300">
                ② 可能原因分析（非病理诱因优先）
              </div>
              <ul className="space-y-1.5 pl-4 text-hc-ink-soft dark:text-slate-300">
                {activeReport.possibleCauses.map((cause, idx) => (
                  <li key={idx} className="list-disc">
                    {cause}
                  </li>
                ))}
              </ul>
            </div>

            {/* 3. 可执行低风险建议 + 医学指南出处徽章 */}
            <div>
              <div className="mb-1.5 text-xs font-bold text-hc-brand dark:text-sky-300">
                ③ 可执行低风险建议（附 VIP Doctor 医学指南溯源）
              </div>
              <div className="space-y-2.5">
                {activeReport.actionableAdvice.map((adv, idx) => {
                  const snippet = adv.citationId ? MEDICAL_GUIDELINES[adv.citationId] : undefined;
                  const isExpanded = expandedCitationId === `${idx}_${adv.citationId}`;
                  return (
                    <div
                      key={idx}
                      className={`rounded-xl border p-3 ${
                        isDark
                          ? 'border-slate-700/80 bg-slate-900/40'
                          : 'border-slate-200/80 bg-white'
                      }`}
                    >
                      <p className="text-hc-ink-soft dark:text-slate-200">{adv.text}</p>
                      {adv.citation && (
                        <div className="mt-2">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedCitationId(isExpanded ? null : `${idx}_${adv.citationId}`)
                            }
                            className="inline-flex items-center gap-1 rounded-full bg-hc-brand/10 px-2.5 py-1 text-xs font-semibold text-hc-brand-ink transition hover:bg-hc-brand/20"
                          >
                            <BookOpen className="h-3 w-3" />
                            <span>{adv.citation}</span>
                            {isExpanded ? (
                              <ChevronUp className="h-3 w-3" />
                            ) : (
                              <ChevronDown className="h-3 w-3" />
                            )}
                          </button>
                          {isExpanded && snippet && (
                            <div
                              className={`mt-2 rounded-lg border-l-2 border-hc-brand-ink px-3 py-2 text-xs ${
                                isDark
                                  ? 'bg-slate-800/80 text-slate-300'
                                  : 'bg-teal-50/60 text-hc-ink-soft dark:text-hc-d-ink-soft'
                              }`}
                            >
                              <div className="font-semibold text-hc-brand dark:text-sky-300">
                                {snippet.organization}（{snippet.year}）
                              </div>
                              <p className="mt-1 leading-relaxed">{snippet.excerpt}</p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 4. 明确就医与免责边界

                ⚠️ 橙色只做短标签：卡片保留浅橙底（表示「边界提示」），
                标题用橙（短标签），整段正文走 L2。 */}
            <div className="rounded-card border border-amber-200 bg-amber-50/80 p-3 dark:border-amber-900/50 dark:bg-amber-950/30">
              <div className="mb-1 text-xs font-bold text-amber-800 dark:text-amber-300">
                ④ 明确就医与非诊断边界提示
              </div>
              <p className="text-hc-ink-soft dark:text-hc-d-ink-soft">
                {activeReport.medicalBoundary}
              </p>
            </div>
          </div>

          {/* 报告页脚双 Logo 联合署名 */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/70 pt-3.5 dark:border-slate-800">
            <div className="flex items-center gap-2.5 rounded-btn bg-white px-3 py-1.5 ring-1 ring-slate-200/80">
              <img
                src="./Logo-1.png"
                alt="中国科学院杭州医学研究所"
                className="h-5 w-auto max-w-[100px] object-contain"
              />
              <span className="h-3.5 w-px bg-slate-200" />
              <img
                src="./Logo-2.png"
                alt="人工智能与智慧医疗中心"
                className="h-4 w-auto max-w-[105px] object-contain"
              />
            </div>
            <span className="text-xs text-ink-muted">
              HealthCopilot 端侧合规报告 ·{' '}
              {activeReport.safetyAudit.unverifiedGates.length > 0
                ? `六类医疗安全门控未验证（${activeReport.safetyAudit.unverifiedGates.length} 道）`
                : '六类医疗安全门控已全量通过'}
            </span>
          </div>
        </div>

        {/* 报告正文：模块明细 / 需就医条件 / 三层建议 / 数据与边界 / 链路与规则 / 三条底线 */}
        <ReportModulesSection data={reportData} theme={theme} viewport={viewport} />
      </div>

      {/* 生成健康报告 → 发送到用户手机
        放在 space-y 容器之外：弹窗以屏幕框为包含块铺满整屏，
        不能被 space-y-4 的 margin-top 推移。 */}
      <ReportExportModal
        open={exportOpen}
        data={reportData}
        scenario={scenario}
        points={processedPoints}
        theme={theme}
        viewport={viewport}
        onClose={() => setExportOpen(false)}
      />
    </>
  );
}
