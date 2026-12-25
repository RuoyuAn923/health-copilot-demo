/**
 * 下载报告：
 * - 整周期且没有模型分析时，直接下载构建期生成的静态单文件（规则版）。
 * - 有模型分析、或看的是某个周期窗口时，取同一份静态文件的骨架（样式已内联），
 *   把正文换成按当前窗口与模型分数重新渲染的内容，这样下载版与页面内看到的完全一致；
 *   静态文件本身不含任何密钥，也不发任何请求。
 */
import { renderToStaticMarkup } from 'react-dom/server';
import { withVerdict } from './effectiveScore';
import { reportFileName, reportHref, reportTitle, type PersonView } from './model';
import { ReportDoc } from './reportDoc';
import type { StoredVerdict } from './verdictLogic';
import { windowDef, type WindowKey } from './window';

function saveBlob(html: string, name: string): void {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function saveLink(href: string, name: string): void {
  const a = document.createElement('a');
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * 骨架里的定位标记。
 * 注意：这些标记必须拼接出来，不能写成字面量——发布平台会按字面的「</body>」往页面里注入统计脚本，
 * 脚本里一旦出现同样的字面量，注入内容就会插进脚本内部，把整段脚本截断。
 */
const BODY_OPEN = `<${'body'}`;
const BODY_CLOSE = `<${'/body'}`;
const SCRIPT_OPEN = `<${'script'}`;
const TITLE_OPEN = `<${'title'}`;
const TITLE_CLOSE = `<${'/title'}`;

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** 把按当前窗口 / 模型分数渲染出的正文塞进静态报告的骨架里，保留内联样式与打印前展开依据的小脚本。 */
export function mergeBodyIntoReport(html: string, body: string, title?: string): string {
  const open = html.indexOf(BODY_OPEN);
  const tagEnd = open >= 0 ? html.indexOf('>', open) : -1;
  const scriptAt = tagEnd >= 0 ? html.indexOf(SCRIPT_OPEN, tagEnd) : -1;
  const closeAt = html.lastIndexOf(BODY_CLOSE);
  if (open < 0 || tagEnd < 0 || closeAt < 0) throw new Error('报告结构与预期不一致');
  const tail = scriptAt >= 0 && scriptAt < closeAt ? html.slice(scriptAt) : html.slice(closeAt);
  let head = html.slice(0, tagEnd + 1);
  if (title) {
    const tOpen = head.indexOf(TITLE_OPEN);
    const tStart = tOpen >= 0 ? head.indexOf('>', tOpen) : -1;
    const tEnd = tStart >= 0 ? head.indexOf(TITLE_CLOSE, tStart) : -1;
    if (tStart >= 0 && tEnd > tStart) {
      head = `${head.slice(0, tStart + 1)}${escapeHtml(title)}${head.slice(tEnd)}`;
    }
  }
  return `${head}${body}${tail}`;
}

/**
 * 下载当前所看窗口的报告。
 * - merged：按当前窗口与模型分析重新渲染后下载；
 * - plain：整周期、没有模型分析，直接下载静态文件；
 * - failed：窗口视图拿不到骨架，没法生成与页面一致的报告（不下载，避免给成整周期那份）。
 */
export async function downloadReport(
  view: PersonView,
  verdict: StoredVerdict | null,
  windowKey: WindowKey,
): Promise<'merged' | 'plain' | 'failed'> {
  const href = reportHref(view);
  const name = reportFileName(view, windowKey);
  if (windowKey === 'whole' && !verdict) {
    saveLink(href, name);
    return 'plain';
  }
  try {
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
    saveBlob(mergeBodyIntoReport(html, body, reportTitle(view, windowKey)), name);
    return 'merged';
  } catch {
    if (windowKey !== 'whole') return 'failed';
    saveLink(href, name);
    return 'plain';
  }
}
