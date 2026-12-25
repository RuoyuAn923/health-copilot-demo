/**
 * 打印 / 存为 PDF：把「周期健康评分」站点那套报告按当前统计窗口与模型分析
 * 渲染成一份**独立文档**，放进隐藏 iframe 后调浏览器打印。
 *
 * 为什么不用 window.print() 直接打当前页：
 * - 当前页可能是「我」页或车机外壳，打出来是导航与卡片，不是报告；
 * - 报告页在主应用里是浅色卡片 + 深色模式混排，直接打印会出现深底、错位。
 * 独立文档走的是站点自己的打印样式（白底、两栏分页、依据自动展开）。
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { withVerdict } from './effectiveScore';
import { reportHref, reportTitle, type PersonView } from './model';
import { mergeBodyIntoReport } from './reportDownload';
import { ReportDoc } from './reportDoc';
import type { StoredVerdict } from './verdictLogic';
import { windowDef, type WindowKey } from './window';

/**
 * 打印专用样式。
 * 站点自带样式只处理了「卡片白底 + 双栏 + 依据展开」，这里补上分页控制：
 * 卡片不跨页断开、标题不与正文分离、页边距固定，纸面才不会稀碎。
 */
const PRINT_CSS = `
<style>
  @page { size: A4; margin: 12mm; }
  html, body { background: #ffffff !important; }
  body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  @media print {
    /* 大章节允许跨页：超长章节整块不许断页，会被推到下一页并在前面留一整页空白 */
    section, article, .print-avoid { break-inside: auto !important; page-break-inside: auto !important; }
    /* 章节里的小卡片仍保持整块，不从中间断开 */
    .dim-card, .panel, .hc-site .card:not(section) { break-inside: avoid; page-break-inside: avoid; }
    h1, h2, h3, h4 { break-after: avoid; page-break-after: avoid; }
    /* A4 正文宽只有 ~186mm：一律单列，免得出现被挤扁的窄框 */
    .hc-site .hc-rp-2, .hc-site .hc-rp-3, .hc-site .hc-rp-4 { grid-template-columns: 1fr !important; }
    .hc-site .hc-rp-span-2 { grid-column: auto !important; }
    /* 「指标明细」那块是双栏瀑布流（.doc-cols）。多栏容器在分页时是整体一起搬的，
       它比一页高 → 标题留在上一页、内容整块跳到下一页，中间就是一整页空白。
       打印时改回单栏，让它正常跨页流动。 */
    .doc-cols { column-count: 1 !important; column-gap: 0 !important; }
  }
  .no-print, .chat-panel, .chat-backdrop, .voice-dock { display: none !important; }
  a { color: inherit; text-decoration: none; }
  svg { max-width: 100%; }
</style>`;

// 平台会按字面的「</body>」注入统计脚本，这里不能写出来
const HEAD_CLOSE = `<${'/head'}`;

/** 把打印样式塞进报告文档的 <head>。 */
function injectPrintCss(html: string): string {
  const at = html.indexOf(HEAD_CLOSE);
  if (at < 0) return html;
  return `${html.slice(0, at)}${PRINT_CSS}${html.slice(at)}`;
}

/**
 * 生成用于打印的独立报告文档（HTML 字符串）。
 * 单独抽出来是为了能在 Node 里核验这份文档的内容与打印样式（构建期核验脚本用）。
 */
export async function buildPrintDoc(
  view: PersonView,
  verdict: StoredVerdict | null,
  windowKey: WindowKey,
): Promise<string> {
  const href = reportHref(view);
  const res = await fetch(href, { cache: 'no-store' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();
  const body = renderToStaticMarkup(
    <ReportDoc
      view={withVerdict(view, verdict)}
      generatedAt={new Date().toISOString().slice(0, 10)}
      verdict={verdict}
      windowLabel={windowKey === 'whole' ? undefined : windowDef(windowKey).label}
    />,
  );
  return injectPrintCss(mergeBodyIntoReport(html, body, reportTitle(view, windowKey)));
}

/**
 * 打印当前所看窗口的健康报告。
 * - printed：报告已就绪，浏览器打印框会弹出（用户可「另存为 PDF」）；
 * - failed：拿不到报告骨架，没法打印（不弹空白页）。
 *
 * 先回调 onReady 让界面先给反馈，再弹打印框 —— 打印框是模态的，
 * 会把页面卡住，用户不该在一个没反应的界面上等着。
 */
export async function printHealthReport(
  view: PersonView,
  verdict: StoredVerdict | null,
  windowKey: WindowKey,
  opts?: { onReady?: () => void },
): Promise<'printed' | 'failed'> {
  let iframe: HTMLIFrameElement | null = null;
  try {
    const doc = await buildPrintDoc(view, verdict, windowKey);

    // 放在视口外但**必须仍然参与渲染**：Chromium 打印的是 iframe 的文档，
    // 尺寸为 0 或 visibility:hidden 会导致打印预览是空白页。
    iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.cssText = [
      'position:fixed',
      'left:-9999px',
      'top:0',
      'width:1024px',
      'height:1400px',
      'border:0',
      'pointer-events:none',
    ].join(';');
    iframe.srcdoc = doc;
    document.body.appendChild(iframe);

    await new Promise<void>((resolve) => {
      iframe!.addEventListener('load', () => resolve(), { once: true });
      // srcdoc 偶尔不触发 load，兜个底
      window.setTimeout(resolve, 3000);
    });

    const win = iframe.contentWindow;
    if (!win) throw new Error('打印窗口拿不到');
    // 打印前确认文档真的渲染出来了（否则打印出来是空白页）
    const printBody = win.document?.body;
    if (!printBody || printBody.scrollHeight < 200 || !win.document.querySelector('h1')) {
      throw new Error('打印文档没渲染出来');
    }

    const cleanup = () => {
      iframe?.remove();
      iframe = null;
    };
    win.addEventListener('afterprint', cleanup, { once: true });
    // 兜底：打印框一直没人关时，别把文档留在内存里（2 分钟）
    window.setTimeout(cleanup, 120000);

    opts?.onReady?.();
    // 打印框是模态的，稍后再弹，先让界面把提示显示出来
    window.setTimeout(() => {
      try {
        win.print();
      } catch {
        cleanup();
      }
    }, 60);

    return 'printed';
  } catch {
    iframe?.remove();
    return 'failed';
  }
}
