import { chartColors } from '../design/canvasPalette';
import { useMemo, useState } from 'react';
import type { EChartsOption } from 'echarts';
import {
  CheckCircle2,
  Code2,
  FileText,
  FileUp,
  Loader2,
  MoonStar,
  Radio,
  ShieldCheck,
  Sparkles,
  Watch,
  X,
} from 'lucide-react';
import { EChartsBox } from './EChartsBox';
import { CrossTripPanel } from './CrossTripPanel';
import { AnimatedNumber } from './AnimatedNumber';
import { DemoNote, DemoOnly } from '../design/ReviewMode';
import type {
  DemoScenario,
  DualTrackScoreBreakdown,
  ThemeMode,
  ViewportMode,
} from '../types/health';

interface TrendsSourcesPageProps {
  scenario: DemoScenario;
  score: DualTrackScoreBreakdown;
  watchConnected: boolean;
  watchAvailable: boolean;
  watchOfflineDays: number;
  hasMedicalHistory: boolean;
  onToggleWatch: () => void;
  onChangeOfflineDays: (days: number) => void;
  onImportCheckup: () => void;
  viewport: ViewportMode;
  theme: ThemeMode;
}

type PeriodKey = 'daily' | 'weekly' | 'monthly';

const OFFLINE_OPTIONS = [
  { days: 0, label: '实时在线 (0天)' },
  { days: 3, label: '断流 3 天' },
  { days: 7, label: '断流 7 天' },
  { days: 14, label: '断流 14 天' },
];

const SAMPLE_PARSED_FINDINGS = [
  { item: '诊室血压', value: '142 / 89 mmHg', status: 'high' as const },
  { item: '腹部超声', value: '轻度脂肪肝（肝实质回声细密增强）', status: 'attention' as const },
  { item: '甘油三酯 (TG)', value: '2.15 mmol/L', status: 'high' as const },
  { item: '既往用药', value: '氨氯地平（规律服用降压药）', status: 'normal' as const },
  { item: '常规心电图', value: '窦性心律，未见明显 ST-T 改变', status: 'normal' as const },
];

export function TrendsSourcesPage({
  scenario,
  score,
  watchConnected,
  watchAvailable,
  watchOfflineDays,
  hasMedicalHistory,
  onToggleWatch,
  onChangeOfflineDays,
  onImportCheckup,
  viewport,
  theme,
}: TrendsSourcesPageProps) {
  const isDark = theme === 'dark';
  // ⚠️ ECharts 走 canvas 2D —— 不认 CSS 变量（非法值被静默忽略 → 渲染成黑色）
  const cc = chartColors(isDark);
  const isMobile = viewport === 'mobile_portrait';
  const [period, setPeriod] = useState<PeriodKey>('daily');
  const [showWatchJson, setShowWatchJson] = useState(false);

  // 体检报告 PDF 模拟解析弹窗状态
  const [modalOpen, setModalOpen] = useState(false);
  const [parseStage, setParseStage] = useState<'idle' | 'parsing' | 'done'>('idle');
  const [selectedFileName, setSelectedFileName] = useState('演示乘员_2026年度体检报告_脱敏.pdf');

  const cardSurface = isDark
    ? 'border-hc-d-line bg-hc-d-card text-slate-100'
    : 'border-hc-line bg-white text-hc-ink dark:text-hc-d-ink shadow-card';

  const trendOption = useMemo<EChartsOption>(() => {
    const dataset = scenario.trends[period];
    const labels = dataset.map((d) => d.label);
    const hrData = dataset.map((d) => d.hr);
    const rmssdData = dataset.map((d) => d.rmssd);
    const baselineData = dataset.map((d) => d.baselineHr);
    const textColor = cc.text;
    const gridLine = isDark ? 'rgba(51, 65, 85, 0.5)' : 'rgba(226, 232, 240, 0.85)';

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: cc.card,
        borderColor: cc.line,
        textStyle: { color: cc.ink, fontSize: 18 },
      },
      legend: {
        // 图例移到图表**下方**。原来放在 top:0 时，3 个系列名（含较长的
        // 「PRV (RMSSD · 个人纵向)」）横向排不下，会与曲线和右侧轴名叠在一起。
        //
        // ⚠️ 第五阶段：手机上（~350px 宽）3 个图例项排成**两行**，
        // 而 grid.bottom 固定 58px 只够「x 轴标签 20px + 图例 1 行 24px」，
        // 于是图例第二行压住 x 轴标签（实测「静息心率均值」「个人心率基线」
        // 叠在「11-25」「11-26」上）。
        // 修法：手机上 legend 用**竖排**（每行 1 项），grid.bottom 加大。
        bottom: 0,
        left: 0,
        right: 0,
        itemGap: 20,
        itemWidth: 18,
        textStyle: { color: textColor, fontSize: 18 },
        ...(isMobile
          ? {
              // 竖排：每行 1 个图例项，宽度够放「PRV (RMSSD · 个人纵向)」
              type: 'scroll' as const,
              orient: 'vertical' as const,
              itemGap: 6,
              itemWidth: 14,
              textStyle: { color: textColor, fontSize: 14 },
            }
          : {}),
      },
      grid: {
        left: 56,
        right: isMobile ? 46 : 60,
        // 顶部留 30px 给左右轴名（bpm / PRV (ms)），字号变大后需要更多空间
        top: 30,
        // 底部留 58px 给 x 轴标签 + 图例（字号 16–18px 后两行都要放得下）
        // ⚠️ 第五阶段：手机上图例是竖排 3 行（~72px），底部要留更多
        bottom: isMobile ? 104 : 58,
      },
      xAxis: {
        type: 'category',
        data: labels,
        axisLine: { lineStyle: { color: gridLine } },
        axisLabel: { color: textColor, fontSize: 16, hideOverlap: true },
      },
      yAxis: [
        {
          type: 'value',
          name: 'bpm',
          // 轴名放在轴末端（middle 居中会压到曲线），并留出间距
          nameLocation: 'end',
          nameGap: 12,
          min: (v) => Math.max(50, Math.floor(v.min - 4)),
          max: (v) => Math.ceil(v.max + 4),
          nameTextStyle: { color: textColor, fontSize: 18, align: 'left' },
          splitLine: { lineStyle: { color: gridLine, type: 'dashed' } },
          axisLabel: { color: textColor, fontSize: 18, hideOverlap: true },
        },
        {
          type: 'value',
          name: 'PRV (ms)',
          nameLocation: 'end',
          nameGap: 12,
          nameTextStyle: { color: textColor, fontSize: 18, align: 'right' },
          splitLine: { show: false },
          axisLabel: { color: textColor, fontSize: 18, hideOverlap: true },
        },
      ],
      series: [
        {
          name: '静息心率均值',
          type: 'line',
          yAxisIndex: 0,
          data: hrData,
          smooth: 0.3,
          symbolSize: 6,
          lineStyle: { color: '#1D6EA5', width: 2.5 },
          itemStyle: { color: '#1D6EA5' },
        },
        {
          name: '个人心率基线',
          type: 'line',
          yAxisIndex: 0,
          data: baselineData,
          showSymbol: false,
          lineStyle: { color: '#667085', width: 1.5, type: 'dashed' },
          itemStyle: { color: '#667085' },
        },
        {
          name: 'PRV (RMSSD · 个人纵向)',
          type: 'bar',
          yAxisIndex: 1,
          barMaxWidth: 22,
          data: rmssdData,
          itemStyle: {
            color: 'rgba(13, 148, 136, 0.28)',
            borderColor: '#208EB6',
            borderWidth: 1,
            borderRadius: [6, 6, 0, 0],
          },
        },
      ],
    };
  }, [scenario.trends, period, isDark]);

  const circadianOption = useMemo<EChartsOption>(() => {
    const data = scenario.trends.circadian24h;
    const textColor = cc.text;
    const gridLine = isDark ? 'rgba(51, 65, 85, 0.5)' : 'rgba(226, 232, 240, 0.85)';

    return {
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        backgroundColor: cc.card,
        borderColor: cc.line,
        textStyle: { color: cc.ink, fontSize: 18 },
      },
      grid: { left: 40, right: 16, top: 26, bottom: 26 },
      xAxis: {
        type: 'category',
        data: data.map((d) => d.hour),
        axisLine: { lineStyle: { color: gridLine } },
        axisLabel: { color: textColor, fontSize: 16, hideOverlap: true },
      },
      yAxis: {
        type: 'value',
        name: 'bpm',
        min: 50,
        max: 90,
        nameTextStyle: { color: textColor, fontSize: 16 },
        splitLine: { lineStyle: { color: gridLine, type: 'dashed' } },
        axisLabel: { color: textColor, fontSize: 16, hideOverlap: true },
      },
      series: [
        {
          name: '24h 昼夜心率曲线',
          type: 'line',
          data: data.map((d) => d.hr),
          smooth: 0.4,
          lineStyle: { color: '#208EB6', width: 2.5 },
          itemStyle: { color: '#208EB6' },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(13, 148, 136, 0.25)' },
                { offset: 1, color: 'rgba(13, 148, 136, 0.02)' },
              ],
            },
          },
          markArea: {
            silent: true,
            data: [
              [
                {
                  name: '夜间睡眠恢复窗',
                  xAxis: '00:00',
                  itemStyle: { color: 'rgba(99, 102, 241, 0.09)' },
                  label: { color: '#7B6FE8', fontSize: 16, position: 'insideTop' },
                },
                { xAxis: '06:00' },
              ],
            ],
          },
        },
      ],
    };
  }, [scenario.trends.circadian24h, isDark]);

  const startMockParse = (fileName: string) => {
    setSelectedFileName(fileName);
    setParseStage('parsing');
    setTimeout(() => {
      setParseStage('done');
    }, 950);
  };

  return (
    <div className="space-y-4">
      {/* 多周期趋势图 */}
      <div className={`hc-grid-wrap rounded-card border p-4 ${cardSurface}`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            {/* ⚠️ 第六阶段：标题 30px 在**演示框**（451px 设备框）里
                「多周期生理漂移与 PRV 恢复趋势」会折成 2 行。
                改用 hc-card-title（容器查询：窄 22px / 宽 30px）。
                注意：不能用媒体查询，它评估浏览器窗口（演示 1680px）。 */}
            <h2 className="hc-card-title text-hc-brand dark:text-white">
              多周期生理漂移与 PRV 恢复趋势
            </h2>
            <p className="text-meta text-ink-soft dark:text-ink-muted">
              基于个人静息基线纵向比对，追踪日 / 周 / 月恢复曲线
            </p>
          </div>
          <div
            className={`flex items-center rounded-xl p-1 ${
              isDark ? 'bg-slate-800' : 'bg-slate-100'
            }`}
          >
            {(['daily', 'weekly', 'monthly'] as PeriodKey[]).map((key) => {
              const label = key === 'daily' ? '近 7 日' : key === 'weekly' ? '近 4 周' : '近 4 月';
              const active = period === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPeriod(key)}
                  aria-pressed={active}
                  className={`rounded-lg px-3 py-1 font-medium transition ${
                    active
                      ? 'bg-hc-brand text-white shadow-sm'
                      : 'text-ink-soft hover:text-slate-800 dark:text-ink-muted dark:hover:text-white'
                  }`}
                >
                  {/* ⚠️ 第七阶段：选中项**不放大字号**，只加字重。
                      原来选中项 text-emph（26px）比未选中 text-meta（20px）大 31%，
                      选中长选项时切换器总宽超出容器 → flex-wrap 换行，
                      选中项独占第二行（用户截图）。
                      段控件的层级本来就由**背景色**表达（选中 = 品牌色实心块），
                      再加字重就够，不需要动字号 ——
                      而且切换器宽度恒定，永远一行。 */}
                  <span className={active ? 'font-semibold' : ''}>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 图例移到了图表下方，容器高度相应加 24px，否则图例会被裁掉。
            ⚠️ 第五阶段：手机上图例是竖排 3 行（~72px），容器再加 56px。 */}
        <EChartsBox
          option={trendOption}
          className={isMobile ? 'h-[23rem] w-full' : 'h-[19.5rem] w-full'}
        />
      </div>

      {/* 全部行程横向比较 + 周期汇总（移植自上一版 demo 的趋势页） */}
      <CrossTripPanel scenario={scenario} theme={theme} viewport={viewport} />

      {/* 手表解锁后的 24 小时昼夜节律对比图 */}
      {watchConnected && scenario.user.watchData && (
        <div className={`rounded-card border p-4 ${cardSurface}`}>
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <MoonStar className="h-4 w-4 text-hc-brand-ink" />
              <h3 className="text-verdict font-bold text-hc-brand dark:text-white">
                24 小时昼夜心率节律（智能手表已解锁）
              </h3>
            </div>
            <span className="rounded-full bg-hc-brand/10 px-2.5 py-0.5 font-mono text-tag font-semibold text-hc-brand-ink">
              昼夜心率差 {scenario.user.watchData.dayNightHrDiffBpm} bpm · 夜间均睡{' '}
              {scenario.user.watchData.avgSleepHours}h
            </span>
          </div>
          <EChartsBox
            option={circadianOption}
            className={isMobile ? 'h-48 w-full' : 'h-52 w-full'}
          />
        </div>
      )}

      {/* 多源数据接入与解析管理区 */}
      <div className={`grid gap-4 ${isMobile ? 'grid-cols-1' : 'grid-cols-2'}`}>
        {/* 智能手表多源融合 + 断流衰减模拟器
            ⚠️ 第六阶段：hc-grid-wrap 让这张卡成为**容器查询**的容器 ——
            标题用 hc-card-title，窄容器（手机框 451px）自动降到 26px，
            避免 30px 时「安卓可穿戴融合（智能手表）」折成两行。
            注意：不能用媒体查询，它评估的是浏览器窗口（演示 1680px）。 */}
        <div
          className={`hc-grid-wrap flex flex-col justify-between rounded-card border p-4 ${cardSurface}`}
        >
          <div className="space-y-3">
            {/* ⚠️ 第六阶段：flex-wrap + 标题块 flex-1 min-w-0 ——
                实测**演示框**两列栅格下每张卡只有 ~350px，
                图标 + 标题 + 按钮挤一行，标题被压成 3 行。
                hc-card-head / hc-card-head-main / hc-card-head-icon 是
                容器查询的挂钩：窄容器（≤520px）下标题块独占整行、图标缩小。 */}
            <div className="hc-card-head flex flex-wrap items-start justify-between gap-2">
              <div className="hc-card-head-main flex min-w-0 flex-1 items-center gap-2.5">
                <div className="hc-card-head-icon shrink-0 rounded-card bg-hc-brand/10 p-2.5 text-hc-brand-ink">
                  <Watch className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  {/* ⚠️ 第六阶段：标题 text-sm（24px）与说明 text-xs（20px）
                      只差 20%，按钮 text-xs（20px）。
                      改：标题 hc-card-title（窄 22px / 中 26px / 宽 30px），说明 20px。 */}
                  <h3 className="hc-card-title text-hc-brand dark:text-white">
                    安卓可穿戴融合（智能手表）
                  </h3>
                  <p className="text-meta text-ink-soft dark:text-ink-muted">
                    {scenario.user.watchData
                      ? scenario.user.watchData.deviceName
                      : '当前 S1 样本无关联腕戴设备'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={!watchAvailable}
                onClick={onToggleWatch}
                className={`shrink-0 whitespace-nowrap rounded-xl px-3 py-1.5 text-meta font-semibold transition ${
                  !watchAvailable
                    ? 'cursor-not-allowed bg-slate-100 text-ink-muted dark:bg-slate-800'
                    : watchConnected
                      ? 'bg-hc-brand text-white shadow-sm hover:bg-hc-brand-ink'
                      : 'border border-hc-brand-ink bg-hc-brand/10 text-hc-brand-ink hover:bg-hc-brand/20'
                }`}
              >
                {watchConnected ? '已融合 · 点击断开' : '一键连接融合'}
              </button>
            </div>

            {scenario.user.watchData && (
              <>
                {/* 同车配对偏倚校准状态 */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs ${
                    isDark ? 'bg-slate-900/60' : 'bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-1.5 text-hc-ink-soft dark:text-slate-300">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    同车配对偏倚自动校准
                  </span>
                  <span className="font-mono font-semibold text-hc-brand dark:text-sky-300">
                    Offset = {scenario.user.watchData.watchOffsetBpm} bpm
                  </span>
                </div>

                {/* 断流衰减模拟器（实时调用 alpha(t) = exp(-lambda * t)）
                    这是调试工具：真实数据接入后由后端算好，不需要在界面上模拟。 */}
                <DemoOnly>
                  <div
                    className={`rounded-xl border p-3 ${
                      isDark
                        ? 'border-slate-700/80 bg-slate-900/40'
                        : 'border-slate-200/80 bg-slate-50/70'
                    }`}
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-bold text-hc-brand dark:text-sky-300">
                        <Radio className="h-3.5 w-3.5 text-hc-brand-ink" />
                        断流平滑衰减模拟 α(t) = e^(-0.08t)
                      </span>
                      {!score.isColdStartBuilding && (
                        <span className="font-mono text-meta font-bold text-hc-brand-ink">
                          当前评分：
                          <AnimatedNumber value={score.finalScore ?? 0} className="text-sm" />
                        </span>
                      )}
                    </div>

                    {/* ⚠️ 第五阶段：`sm:grid-cols-4` 是**媒体查询** —— 演示时窗口
                       1680px 会误命中，4 列挤进设备框。改用容器查询。 */}
                    <div className="hc-grid-wrap">
                      <div className="hc-grid-auto hc-cols-4 gap-1.5">
                        {OFFLINE_OPTIONS.map((opt) => {
                          const active = watchConnected && watchOfflineDays === opt.days;
                          return (
                            <button
                              key={opt.days}
                              type="button"
                              disabled={!watchConnected}
                              onClick={() => onChangeOfflineDays(opt.days)}
                              className={`rounded-lg px-2 py-1.5 text-xs font-medium transition ${
                                !watchConnected
                                  ? 'cursor-not-allowed bg-slate-200/50 text-ink-muted dark:bg-slate-800/50'
                                  : active
                                    ? 'bg-hc-brand text-white shadow-sm'
                                    : isDark
                                      ? 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                                      : 'bg-white text-hc-ink-soft dark:text-hc-d-ink-soft ring-1 ring-slate-200 hover:bg-slate-100'
                              }`}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-meta text-ink-soft dark:text-ink-muted">
                      <span>
                        置信度 α ={' '}
                        <strong className="text-hc-brand dark:text-white">
                          {score.alphaConfidence.toFixed(2)}
                        </strong>
                      </span>
                      <span>
                        有效残差 ={' '}
                        <strong className="text-hc-brand-ink">
                          {score.effectiveWatchDelta >= 0 ? '+' : ''}
                          {score.effectiveWatchDelta.toFixed(1)} 分
                        </strong>
                      </span>
                    </div>
                    <p className="mt-1 text-note text-ink-muted">
                      手表断流后残差权重按指数平滑衰减回落至核心骨架分（
                      {score.baseSkeletonScore ?? '--'}），杜绝分数瞬间弹跳。
                    </p>
                  </div>
                </DemoOnly>

                {/* 导出字段 JSON 预览 */}
                <div>
                  <button
                    type="button"
                    onClick={() => setShowWatchJson((v) => !v)}
                    className="flex items-center gap-1.5 text-xs font-medium text-hc-brand hover:underline dark:text-sky-300"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    <span>{showWatchJson ? '收起手表导出字段结构' : '预览手表导出 JSON 字段'}</span>
                  </button>
                  {showWatchJson && (
                    <pre className="mt-2 max-h-40 overflow-auto rounded-card bg-slate-900 p-3 font-mono text-meta text-emerald-300">
                      {JSON.stringify(scenario.user.watchData, null, 2)}
                    </pre>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* 体检报告与既往病史导入卡
            ⚠️ 第六阶段：hc-grid-wrap 让这张卡成为容器查询的容器（见上面说明）。 */}
        <div
          className={`hc-grid-wrap flex flex-col justify-between rounded-card border p-4 ${cardSurface}`}
        >
          <div className="space-y-3">
            {/* ⚠️ 第六阶段：同上面那张卡 —— 容器查询挂钩让窄容器下
                标题块独占整行、状态药丸换到下一行。 */}
            <div className="hc-card-head flex flex-wrap items-start justify-between gap-2">
              <div className="hc-card-head-main flex min-w-0 flex-1 items-center gap-2.5">
                <div className="hc-card-head-icon shrink-0 rounded-card bg-hc-brand/10 p-2.5 text-hc-brand dark:bg-sky-500/15 dark:text-sky-300">
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  {/* ⚠️ 第六阶段：标题 text-sm（24px）、说明 text-xs（20px）、
                      状态药丸 text-tag（22px）—— 药丸比说明大，比标题只小 2px。
                      改：标题 hc-card-title（窄 22px / 中 26px / 宽 30px），
                      说明 20px，药丸 20px。 */}
                  <h3 className="hc-card-title text-hc-brand dark:text-white">
                    体检报告与既往病史档案
                  </h3>
                  <p className="text-meta text-ink-soft dark:text-ink-muted">
                    支持 PDF / 图片端侧结构化解析，动态激活 L3 慢病专项
                  </p>
                </div>
              </div>
              <span
                className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-meta font-semibold ${
                  hasMedicalHistory
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-100 text-ink-soft dark:bg-slate-800 dark:text-ink-muted'
                }`}
              >
                {hasMedicalHistory ? 'L3 医学背景已激活' : '未录入病史'}
              </span>
            </div>

            {hasMedicalHistory ? (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {(scenario.user.medicalHistory.length > 0
                    ? scenario.user.medicalHistory
                    : ['原发性高血压', '轻度脂肪肝']
                  ).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300"
                    >
                      病史：{tag}
                    </span>
                  ))}
                  {(scenario.user.medications.length > 0
                    ? scenario.user.medications
                    : ['氨氯地平（降压药）']
                  ).map((med) => (
                    <span
                      key={med}
                      className="rounded-full bg-hc-brand/10 px-2.5 py-1 text-xs font-semibold text-hc-brand dark:bg-sky-500/15 dark:text-sky-300"
                    >
                      用药：{med}
                    </span>
                  ))}
                </div>

                <div
                  className={`rounded-xl border p-2.5 text-xs ${
                    isDark ? 'border-slate-700 bg-slate-900/50' : 'border-slate-200 bg-slate-50/80'
                  }`}
                >
                  <div className="mb-1.5 font-semibold text-hc-brand dark:text-sky-300">
                    已提取体检关键异常项（本地脱敏存储）：
                  </div>
                  <div className="space-y-1">
                    {(scenario.user.checkupReport?.extractedFindings ?? SAMPLE_PARSED_FINDINGS).map(
                      (f) => (
                        <div key={f.item} className="flex items-center justify-between text-xs">
                          <span className="text-ink-soft dark:text-ink-muted">{f.item}</span>
                          <span
                            className={`font-mono font-semibold ${
                              f.status === 'high'
                                ? 'text-red-600 dark:text-red-400'
                                : f.status === 'attention'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {f.value}
                          </span>
                        </div>
                      ),
                    )}
                  </div>
                </div>
              </div>
            ) : (
              <div
                className={`rounded-xl border border-dashed p-4 text-center text-xs ${
                  isDark
                    ? 'border-slate-700 bg-slate-900/30 text-ink-muted'
                    : 'border-slate-300 bg-slate-50/60 text-ink-soft'
                }`}
              >
                当前用户无已导入的体检报告，系统保持 3–4 个基础微体检模块收敛展示。
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setParseStage('idle');
              setModalOpen(true);
            }}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-btn bg-hc-brand px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-hc-brand-hover"
          >
            <FileUp className="h-4 w-4" />
            <span>
              上传体检报告 PDF
              <DemoNote as="span"> / 加载脱敏样例解析</DemoNote>
            </span>
          </button>
        </div>
      </div>

      {/* RFI 全品类多源穿戴与家用体检设备接入矩阵。
          ⚠️ 已挪到**外侧产品栏**（2026-12-22 第三阶段）——
          它是 RFI 答复材料（8 大类设备接入状态），不该在车机内屏占版面，
          但按「不要删功能」的要求，内容一点没少，入口在外侧栏随时可开。 */}

      {/* 体检报告 PDF 模拟解析弹窗 */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
          <div
            className={`w-full max-w-lg rounded-card border p-5 shadow-2xl ${
              isDark
                ? 'border-slate-700 bg-hc-ink text-slate-100'
                : 'border-slate-200 bg-white text-hc-ink dark:text-hc-d-ink'
            }`}
          >
            <div className="flex items-center justify-between border-b border-slate-200/80 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-hc-brand-ink" />
                <h3 className="text-verdict font-bold text-hc-brand dark:text-white">
                  端侧体检报告 PDF 结构化解析
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-btn p-1 text-ink-muted hover:bg-slate-100 hover:text-hc-ink-soft dark:text-hc-d-ink-soft dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {parseStage === 'idle' && (
                <>
                  <label
                    className={`flex cursor-pointer flex-col items-center justify-center rounded-card border-2 border-dashed p-6 text-center transition ${
                      isDark
                        ? 'border-slate-700 bg-slate-900/50 hover:border-hc-brand-ink'
                        : 'border-slate-300 bg-slate-50 hover:border-hc-brand-ink'
                    }`}
                  >
                    <FileUp className="h-8 w-8 text-hc-brand-ink" />
                    <span className="mt-2 text-xs font-semibold">
                      点击选择本地体检 PDF / 图片（仅在本地浏览器解析，不上云）
                    </span>
                    <span className="mt-1 text-xs text-ink-muted">支持 .pdf / .png / .jpg</span>
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) startMockParse(file.name);
                      }}
                    />
                  </label>

                  <div className="flex items-center justify-between rounded-card bg-hc-brand/10 p-3">
                    <div className="text-xs">
                      <div className="font-semibold text-hc-brand dark:text-sky-300">
                        或一键加载内置脱敏体检样例
                      </div>
                      <div className="text-xs text-ink-soft dark:text-ink-muted">
                        演示乘员_2026年度体检报告_脱敏.pdf（高血压 + 轻度脂肪肝）
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => startMockParse('演示乘员_2026年度体检报告_脱敏.pdf')}
                      className="rounded-btn bg-hc-brand px-3 py-1.5 text-xs font-semibold text-white hover:bg-hc-brand-ink"
                    >
                      加载样例
                    </button>
                  </div>
                </>
              )}

              {parseStage === 'parsing' && (
                <div className="flex flex-col items-center justify-center py-10 text-center">
                  <Loader2 className="h-9 w-9 animate-spin text-hc-brand-ink" />
                  <p className="mt-3 text-sm font-semibold text-hc-brand dark:text-white">
                    正在端侧解析：{selectedFileName}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    OCR 版面抽取 → 医学实体结构化 → VIP Doctor 指南标签对齐...
                  </p>
                </div>
              )}

              {parseStage === 'done' && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 rounded-btn bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    <ShieldCheck className="h-4 w-4" />
                    <span>解析完成（耗时 0.95s · 零云端上传）：已抽取 5 项结构化医学标签</span>
                  </div>

                  <div className="space-y-1.5 rounded-card border border-slate-200 p-3 dark:border-slate-700">
                    {SAMPLE_PARSED_FINDINGS.map((f) => (
                      <div key={f.item} className="flex items-center justify-between text-xs">
                        <span className="text-ink-soft dark:text-ink-muted">{f.item}</span>
                        <span
                          className={`font-mono font-semibold ${
                            f.status === 'high'
                              ? 'text-red-600 dark:text-red-400'
                              : f.status === 'attention'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {f.value}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setModalOpen(false)}
                      className="rounded-btn border border-slate-200 px-3.5 py-2 text-xs font-medium text-hc-ink-soft dark:text-hc-d-ink-soft hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onImportCheckup();
                        setModalOpen(false);
                      }}
                      className="rounded-btn bg-hc-brand px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-hc-brand-hover"
                    >
                      确认导入并激活 L3 医学增强模式
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
