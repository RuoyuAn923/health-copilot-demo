/**
 * 打印准备。
 *
 * CSS 的 @media print 只能改样式，改不了「元素根本没渲染」的情况：
 * Collapsible 默认收起时，内容不在 DOM 里。
 * 所以打印前要用 JS 把所有折叠区展开，打印完再还原。
 */
import { useEffect, useState } from 'react';

/** 展开所有 aria-expanded="false" 的折叠触发器，返回被改动的元素。 */
export function expandAllCollapsibles(root: ParentNode = document): HTMLElement[] {
  const toggles = Array.from(
    root.querySelectorAll<HTMLElement>('[aria-expanded="false"][aria-controls]'),
  );
  for (const el of toggles) {
    el.setAttribute('data-hc-print-was-collapsed', 'true');
    el.setAttribute('aria-expanded', 'true');
    el.click();
  }
  return toggles;
}

/** 还原被 expandAllCollapsibles 展开的折叠区。 */
export function restoreCollapsibles(root: ParentNode = document): void {
  const toggles = Array.from(
    root.querySelectorAll<HTMLElement>('[data-hc-print-was-collapsed="true"]'),
  );
  for (const el of toggles) {
    el.removeAttribute('data-hc-print-was-collapsed');
    el.setAttribute('aria-expanded', 'false');
    el.click();
  }
}

/**
 * 打印模式订阅。
 *
 * 深色模式下打印，图表画布是深底 —— 打印出来是墨块。
 * 所以订阅 matchMedia('print')，进入打印时切到浅色重绘，
 * 打印结束再切回来。
 */
export function usePrintMode(): boolean {
  const [isPrinting, setIsPrinting] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('print');
    const onChange = (e: MediaQueryListEvent | MediaQueryList) => setIsPrinting(e.matches);
    onChange(mq);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isPrinting;
}

/**
 * 打印前插入报告抬头（屏幕上不显示，只在打印时出现）。
 */ export function injectPrintHeader(meta: {
  title: string;
  subtitle?: string;
  reportNo?: string;
  generatedAt?: string;
}): HTMLElement | null {
  const existing = document.querySelector('.hc-print-header');
  if (existing) existing.remove();

  const header = document.createElement('header');
  header.className = 'hc-print-header';
  header.style.cssText = [
    'display:none',
    'border-bottom:1px solid var(--hc-ink)',
    'padding-bottom:6px',
    'margin-bottom:10px',
  ].join(';');

  const title = document.createElement('div');
  title.textContent = meta.title;
  title.style.cssText = 'font-size:15pt;font-weight:700;color:var(--hc-ink);letter-spacing:.02em';

  header.appendChild(title);

  const bits = [meta.subtitle, meta.reportNo, meta.generatedAt].filter(Boolean);
  if (bits.length) {
    const sub = document.createElement('div');
    sub.textContent = bits.join(' · ');
    sub.style.cssText = 'font-size:9pt;color:var(--hc-ink-soft);margin-top:3px';
    header.appendChild(sub);
  }

  const container = document.getElementById('root') ?? document.body;
  container.insertBefore(header, container.firstChild);
  return header;
}

/**
 * 执行打印。
 *
 * 顺序很重要：
 *   1. 展开折叠区（同步）
 *   2. 插页眉
 *   3. 等一帧让浏览器重排 + 让 ECharts 重绘成浅色
 *   4. window.print()
 *   5. 打印对话框关闭后还原
 */
export function printReport(meta: {
  title: string;
  subtitle?: string;
  reportNo?: string;
  generatedAt?: string;
}): void {
  const toggles = expandAllCollapsibles();
  injectPrintHeader(meta);

  const cleanup = () => {
    restoreCollapsibles();
    const h = document.querySelector('.hc-print-header');
    if (h) h.remove();
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);

  // 等两帧：确保展开后的内容已布局，ECharts 也重绘完成
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      window.print();
      // afterprint 在部分浏览器不触发，兜底
      setTimeout(cleanup, 1500);
    });
  });
  void toggles;
}
