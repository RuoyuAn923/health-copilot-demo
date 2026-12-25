/** 可下载的单文件健康报告：与页面内报告共用同一套章节组件，静态渲染、无外部资源、可离线打开与打印。 */
import { Fragment } from 'react';
import { GRADE_META, SUB } from './meta';
import type { PersonView } from './model';
import type { StoredVerdict } from './verdictLogic';
import { allocateWeights, weightSummary } from './weights';
import { WINDOWS } from './window';
import {
  AdviceSection,
  AiSummarySection,
  BoundarySection,
  CriteriaSection,
  ExtraSection,
  IndicatorSection,
  InsightSection,
  OverviewSection,
  TrendSection,
} from './components/report/Sections';
import { NormCompareSection } from './components/report/NormCompareSection';

const CN = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

/**
 * 章节顺序：先给一段话的状态总结，再按「健康概览 → 健康洞察 → 健康建议」三段讲完，
 * 后面才是指标明细、趋势与口径。只列实际存在的章节，再按顺序连续编号。
 */
export function ReportDoc({
  view,
  generatedAt,
  verdict = null,
  windowLabel,
}: {
  view: PersonView;
  generatedAt: string;
  /** 有模型分析时：整份报告改用模型给的维度分与文字 */
  verdict?: StoredVerdict | null;
  /** 看的是某个周期窗口时传入窗口名（如「近 7 天」），下载版据此标明统计范围 */
  windowLabel?: string;
}) {
  const { person, score } = view;
  const grade = GRADE_META[verdict?.verdict.overall.status ?? person.grade];
  // 窗口名 → 窗口键：常模对照必须用当前这份报告的统计窗口，不能混用整周期数值
  const peerWindow = WINDOWS.find((w) => w.label === windowLabel)?.key ?? 'whole';

  const chapters: { id: string; node: (no: string) => React.ReactNode }[] = [
    { id: 'sec-summary', node: (no) => <AiSummarySection view={view} verdict={verdict} no={no} /> },
    { id: 'sec-overview', node: (no) => <OverviewSection view={view} verdict={verdict} no={no} /> },
    {
      id: 'sec-norm',
      node: (no) => <NormCompareSection view={view} windowKey={peerWindow} no={no} />,
    },
    { id: 'sec-insight', node: (no) => <InsightSection view={view} verdict={verdict} no={no} /> },
  ];
  const hasAdvice = (verdict?.verdict.advice.length ?? 0) > 0 || person.copy.advice.length > 0;
  if (hasAdvice) {
    chapters.push({ id: 'sec-advice', node: (no) => <AdviceSection view={view} verdict={verdict} no={no} /> });
  }
  chapters.push(
    { id: 'sec-indicators', node: (no) => <IndicatorSection view={view} no={no} collapsible /> },
    { id: 'sec-trends', node: (no) => <TrendSection view={view} no={no} /> },
  );
  if (person.extras.length > 0) {
    chapters.push({ id: 'sec-extras', node: (no) => <ExtraSection view={view} no={no} /> });
  }
  chapters.push({ id: 'sec-criteria', node: (no) => <CriteriaSection view={view} no={no} /> });
  chapters.push({ id: 'sec-boundary', node: (no) => <BoundarySection view={view} no={no} /> });

  return (
    // hc-site：把站点那套样式收进作用域（见 health.css 顶部说明）
    <div className="hc-site mx-auto max-w-[920px] px-6 py-8">
      <header className="border-b border-[#D3E0EB] pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-pill bg-[#0D9488] px-2.5 py-1 text-tag font-semibold text-white">
            {person.label}
          </span>
          <span className={`rounded-pill border px-2 py-0.5 text-tag font-semibold ${grade.chip}`}>
            {grade.label}
          </span>
          {windowLabel && (
            <span className="rounded-pill border border-[#0D9488]/30 bg-[#0D9488]/5 px-2 py-0.5 text-tag font-semibold text-[#0F766E]">
              统计窗口：{windowLabel}
            </span>
          )}
          <span className={`text-tag ${SUB}`}>{person.formatLabel}</span>
        </div>
        <h1 className="mt-2 text-[24px] font-bold">周期健康报告</h1>
        <p className={`mt-1 text-tag ${SUB}`}>
          {windowLabel ? '窗口' : '周期'} {person.period.start} ~ {person.period.end} · {person.period.days} 天 ·
          有效 {person.period.validDays} 天
          {person.span ? ` · 导出全跨度 ${person.span.start} ~ ${person.span.end}（${person.span.days} 个周期）` : ''}
        </p>
        <p className={`mt-1 text-tag ${SUB}`}>
          总分 {score.total != null ? score.total : '不给总分'} · 参与加权 {score.countedDims}/
          {score.dimCount} 维度 · 原始权重覆盖 {score.coveragePct}% · 文件生成日期 {generatedAt}
        </p>
        <p className={`mt-1 text-tag leading-relaxed ${SUB}`}>
          {weightSummary(allocateWeights(score.dims))}
        </p>
      </header>

      <div className="mt-4 space-y-2">
        {chapters.map((c, i) => (
          <Fragment key={c.id}>{c.node(CN[i] ?? String(i + 1))}</Fragment>
        ))}
      </div>

      <footer className="mt-3 border-t border-[#D3E0EB] pt-2 text-tag leading-relaxed text-ink-muted">
        本文件为单文件离线报告，可直接双击打开；各项依据默认收起，点开即可查看。
      </footer>
    </div>
  );
}
