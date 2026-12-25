/** 本页自绘的图表件：全部为内联 SVG 或纯 CSS，无外部资源、无脚本依赖，打印可正常出图。 */
import { useState } from 'react';
import type { TrendVerdict } from './indicatorScore';

/** 趋势图上的取值信息：给了 dates 才能悬停、点击看具体数值。 */
export interface SparkInfo {
  dates: string[];
  label?: string;
  unit?: string;
  digits?: number;
}

const clampIndex = (i: number, n: number): number => Math.max(0, Math.min(n - 1, i));

/** 某一天的读数：日期 + 指标名 + 数值 + 单位；当天没有数据就写「无数据」。 */
function pointText(info: SparkInfo, i: number, v: number | null | undefined): string {
  const date = info.dates[i] ?? `第 ${i + 1} 天`;
  if (v == null) return `${date} · 无数据`;
  const label = info.label ? `${info.label} ` : '';
  const unit = info.unit ? ` ${info.unit}` : '';
  return `${date} · ${label}${v.toFixed(info.digits ?? 1)}${unit}`;
}

export interface RadarItem {
  key: string;
  title: string;
  score: number;
}

/** 维度得分雷达：只画可判定维度，少于 3 个不画。 */
export function RadarChart({
  items,
  size = 260,
  color = '#0D9488',
  gridColor = '#D3E0EB',
  labelColor = '#5F6B7A',
}: {
  items: RadarItem[];
  size?: number;
  color?: string;
  gridColor?: string;
  labelColor?: string;
}) {
  const n = items.length;
  if (n < 3) {
    return (
      <p className="text-tag text-ink-muted">
        可判定维度不足 3 个，不画雷达图；维度得分以右侧清单为准。
      </p>
    );
  }

  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 46;
  const angle = (i: number) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
  const pt = (i: number, v: number): [number, number] => {
    const a = angle(i);
    const rr = (r * v) / 100;
    return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)];
  };
  const poly = (vals: number[]) =>
    vals
      .map((v, i) => pt(i, v).map((x) => x.toFixed(1)).join(','))
      .join(' ');
  const rings = [25, 50, 75, 100];

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label="维度得分雷达图"
      className="overflow-visible"
    >
      {rings.map((ring) => (
        <polygon
          key={ring}
          points={poly(items.map(() => ring))}
          fill="none"
          stroke={gridColor}
          strokeWidth={1}
        />
      ))}
      {items.map((d, i) => {
        const [x, y] = pt(i, 100);
        return <line key={d.key} x1={cx} y1={cy} x2={x} y2={y} stroke={gridColor} strokeWidth={1} />;
      })}
      <polygon
        points={poly(items.map((d) => d.score))}
        fill={color}
        fillOpacity={0.16}
        stroke={color}
        strokeWidth={2}
      />
      {items.map((d, i) => {
        const [x, y] = pt(i, d.score);
        return <circle key={d.key} cx={x} cy={y} r={3} fill={color} />;
      })}
      {items.map((d, i) => {
        const a = angle(i);
        const lx = cx + (r + 20) * Math.cos(a);
        const ly = cy + (r + 20) * Math.sin(a);
        const cos = Math.cos(a);
        const anchor = Math.abs(cos) < 0.2 ? 'middle' : cos > 0 ? 'start' : 'end';
        return (
          <text
            key={d.key}
            x={lx}
            y={ly}
            textAnchor={anchor}
            dominantBaseline="middle"
            fontSize={12}
            fill={labelColor}
          >
            {d.title} {d.score}
          </text>
        );
      })}
    </svg>
  );
}

export interface ImpactItem {
  key: string;
  label: string;
  impact: number;
  basis: string;
}

/** 扣分影响条：条长 = 该因子扣了多少分。 */
export function ImpactBars({ items, max = 24 }: { items: ImpactItem[]; max?: number }) {
  if (items.length === 0) {
    return <p className="text-tag text-ink-muted">没有扣分因子。</p>;
  }
  return (
    <div className="space-y-2.5">
      {items.map((it) => (
        <div key={it.key}>
          <div className="flex items-baseline justify-between gap-2">
            <span className="truncate text-tag font-semibold" title={it.label}>
              {it.label}
            </span>
            <span className="shrink-0 font-mono text-tag font-semibold text-amber-700">
              −{it.impact} 分
            </span>
          </div>
          <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-[#D3E0EB]/80">
            <div
              className="h-full rounded-full bg-amber-500"
              style={{ width: `${Math.min(100, (it.impact / max) * 100)}%` }}
            />
          </div>
          <p className="mt-0.5 truncate text-tag text-ink-muted" title={it.basis}>
            依据：{it.basis}
          </p>
        </div>
      ))}
    </div>
  );
}

/** 0–100 得分条；不给分时显示「不判定」。 */
export function ScoreBar({
  value,
  color = '#0D9488',
  nullLabel = '不判定',
}: {
  value: number | null;
  color?: string;
  nullLabel?: string;
}) {
  if (value == null) {
    return (
      <div className="flex items-center gap-2">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#D3E0EB]/80" />
        <span className="shrink-0 rounded-pill border border-dashed border-[#C2D5E6] px-2 py-0.5 text-tag text-ink-muted">
          {nullLabel}
        </span>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#D3E0EB]/80">
        <div className="h-full rounded-full" style={{ width: `${value}%`, backgroundColor: color }} />
      </div>
      <span
        className="w-8 shrink-0 text-right font-mono text-tag font-bold"
        style={{ color }}
      >
        {value}
      </span>
    </div>
  );
}

/** 周期内变化一行：前半段 → 后半段 + 变化幅度 + 判定。 */
export function TrendRow({
  label,
  first,
  second,
  diffPct,
  verdict,
  judged = true,
  firstRange,
  secondRange,
}: {
  label: string;
  first: number;
  second: number;
  diffPct: number;
  verdict: TrendVerdict;
  /** false = 所属维度不判定，只展示原始数值，不给任何判定 */
  judged?: boolean;
  firstRange: [string, string];
  secondRange: [string, string];
}) {
  const chip = !judged
    ? 'border-[#D3E0EB] bg-[#F2F7FC] text-ink-muted'
    : verdict === 'penalty'
      ? 'border-amber-200 bg-amber-50 text-amber-700'
      : verdict === 'watch'
        ? 'border-[#D3E0EB] bg-[#E8F0F8] text-ink-soft'
        : verdict === 'improve'
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
          : 'border-[#D3E0EB] bg-[#F2F7FC] text-ink-muted';
  const text = !judged
    ? '不判定'
    : verdict === 'penalty'
      ? '方向不利'
      : verdict === 'watch'
        ? '需结合场景'
        : verdict === 'improve'
          ? '方向改善'
          : '变化不明显';
  const arrow = diffPct > 0 ? '↑' : diffPct < 0 ? '↓' : '→';
  return (
    <div className="rounded-btn border border-[#D3E0EB] px-2.5 py-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-tag font-semibold">{label}</span>
        <span className={`rounded-pill border px-2 py-0.5 text-tag font-semibold ${chip}`}>
          {arrow} {Math.abs(diffPct).toFixed(1)}% · {text}
        </span>
      </div>
      <p className="mt-0.5 font-mono text-tag text-ink-soft">
        {first.toFixed(1)} → {second.toFixed(1)}
        <span className="ml-2 font-sans text-ink-muted">
          前半段 {firstRange[0]} ~ {firstRange[1]} · 后半段 {secondRange[0]} ~ {secondRange[1]}
        </span>
      </p>
    </div>
  );
}

const NO_TREND = (
  <div className="flex h-full items-center text-tag text-ink-muted">有效点不足 2 个，不画趋势</div>
);

/** 缺失日区间（连续 null 的下标段）。 */
function nullRuns(points: (number | null)[]): { a: number; b: number }[] {
  const runs: { a: number; b: number }[] = [];
  let start = -1;
  points.forEach((v, i) => {
    if (v == null) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      runs.push({ a: start, b: i - 1 });
      start = -1;
    }
  });
  if (start >= 0) runs.push({ a: start, b: points.length - 1 });
  return runs;
}

/**
 * 概览卡面积折线：缺口处用虚线跨过去并铺浅灰底，不直接断开，
 * 让人一眼看出「这几天没有数据」而不是「图坏了」。
 */
export function AreaSpark({
  points,
  color,
  info,
}: {
  points: (number | null)[];
  color: string;
  /** 给了才可悬停、点击看数值；不给就是原来的静态图 */
  info?: SparkInfo;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const W = 200;
  const H = 44;
  const pad = 4;
  const vals = points.filter((v): v is number => v != null);
  if (vals.length < 2) return NO_TREND;

  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const n = points.length;
  const step = (W - pad * 2) / Math.max(1, n - 1);
  const x = (i: number) => pad + i * step;
  const y = (v: number) => H - pad - ((v - min) / span) * (H - pad * 2);

  const segs: { i: number; v: number }[][] = [];
  let cur: { i: number; v: number }[] = [];
  points.forEach((v, i) => {
    if (v == null) {
      if (cur.length) segs.push(cur);
      cur = [];
    } else {
      cur.push({ i, v });
    }
  });
  if (cur.length) segs.push(cur);
  const last = segs[segs.length - 1][segs[segs.length - 1].length - 1];
  const runs = nullRuns(points);
  const active = hover ?? pinned;
  const activeValue = active != null ? points[active] : null;
  const indexAt = (clientX: number, rect: DOMRect): number => {
    const frac = rect.width > 0 ? (clientX - rect.left) / rect.width : 0;
    return clampIndex(Math.round((frac * W - pad) / step), n);
  };

  const chart = (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className="h-full w-full"
      aria-hidden="true"
    >
      {/* 缺失日：浅灰底 */}
      {runs.map((r) => (
        <rect
          key={`gap-${r.a}`}
          x={Math.max(0, x(r.a) - step / 2)}
          y={0}
          width={Math.min(W, x(r.b) + step / 2) - Math.max(0, x(r.a) - step / 2)}
          height={H}
          fill="#D3E0EB"
          fillOpacity={0.55}
        />
      ))}
      {segs.map((seg, si) => {
        if (seg.length < 2) {
          return <circle key={si} cx={x(seg[0].i)} cy={y(seg[0].v)} r={2} fill={color} />;
        }
        const line = seg.map((p) => `${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
        const area =
          `M${x(seg[0].i).toFixed(1)},${H} ` +
          seg.map((p) => `L${x(p.i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ') +
          ` L${x(seg[seg.length - 1].i).toFixed(1)},${H} Z`;
        return (
          <g key={si}>
            <path d={area} fill={color} fillOpacity={0.14} />
            <polyline
              points={line}
              fill="none"
              stroke={color}
              strokeWidth={1.8}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </g>
        );
      })}
      {/* 跨缺口的虚线：只是提示走向，不代表这几天的真实数值 */}
      {segs.slice(0, -1).map((seg, si) => {
        const from = seg[seg.length - 1];
        const to = segs[si + 1][0];
        return (
          <line
            key={`bridge-${si}`}
            x1={x(from.i)}
            y1={y(from.v)}
            x2={x(to.i)}
            y2={y(to.v)}
            stroke={color}
            strokeOpacity={0.55}
            strokeWidth={1.4}
            strokeDasharray="3 3"
            vectorEffect="non-scaling-stroke"
          />
        );
      })}
      <circle cx={x(last.i)} cy={y(last.v)} r={2.4} fill={color} />
      {active != null && (
        <g>
          <line
            x1={x(active)}
            y1={0}
            x2={x(active)}
            y2={H}
            stroke={color}
            strokeOpacity={0.35}
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
          {activeValue != null && (
            <circle
              cx={x(active)}
              cy={y(activeValue)}
              r={2.6}
              fill={color}
              stroke="#FFFFFF"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
            />
          )}
        </g>
      )}
    </svg>
  );

  if (!info || info.dates.length === 0) return chart;

  return (
    <div
      className="relative h-full w-full select-none"
      onPointerMove={(e) => setHover(indexAt(e.clientX, e.currentTarget.getBoundingClientRect()))}
      onPointerLeave={() => setHover(null)}
      onClick={(e) => {
        // 图上点一下只显示数值，不触发外层卡片（指标卡 / 维度卡）的点击
        e.stopPropagation();
        const i = indexAt(e.clientX, e.currentTarget.getBoundingClientRect());
        setPinned((cur) => (cur === i ? null : i));
      }}
    >
      {chart}
      {active != null && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded bg-[#101828]/90 px-1.5 py-0.5 text-[10px] leading-none text-white"
          style={{ left: `${Math.max(16, Math.min(84, (x(active) / W) * 100))}%` }}
        >
          {pointText(info, active, activeValue)}
        </div>
      )}
      {pinned != null && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 truncate bg-white/90 px-1 text-center text-[10px] leading-tight text-ink-soft">
          {pointText(info, pinned, points[pinned])}
        </div>
      )}
    </div>
  );
}

/** 概览卡柱状：一律从 0 起画（不截断纵轴）；缺失日画成浅灰虚线柱，一眼看出「当天没有数据」。 */
export function BarSpark({
  points,
  color,
  info,
}: {
  points: (number | null)[];
  color: string;
  /** 给了才可悬停、点击看数值；不给就是原来的静态图 */
  info?: SparkInfo;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const vals = points.filter((v): v is number => v != null);
  if (vals.length < 2) return NO_TREND;

  const max = Math.max(...vals) || 1;
  const n = points.length;
  let lastValid = -1;
  points.forEach((v, i) => {
    if (v != null) lastValid = i;
  });
  const active = hover ?? pinned;
  const activeValue = active != null ? points[active] : null;
  const indexAt = (clientX: number, rect: DOMRect): number => {
    const frac = rect.width > 0 ? (clientX - rect.left) / rect.width : 0;
    return clampIndex(Math.floor(frac * n), n);
  };

  const chart = (
    <div className="flex h-full w-full items-end gap-[2px]" aria-hidden="true">
      {points.map((v, i) =>
        v == null ? (
          <span
            key={i}
            className="h-full flex-1 rounded-t-[2px] border border-dashed border-[#C2D5E6] bg-[#E8F0F8]/80"
          />
        ) : (
          <span
            key={i}
            className="flex-1 rounded-t-[2px]"
            style={{
              height: `${Math.max(4, (v / max) * 100)}%`,
              backgroundColor: color,
              opacity: i === lastValid || i === active ? 1 : 0.5,
            }}
          />
        ),
      )}
    </div>
  );

  if (!info || info.dates.length === 0) return chart;

  return (
    <div
      className="relative h-full w-full select-none"
      onPointerMove={(e) => setHover(indexAt(e.clientX, e.currentTarget.getBoundingClientRect()))}
      onPointerLeave={() => setHover(null)}
      onClick={(e) => {
        // 图上点一下只显示数值，不触发外层卡片的点击
        e.stopPropagation();
        const i = indexAt(e.clientX, e.currentTarget.getBoundingClientRect());
        setPinned((cur) => (cur === i ? null : i));
      }}
    >
      {chart}
      {active != null && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded bg-[#101828]/90 px-1.5 py-0.5 text-[10px] leading-none text-white"
          style={{ left: `${Math.max(16, Math.min(84, ((active + 0.5) / n) * 100))}%` }}
        >
          {pointText(info, active, activeValue)}
        </div>
      )}
      {pinned != null && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 truncate bg-white/90 px-1 text-center text-[10px] leading-tight text-ink-soft">
          {pointText(info, pinned, points[pinned])}
        </div>
      )}
    </div>
  );
}
