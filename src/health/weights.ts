/**
 * 个性化权重：某个人、某个窗口里没有数据（或不判定）的维度不参与总分，
 * 它原本的权重重新分给这个人**实际有数据**的维度。
 *
 * 分配规则（组内优先）：
 * 1. 同一个分组内还有有数据的维度时，把缺失维度的权重按原始权重等比分给同组剩下的维度，
 *    这样「基础健康分析 / 进阶健康分析」两组之间的原始比重不会被某个人缺哪几项打乱；
 * 2. 整组都没有数据时，这一组的份额按原始权重等比分给另一组还有数据的维度；
 * 3. 基础健康分析的三类指标（心血管与心率、心率变异性、呼吸）只要有一项有数据，就一定给总分；
 *    只有这三类指标全都没有数据、且有数据的维度原始权重合计不足 40% 时才不给总分。
 *
 * 维度分本身仍由评分引擎 / 模型给出，这里只管"这些维度分怎么合成总分"。
 */
import { DIM_GROUPS } from './meta';

export interface WeightDim {
  key: string;
  title: string;
  /** 原始权重（0–1，八项写死，合计 1） */
  weight: number;
  counted: boolean;
  skipReason?: string;
}

export interface WeightLine {
  key: string;
  title: string;
  /** 原始权重（百分比，整数） */
  basePct: number;
  /** 本次实际计入的权重（0–1）；不计入为 null */
  effective: number | null;
  /** 本次实际计入的权重（百分比，保留一位小数，用于展示） */
  effectivePct: number | null;
  counted: boolean;
  skipReason?: string;
}

/** 基础健康分析三类指标全都没数据、且有数据的维度原始权重合计低于该比例时，才不给总分。 */
export const MIN_BASE_COVERAGE = 0.4;

/** 基础健康分析的三类指标（心血管与心率、心率变异性、呼吸）里有没有任何一项有数据。 */
export function hasBaseData(dims: WeightDim[]): boolean {
  const base = DIM_GROUPS.find((g) => g.key === 'basic')?.dims ?? [];
  return dims.some((d) => base.includes(d.key) && d.counted);
}

export function allocateWeights(dims: WeightDim[]): WeightLine[] {
  const byKey = new Map(dims.map((d) => [d.key, d]));
  const grouped = new Set(DIM_GROUPS.flatMap((g) => g.dims));
  const groups: WeightDim[][] = DIM_GROUPS.map((g) =>
    g.dims.map((k) => byKey.get(k)).filter((d): d is WeightDim => !!d),
  );
  const rest = dims.filter((d) => !grouped.has(d.key));
  if (rest.length > 0) groups.push(rest);

  const share = new Map<string, number>();
  let orphan = 0;
  for (const g of groups) {
    const groupShare = g.reduce((s, d) => s + d.weight, 0);
    const avail = g.filter((d) => d.counted);
    if (avail.length === 0) {
      orphan += groupShare;
      continue;
    }
    const availBase = avail.reduce((s, d) => s + d.weight, 0);
    for (const d of avail) share.set(d.key, (groupShare * d.weight) / availBase);
  }

  // 整组都没有数据：这一组的份额按原始权重等比分给还有数据的维度
  if (orphan > 0) {
    const avail = dims.filter((d) => d.counted);
    const availBase = avail.reduce((s, d) => s + d.weight, 0);
    if (availBase > 0) {
      for (const d of avail) share.set(d.key, (share.get(d.key) ?? 0) + (orphan * d.weight) / availBase);
    }
  }

  return dims.map((d) => {
    const eff = d.counted ? (share.get(d.key) ?? null) : null;
    return {
      key: d.key,
      title: d.title,
      basePct: Math.round(d.weight * 100),
      effective: eff,
      effectivePct: eff == null ? null : Math.round(eff * 1000) / 10,
      counted: d.counted,
      skipReason: d.skipReason,
    };
  });
}

export interface TotalResult {
  total: number | null;
  /** 有数据的维度原始权重合计（百分比） */
  baseCoveragePct: number;
  counted: number;
  reason: string;
  lines: WeightLine[];
}

/** 按本次权重把维度分合成总分；不给总分时 total 为 null。 */
export function weightedTotal(dims: (WeightDim & { score: number | null })[]): TotalResult {
  const lines = allocateWeights(dims);
  const counted = dims.filter((d) => d.counted && d.score != null);
  const baseSum = counted.reduce((s, d) => s + d.weight, 0);
  const baseCoveragePct = Math.round(baseSum * 100);

  if (!hasBaseData(counted) && baseSum < MIN_BASE_COVERAGE) {
    return {
      total: null,
      baseCoveragePct,
      counted: counted.length,
      reason: `基础健康分析的三类指标都没有数据，且有数据的维度原始权重合计 ${baseCoveragePct}%，不足 ${Math.round(MIN_BASE_COVERAGE * 100)}%，不给总分`,
      lines,
    };
  }

  const eff = new Map(lines.map((l) => [l.key, l.effective ?? 0]));
  const sum = counted.reduce((s, d) => s + (d.score as number) * (eff.get(d.key) ?? 0), 0);
  return {
    total: Math.round(sum),
    baseCoveragePct,
    counted: counted.length,
    reason: `由 ${counted.length} 个有数据的维度按本次权重加权`,
    lines,
  };
}

/**
 * 卡片上的权重文字：计入总分的维度写「本次权重」，与原始权重不同时补一句原始值；
 * 不计入的维度只写原始权重（右侧已标「不计分」）；不给总分时一律只写原始权重。
 */
export function dimWeightLabel(
  d: WeightDim,
  line: WeightLine | undefined,
  hasTotal: boolean,
): string {
  const base = Math.round(d.weight * 100);
  if (!d.counted) return `原始权重 ${base}%`;
  const eff = line?.effectivePct ?? null;
  if (!hasTotal || eff == null) return `原始权重 ${base}%`;
  return eff === base ? `本次权重 ${eff}%` : `本次权重 ${eff}%（原始 ${base}%）`;
}

/** 一行文字说明这次总分是怎么算出来的（页面与报告用）。 */
export function weightSummary(lines: WeightLine[]): string {
  const counted = lines.filter((l) => l.counted && l.effectivePct != null);
  const skipped = lines.filter((l) => !l.counted);
  const head = counted.map((l) => `${l.title} ${l.effectivePct}%`).join('、');
  if (skipped.length === 0) return `本次总分权重：${head}。`;
  return `本次总分权重：${head}；未计入：${skipped.map((l) => l.title).join('、')}（无数据或不判定，其权重已分给上面这些维度）。`;
}
