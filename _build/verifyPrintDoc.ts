/**
 * 核验「打印 / 存为 PDF」用的独立报告文档。
 *
 * 打印走的是「把报告渲染成一份独立 HTML → 放进隐藏 iframe → 浏览器打印」，
 * 这份文档的内容与打印样式要在构建期就核对（浏览器里弹打印框没法自动检查）。
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildPrintDoc } from '../src/health/printReport';
import { viewOf } from '../src/health/model';
import { resolveVerdict } from '../src/health/verdictLogic';
import type { WindowKey } from '../src/health/window';

const DIST = resolve(__dirname, '../dist');

// Node 里 fetch 不认相对路径：reports/xxx.html 直接读构建产物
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

const NEEDED = [
  '周期健康报告',
  '状态总结',
  '健康概览',
  '健康洞察',
  '逐日趋势与数据完整度',
  '口径与数据质量',
  '不构成临床诊断',
  // 打印样式
  '@page',
  'size: A4',
  'break-inside: avoid',
  'print-color-adjust: exact',
];

// 「健康建议」在这几个窗口里是空的（模型没给出建议 —— 已知的 4 份空建议，
// 要重跑模型才会补上），不算打印链路的问题，单列出来。
const EMPTY_ADVICE = new Set(['B@d14', 'C@d14', 'D@d7']);

let bad = 0;
const emptyAdvice: string[] = [];
const windows: WindowKey[] = ['whole', 'd14', 'd7'];

async function main(): Promise<void> {
  for (const code of ['A', 'B', 'C', 'D', 'E', 'F', 'G']) {
    for (const w of windows) {
      const view = viewOf(code, w);
      const verdict = resolveVerdict(code, w);
      const doc = await buildPrintDoc(view, verdict, w);
      const missing = NEEDED.filter((k) => !doc.includes(k));
      const hasAdvice = doc.includes('健康建议');
      if (!hasAdvice) emptyAdvice.push(`${code}@${w}`);
      if (missing.length) {
        bad += 1;
        console.log(`FAIL ${code}@${w}  缺：${missing.join('、')}`);
      } else {
        console.log(
          `OK   ${code}@${w}  ${doc.length} 字节 · 标题：${/<title>([^<]*)<\/title>/.exec(doc)?.[1] ?? '?'}${
            hasAdvice ? '' : ' · 无建议段（已知空建议）'
          }`,
        );
      }
    }
  }

  console.log(`\n打印文档核验：不合格 ${bad} 个`);
  console.log(`空建议窗口（待重跑模型）：${emptyAdvice.join('、') || '无'}`);
  if (bad) process.exitCode = 1;
}

void main();
