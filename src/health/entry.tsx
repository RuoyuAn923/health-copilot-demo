/**
 * 可下载单文件报告的构建期入口（仅供 scripts/build-reports.mjs 调用）。
 *
 * 与站点工程里的同名文件一致：把一位受试者的周期报告静态渲染成一份
 * 样式内联、无外部资源的单文件 HTML，写进 dist/reports/<代号>.html。
 * 页面里的「下载报告」按钮会以这份文件为骨架，把当前窗口与模型分析的
 * 内容换进去，保证下载版与页面内看到的完全一致。
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { ReportDoc } from './reportDoc';
import { VIEWS } from './model';
import { withVerdict } from './effectiveScore';
import { resolveVerdict } from './verdictLogic';

/** 渲染一份可下载的单文件报告（样式内联、无外部资源；只带一段打印前展开依据的小脚本）。 */
export function renderReportHtml(code: string, css: string, generatedAt: string): string {
  const base = VIEWS.find((v) => v.person.code === code);
  if (!base) throw new Error(`未找到受试者 ${code}`);
  // 带上面那一份固化分析：否则这份文件是规则版（总分与页面里看到的模型总分对不上）
  const verdict = resolveVerdict(code, 'whole');
  const view = withVerdict(base, verdict);
  const body = renderToStaticMarkup(<ReportDoc view={view} generatedAt={generatedAt} verdict={verdict} />);
  const title = `周期健康报告 · ${view.person.label} · ${view.person.period.start} ~ ${view.person.period.end}`;
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${title}</title>
<meta name="description" content="${view.person.label}的周期健康报告，仅作健康趋势参考，不构成临床诊断。" />
<style>${css}</style>
<style>
@page { size: A4; margin: 12mm; }
@media print {
  html, body { background: #ffffff; }
  /* 大章节允许跨页：「指标明细与指标分」这种超长 section 整块不许断页，
     会被整体推到下一页，在前面留一整页空白。章节里的小卡片仍保持整块。

     ⚠️ 选择器必须把 .print-avoid 一并带上，并且要 !important：
     health.css 里那条是 .hc-site .print-avoid（两个类，特异性高于单元素选择器），
     章节的 class 里又都带 print-avoid —— 只写 section 会被它压住，规则等于没生效。
     （交互打印的 PRINT_CSS 已经是这个写法，这里要和它保持一致。） */
  section, article, .print-avoid { break-inside: auto !important; page-break-inside: auto !important; }
  .dim-card, .panel, .card:not(section) { break-inside: avoid; page-break-inside: avoid; }
  h1, h2, h3 { break-after: avoid; page-break-after: avoid; }
  /* 「指标明细」是双栏瀑布流：多栏容器分页时整体一起搬，比一页高就会留空白页。
     打印改回单栏，让它正常跨页。
     选择器要带上 .hc-site —— 页面样式里那条是 .hc-site .doc-cols（双权重），
     只写 .doc-cols 会被它压住，规则等于没生效。 */
  .hc-site .doc-cols { column-count: 1; column-gap: 0; }
}
</style>
</head>
<body class="bg-white hc-site">
${body}
<script>
// 依据默认收起；打印前自动全部展开，打印完恢复原状
window.addEventListener('beforeprint', function () {
  document.querySelectorAll('details').forEach(function (d) {
    d.setAttribute('data-was-open', d.open ? '1' : '');
    d.open = true;
  });
});
window.addEventListener('afterprint', function () {
  document.querySelectorAll('details').forEach(function (d) {
    if (d.getAttribute('data-was-open') !== '1') d.open = false;
  });
});
</script>
</body>
</html>
`;
}
