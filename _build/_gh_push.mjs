/**
 * 把「健康管家调整版」源码推到 GitHub 上的**新建公开仓库**（GitHub REST API / Git Data API）。
 *
 * 本机没有 git / gh，也不打算装，所以走 REST：
 *   1. GET  /user                          → 拿到账号名（owner）
 *   2. POST /repos/{owner}/{repo}          → 建仓（private=false, auto_init=true）
 *   3. POST /repos/{owner}/{repo}/git/blobs    → 逐文件建 blob（并发 6）
 *   4. POST /repos/{owner}/{repo}/git/trees     → 一次建树
 *   5. POST /repos/{owner}/{repo}/git/commits   → 建一个提交
 *   6. PATCH /repos/{owner}/{repo}/git/refs/heads/{branch} → 指向新提交
 *   7. GET  /repos/{owner}/{repo}/git/trees/{sha}?recursive=1 → 核对树
 *
 * Token 从文件读（不落在命令行、不进日志），推送完立即删除该文件。
 *
 * 用法：
 *   node _build/_gh_push.mjs --dry-run      只列清单，不联网
 *   node _build/_gh_push.mjs                真正推送
 * 环境变量：
 *   GH_TOKEN_FILE   token 文件路径（默认 D:\桌面\HealthCopilot_V1_80a44f0\_gh_token.txt）
 *   GH_REPO_NAME    仓库名（默认 health-copilot-adjust）
 *   GH_REPO_DESC    仓库描述
 */
import { readFileSync, readdirSync, statSync, unlinkSync, existsSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const TOKEN_FILE =
  process.env.GH_TOKEN_FILE || resolve(ROOT, '..', '_gh_token.txt');
const REPO_NAME = process.env.GH_REPO_NAME || 'health-copilot-adjust';
const REPO_DESC =
  process.env.GH_REPO_DESC || '健康管家调整版 demo：车机健康分析 + 周期健康评分报告';
const DRY = process.argv.includes('--dry-run');
const API = 'https://api.github.com';

// ── 待推目录 ───────────────────────────────────────────────────────────
const INCLUDE_DIRS = ['src', 'public', 'scripts', '_build', '.github'];
const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  '.git',
  '.vite',
  'coverage',
  'backup', // 历史备份不进仓库
  'edgeprofile_r14_20261224',
]);
const SKIP_DIR_PREFIXES = ['pdfs', 'printdocs', 'edgeprofile'];
const SKIP_FILE_RE = /\.(tsbuildinfo|log|tmp)$/;

// 根目录下要一起推的零散文件
const ROOT_FILES = [
  '.gitignore',
  '.nvmrc',
  '.prettierignore',
  '.prettierrc.json',
  'eslint.config.js',
  'index.html',
  'package.json',
  'package-lock.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'postcss.config.js',
  'CHANGELOG.md',
  'CONTRIBUTING.md',
  'README_整合说明.md',
  'tailwind.config.js',
  'tsconfig.app.json',
  'tsconfig.json',
  'tsconfig.node.json',
  'vite.config.ts',
  'vitest.config.ts',
];

function skipDir(name) {
  if (SKIP_DIRS.has(name)) return true;
  return SKIP_DIR_PREFIXES.some((p) => name.startsWith(p));
}

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    if (name.startsWith('.') && name !== '.prettierrc.json') continue;
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (skipDir(name)) continue;
      walk(p, acc);
    } else {
      if (SKIP_FILE_RE.test(name)) continue;
      // _build 里 esbuild 产出的 .cjs 可由同名 .ts 重新生成，不进仓库
      if (name.endsWith('.cjs')) continue;
      // _build/backup 里的历史 zip 不进仓库
      if (name.endsWith('.zip')) continue;
      // _build 下的中间产物：探针脚本与一次性输出文本，不进仓库
      if (/_build/.test(dir.replace(/\\/g, '/')) && (name.startsWith('probe') || name.endsWith('.txt'))) {
        continue;
      }
      // 推送脚本的本地缓存（blob sha 对照表），不进仓库
      if (name === '_gh_blob_cache.json') continue;
      // 上传辅助脚本（内容是 README 的内嵌副本），不进仓库
      if (name === '_upload_script.js') continue;
      acc.push(p);
    }
  }
  return acc;
}

function collectFiles() {
  const files = [];
  for (const f of ROOT_FILES) {
    const p = join(ROOT, f);
    if (existsSync(p)) files.push(p);
  }
  for (const d of INCLUDE_DIRS) {
    const dir = join(ROOT, d);
    if (existsSync(dir)) walk(dir, files);
  }
  // 项目进度说明（仓库根）
  const prog = join(ROOT, '项目进度说明.md');
  if (existsSync(prog)) files.push(prog);
  return files.map((p) => ({
    abs: p,
    path: relative(ROOT, p).split(sep).join('/'),
    size: statSync(p).size,
  }));
}

// ── GitHub API ─────────────────────────────────────────────────────────
let token = '';
let apiCalls = 0;

// blob 缓存：sha256(内容) → blob sha。重试时跳过已上传的同内容文件
const CACHE_FILE = resolve(HERE, '_gh_blob_cache.json');
let blobCache = {};
try {
  blobCache = JSON.parse(readFileSync(CACHE_FILE, 'utf8'));
} catch {
  /* 首次运行没有缓存 */
}
function saveBlobCache() {
  try {
    writeFileSync(CACHE_FILE, JSON.stringify(blobCache));
  } catch {
    /* 缓存写不进去不影响推送 */
  }
}

function authHeaders() {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'mcode-healthcopilot',
    'Content-Type': 'application/json',
  };
}

async function api(method, url, body) {
  apiCalls++;
  const res = await fetch(url, {
    method,
    headers: authHeaders(),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* 非 JSON 响应 */
  }
  if (!res.ok) {
    const msg = json?.message || text.slice(0, 300);
    const err = new Error(`${method} ${url} → ${res.status} ${msg}`);
    err.status = res.status;
    err.body = json;
    throw err;
  }
  return json;
}

async function apiRetry(method, url, body, tries = 6) {
  for (let i = 0; i < tries; i++) {
    try {
      return await api(method, url, body);
    } catch (e) {
      const msg = String(e.message);
      const isSecondary = /secondary rate limit|abuse detection/i.test(msg);
      const retryable =
        e.status === 403 || e.status === 429 || e.status >= 500 || isSecondary;
      if (!retryable || i === tries - 1) throw e;
      // 次级限流要等更久（GitHub 建议几分钟）：15s → 30s → 60s → 120s
      const wait = isSecondary ? 15000 * 2 ** i : 2000 * (i + 1);
      console.log(
        `  · ${e.status}${isSecondary ? ' 次级限流' : ''}，${Math.round(wait / 1000)} 秒后重试（${i + 1}/${tries - 1}）`,
      );
      await new Promise((r) => setTimeout(r, wait));
    }
  }
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  async function worker() {
    while (true) {
      const idx = i++;
      if (idx >= items.length) return;
      out[idx] = await fn(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

// ── 主流程 ─────────────────────────────────────────────────────────────
const files = collectFiles();
const totalBytes = files.reduce((n, f) => n + f.size, 0);

console.log(`仓库名：${REPO_NAME}`);
console.log(`待推文件：${files.length} 个 / ${(totalBytes / 1024 / 1024).toFixed(2)} MB`);

if (DRY) {
  const byTop = new Map();
  for (const f of files) {
    const top = f.path.split('/')[0];
    const cur = byTop.get(top) || { n: 0, b: 0 };
    cur.n++;
    cur.b += f.size;
    byTop.set(top, cur);
  }
  console.log('\n分组统计：');
  for (const [k, v] of [...byTop].sort()) {
    console.log(`  ${k.padEnd(12)} ${String(v.n).padStart(4)} 个  ${(v.b / 1024).toFixed(0)} KB`);
  }
  console.log('\n清单：');
  for (const f of files) console.log(`  ${f.path}  (${f.size})`);
  process.exit(0);
}

// ── 读 token ──────────────────────────────────────────────────────────
if (!existsSync(TOKEN_FILE)) {
  console.error(`找不到 token 文件：${TOKEN_FILE}`);
  console.error('请先把 Token 通过私密字段写入该文件，再运行本脚本。');
  process.exit(2);
}
token = readFileSync(TOKEN_FILE, 'utf8').trim();
if (!token) {
  console.error('token 文件为空。');
  process.exit(2);
}

let failed = false;
try {
  // 1. 账号
  const me = await apiRetry('GET', `${API}/user`);
  const owner = me.login;
  console.log(`\n[1/6] 账号：${me.name || owner}（${owner}）`);

  // 2. 建仓（已存在则复用）
  const repoUrl = `${API}/repos/${owner}/${REPO_NAME}`;
  let repo;
  try {
    repo = await apiRetry('GET', repoUrl);
    console.log(`[2/6] 仓库已存在，复用：${repo.full_name}（可见性 ${repo.private ? 'private' : 'public'}）`);
  } catch (e) {
    if (e.status !== 404) throw e;
    repo = await apiRetry('POST', `${API}/user/repos`, {
      name: REPO_NAME,
      description: REPO_DESC,
      private: false,
      auto_init: true,
    });
    console.log(`[2/6] 已新建公开仓库：${repo.full_name}`);
  }
  if (repo.private) {
    console.error('仓库当前是私有的，本次按约定推公开仓；请在 GitHub 上改为 Public 后再验收。');
  }
  const branch = repo.default_branch || 'main';

  // 3. 基线 commit / tree
  // GH_FRESH_HISTORY=1：丢弃分支现有历史，直接用一个根提交承载全部文件
  const FRESH = process.env.GH_FRESH_HISTORY === '1';
  let baseCommit;
  let baseTree;
  if (FRESH) {
    console.log(`[3/6] 干净历史模式：${branch} 现有提交将被丢弃，改为单一根提交`);
  } else {
    try {
      const ref = await apiRetry('GET', `${API}/repos/${owner}/${REPO_NAME}/git/ref/heads/${branch}`);
      baseCommit = ref.object.sha;
      const baseCommitObj = await apiRetry(
        'GET',
        `${API}/repos/${owner}/${REPO_NAME}/git/commits/${baseCommit}`,
      );
      baseTree = baseCommitObj.tree.sha;
      console.log(`[3/6] 基线：${branch} @ ${baseCommit.slice(0, 8)}（树 ${baseTree.slice(0, 8)}）`);
    } catch (e) {
      // 404 = 分支不存在；409 = 仓库是空的（Git Repository is empty）
      if (e.status !== 404 && e.status !== 409) throw e;
      // 空仓库：先造一个空提交当根提交
      console.log(`[3/6] 分支 ${branch} 无提交，先建根提交`);
      const emptyTree = await apiRetry('POST', `${API}/repos/${owner}/${REPO_NAME}/git/trees`, {
        tree: [],
      });
      const rootCommit = await apiRetry('POST', `${API}/repos/${owner}/${REPO_NAME}/git/commits`, {
        message: '初始化',
        tree: emptyTree.sha,
        parents: [],
      });
      await apiRetry('POST', `${API}/repos/${owner}/${REPO_NAME}/git/refs`, {
        ref: `refs/heads/${branch}`,
        sha: rootCommit.sha,
      });
      baseCommit = rootCommit.sha;
      baseTree = emptyTree.sha;
      console.log(`      根提交：${baseCommit.slice(0, 8)}`);
    }
  }

  // 4. 逐文件建 blob（带本地缓存：重试时跳过已上传的同内容文件）
  console.log(`[4/6] 上传 ${files.length} 个 blob…`);
  let done = 0;
  let cacheDirty = false;
  const blobs = await mapLimit(files, 2, async (f) => {
    const raw = readFileSync(f.abs);
    const key = createHash('sha256').update(raw).digest('hex');
    if (blobCache[key]) {
      done++;
      return { path: f.path, sha: blobCache[key] };
    }
    const res = await apiRetry(
      'POST',
      `${API}/repos/${owner}/${REPO_NAME}/git/blobs`,
      { content: raw.toString('base64'), encoding: 'base64' },
      6,
    );
    blobCache[key] = res.sha;
    done++;
    cacheDirty = true;
    if (done % 20 === 0) {
      saveBlobCache();
      console.log(`      ${done}/${files.length}`);
    }
    return { path: f.path, sha: res.sha };
  });
  saveBlobCache();

  // 5. 建树 + 建提交
  const treeBody = {
    tree: blobs.map((b) => ({ path: b.path, mode: '100644', type: 'blob', sha: b.sha })),
  };
  if (baseTree) treeBody.base_tree = baseTree;
  const tree = await apiRetry('POST', `${API}/repos/${owner}/${REPO_NAME}/git/trees`, treeBody);
  if (tree.truncated) console.warn('  · 树被截断，请复核');
  console.log(`[5/6] 新树：${tree.sha}`);

  const commit = await apiRetry('POST', `${API}/repos/${owner}/${REPO_NAME}/git/commits`, {
    message: '健康管家调整版：源码与项目进度说明（车机健康分析 + 周期健康评分报告）',
    tree: tree.sha,
    parents: baseCommit ? [baseCommit] : [],
  });
  console.log(`      新提交：${commit.sha}`);

  // 6. 推分支（干净历史模式下强制改写指针）
  await apiRetry('PATCH', `${API}/repos/${owner}/${REPO_NAME}/git/refs/heads/${branch}`, {
    sha: commit.sha,
    force: FRESH,
  });
  console.log(`[6/6] ${branch} 已指向 ${commit.sha.slice(0, 8)}`);

  // 7. 核对树
  const verify = await apiRetry(
    'GET',
    `${API}/repos/${owner}/${REPO_NAME}/git/trees/${tree.sha}?recursive=1`,
  );
  const paths = new Set((verify.tree || []).filter((n) => n.type === 'blob').map((n) => n.path));
  const missing = files.filter((f) => !paths.has(f.path)).map((f) => f.path);
  console.log(
    `\n核对：远端树 ${paths.size} 个 blob，本地清单 ${files.length} 个，缺失 ${missing.length} 个`,
  );
  if (missing.length) {
    console.log(missing.slice(0, 20).map((m) => `  缺：${m}`).join('\n'));
    failed = true;
  }
  console.log(`\n仓库地址：https://github.com/${owner}/${REPO_NAME}`);
} catch (e) {
  failed = true;
  console.error(`\n推送失败：${e.message}`);
  if (e.body) console.error(JSON.stringify(e.body).slice(0, 500));
} finally {
  if (failed) {
    // 失败时保留 token 文件，便于原地重试，不用让用户重新生成令牌
    console.log(`\n⚠️ 推送未完成，token 文件保留以便重试：${TOKEN_FILE}`);
  } else {
    // 成功即焚
    try {
      if (existsSync(TOKEN_FILE)) {
        unlinkSync(TOKEN_FILE);
        console.log(`\n已删除本地 token 文件：${TOKEN_FILE}`);
      }
    } catch (e) {
      console.error(`\n⚠️ 手动删除 token 文件：${TOKEN_FILE}（${e.message}）`);
    }
  }
  console.log(`本次 API 调用 ${apiCalls} 次`);
  console.log(failed ? 'PUSH_FAILED' : 'PUSH_OK');
}

process.exit(failed ? 1 : 0);
