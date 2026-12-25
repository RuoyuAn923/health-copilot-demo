/**
 * 比对本地工程与 GitHub 远端树，算出「新增 / 已修改 / 未变」的文件清单。
 * git blob sha = sha1("blob <len>\0" + content)
 */
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const OWNER = process.env.GH_OWNER || 'RuoyuAn923';
const REPO = process.env.GH_REPO_NAME || 'health-copilot-demo';
const BRANCH = process.env.GH_BRANCH || 'main';

const INCLUDE_DIRS = ['src', 'public', 'scripts', '_build', '.github'];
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
const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '.vite', 'coverage', 'backup']);
const SKIP_FILE_RE = /\.(tsbuildinfo|log|tmp)$/;

function skipDir(name) {
  if (SKIP_DIRS.has(name)) return true;
  return ['pdfs', 'printdocs', 'edgeprofile'].some((p) => name.startsWith(p));
}
function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.') && name !== '.prettierrc.json' && name !== '.gitignore') continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (!skipDir(name)) walk(p, acc);
    } else {
      if (SKIP_FILE_RE.test(name)) continue;
      if (name.endsWith('.cjs') || name.endsWith('.zip')) continue;
      if (name === '_gh_blob_cache.json' || name === '_upload_script.js') continue;
      if (/_build/.test(dir.replace(/\\/g, '/')) && (name.startsWith('probe') || name.endsWith('.txt'))) continue;
      acc.push(p);
    }
  }
  return acc;
}

const local = [];
for (const f of ROOT_FILES) {
  const p = join(ROOT, f);
  if (existsSync(p)) local.push(p);
}
for (const d of INCLUDE_DIRS) {
  const dir = join(ROOT, d);
  if (existsSync(dir)) walk(dir, local);
}

function blobSha(buf) {
  return createHash('sha1')
    .update(Buffer.concat([Buffer.from(`blob ${buf.length}\0`, 'utf8'), buf]))
    .digest('hex');
}

// 远端树
const res = await fetch(
  `https://api.github.com/repos/${OWNER}/${REPO}/git/trees/${BRANCH}?recursive=1`,
  { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'mcode-healthcopilot' } },
);
const tree = await res.json();
const remote = new Map();
for (const n of tree.tree || []) if (n.type === 'blob') remote.set(n.path, n.sha);

const added = [];
const changed = [];
const same = [];
for (const abs of local) {
  const rel = relative(ROOT, abs).split(sep).join('/');
  const sha = blobSha(readFileSync(abs));
  if (!remote.has(rel)) added.push(rel);
  else if (remote.get(rel) !== sha) changed.push(rel);
  else same.push(rel);
}

console.log(`本地 ${local.length} 个文件 → 新增 ${added.length} · 修改 ${changed.length} · 未变 ${same.length}`);
console.log('\n新增：');
added.forEach((p) => console.log('  + ' + p));
console.log('\n修改：');
changed.forEach((p) => console.log('  ~ ' + p));

const out = resolve(HERE, '_gh_diff.json');
writeFileSync(
  out,
  JSON.stringify({ owner: OWNER, repo: REPO, branch: BRANCH, added, changed }, null, 2),
  'utf8',
);
console.log(`\n清单已写入 ${out}`);
