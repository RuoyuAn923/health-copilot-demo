/**
 * 把站点（subjects-viz）的页面与逻辑移植进调整版 demo：
 *   subjects-viz/src/**  →  健康管家调整版/src/health/**
 *
 * 移植时改一件事：跨工程引用（`../../xpeng-health-demo/src/…`）改成同工程内的相对路径，
 * 并且多一层目录 → 层级多一级。
 */
import { cpSync, mkdirSync, readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const siteSrc = 'D:/桌面/HealthCopilot_V1_80a44f0/subjects-viz/src';
const demoRoot = join(here, '..');
const out = join(demoRoot, 'src', 'health');

/** 不移植的文件：站点自己的构建入口与外壳（外壳由 demo 提供）。 */
const SKIP = new Set(['client.tsx', 'entry.tsx', 'App.tsx']);

function walk(dir, base = dir, acc = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, base, acc);
    else acc.push(p);
  }
  return acc;
}

/**
 * `../../xpeng-health-demo/src/x` → `../../src/x`
 *
 * 文件从 `src/x` 挪到 `src/health/x`（深一层），而目标也从「工作区根/xpeng-health-demo/src」
 * 挪到「demo 根/src」（同样深一层）—— 所以 `../` 的个数不变，只换掉路径前缀。
 */
function rewriteImports(code) {
  return code.replace(/(\.\.\/)+xpeng-health-demo\/src\//g, (m) =>
    m.replace('xpeng-health-demo/src/', 'src/'),
  );
}

mkdirSync(out, { recursive: true });

let copied = 0;
let rewritten = 0;
for (const file of walk(siteSrc)) {
  const rel = relative(siteSrc, file).replace(/\\/g, '/');
  const base = rel.split('/').pop();
  if (SKIP.has(base)) continue;

  let target = join(out, rel);
  mkdirSync(dirname(target), { recursive: true });

  if (/\.(ts|tsx)$/.test(rel)) {
    const src = readFileSync(file, 'utf8');
    const next = rewriteImports(src);
    if (next !== src) rewritten++;
    writeFileSync(target, next, 'utf8');
  } else if (rel === 'styles.css') {
    // 样式：demo 已经有 Tailwind 入口，这里只留站点自定义的那部分规则
    const css = readFileSync(file, 'utf8')
      .split('\n')
      .filter((l) => !/^\s*@tailwind/.test(l))
      .join('\n');
    writeFileSync(join(out, 'health.css'), css, 'utf8');
  } else {
    cpSync(file, target, { recursive: true });
  }
  copied++;
}

console.log(`已移植 ${copied} 个文件到 src/health/（其中 ${rewritten} 个改了跨工程引用）`);
for (const f of walk(out)) {
  console.log(`  ${relative(out, f).replace(/\\/g, '/')}  ${statSync(f).size}`);
}
