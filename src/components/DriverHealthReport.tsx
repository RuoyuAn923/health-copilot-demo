import { Activity, Cpu, FileDown, Info, ShieldCheck, Sparkles } from 'lucide-react';
import type { CoachVerdict } from '../engine/coachVerdict';
import type {
  DemoScenario,
  DualTrackScoreBreakdown,
  HealthModuleCard,
  SignalQualityReport,
  StructuredAIReport,
  ThemeMode,
  ViewportMode,
} from '../types/health';

interface DriverHealthReportProps {
  scenario: DemoScenario;
  score: DualTrackScoreBreakdown;
  modules: HealthModuleCard[];
  verdict: CoachVerdict;
  activeReport: StructuredAIReport;
  signalReport: SignalQualityReport;
  watchConnected: boolean;
  hasMedicalHistory: boolean;
  viewport: ViewportMode;
  theme: ThemeMode;
  onExport: () => void;
}

/**
 * 主驾视角的健康报告：车端行程 +（按剧本）手表 + 体检报告的多源汇总。
 * 只有车端数据时同样出报告，只是覆盖更少。
 */
export function DriverHealthReport({
  scenario,
  score,
  modules,
  verdict,
  activeReport,
  signalReport,
  watchConnected,
  hasMedicalHistory,
  viewport,
  theme,
  onExport,
}: DriverHealthReportProps) {
  const isDark = theme === 'dark';
  const isMobile = viewport === 'mobile_portrait';

  const card = isDark
    ? 'border-hc-d-line bg-hc-d-card text-slate-100'
    : 'border-hc-line bg-white text-hc-ink dark:text-hc-d-ink shadow-card';
  // L2 次要正文（比 muted 深一档）；真正的元数据另用 text-ink-muted
  const subText = isDark ? 'text-hc-ink-soft dark:text-hc-d-ink-soft' : 'text-hc-ink-soft';
  const inner = isDark ? 'border-hc-d-line' : 'border-hc-line';

  const sources = [
    {
      label: '车端行程',
      state: '已接入' as const,
      note: `${scenario.tripDate} · ${scenario.tripDurationMin} 分钟`,
    },
    {
      label: '可穿戴',
      state: watchConnected ? ('已接入' as const) : ('未接入' as const),
      note: watchConnected ? '剧本自带手表数据' : '本行程未连接',
    },
    {
      label: '体检报告',
      state: hasMedicalHistory ? ('已接入' as const) : ('未接入' as const),
      note: hasMedicalHistory ? '已导入既往病史与体检' : '本行程未导入',
    },
  ];

  const unlocked = modules.filter((m) => m.unlocked);

  return (
    <div className="space-y-4">
      {/* 对象、数据源覆盖与结论 */}
      <section className={`rounded-card border p-4 ${card}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-600" />
            <h2 className="text-verdict font-semibold">健康报告 · 多源汇总</h2>
            <span className={`text-xs ${subText}`}>主驾 · 车端演示数据</span>
          </div>
          <button
            type="button"
            onClick={onExport}
            className="inline-flex items-center gap-1.5 rounded-btn bg-hc-brand px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-hc-brand-hover"
          >
            <FileDown className="h-3.5 w-3.5" />
            <span>生成健康报告文件</span>
          </button>
        </div>

        {/* ⚠️ 第五阶段：原来用 `sm:grid-cols-3`（**媒体查询**）——
           它评估浏览器窗口宽度（演示 1680px）而不是设备框宽度（449px），
           手机框里 3 列被压到 0px 宽。改用容器查询。
           容器 <520px 走 1 列（内部文字长，2 列只剩 55px）。 */}
        <div className="hc-grid-wrap mt-3">
          <div className="hc-grid-auto hc-cols-1 gap-2">
            {sources.map((s) => (
              <div
                key={s.label}
                className={`flex items-start justify-between gap-2 rounded-xl border px-3 py-2 ${inner}`}
              >
                <div className="min-w-0">
                  {/* ⚠️ 第六阶段：名字继承 text-xs（20px），药丸显式 text-tag（22px）
                      —— 药丸比名字大。改：名字 text-emph（26px），药丸 text-meta（20px）。 */}
                  <div className="text-emph font-semibold">{s.label}</div>
                  <div className={`line-clamp-2 leading-snug ${subText}`}>{s.note}</div>
                </div>
                <span
                  className={`shrink-0 whitespace-nowrap rounded-full border px-2 py-0.5 text-meta ${
                    s.state === '已接入'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-slate-100 text-hc-ink-mute dark:text-hc-d-ink-mute'
                  }`}
                >
                  {s.state}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div
          className={`mt-3 flex flex-wrap items-center gap-2 rounded-xl border px-3 py-2 text-xs ${inner}`}
        >
          <span className="inline-flex items-center gap-1 font-semibold text-hc-brand dark:text-sky-300">
            <Cpu className="h-3.5 w-3.5" />
            时序模型（工具）
          </span>
          <span className={subText}>
            按序列类型分别建模：心率 / PRV / 呼吸 / 睡眠各自出趋势与异常
          </span>
          <span className={subText}>→</span>
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700 dark:text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" />
            健康大模型
          </span>
          <span className={subText}>汇总多源结果，生成结论、建议与报告文件</span>
        </div>

        <div className={`mt-3 rounded-xl border p-3 ${inner}`}>
          <p className="text-sm leading-relaxed">{verdict.headline}</p>
          {verdict.evidence.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-3 text-xs">
              {verdict.evidence.map((e) => (
                <span key={e.label} className={subText}>
                  {e.label}：
                  <span className="font-medium text-ink dark:text-slate-200">{e.value}</span>
                </span>
              ))}
            </div>
          )}
          <p className={`mt-2 text-xs ${subText}`}>
            {score.isColdStartBuilding
              ? `个人基线建档中（${score.baselineDays}/7 天），暂不给综合评分`
              : `综合评分 ${score.finalScore} 分（仅作趋势参考）`}
          </p>
        </div>
      </section>

      {/* 关键指标 */}
      <section className={`rounded-card border p-4 ${card}`}>
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-emerald-600" />
          <h3 className="text-verdict font-semibold">关键指标</h3>
        </div>
        <div className={`mt-3 grid gap-2 ${isMobile ? 'grid-cols-2' : 'grid-cols-4'}`}>
          {[
            { label: '心率有效覆盖率', value: `${signalReport.hrCoveragePct}%` },
            { label: '有效心率均值', value: `${signalReport.meanHrValid ?? '--'} bpm` },
            { label: '个人基线心率', value: `${scenario.user.baselineHR} bpm` },
            { label: '数据覆盖', value: score.coverageText },
          ].map((k) => (
            <div key={k.label} className={`rounded-xl border px-3 py-2 ${inner}`}>
              <div className="font-mono text-sm font-bold text-hc-brand dark:text-white">
                {k.value}
              </div>
              <div className={`text-xs ${subText}`}>{k.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* 模块摘要 */}
      <section className={`rounded-card border p-4 ${card}`}>
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-emerald-600" />
          <h3 className="text-verdict font-semibold">
            已接入模块（{unlocked.length}/{modules.length}）
          </h3>
        </div>
        <div className={`mt-3 grid gap-2 ${isMobile ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {unlocked.map((m) => (
            <div key={m.id} className={`rounded-xl border px-3 py-2 ${inner}`}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold">{m.title}</span>
                <span className={`text-xs ${subText}`}>{m.tierSource}</span>
              </div>
              <div className="mt-1 text-verdict font-semibold text-hc-brand dark:text-white">
                {m.primaryMetric}
              </div>
              <p className={`mt-1 text-xs leading-relaxed ${subText}`}>{m.summary}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 建议 */}
      <section className={`rounded-card border p-4 ${card}`}>
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-emerald-600" />
          <h3 className="text-verdict font-semibold">建议与行动</h3>
        </div>
        <ul className="mt-3 space-y-2">
          {activeReport.actionableAdvice.map((a, i) => (
            <li key={i} className="text-xs leading-relaxed">
              · {a.text}
              {a.citation && <span className={`block text-xs ${subText}`}>依据：{a.citation}</span>}
            </li>
          ))}
        </ul>
      </section>

      {/* 边界 */}
      <section className={`rounded-card border p-4 ${card}`}>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <h3 className="text-verdict font-semibold">数据边界</h3>
        </div>
        <ul className="mt-3 space-y-1.5">
          <li className="flex gap-2 text-xs leading-relaxed">
            <Info className={`mt-0.5 h-3 w-3 shrink-0 ${subText}`} />
            <span>{activeReport.medicalBoundary}</span>
          </li>
          <li className="flex gap-2 text-xs leading-relaxed">
            <Info className={`mt-0.5 h-3 w-3 shrink-0 ${subText}`} />
            <span>本报告的数据为车端能力演示数据，不对应任何真实受试者。</span>
          </li>
        </ul>
      </section>
    </div>
  );
}
