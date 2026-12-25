/**
 * 生成 src/data/watchSources.generated.ts —— E/F/G 三位受试者的来源映射与未采用导出。
 *
 * 数据源：src/data/people.json 里每位受试者的 sources / unused。
 * A–D 的来源说明在 watchSources.ts 里手写（含口径补充），不动它们。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

const people = JSON.parse(readFileSync(join(root, 'src/data/people.json'), 'utf8'));
const HANDWRITTEN = new Set(['A', 'B', 'C', 'D']);

const sources = {};
const unused = {};

for (const p of people) {
  if (HANDWRITTEN.has(p.code)) continue;
  const map = {};
  for (const [field, src] of Object.entries(p.sources ?? {})) {
    map[field] = { label: src.label, file: src.file, ...(src.note ? { note: src.note } : {}) };
  }
  sources[p.code] = map;
  unused[p.code] = (p.unused ?? []).map((u) => ({
    label: u.label,
    file: u.file,
    why: u.why,
  }));
}

const body = (obj) =>
  JSON.stringify(obj, null, 1)
    .split('\n')
    .map((l, i) => (i === 0 ? l : ' ' + l))
    .join('\n');

const file = `// 本文件由 _build/_mksources.mjs 自动生成，请勿手改。
// 数据源：src/data/people.json（E/F/G 三位受试者的导出来源与未采用说明）。
import type { FieldSource } from './watchSources';

export const GENERATED_SOURCES: Record<string, Record<string, FieldSource>> = ${body(sources)};

export const GENERATED_UNUSED: Record<string, { label: string; file: string; why: string }[]> = ${body(
  unused,
)};
`;

writeFileSync(join(root, 'src/data/watchSources.generated.ts'), file, 'utf8');
console.log('已生成 src/data/watchSources.generated.ts');
for (const [code, map] of Object.entries(sources)) {
  console.log(`  ${code}: ${Object.keys(map).length} 个指标来源，${unused[code].length} 条未采用说明`);
}
