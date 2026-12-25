/**
 * 有效评分：生成过模型分析时，维度分与总分改用模型给的分数；没生成时原样返回规则评分。
 *
 * - 模型只给「每个维度的 0–100 整数分 + 状态 + 理由」，总分由这里按权重加权，避免模型自己算错。
 * - 没有数据的维度、模型判为数据不足的维度一律不给分，也不参与加权；
 *   它们原本的权重按「组内优先」重新分给这个人还有数据的维度（见 weights.ts）。
 * - 基础健康分析三类指标只要有一项有数据，就一定给总分；只有这三类指标全都没数据、
 *   且有数据的维度原始权重合计不足 40% 时才不给总分。
 * - 规则扣分因子不再展示（用户选择「规则分不展示」），需要关注的内容改由模型理由承担。
 */
import type { DimScore, PersonScore } from '../../src/engine/watchScore';
import type { PersonView } from './model';
import type { StoredVerdict } from './verdictLogic';
import { weightedTotal } from './weights';

export function withVerdict(view: PersonView, verdict: StoredVerdict | null): PersonView {
  if (!verdict) return view;
  const byKey = new Map(verdict.verdict.dims.map((d) => [d.key, d]));

  const dims: DimScore[] = view.score.dims.map((d) => {
    const m = byKey.get(d.key);
    // 规则侧本来就没有数据的维度：保持原状，模型不能给它分数
    if (!d.counted || !m) return d;
    const scored = m.status !== 'insufficient' && m.score != null;
    return {
      ...d,
      status: scored ? m.status : d.status,
      score: scored ? m.score : null,
      counted: scored,
      factors: [],
      skipReason: scored ? undefined : (d.skipReason ?? '模型判定这份数据不足'),
    };
  });

  const wt = weightedTotal(dims);

  const score: PersonScore = {
    ...view.score,
    total: wt.total,
    totalReason: wt.reason,
    coveragePct: wt.baseCoveragePct,
    countedDims: wt.counted,
    dimCount: dims.length,
    dims,
    factors: [],
  };

  return { ...view, score };
}
