/**
 * 全量扫描「将要推送到公开仓库 / 线上站点」的文件里出现的厂商品牌词。
 * 按规则区分：用户可见文案 / 源码注释 / 规则检查脚本（黑名单本身）。
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const INCLUDE_DIRS = ['src', 'public', 'scripts', '_build'];
const ROOT_FILES = [
  '.gitignore',
  '.nvmrc',
  '.prettierignore',
  '.prettierrc.json',
  'CHANGELOG.md',
  'CONTRIBUTING.md',
  'eslint.config.js',
  'index.html',
  'package.json',
  'package-lock.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'postcss.config.js',
  'README_整合说明.md',
  'tailwind.config.js',
  'tsconfig.app.json',
  'tsconfig.json',
  'tsconfig.node.json',
  'vite.config.ts',
  'vitest.config.ts',
  '项目进度说明.md',
];
const EXTRA_FILES = ['.github/workflows/ci.yml'];
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '.vite', 'coverage', 'backup']);
const SKIP_FILE_RE = /\.(tsbuildinfo|log|tmp)$/;

// 品牌词表
const BRANDS = [
  '华为',
  '小米',
  'Apple',
  '苹果',
  'Google',
  'Oura',
  'WhoOP',
  'MiFit',
  'MIFit',
  'Xiaomi',
  'HUAWEI',
  'Garmin',
  '佳明',
  '三星',
  'Samsung',
  '小鹏',
  'XPeng',
  '华为手表',
  '小米手环',
];

function skipDir(name) {
  if (SKIP_DIRS.has(name)) return true;
  return ['pdfs', 'printdocs', 'edgeprofile'].some((p) => name.startsWith(p));
}
function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.') && name !== '.prettierrc.json') continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (!skipDir(name)) walk(p, acc);
    } else {
      if (SKIP_FILE_RE.test(name)) continue;
      if (name.endsWith('.cjs') || name.endsWith('.zip')) continue;
      if (name === '_gh_blob_cache.json') continue;
      if (/_build/.test(dir.replace(/\\/g, '/')) && (name.startsWith('probe') || name.endsWith('.txt'))) continue;
      acc.push(p);
    }
  }
  return acc;
}

const files = [];
for (const f of [...ROOT_FILES, ...EXTRA_FILES]) {
  const p = join(ROOT, f);
  try {
    statSync(p);
    files.push(p);
  } catch {}
}
for (const d of INCLUDE_DIRS) {
  const dir = join(ROOT, d);
  try {
    walk(dir, files);
  } catch {}
}

let hits = 0;
const byFile = [];
for (const abs of files) {
  const rel = relative(ROOT, abs).split(sep).join('/');
  let text;
  try {
    const raw = readFileSync(abs);
    // 二进制（图片）跳过
    if (raw.includes(0)) continue;
    text = raw.toString('utf8');
  } catch {
    continue;
  }
  const lines = text.split('\n');
  const fileHits = [];
  lines.forEach((line, i) => {
    const found = BRANDS.filter((b) => line.includes(b));
    if (found.length) fileHits.push({ no: i + 1, brands: found, line: line.trim().slice(0, 150) });
  });
  if (fileHits.length) {
    hits += fileHits.length;
    byFile.push({ rel, fileHits });
  }
}

console.log(`扫描文件：${files.length} 个；命中品牌词：${hits} 处，涉及 ${byFile.length} 个文件\n`);
for (const { rel, fileHits } of byFile) {
  console.log(`■ ${rel}`);
  for (const h of fileHits) {
    console.log(`   L${h.no}  [${h.brands.join(', ')}]  ${h.line}`);
  }
  console.log('');
}
if (!byFile.length) console.log('（0 命中）');
