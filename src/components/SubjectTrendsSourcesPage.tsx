/**
 * 受试者视角的「趋势与多源」页。
 *
 * 主驾（车端演示）视角这一页仍是 demo 原来的行程趋势与多源接入演示；
 * 受试者视角换成我们自己的健康分析：逐日趋势、数据完整度、数据源覆盖与跨源对照，
 * 数据全部来自「周期健康评分」站点那套（src/health）。
 *
 * 页面顶上有两个控件：
 * - 受试者下拉框（7 位）—— 绑全局受试者状态，就地换人；
 * - 统计窗口（整周期 / 近 14 天 / 近 7 天）—— 与总览页、报告页共用同一窗口。
 */
import { useMemo } from 'react';
import type { EChartsOption } from 'echarts';
import { EChartsBox } from './EChartsBox';
import { chartColors } from '../design/canvasPalette';
import { WindowTabs } from './SubjectHealthPages';
import { SubjectPicker } from '../health/components/SubjectPicker';
import { SourceScope } from '../health/components/SourceScope';
import { TrendSection } from '../health/components/report/Sections';
import { withVerdict } from '../health/effectiveScore';
import { viewOf } from '../health/model';
import { resolveVerdict } from '../health/verdictLogic';
import { windowDef, type WindowKey } from '../health/window';
import type { ThemeMode, ViewportMode } from '../types/health';

/** 四个主力指标的逐日曲线。单位差别大 → 心率与血氧走左轴，步数与睡眠走右轴。 */
const SERIES = [
  { field: 'rhr', label: '静息心率', unit: 'bpm', axis: 0, color: '#E11D48' },
  { field: 'spo2Avg', label: '平均血氧', unit: '%', axis: 0, color: '#0EA5E9' },
  { field: 'sleepMin', label: '睡眠时长', unit: '分钟', axis: 1, color: '#6366F1' },
  { field: 'steps', label: '日步数', unit: '步', axis: 1, color: '#0D9488' },
] as const;

export function SubjectTrendsSourcesPage({
  code,
  windowKey,
  onWindowChange,
  onChangeSubject,
  theme,
  viewport,
}: {
  /** 受试者代号（A–G） */
  code: string;
  windowKey: WindowKey;
  onWindowChange: (key: WindowKey) => void;
  /** 换受试者（绑全局状态） */
  onChangeSubject: (code: string) => void;
  theme: ThemeMode;
  viewport: ViewportMode;
}) {
  const isDark = theme === 'dark';
  const isMobile = viewport === 'mobile_portrait';
  const cc = chartColors(isDark);

  const verdict = useMemo(() => resolveVerdict(code, windowKey), [code, windowKey]);
  const view = useMemo(() => withVerdict(viewOf(code, windowKey), verdict), [code, windowKey, verdict]);

  const dates = view.person.daily.map((d) => d.date);

  const option = useMemo<EChartsOption>(() => {
    const textColor = cc.text;
    const gridLine = isDark ? 'rgba(51, 65, 85, 0.5)' : 'rgba(226, 232, 240, 0.85)';
    // 没有这天数据 → NaN。ECharts 会把 NaN 当成断点（不连线），与站点报告里
    // 「折线的虚线段表示当天没有数据」的口径一致。
    const num = (field: string): number[] =>
      view.person.daily.map((p) => {
        const v = p[field];
        return typeof v === 'number' && Number.isFinite(v) ? v : NaN;
      });

    return {
      backgroundColor: 'transparent',
      tooltip: { trigger: 'axis' },
      legend: {
        bottom: 0,
        left: 0,
        itemGap: 16,
        itemWidth: 16,
        textStyle: { color: textColor, fontSize: isMobile ? 14 : 18 },
      },
      // grid 顶部要留出轴名（bpm / % 与 分钟 / 步）的高度：
      // nameLocation:'end' 的轴名画在网格线之上，留白不够会被画布上沿裁掉。
      // 右侧也要留够：右轴刻度「18,000」这类五位数被裁过。
      grid: {
        left: 48,
        right: isMobile ? 54 : 76,
        top: isMobile ? 34 : 40,
        bottom: isMobile ? 92 : 56,
      },
      xAxis: {
        type: 'category',
        data: dates,
        axisLine: { lineStyle: { color: gridLine } },
        axisLabel: {
          color: textColor,
          fontSize: isMobile ? 12 : 16,
          hideOverlap: true,
          formatter: (v: string) => v.slice(5),
        },
      },
      yAxis: [
        {
          type: 'value',
          name: 'bpm / %',
          nameLocation: 'end',
          nameGap: 10,
          nameTextStyle: { color: textColor, fontSize: isMobile ? 12 : 16 },
          splitLine: { lineStyle: { color: gridLine, type: 'dashed' } },
          axisLabel: { color: textColor, fontSize: isMobile ? 12 : 16 },
        },
        {
          type: 'value',
          name: '分钟 / 步',
          nameLocation: 'end',
          nameGap: 10,
          nameTextStyle: { color: textColor, fontSize: isMobile ? 12 : 16 },
          splitLine: { show: false },
          axisLabel: { color: textColor, fontSize: isMobile ? 12 : 16 },
        },
      ],
      series: SERIES.map((s) => ({
        name: s.label,
        type: 'line' as const,
        yAxisIndex: s.axis,
        data: num(s.field),
        smooth: 0.3,
        connectNulls: false,
        symbolSize: 6,
        lineStyle: { color: s.color, width: 2.5 },
        itemStyle: { color: s.color },
        // ECharts 的 LineSeriesOption 不接受 null（运行时会当成断点，类型上要放宽）
      })) as unknown as EChartsOption['series'],
    };
  }, [view, dates, cc, isDark, isMobile]);

  const win = windowDef(windowKey);

  return (
    <div className="hc-site">
      <div className="mx-auto flex max-w-[1360px] flex-col gap-3 px-4 pb-10 pt-3">
        {/* 受试者 + 统计窗口 */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SubjectPicker code={code} windowKey={windowKey} onChange={onChangeSubject} />
          <WindowTabs value={windowKey} onChange={onWindowChange} />
        </div>

        {/* 四个主力指标的逐日曲线 */}
        <section className="card p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-title font-bold">{view.person.label} · 逐日趋势</h2>
            <span className="text-tag text-ink-muted">
              {win.label} · {view.person.period.start} ~ {view.person.period.end} · 有效{' '}
              {view.person.period.validDays}/{view.person.period.days} 天
            </span>
          </div>
          <p className="mt-1 text-tag text-ink-muted">
            折线的断点表示当天没有这项数据，不代表那天的真实数值；各受试者数据周期不同，不作横向比较。
          </p>
          <div className="mt-3">
            <EChartsBox option={option} className={isMobile ? 'h-[22rem] w-full' : 'h-[20rem] w-full'} />
          </div>
        </section>

        {/* 逐日趋势小图 + 数据完整度（站点报告的趋势章节） */}
        <TrendSection view={view} />

        {/* 数据源覆盖、未采用文件与跨源对照（7 位受试者用下拉框切换） */}
        <SourceScope code={code} windowKey={windowKey} onChangeSubject={onChangeSubject} />
      </div>
    </div>
  );
}
