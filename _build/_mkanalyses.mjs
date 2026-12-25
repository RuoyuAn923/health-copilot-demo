/**
 * 生成 src/data/analyses.ts —— 21 份固化的模型分析（7 人 × 整周期/近 14 天/近 7 天）。
 *
 * 数据源：_build/source/defaultVerdicts.ts（站点侧已固化的分析，与线上同一份）。
 * 目的：demo 打开即有分析结论，不依赖任何模型接口。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

const src = readFileSync(join(here, 'source/defaultVerdicts.ts'), 'utf8');
const start = src.indexOf('{', src.indexOf('DEFAULT_VERDICTS'));
const raw = JSON.parse(src.slice(start, src.lastIndexOf('}') + 1));

/** 21 个视图的总分与维度分（站点侧按本次权重加权算出，口径与线上完全一致）。 */
const totals = JSON.parse(readFileSync(join(here, 'source/analysis_totals.json'), 'utf8'));

const WINDOW_LABEL = { '': '整周期', '@d14': '近 14 天', '@d7': '近 7 天' };
const WINDOW_KEY = { '': 'whole', '@d14': 'd14', '@d7': 'd7' };

const byCode = {};
for (const [key, entry] of Object.entries(raw)) {
  const [code, suffixRaw] = key.includes('@') ? key.split('@') : [key, ''];
  const suffix = suffixRaw ? `@${suffixRaw}` : '';
  const v = entry.verdict;
  const t = totals[key];
  if (!t) throw new Error(`缺少总分数据：${key}`);
  byCode[code] = byCode[code] || [];
  byCode[code].push({
    key: WINDOW_KEY[suffix],
    label: WINDOW_LABEL[suffix],
    status: v.overall.status,
    score: t.total,
    scoreReason: t.totalReason,
    period: t.period ?? null,
    countedDims: t.countedDims,
    dimCount: t.dimCount,
    coveragePct: t.coveragePct,
    summary: v.overall.summary,
    highlights: v.analysis?.highlights ?? [],
    concerns: v.analysis?.concerns ?? [],
    trend: v.analysis?.trend ?? '',
    dims: (v.dims ?? []).map((d) => ({
      key: d.key,
      title: d.title,
      status: d.status,
      score: d.score ?? null,
      reason: d.reason ?? '',
      evidence: d.evidence ?? [],
      weight: t.dims.find((x) => x.key === d.key)?.weight ?? null,
      counted: t.dims.find((x) => x.key === d.key)?.counted ?? false,
    })),
    advice: (v.advice ?? []).map((a) => ({ title: a.title, text: a.text, basis: a.basis ?? '' })),
    model: entry.model,
    createdAt: entry.createdAt,
  });
}

const body = JSON.stringify(byCode, null, 1)
  .split('\n')
  .map((l, i) => (i === 0 ? l : ' ' + l))
  .join('\n');

const file = `// 本文件由 _build/_mkanalyses.mjs 自动生成，请勿手改。
// 数据源：_build/source/defaultVerdicts.ts（与已发布站点同一份固化的模型分析）。
// 7 位受试者 × 整周期/近 14 天/近 7 天，共 21 份；开箱即用，不依赖模型接口。
import type { SubjectAnalyses } from '../types/analysis';

export const ANALYSES: Record<string, SubjectAnalyses> = ${body};
`;

writeFileSync(join(root, 'src/data/analyses.ts'), file, 'utf8');

const total = Object.values(byCode).reduce((n, arr) => n + arr.length, 0);
console.log(`已生成 src/data/analyses.ts：${Object.keys(byCode).length} 位受试者，共 ${total} 份分析`);
for (const [code, arr] of Object.entries(byCode)) {
  console.log(
    `  ${code}  ${arr.map((a) => `${a.label}=${a.score ?? '—'}(${a.advice.length}条建议)`).join('  ')}`,
  );
}
