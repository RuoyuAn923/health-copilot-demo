import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Sparkles } from 'lucide-react';
import { Collapsible, ScoreRing } from '../design';
import { DIM_STATUS_LABEL } from './ReportVisuals';
import { ANALYSES } from '../data/analyses';
import type { AnalysisWindow, AnalysisWindowKey } from '../types/analysis';
import type { ThemeMode, ViewportMode } from '../types/health';

/**
 * 模型分析卡。
 *
 * 数据来自 src/data/analyses.ts（7 位受试者 × 整周期/近 14 天/近 7 天，共 21 份），
 * 是随站点一起固化的分析结论 —— 打开就有，不依赖任何模型接口。
 *
 * 与页面上其他「规则层」结论的关系：
 * - 规则总分 = 规则引擎按维度偏离算的分（页面原有的 ScoreRing）；
 * - 模型总分 = 模型给的维度分按本次权重加权（这里的 ScoreRing）。
 * 两套口径都保留，所以卡片标题写明「模型分析」，不与规则结论混用。
 */

const STATUS_LABEL: Record<string, string> = {
  ok: '平稳',
  notice: '提示',
  attention: '关注',
};

const STATUS_CHIP: Record<string, string> = {
  ok: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  notice: 'border-sky-200 bg-sky-50 text-sky-700',
  attention: 'border-amber-200 bg-amber-50 text-amber-700',
};

const STATUS_LEVEL: Record<string, 'ok' | 'notice' | 'risk'> = {
  ok: 'ok',
  notice: 'notice',
  attention: 'risk',
};

interface AnalysisPanelProps {
  /** 受试者代号（A–G） */
  code: string;
  viewport: ViewportMode;
  theme: ThemeMode;
  /** 默认打开的统计窗口 */
  defaultWindow?: AnalysisWindowKey;
  /** 紧凑模式：报告页里省纵向空间 */
  compact?: boolean;
}

export function AnalysisPanel({
  code,
  viewport,
  theme,
  defaultWindow = 'whole',
  compact = false,
}: AnalysisPanelProps) {
  const isDark = theme === 'dark';
  const isMobile = viewport === 'mobile_portrait';
  const windows = useMemo(() => ANALYSES[code] ?? [], [code]);
  const [winKey, setWinKey] = useState<AnalysisWindowKey>(defaultWindow);

  const win: AnalysisWindow | undefined =
    windows.find((w) => w.key === winKey) ?? windows.find((w) => w.key === 'whole') ?? windows[0];

  if (!win) return null;

  const card = isDark
    ? 'border-hc-d-line bg-hc-d-card text-slate-100'
    : 'border-hc-line bg-white text-hc-ink dark:text-hc-d-ink shadow-card';
  const subText = 'text-ink-soft dark:text-hc-d-ink-soft';
  const metaText = 'text-ink-muted dark:text-hc-d-ink-mute';

  const scoredDims = win.dims.filter((d) => d.counted && d.score != null);
  const unscoredDims = win.dims.filter((d) => !(d.counted && d.score != null));

  return (
    <section className={`rounded-card border p-4 ${card}`}>
      {/* 标题行 + 统计窗口切换 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          <h3 className="text-verdict font-semibold">模型分析</h3>
          <span className={`text-tag ${metaText}`}>
            {win.label}
            {win.period ? ` ${win.period.start} ~ ${win.period.end}` : ''}
          </span>
        </div>

        {windows.length > 1 && (
          <div
            className="flex items-center gap-1 rounded-pill border border-hc-line p-1 dark:border-hc-d-line"
            role="tablist"
            aria-label="统计窗口"
          >
            {windows.map((w) => (
              <button
                key={w.key}
                type="button"
                role="tab"
                aria-selected={w.key === win.key}
                onClick={() => setWinKey(w.key)}
                className={`rounded-pill px-2.5 py-1 text-tag font-semibold transition ${
                  w.key === win.key
                    ? 'bg-hc-brand text-white'
                    : 'text-ink-soft hover:bg-slate-100 dark:text-hc-d-ink-soft dark:hover:bg-slate-800'
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 总分环 + 一句话结论 */}
      <div className={`mt-3 flex items-start gap-4 ${isMobile ? 'flex-col' : ''}`}>
        <div className={isMobile ? 'w-full shrink-0' : 'shrink-0'}>
          <ScoreRing
            value={win.score}
            level={STATUS_LEVEL[win.status] ?? 'neutral'}
            caption="模型总分 · 个人纵向相对分"
            reason={win.scoreReason}
            size={isMobile ? 'sm' : 'xs'}
            ariaLabel={
              win.score != null
                ? `模型总分 ${win.score}，${win.label}`
                : `本期不给模型总分，${win.scoreReason}`
            }
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-pill border px-2 py-0.5 text-tag font-semibold ${
                STATUS_CHIP[win.status] ?? STATUS_CHIP.ok
              }`}
            >
              {STATUS_LABEL[win.status] ?? '平稳'}
            </span>
            <span className={`text-tag ${subText}`}>
              计入 {win.countedDims}/{win.dimCount} 维度 · 覆盖 {win.coveragePct}%
            </span>
          </div>
          <p className={`mt-2 text-body leading-relaxed ${subText}`}>{win.summary}</p>
        </div>
      </div>

      {/* 亮点与需留意 */}
      {(win.highlights.length > 0 || win.concerns.length > 0) && (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {win.highlights.length > 0 && (
            <div
              className={`rounded-[12px] border p-3 ${
                isDark ? 'border-hc-d-line' : 'border-hc-line'
              }`}
            >
              <div className="flex items-center gap-1.5 text-tag font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                平稳的部分
              </div>
              <ul className="mt-1.5 space-y-1">
                {win.highlights.map((h) => (
                  <li key={h} className={`text-tag leading-relaxed ${subText}`}>
                    · {h}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {win.concerns.length > 0 && (
            <div
              className={`rounded-[12px] border p-3 ${
                isDark ? 'border-hc-d-line' : 'border-hc-line'
              }`}
            >
              <div className="flex items-center gap-1.5 text-tag font-semibold text-amber-700 dark:text-amber-400">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                需要留意
              </div>
              <ul className="mt-1.5 space-y-1">
                {win.concerns.map((c) => (
                  <li key={c} className={`text-tag leading-relaxed ${subText}`}>
                    · {c}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {/* 维度结论：默认收起 */}
      {scoredDims.length > 0 && (
        <div className="mt-3">
          <Collapsible
            title={<span className="text-emph font-semibold">维度结论</span>}
            hint={`${scoredDims.length} 项`}
          >
            <div className="mt-2 space-y-2">
              {scoredDims.map((d) => (
                <div
                  key={d.key}
                  className={`rounded-[12px] border px-3 py-2.5 ${
                    isDark ? 'border-hc-d-line' : 'border-hc-line'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-body font-semibold">{d.title}</span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={`rounded-pill border px-2 py-0.5 text-tag font-semibold ${
                          STATUS_CHIP[d.status] ?? STATUS_CHIP.ok
                        }`}
                      >
                        {DIM_STATUS_LABEL[d.status as keyof typeof DIM_STATUS_LABEL] ?? d.status}
                      </span>
                      <span className="text-emph font-semibold">{d.score}</span>
                    </span>
                  </div>
                  <div className={`hc-reason mt-1 text-tag leading-relaxed ${subText}`}>
                    {d.reason}
                  </div>
                  {d.evidence.length > 0 && (
                    <ul className="mt-1 space-y-0.5">
                      {d.evidence.map((e) => (
                        <li key={e} className={`text-meta leading-relaxed ${metaText}`}>
                          · {e}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
              {unscoredDims.length > 0 && (
                <p className={`text-tag leading-relaxed ${metaText}`}>
                  未计入总分的维度：
                  {unscoredDims
                    .map(
                      (d) =>
                        `${d.title}（${
                          DIM_STATUS_LABEL[d.status as keyof typeof DIM_STATUS_LABEL] ?? d.status
                        }）`,
                    )
                    .join('、')}
                  。其原始权重已分给上面这些有数据的维度。
                </p>
              )}
            </div>
          </Collapsible>
        </div>
      )}

      {/* 建议 */}
      {win.advice.length > 0 && (
        <div className="mt-3 space-y-2">
          {win.advice.map((a) => (
            <div
              key={a.title}
              className={`rounded-xl border p-3 ${isDark ? 'border-hc-d-line' : 'border-hc-line'}`}
            >
              <div className="text-emph font-semibold">{a.title}</div>
              <div className={`mt-0.5 text-body leading-relaxed ${subText}`}>{a.text}</div>
              {a.basis && <div className={`mt-1 text-meta ${metaText}`}>依据：{a.basis}</div>}
            </div>
          ))}
        </div>
      )}

      {/* 口径 */}
      <p className={`mt-3 text-meta leading-relaxed ${metaText}`}>
        模型总分 = 模型给的各维度分按本次权重加权（未计入的维度权重已分给有数据的维度）；
        规则总分见上方评分环，两者口径不同。
        {win.trend ? ` 趋势：${win.trend}` : ''}
        {compact ? '' : ` 模型：${win.model}。`}
      </p>
    </section>
  );
}
