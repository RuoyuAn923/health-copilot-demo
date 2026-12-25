/**
 * 构建后置步骤：生成 7 份可下载的单文件健康报告（dist/reports/A.html ~ G.html）。
 *
 * 为什么需要它：
 * 「周期健康评分」那套页面里的「下载报告」按钮，下载版是**取构建期生成的静态文件当骨架**，
 * 再把当前统计窗口与模型分析的内容替换进去 —— 这样下载版与页面内看到的完全一致，
 * 而且静态文件里不含任何密钥、也不发任何请求。
 * 骨架文件必须由构建期生成（vite build 本身不产出这类页面）。
 *
 * 用法：node scripts/build-reports.mjs（必须在 vite build 之后跑）
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require_ = createRequire(join(root, 'package.json'));
const esbuild = require_('esbuild');

const distDir = join(root, 'dist');
const buildDir = join(root, '_build');

if (!readdirSync(distDir).includes('assets')) {
  throw new Error('dist/assets 不存在 —— 请先运行 vite build');
}

// 1) 报告渲染入口：打成 CJS，避免 react-dom/server 在 ESM 产物里动态 require 内置模块
mkdirSync(buildDir, { recursive: true });
await esbuild.build({
  entryPoints: [join(root, 'src', 'health', 'entry.tsx')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  jsx: 'automatic',
  outfile: join(buildDir, 'entry.cjs'),
  logLevel: 'warning',
});

// 2) 取构建产物里的样式（报告要把样式内联，自己能离线打开）
const assetsDir = join(distDir, 'assets');
const cssFiles = readdirSync(assetsDir).filter((f) => f.endsWith('.css'));
if (cssFiles.length === 0) throw new Error('dist/assets 里没有 CSS 文件');
const css = cssFiles.map((f) => readFileSync(join(assetsDir, f), 'utf8')).join('\n');

// 3) 渲染 7 份报告
const mod = require_(join(buildDir, 'entry.cjs'));
const generatedAt = new Date().toISOString().slice(0, 10);
const codes = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];

mkdirSync(join(distDir, 'reports'), { recursive: true });
let total = 0;
for (const code of codes) {
  const report = mod.renderReportHtml(code, css, generatedAt);
  writeFileSync(join(distDir, 'reports', `${code}.html`), report, 'utf8');
  const size = Buffer.byteLength(report, 'utf8');
  total += size;
  console.log(`dist/reports/${code}.html ${size} bytes`);
}

console.log(`reports total ${total} bytes · css ${Buffer.byteLength(css, 'utf8')} bytes`);
