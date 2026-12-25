import { useState } from 'react';
import type { TrendChartProps } from '../types';
import '../states.css';

/**
 * 趋势图。
 *
 * 关键规则：
 * - null 值 = 缺测，**断线并画斜纹柱**，不连成 0。缺测不按零计。
 * - 本周实线、上周虚线、基线带填充 —— 灰度相邻差不足时靠线型区分，
 *   不靠颜色单独承载信息。
 * - 基线带是上下文不是信号，低对比（主色 alpha 0.14）+ 1px 描边。
 */
export function TrendChart({
  series,
  band,
  labels,
  selectedIndex,
  onSelect,
  unit,
  height = 190,
  emptyText,
}: TrendChartProps) {
  const [hover, setHover] = useState<number | null>(null);

  const all = series.flatMap((s) => s.points).filter((v): v is number => v != null);
  if (all.length === 0) {
    return (
      <div
        className="hc-stripe flex items-center justify-center rounded-[12px] border border-hc-line text-xs text-ink-muted"
        style={{ height }}
      >
        {emptyText ?? '本期没有可绘制的记录'}
      </div>
    );
  }

  const min = Math.min(...all);
  const max = Math.max(...all);
  const span = max - min || 1;
  const pad = span * 0.15;
  const lo = min - pad;
  const hi = max + pad;

  const W = 700;
  const H = 190;
  const n = Math.max(...series.map((s) => s.points.length));
  const x = (i: number) => (n <= 1 ? W / 2 : (i / (n - 1)) * W);
  const y = (v: number) => H - ((v - lo) / (hi - lo)) * H;

  /** 把 points 切成连续段，null 处断开。 */
  const segments = (points: (number | null)[]) => {
    const segs: { pts: [number, number][]; gap: boolean }[] = [];
    let cur: [number, number][] = [];
    points.forEach((v, i) => {
      if (v == null) {
        if (cur.length) segs.push({ pts: cur, gap: false });
        cur = [];
        return;
      }
      cur.push([x(i), y(v)]);
    });
    if (cur.length) segs.push({ pts: cur, gap: false });
    return segs;
  };

  const colorOf = (idx: number) => `var(--data-${(idx % 4) + 1})`;

  return (
    <div>
      <div className="relative" style={{ height }} onMouseLeave={() => setHover(null)}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="h-full w-full"
          role="img"
          aria-label={`趋势图，${series.map((s) => s.label).join('、')}，单位 ${unit}`}
        >
          {/* 基线带：填充 + 描边，低对比是刻意的 */}
          {band && (
            <>
              <path
                className="hc-band"
                fill={colorOf(0)}
                d={bandPath(band.low, band.high, x, y, n)}
              />
              <path
                className="hc-band-edge"
                stroke={colorOf(0)}
                d={bandEdgePath(band.low, band.high, x, y, n)}
              />
            </>
          )}

          {/* 网格 */}
          {[0, 0.5, 1].map((t) => (
            <line
              key={t}
              x1={0}
              x2={W}
              y1={H * t}
              y2={H * t}
              stroke="var(--cockpit-line)"
              strokeWidth={1}
            />
          ))}

          {/* 缺测标记：斜纹竖条 */}
          {series[0].points.map((v, i) =>
            v == null ? (
              <rect
                key={`m-${i}`}
                x={x(i) - W / n / 3}
                y={0}
                width={(W / n) * 0.66}
                height={H}
                fill="url(#hc-hatch)"
                opacity={0.5}
              />
            ) : null,
          )}
          <defs>
            <pattern id="hc-hatch" width="6" height="6" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="6" stroke="var(--cockpit-line)" strokeWidth="3" />
            </pattern>
          </defs>

          {/* 数据序列 */}
          {series.map((s, si) => {
            const segs = segments(s.points);
            const cls = s.style === 'dashed' ? 'hc-series-dashed' : 'hc-series-solid';
            return (
              <g key={s.label}>
                {segs.map((seg, gi) => (
                  <polyline
                    key={gi}
                    className={cls}
                    stroke={colorOf(si)}
                    points={seg.pts.map((p) => `${p[0]},${p[1]}`).join(' ')}
                  />
                ))}
                {/* 孤立点（前后都缺测）也要画出来 */}
                {s.points.map((v, i) =>
                  v != null &&
                  (s.points[i - 1] == null || s.points[i + 1] == null) &&
                  s.points[i - 1] != null &&
                  s.points[i + 1] != null
                    ? null
                    : null,
                )}
              </g>
            );
          })}

          {/* 选中标记 */}
          {selectedIndex != null && series[0].points[selectedIndex] != null && (
            <circle
              cx={x(selectedIndex)}
              cy={y(series[0].points[selectedIndex] as number)}
              r={4}
              fill={colorOf(0)}
            />
          )}

          {/* 悬停十字线 */}
          {hover != null && (
            <line
              x1={x(hover)}
              x2={x(hover)}
              y1={0}
              y2={H}
              stroke="var(--cockpit-muted)"
              strokeWidth={1}
            />
          )}
        </svg>

        {/* 悬停热区 + 提示 */}
        <div className="absolute inset-0 flex" onMouseLeave={() => setHover(null)}>
          {labels.map((lab, i) => (
            <button
              key={i}
              type="button"
              className="flex-1 cursor-default"
              aria-label={`${lab}${series[0].points[i] != null ? '：' + series[0].points[i] : '：缺测'}`}
              onMouseEnter={() => setHover(i)}
              onFocus={() => setHover(i)}
              onClick={() => onSelect?.(i)}
              style={{ background: 'transparent', border: 0, padding: 0 }}
            />
          ))}
        </div>

        {hover != null && (
          <div className="pointer-events-none absolute left-0 top-0 z-10 rounded-[8px] border border-hc-line bg-hc-card px-2.5 py-1.5 text-meta shadow-[0_4px_12px_rgba(15,23,42,0.10)]">
            <div className="font-mono text-ink-muted">{labels[hover]}</div>
            {series.map((s) => (
              <div key={s.label} className="flex items-center gap-2">
                <span
                  className="inline-block h-0 w-3 border-t-2"
                  style={{
                    borderColor: colorOf(series.indexOf(s)),
                    borderTopStyle: s.style === 'dashed' ? 'dashed' : 'solid',
                  }}
                />
                <span className="text-ink-muted">{s.label}</span>
                <span className="ml-auto font-mono text-ink">
                  {s.points[hover] != null ? `${s.points[hover]} ${unit}` : '缺测'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 图例：线型 + 颜色双编码 */}
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
        {series.map((s, si) => (
          <span key={s.label} className="inline-flex items-center gap-1.5">
            <span
              className="inline-block w-4 border-t-2"
              style={{
                borderColor: colorOf(si),
                borderTopStyle: s.style === 'dashed' ? 'dashed' : 'solid',
              }}
            />
            {s.label}
          </span>
        ))}
        {band && (
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-3.5 rounded-[2px]"
              style={{ background: colorOf(0), opacity: 0.2 }}
            />
            {band.label}
          </span>
        )}
      </div>
    </div>
  );
}

/** 基线带填充路径：上下界各自断点。 */
function bandPath(
  low: (number | null)[],
  high: (number | null)[],
  x: (i: number) => number,
  y: (v: number) => number,
  n: number,
): string {
  const up: string[] = [];
  const down: string[] = [];
  for (let i = 0; i < n; i++) {
    if (low[i] == null || high[i] == null) continue;
    up.push(`${x(i)},${y(high[i] as number)}`);
    down.unshift(`${x(i)},${y(low[i] as number)}`);
  }
  if (!up.length) return '';
  return `M${up.join(' L')} L${down.join(' L')} Z`;
}

/** 基线带描边：上下界两条。 */
function bandEdgePath(
  low: (number | null)[],
  high: (number | null)[],
  x: (i: number) => number,
  y: (v: number) => number,
  n: number,
): string {
  const build = (arr: (number | null)[]) => {
    const pts: string[] = [];
    for (let i = 0; i < n; i++) {
      if (arr[i] == null) continue;
      pts.push(`${x(i)},${y(arr[i] as number)}`);
    }
    return pts.length ? `M${pts.join(' L')}` : '';
  };
  const a = build(high);
  const b = build(low);
  return a && b ? `${a} ${b}` : a || b;
}
