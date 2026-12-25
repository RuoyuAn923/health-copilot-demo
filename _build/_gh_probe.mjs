/**
 * 探针：确定这枚细粒度令牌到底能写什么。
 *   1. POST /git/blobs          —— 写内容（需要 Contents: write）
 *   2. PUT  /contents/<path>    —— 用 Contents API 写一个文件
 *   3. POST /git/trees          —— 建树（空仓库 vs 已有提交的差别）
 * 输出每一步的 HTTP 状态与错误消息，不打印 token。
 */
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TOKEN_FILE = resolve(ROOT, '..', '_gh_token.txt');
const token = readFileSync(TOKEN_FILE, 'utf8').trim();
const owner = process.env.GH_OWNER || 'RuoyuAn923';
const repo = process.env.GH_REPO_NAME || 'health-copilot-demo';
const API = 'https://api.github.com';

async function call(method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'mcode-healthcopilot',
      'Content-Type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {}
  return { status: res.status, json, text: text.slice(0, 200) };
}

function show(label, r) {
  const msg = r.json?.message || r.text || '';
  console.log(`${label.padEnd(46)} → ${r.status}  ${msg}`);
  return r;
}

// 1. 建 blob
const blob = show(
  'POST /git/blobs',
  await call('POST', `/repos/${owner}/${repo}/git/blobs`, {
    content: Buffer.from('probe\n').toString('base64'),
    encoding: 'base64',
  }),
);

let blobSha = blob.json?.sha;

// 2. 建树（空仓库 + 一个 blob）
let tree = show(
  'POST /git/trees (空仓库, 1 blob)',
  await call('POST', `/repos/${owner}/${repo}/git/trees`, {
    tree: [{ path: '.probe', mode: '100644', type: 'blob', sha: blobSha }],
  }),
);

// 3. 用 Contents API 写一个文件（把仓库变成「有默认分支」的状态）
const put = show(
  'PUT /contents/.probe-init.txt',
  await call('PUT', `/repos/${owner}/${repo}/contents/.probe-init.txt`, {
    message: '初始化仓库',
    content: Buffer.from('init\n').toString('base64'),
    branch: 'main',
  }),
);

// 4. 再试一次建树（此时仓库已有 main 分支）
tree = show(
  'POST /git/trees (有 main 分支后)',
  await call('POST', `/repos/${owner}/${repo}/git/trees`, {
    tree: [{ path: '.probe', mode: '100644', type: 'blob', sha: blobSha }],
  }),
);

// 5. 读默认分支
show(
  'GET /git/ref/heads/main',
  await call('GET', `/repos/${owner}/${repo}/git/ref/heads/main`),
);

// 6. 删除探针文件（如果写成功了）
if (put.status === 201 || put.status === 200) {
  const sha = put.json?.content?.sha;
  if (sha) {
    show(
      'DELETE /contents/.probe-init.txt',
      await call('DELETE', `/repos/${owner}/${repo}/contents/.probe-init.txt`, {
        message: '删除探针文件',
        sha,
        branch: 'main',
      }),
    );
  }
}
