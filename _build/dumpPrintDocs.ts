/**
 * 把 21 个窗口的「打印文档」落盘成独立 HTML，
 * 供无头浏览器真实分页导出 PDF，用来查空白页（浏览器里弹打印框没法自动检查）。
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildPrintDoc } from '../src/health/printReport';
import { viewOf } from '../src/health/model';
import { resolveVerdict } from '../src/health/verdictLogic';
import type { WindowKey } from '../src/health/window';

const DIST = resolve(__dirname, '../dist');
const OUT = resolve(__dirname, 'printdocs');
mkdirSync(OUT, { recursive: true });

const realFetch = globalThis.fetch;
globalThis.fetch = (async (input: unknown, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : String(input);
  if (url.startsWith('reports/')) {
    const text = readFileSync(resolve(DIST, url), 'utf8');
    return new Response(text, {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8' },
    });
  }
  return realFetch(input as RequestInfo, init);
}) as typeof fetch;

async function main(): Promise<void> {
  const windows: WindowKey[] = ['whole', 'd14', 'd7'];
  let n = 0;
  for (const code of ['A', 'B', 'C', 'D', 'E', 'F', 'G']) {
    for (const w of windows) {
      const view = viewOf(code, w);
      const verdict = resolveVerdict(code, w);
      const doc = await buildPrintDoc(view, verdict, w);
      writeFileSync(resolve(OUT, `${code}_${w}.html`), doc, 'utf8');
      n += 1;
    }
  }
  console.log(`已导出 ${n} 份打印文档 → ${OUT}`);
}

void main();
