import { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import type { EChartsOption } from 'echarts';
import { usePrintMode } from '../design/print';

interface EChartsBoxProps {
  option: EChartsOption;
  className?: string;
}

/**
 * ECharts 里的文字不走 Tailwind —— 字号直接写在 option 里，
 * 不受 Tailwind fontSize 阶梯与 --fs / --fs-device 缩放影响。
 *
 * 所以这里统一按设备系数缩放：车机 1，手机 0.8。
 * 不在每个 option 里手写系数 —— 那样漏一处就会有一处字号不对。
 */
function scaleFontSizes(option: EChartsOption, factor: number): EChartsOption {
  if (factor === 1) return option;
  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk);
    if (node && typeof node === 'object') {
      const src = node as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(src)) {
        if (k === 'fontSize' && typeof v === 'number') {
          out[k] = Math.round(v * factor);
        } else {
          out[k] = walk(v);
        }
      }
      return out;
    }
    return node;
  };
  return walk(option) as EChartsOption;
}

/**
 * 深色 → 浅色（打印用）。
 *
 * 深色模式下的画布颜色（#0E1525 / #162033 / var(--hc-sunken) 等）
 * 打印出来是墨块。这里把已知的深色系映射成浅色系。
 * 未命中的颜色保持原样 —— 宁可保留也不乱改。
 */
/**
 * 深色 → 浅色的色值映射（打印 / 浅色导出时用）。
 *
 * ⚠️ 键必须是**图表 option 里实际写入的字面 hex**（ECharts 不认 CSS 变量，
 * 所以 option 里只能是 hex），值才可以用 CSS 变量。
 *
 * 这张表**不能被批量替换脚本碰** —— 不同键会映射到同一个变量，
 * 直接替换会产出重复键（TS1117）。
 */
const DARK_TO_LIGHT: Record<string, string> = {
  '#0E1525': 'var(--hc-card)',
  '#162033': 'var(--hc-card)',
  '#0A1120': 'var(--hc-card)',
  '#24324B': 'var(--hc-line)',
  '#2B3A55': 'var(--hc-line)',
  '#1E2B44': 'var(--hc-line)',
  '#F1F5F9': 'var(--hc-ink)',
  '#CBD5E1': 'var(--hc-ink-soft)',
  '#E2E8F0': 'var(--hc-ink-soft)',
  '#94A3B8': 'var(--hc-ink-mute)',
  '#A8B4C7': 'var(--hc-ink-mute)',
  '#64748B': 'var(--hc-ink-mute)',
  '#2DD4BF': 'var(--hc-vital)',
  '#14B8A6': 'var(--hc-vital)',
  '#5EEAD4': 'var(--hc-brand-ink)',
  '#38BDF8': 'var(--hc-brand)',
  '#5B8DEF': 'var(--hc-brand-blue)',
  '#FBBF24': 'var(--hc-notice)',
  '#F87171': 'var(--hc-risk)',
  '#A78BFA': 'var(--hc-violet-decor)',
  '#C4B5FD': 'var(--hc-violet-decor)',
};

function toLightOption(option: EChartsOption): EChartsOption {
  const walk = (node: unknown): unknown => {
    if (Array.isArray(node)) return node.map(walk);
    if (node && typeof node === 'object') {
      const src = node as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(src)) {
        if (typeof v === 'string' && DARK_TO_LIGHT[v.toUpperCase()]) {
          out[k] = DARK_TO_LIGHT[v.toUpperCase()];
        } else {
          out[k] = walk(v);
        }
      }
      return out;
    }
    return node;
  };
  return walk(option) as EChartsOption;
}

/**
 * 封装 ECharts 容器组件：挂载 ResizeObserver，
 * 在车机横屏 / 手机竖屏切换或抽屉展开收起时自动平滑 resize，杜绝图表裁切与文字重叠。
 */
export function EChartsBox({ option, className = 'h-64 w-full' }: EChartsBoxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  // 打印时强制浅色 —— 深底画布打印出来是墨块
  const isPrinting = usePrintMode();

  // 设备字号系数：车机 1，手机竖屏 0.8，横屏 0.9（与 CSS 的 --fs-device 保持一致）
  // 订阅变化 —— 切视口或转屏后要重算，不能只在挂载时读一次。
  const [factor, setFactor] = useState(1);
  useEffect(() => {
    const read = () => {
      const raw =
        typeof window === 'undefined'
          ? 1
          : getComputedStyle(document.documentElement).getPropertyValue('--fs-device').trim();
      const n = Number(raw);
      setFactor(Number.isFinite(n) && n > 0 ? n : 1);
    };
    read();
    // --fs-device 变化不触发 resize 事件，用 MutationObserver 盯 html 的 style
    const mo = new MutationObserver(read);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
    window.addEventListener('resize', read);
    return () => {
      mo.disconnect();
      window.removeEventListener('resize', read);
    };
  }, []);

  const scaledOption = useMemo(() => {
    const base = isPrinting ? toLightOption(option) : option;
    return scaleFontSizes(base, factor);
  }, [option, factor, isPrinting]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const chart = echarts.init(el, undefined, { renderer: 'canvas' });
    chartRef.current = chart;

    /* ⚠️ 第七阶段：把实例挂到 window 上（**只读调试用**，生产无害）。
       用途：自动化脚本要能读到「实际渲染了哪些 x 轴标签、在什么 x 坐标」，
       才能判断标签有没有重叠 ——
       靠截图看不出重叠，靠 option 也看不出
       （ECharts 会按 interval / hideOverlap 过滤掉标签）。
       ⚠️ 不改任何渲染行为，只是挂一个引用。 */
    const w = window as unknown as { __HC_ECHARTS__?: echarts.ECharts[] };
    w.__HC_ECHARTS__ = w.__HC_ECHARTS__ ?? [];
    w.__HC_ECHARTS__.push(chart);

    const observer = new ResizeObserver(() => {
      if (chartRef.current && !chartRef.current.isDisposed()) {
        chartRef.current.resize();
      }
    });
    observer.observe(el);

    /* ⚠️ 第七阶段：打印前强制 resize 一次。
       实测 PDF：打印时栅格从 3 列降成 2 列，卡片变宽，
       但 ECharts 画布还是**旧的像素宽度** —— 画布比卡片宽，
       右边溢出到卡片外（实测「日步数」那张图的曲线戳出卡片边界）。
       原因：ResizeObserver 在 print media 生效**之前**就完成了观察，
       打印布局变化不再触发 resize。

       修法：监听 beforeprint / afterprint，强制 resize。
       ⚠️ 必须 resize 之后 requestAnimationFrame 再 resize 一次 ——
          第一次 resize 时容器的最终宽度还没算出来。 */
    const onBeforePrint = () => {
      if (!chartRef.current || chartRef.current.isDisposed()) return;
      chartRef.current.resize();
      requestAnimationFrame(() => {
        if (chartRef.current && !chartRef.current.isDisposed()) {
          chartRef.current.resize();
        }
      });
    };
    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onBeforePrint);

    /* ⚠️ 第七阶段：也要监听 matchMedia('print')。
       Playwright 的 emulateMedia({ media: 'print' }) 和
       某些浏览器的「打印预览」**不触发 beforeprint 事件** ——
       实测 PDF 里画布就是旧的宽度，曲线戳出卡片边界。
       matchMedia 的 change 事件在两种情况下都会触发。 */
    const mq = window.matchMedia('print');
    const onMq = () => {
      if (mq.matches) onBeforePrint();
    };
    if (mq.addEventListener) mq.addEventListener('change', onMq);

    return () => {
      observer.disconnect();
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onBeforePrint);
      if (mq.removeEventListener) mq.removeEventListener('change', onMq);
      chart.dispose();
      chartRef.current = null;
      const arr = w.__HC_ECHARTS__;
      if (arr) {
        const i = arr.indexOf(chart);
        if (i >= 0) arr.splice(i, 1);
      }
    };
  }, []);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || chart.isDisposed()) return;
    chart.setOption(scaledOption, { notMerge: true, lazyUpdate: false });
    // 切换视口或数据源后微延迟再校正一次尺寸
    const raf = requestAnimationFrame(() => {
      if (chartRef.current && !chartRef.current.isDisposed()) {
        chartRef.current.resize();
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [scaledOption]);

  return <div ref={containerRef} className={className} />;
}
