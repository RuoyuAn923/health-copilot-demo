/**
 * 独立核验：完全不带 token，只用公开 API 检查线上仓库状态。
 */
const OWNER = 'RuoyuAn923';
const REPO = 'health-copilot-demo';
const API = 'https://api.github.com';
const H = { Accept: 'application/vnd.github+json', 'User-Agent': 'mcode-healthcopilot' };

const repo = await (await fetch(`${API}/repos/${OWNER}/${REPO}`, { headers: H })).json();
console.log(`仓库      : ${repo.full_name}`);
console.log(`可见性    : ${repo.visibility}（private=${repo.private}）`);
console.log(`默认分支  : ${repo.default_branch}`);
console.log(`地址      : ${repo.html_url}`);
console.log(`描述      : ${repo.description || '(无)'}`);
console.log(`大小      : ${repo.size} KB`);

const commits = await (await fetch(`${API}/repos/${OWNER}/${REPO}/commits?per_page=10`, { headers: H })).json();
console.log(`\n提交数(首页): ${commits.length}`);
for (const c of commits) {
  console.log(`  ${c.sha.slice(0, 8)}  ${c.commit.author.date}  ${c.commit.message.split('\n')[0]}`);
  console.log(`           parents=${c.parents.length}  files=${(c.files || []).length}`);
}

// 递归读树
const tree = await (await fetch(`${API}/repos/${OWNER}/${REPO}/git/trees/main?recursive=1`, { headers: H })).json();
const blobs = (tree.tree || []).filter((n) => n.type === 'blob');
console.log(`\n远端树: ${blobs.length} 个文件（truncated=${tree.truncated}）`);

const paths = new Set(blobs.map((b) => b.path));
const must = [
  'package.json',
  'README_整合说明.md',
  '项目进度说明.md',
  'src/App.tsx',
  'src/health/popNorm.ts',
  'src/health/subjectProfile.ts',
  'src/health/components/report/NormCompareSection.tsx',
  'src/health/textClean.ts',
  'public/Logo-1.png',
  'scripts/build-reports.mjs',
];
let miss = 0;
for (const p of must) {
  const ok = paths.has(p);
  if (!ok) miss++;
  console.log(`  ${ok ? '✓' : '✗'} ${p}`);
}
const forbidden = [...paths].filter(
  (p) => p.startsWith('node_modules/') || p.startsWith('dist/') || p.startsWith('_build/backup/'),
);
console.log(`\n应排除的目录(dist / node_modules / _build/backup): ${forbidden.length} 个 ${forbidden.length ? '← 有问题!' : '✓ 干净'}`);

// 抽检推送上去的文件内容
console.log('\n—— 抽检远端文件内容 ——');
async function get(url, tries = 4) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'mcode-healthcopilot' } });
      if (r.ok) return await r.text();
    } catch {}
    await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
  }
  return null;
}
for (const p of ['项目进度说明.md', 'src/components/DesignSystemPreview.tsx', 'src/health/ageEstimate.ts']) {
  const raw = await get(`https://raw.githubusercontent.com/${OWNER}/${REPO}/main/${encodeURI(p)}`);
  if (raw === null) {
    console.log(`  ${p}  取回失败（网络抖动）`);
    continue;
  }
  const brands = ['华为', '小米', 'Apple', 'MiFit', '小米运动健康'].filter((b) => raw.includes(b));
  console.log(`  ${p}  ${raw.length} 字节  品牌词命中: ${brands.length ? brands.join('/') : '0 ✓'}`);
}
const head = await get(`https://raw.githubusercontent.com/${OWNER}/${REPO}/main/${encodeURI('项目进度说明.md')}`);
if (head) {
  console.log('\n===== 项目进度说明.md 开头 =====');
  console.log(head.split('\n').slice(0, 10).join('\n'));
}
