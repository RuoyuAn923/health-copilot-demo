/**
 * 让助手与页面同一口径。
 *
 * 页面与下载版都走 withVerdict：生成过模型分析后，总分、维度分、维度状态、状态总结、洞察与建议
 * 都按这份分析显示。助手原先直接用规则口径的 view.chat，于是页面上写 70、助手却回答 88。
 * 这里把当前窗口的判定套进 chat person，助手看到的数字与文字就和页面完全一致。
 */
import { withVerdict } from './effectiveScore';
import { dimStatusLabel } from './dimLabel';
import { allocateWeights } from './weights';
import { VERDICT_STATUS_LABEL, type StoredVerdict } from './verdictLogic';
import type { ChatDim, ChatPerson } from './chatTypes';
import type { PersonView } from './model';

/** 没有模型分析时原样返回规则口径；有就换成与页面一致的模型口径。 */
export function chatPersonWithVerdict(view: PersonView, verdict: StoredVerdict | null): ChatPerson {
  if (!verdict) return view.chat;

  const eff = withVerdict(view, verdict);
  const score = eff.score;
  const lines = new Map(allocateWeights(score.dims).map((l) => [l.key, l]));
  const baseDims = new Map(view.chat.dims.map((d) => [d.key, d]));
  const modelDims = new Map(verdict.verdict.dims.map((d) => [d.key, d]));
  const model = verdict.verdict;

  const dims: ChatDim[] = score.dims.map((d) => {
    const base = baseDims.get(d.key);
    const src = view.person.dims.find((x) => x.key === d.key);
    const fields = (src?.rows ?? []).map((r) => r.field);
    const line = lines.get(d.key);
    return {
      key: d.key,
      title: d.title,
      status: d.status,
      statusLabel: dimStatusLabel(d.status, fields),
      score: d.counted ? d.score : null,
      weightPct: Math.round(d.weight * 100),
      effectiveWeightPct: score.total != null ? (line?.effectivePct ?? null) : null,
      counted: d.counted,
      skipReason: d.skipReason,
      rows: base?.rows ?? [],
      // 与页面一致：有模型分析时不展示规则扣分因子，需要关注的内容改由模型理由承担
      factors: [],
      trends: base?.trends ?? [],
      reason: modelDims.get(d.key)?.reason ?? '',
    };
  });

  const statusLabel = VERDICT_STATUS_LABEL[model.overall.status] ?? view.chat.gradeLabel;

  // 建议 chip 也要跟着模型口径走：否则页面上写 70、点进去却问「为什么总分是 88 分」
  const suggestions: string[] = [];
  suggestions.push(
    score.total != null ? `为什么总分是 ${score.total} 分？` : '为什么这份数据不给总分？',
  );
  const firstAdvice = (model.advice ?? [])[0];
  if (firstAdvice) suggestions.push(`「${firstAdvice.title}」具体怎么做？`);
  suggestions.push('报告说明里有哪些口径？');

  return {
    ...view.chat,
    gradeLabel: statusLabel,
    total: score.total,
    totalReason: score.totalReason,
    coveragePct: score.coveragePct,
    countedDims: score.countedDims,
    dimCount: score.dimCount,
    dims,
    suggestions,
    modelAnalysis: {
      status: model.overall.status,
      statusLabel,
      summary: model.overall.summary,
      highlights: model.analysis?.highlights ?? [],
      concerns: model.analysis?.concerns ?? [],
      trend: model.analysis?.trend ?? '',
      advice: (model.advice ?? []).map((a) => ({ title: a.title, text: a.text, basis: a.basis })),
      model: verdict.model,
      createdAt: verdict.createdAt,
    },
  };
}
