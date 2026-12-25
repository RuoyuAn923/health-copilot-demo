import type { CoachVerdict } from '../engine/coachVerdict';
import { ReportDoc } from '../health/reportDoc';
import type { PersonView } from '../health/model';
import type { StoredVerdict } from '../health/verdictLogic';
import type {
  DemoScenario,
  DualTrackScoreBreakdown,
  SignalQualityReport,
  StructuredAIReport,
} from '../types/health';

/**
 * 报告文件预览：受试者（穿戴周期数据）
 *
 * 预览的就是**站点那套报告本体**（src/health/reportDoc.tsx）——
 * 页面里看到的、下载到本机的是同一份渲染结果，所见即所得。
 */
export function SubjectReportPreview({
  view,
  verdict = null,
  windowLabel,
}: {
  /** 站点那套受试者视图（含模型分析后的维度分与总分） */
  view: PersonView;
  /** 页面采用的分析；有就按它显示，与下载版一致 */
  verdict?: StoredVerdict | null;
  /** 看的是某个统计窗口时传入窗口名（如「近 7 天」） */
  windowLabel?: string;
}) {
  return (
    <ReportDoc
      view={view}
      generatedAt={new Date().toISOString().slice(0, 10)}
      verdict={verdict}
      windowLabel={windowLabel}
    />
  );
}

/** 报告文件预览：主驾（车端行程 + 剧本多源） */
export function DriverReportPreview({
  scenario,
  score,
  verdict,
  activeReport,
  signalReport,
}: {
  scenario: DemoScenario;
  score: DualTrackScoreBreakdown;
  verdict: CoachVerdict;
  activeReport: StructuredAIReport;
  signalReport: SignalQualityReport;
}) {
  return (
    <div className="space-y-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-hc-brand dark:text-sky-300">
          主驾 · 健康报告（车端演示数据）
        </span>
      </div>

      <p className="text-meta text-ink-muted">
        行程 {scenario.tripDate} {scenario.tripTimeRange}（{scenario.tripDurationMin} 分钟）·
        数据源：车端行程
        {scenario.user.watchConnected ? ' + 可穿戴' : ''}
        {scenario.user.medicalHistory.length > 0 ? ' + 体检报告' : ''}
      </p>

      <p className="text-sm font-semibold leading-relaxed">{verdict.headline}</p>

      {/* ⚠️ 第五阶段：`sm:grid-cols-3` 是**媒体查询** —— 演示时窗口 1680px
         会误命中，3 列挤进设备框。改用容器查询。 */}
      <div className="hc-grid-wrap">
        <div className="hc-grid-auto hc-cols-3 gap-2">
          {[
            { label: '心率有效覆盖率', value: `${signalReport.hrCoveragePct}%` },
            { label: '有效心率均值', value: `${signalReport.meanHrValid ?? '--'} bpm` },
            {
              label: '综合评分',
              value: score.isColdStartBuilding ? '建档中' : `${score.finalScore} 分`,
            },
          ].map((k) => (
            <div key={k.label} className="rounded-btn bg-slate-50 px-3 py-2 dark:bg-slate-900/60">
              <div className="font-mono text-sm font-bold text-hc-brand dark:text-white">
                {k.value}
              </div>
              <div className="text-xs text-ink-muted">{k.label}</div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-1 text-xs font-bold text-hc-brand dark:text-sky-300">建议与行动</div>
        <ul className="space-y-1 text-xs leading-relaxed text-ink-soft dark:text-ink-muted">
          {activeReport.actionableAdvice.map((a, i) => (
            <li key={i}>· {a.text}</li>
          ))}
        </ul>
      </div>

      <p className="border-t border-slate-200/70 pt-2 text-xs leading-relaxed text-ink-muted dark:border-slate-700">
        {activeReport.medicalBoundary} 本报告数据为车端能力演示数据，不对应任何真实受试者。
      </p>
    </div>
  );
}
