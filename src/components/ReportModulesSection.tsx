import { useState } from 'react';
import { ChevronDown, ChevronUp, GitBranch, ListChecks, ShieldAlert } from 'lucide-react';
import { ResponsiveTable } from '../design/components/ResponsiveTable';
import type { TripReportData } from '../engine/tripReportBuilder';
import type { ThemeMode, ViewportMode } from '../types/health';

interface ReportModulesSectionProps {
  data: TripReportData;
  theme: ThemeMode;
  viewport: ViewportMode;
}

function gradeChip(grade: string | undefined): string {
  if (!grade) return 'bg-slate-200/70 text-ink-soft dark:bg-slate-700 dark:text-ink-muted';
  if (grade === '需就医') return 'bg-red-500/15 text-red-700 dark:text-red-300';
  if (grade === '关注') return 'bg-amber-500/15 text-amber-800 dark:text-amber-300';
  if (grade === '本次不出方向')
    return 'bg-slate-200/70 text-ink-soft dark:bg-slate-700 dark:text-ink-muted';
  return 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300';
}

/** 报告正文：模块明细 / 需就医条件 / 三层建议 / 数据与边界 / 生成链路与规则命中 / 三条底线 */
export function ReportModulesSection({ data, theme, viewport }: ReportModulesSectionProps) {
  const isDark = theme === 'dark';
  const isMobile = viewport === 'mobile_portrait';
  const [showRules, setShowRules] = useState(false);

  const cardSurface = isDark
    ? 'border-hc-d-line bg-hc-d-card text-slate-100'
    : 'border-hc-line bg-white text-hc-ink dark:text-hc-d-ink shadow-card';
  const subSurface = isDark ? 'bg-slate-900/60' : 'bg-slate-50/90';
  const muted = 'text-ink-soft dark:text-ink-muted';

  return (
    <div className="space-y-4">
      {/* 模块明细 */}
      <div className={`rounded-card border p-4 ${cardSurface}`}>
        <div className="mb-3">
          <h3 className="text-verdict font-bold text-hc-brand dark:text-white">
            报告正文 · 模块明细
          </h3>
          <p className={`text-xs ${muted}`}>
            每个模块只写有依据的条目；数据不足时标「无法判定」，不写「正常」
          </p>
        </div>

        <div className={`grid gap-3 ${isMobile ? 'grid-cols-1' : 'grid-cols-2'}`}>
          {data.modules.map((m) => (
            <div key={m.id} className={`rounded-xl p-3.5 ${subSurface}`}>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                {/* ⚠️ 第六阶段：原来整卡 18 个文本全是 text-xs（20px）——
                    序号「01」、模块名「基础健康检测」、档位「正常」、
                    每行指标名/值、脚注全是一个字号，完全看不出结构。
                    改三段式：
                      模块名 26px（emph）
                      序号 / 档位 20px（meta）
                      指标名/值 20px（body，数值加粗等宽）
                      脚注 20px 灰（meta）
                */}
                <span className="rounded bg-hc-brand px-1.5 py-0.5 font-mono text-meta font-bold text-white">
                  {m.index}
                </span>
                <span className="text-emph font-semibold text-hc-brand dark:text-sky-300">
                  {m.title}
                </span>
                {m.grade && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-meta font-semibold ${gradeChip(m.grade)}`}
                  >
                    {m.grade}
                  </span>
                )}
              </div>
              <dl className="space-y-1">
                {m.rows.map((r) => (
                  <div
                    key={r.label}
                    className="flex flex-wrap items-baseline justify-between gap-2 text-body"
                  >
                    <dt className={muted}>{r.label}</dt>
                    <dd className="text-right font-medium tabular-nums text-hc-ink-soft dark:text-slate-200">
                      {r.value}
                    </dd>
                  </div>
                ))}
              </dl>
              {(m.notes ?? []).map((n, i) => (
                <p
                  key={i}
                  className="mt-2 border-l-2 border-hc-brand-ink pl-2 text-meta leading-relaxed text-ink-muted"
                >
                  {n}
                </p>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* 需就医三条条件逐条状态 */}
      <div className={`rounded-card border p-4 ${cardSurface}`}>
        <div className="mb-2.5 flex items-center gap-2">
          <ShieldAlert className="h-4 w-4 text-amber-600" />
          <h3 className="text-verdict font-bold text-hc-brand dark:text-white">
            需就医三条条件逐条状态
          </h3>
        </div>
        <ResponsiveTable
          columns={[
            {
              key: 'name',
              label: '条件',
              cardTitle: true,
              render: (v) => <span className="text-ink">{String(v)}</span>,
            },
            {
              key: 'state',
              label: '状态',
              render: (v) => {
                const s = String(v);
                return (
                  <span
                    className={`rounded-full px-2 py-0.5 font-semibold ${
                      s === 'hit'
                        ? 'bg-hc-risk-tint text-hc-risk'
                        : s === 'na'
                          ? 'bg-hc-notice-tint text-hc-notice'
                          : 'bg-hc-brand-tint text-hc-brand'
                    }`}
                  >
                    {s === 'hit' ? '命中' : s === 'na' ? '无法判定' : '未命中'}
                  </span>
                );
              },
            },
            {
              key: 'why',
              label: '判定依据',
              render: (v) => <span className="hc-reason text-ink-soft">{String(v)}</span>,
            },
          ]}
          rows={data.conditions.map((c) => ({
            name: c.name,
            state: c.state,
            why: c.why,
          }))}
        />
        <p className="mt-2 text-note text-ink-muted">
          报告级档位取各模块最高档；「未命中」不等于「正常」，数据时长或通道不足的条件仍为无法判定。
        </p>
      </div>

      {/* 原因与三层建议 */}
      <div className={`rounded-card border p-4 ${cardSurface}`}>
        <div className="mb-2.5">
          {/* ⚠️ 第六阶段：标题 text-sm（24px）与说明 text-xs（20px）只差 20%，
              分不出层级。改：标题 text-verdict（30px），说明 20px。 */}
          <h3 className="text-verdict font-bold text-hc-brand dark:text-white">原因与三层建议</h3>
          <p className={`text-meta ${muted}`}>
            行为级先做、自测级连续观察、就医级只描述生理情形不点名疾病
          </p>
        </div>
        <div className="space-y-2.5">
          {data.advice.map((a, i) => (
            <div key={i} className={`flex items-start gap-2.5 rounded-xl p-3 ${subSurface}`}>
              <span
                className={`mt-0.5 shrink-0 rounded px-2 py-0.5 text-meta font-semibold text-white ${
                  a.level === '就医级'
                    ? 'bg-red-600'
                    : a.level === '自测级'
                      ? 'bg-hc-brand'
                      : 'bg-hc-brand'
                }`}
              >
                {a.level}
              </span>
              <div className="text-body leading-relaxed text-hc-ink-soft dark:text-slate-200">
                {a.text}
                {a.source && (
                  <div className="mt-1 text-meta text-ink-muted">指南出处：{a.source}</div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 数据与边界声明 */}
      <div className={`rounded-card border p-4 ${cardSurface}`}>
        <div className="mb-2.5">
          {/* ⚠️ 第六阶段：标题 24px / 说明 20px 只差 20%。改：标题 text-verdict（30px）。 */}
          <h3 className="text-verdict font-bold text-hc-brand dark:text-white">数据与边界声明</h3>
          <p className={`text-meta ${muted}`}>全局口径，不依赖任何单一模块</p>
        </div>
        <dl className="space-y-1.5">
          {data.dataBoundary.map((r) => (
            <div key={r.label} className="flex flex-wrap items-baseline gap-2 text-body">
              <dt className="w-32 shrink-0 text-meta text-ink-muted">{r.label}</dt>
              <dd className="flex-1 text-hc-ink-soft dark:text-slate-200">{r.value}</dd>
            </div>
          ))}
        </dl>
        {/* 免责声明：浅橙底表示「边界提示」，正文走 L2（橙色只做短标签）*/}
        <div className="mt-3 rounded-card border border-amber-200 bg-amber-50/80 p-3 text-body text-hc-ink-soft dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-hc-d-ink-soft">
          <strong className="text-amber-800 dark:text-amber-300">免责声明：</strong>
          {data.disclaimer}
        </div>
      </div>

      {/* 生成链路与规则命中明细（默认折叠） */}
      <div className={`rounded-card border p-4 ${cardSurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <GitBranch className="h-4 w-4 text-hc-brand-ink" />
            <h3 className="text-verdict font-bold text-hc-brand dark:text-white">
              生成链路与规则命中明细
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setShowRules((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              isDark
                ? 'border-hc-d-line bg-hc-d-canvas text-sky-300 hover:bg-slate-800'
                : 'border-hc-line bg-hc-canvas text-hc-brand hover:bg-slate-100'
            }`}
          >
            <span>{showRules ? '收起明细' : '展开规则明细'}</span>
            {showRules ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {/* 容器查询栅格：5 张模块卡在窄容器下会自动降到更少列 */}
        <div className="hc-grid-wrap mt-3">
          <div className="hc-grid-auto hc-cols-5 gap-2">
            {data.pipeline.map((p) => (
              <div
                key={p.step}
                className={`rounded-xl border p-2.5 ${
                  p.hit
                    ? 'border-amber-300 bg-amber-50/70 dark:border-amber-800/60 dark:bg-amber-950/30'
                    : isDark
                      ? 'border-slate-700/80 bg-slate-900/40'
                      : 'border-slate-200/80 bg-slate-50/70'
                }`}
              >
                {/* ⚠️ 第六阶段：原来 3 个文本全是 text-note（22px）——
                    「STEP 1」「逐拍数据」「45 点，缺失值不插补」完全一样大。
                    改三段式：步骤名 26px / 阶段名 20px / 说明 20px 灰。 */}
                <div className="font-mono text-meta text-ink-muted">{p.step}</div>
                <div className="text-emph font-semibold text-hc-brand dark:text-sky-300">
                  {p.title}
                </div>
                <div className={`mt-0.5 text-meta ${muted}`}>{p.detail}</div>
              </div>
            ))}
          </div>
        </div>

        {showRules && (
          <div className="mt-3">
            <ResponsiveTable
              columns={[
                {
                  key: 'rule',
                  label: '规则',
                  cardTitle: true,
                  render: (v) => <span className="text-ink">{String(v)}</span>,
                },
                {
                  key: 'result',
                  label: '结果',
                  render: (v) => {
                    const s = String(v);
                    return (
                      <span
                        className={`rounded-full px-2 py-0.5 font-semibold ${
                          s === '命中'
                            ? 'bg-hc-risk-tint text-hc-risk'
                            : s === '无法判定'
                              ? 'bg-hc-notice-tint text-hc-notice'
                              : 'bg-hc-brand-tint text-hc-brand'
                        }`}
                      >
                        {s}
                      </span>
                    );
                  },
                },
                {
                  key: 'detail',
                  label: '说明',
                  render: (v) => <span className="hc-reason text-ink-soft">{String(v)}</span>,
                },
              ]}
              rows={data.rules.map((r) => ({
                rule: r.rule,
                result: r.result,
                detail: r.detail,
              }))}
            />
            <p className="mt-2 flex items-start gap-1.5 text-note text-ink-muted">
              <ListChecks className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                大模型的位置：只负责把既定结论转成可读文案与非病理诱因表述，不参与数值计算与方向判定，不得新增、修改、删除任何方向。
              </span>
            </p>
          </div>
        )}
      </div>

      {/* 三条底线 */}
      <div className={`rounded-card border p-4 ${cardSurface}`}>
        {/* ⚠️ 第六阶段：标题 24px / 底线名 20px / 说明 20px。
            改：标题 text-verdict（30px），底线名 text-emph（26px），说明 20px。 */}
        <h3 className="mb-2.5 text-verdict font-bold text-hc-brand dark:text-white">三条底线</h3>
        <div className={`grid gap-2.5 ${isMobile ? 'grid-cols-1' : 'grid-cols-3'}`}>
          {data.bottomLines.map((b) => (
            <div key={b.title} className={`rounded-xl p-3 ${subSurface}`}>
              <div className="mb-1 text-emph font-bold text-hc-brand dark:text-sky-300">
                {b.title}
              </div>
              <p className={`text-body leading-relaxed ${muted}`}>{b.text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
