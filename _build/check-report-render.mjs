/**
 * 临时核对脚本：把 7 份可下载报告各渲染一遍，确认新章节真的在文档里、
 * 编号连续、没有 NaN / undefined、没有厂商品牌名。
 */
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require_ = createRequire(join(root, 'package.json'));
const esbuild = require_('esbuild');

await esbuild.build({
  entryPoints: [join(root, 'src', 'health', 'entry.tsx')],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  jsx: 'automatic',
  outfile: join(root, '_build', 'entry.check.cjs'),
  logLevel: 'warning',
});
const mod = require_(join(root, '_build', 'entry.check.cjs'));

const CODES = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const BRANDS = ['华为', '小米', '小鹏', 'Apple', '苹果', 'Garmin', '佳明', '华为手表', 'MIFit', 'MiFit'];
const problems = [];

for (const code of CODES) {
  const html = mod.renderReportHtml(code, '', '2026-12-24');
  const checks = [
    ['同龄对比与状态年龄估算', '新章节标题'],
    ['sec-peer', '新章节锚点'],
    ['规则估算，非经验证的生物年龄模型，仅作参考', '生物年龄免责标注'],
    ['不构成临床诊断', '免责声明'],
    ['与本批 7 位受试者（同批次、同数据口径）横向比较', '同龄对比口径'],
    ['本项目没有参考人群常模数据', '无常模声明'],
    ['估算状态年龄', '状态年龄字段'],
  ];
  for (const [needle, what] of checks) {
    if (!html.includes(needle)) problems.push(`[${code}] 缺少${what}：「${needle}」`);
  }
  // 百分位结论不应出现
  if (/百分位(?!数据|结论|，)/.test(html)) {
    // 只允许出现在「不出现百分位」这类否定句里
    const ok = html.includes('不出现百分位') || html.includes('不给百分位') || html.includes('不出现任何百分位');
    if (!ok) problems.push(`[${code}] 出现了百分位表述`);
  }
  for (const b of BRANDS) {
    if (html.includes(b)) problems.push(`[${code}] 出现厂商品牌名：${b}`);
  }
  if (html.includes('NaN')) problems.push(`[${code}] HTML 里出现 NaN`);
  if (/undefined/.test(html)) problems.push(`[${code}] HTML 里出现 undefined`);
  // 章节编号连续
  const nos = [...html.matchAll(/<span class="mr-1 font-mono text-\[#0D9488\]">([^<]+)、<\/span>/g)].map((m) => m[1]);
  const CN = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  nos.forEach((n, i) => {
    if (n !== CN[i]) problems.push(`[${code}] 章节编号不连续：第 ${i + 1} 个是「${n}」，应为「${CN[i]}」`);
  });
  console.log(
    `[${code}] 章节编号：${nos.join('、')} · 报告长度 ${html.length} 字节 · 新章节 ${html.includes('sec-peer') ? '已包含' : '缺失'}`,
  );
}

console.log('');
if (problems.length === 0) {
  console.log('渲染核对：7 份报告全部通过（新章节在位、编号连续、无 NaN/undefined、无厂商品牌名）。');
} else {
  console.log(`渲染核对：发现 ${problems.length} 处问题：`);
  for (const p of problems) console.log('  ✗ ' + p);
  process.exitCode = 1;
}
