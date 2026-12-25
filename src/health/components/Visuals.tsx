/** 总览与报告共用的可视化件：区间位置条、指标卡、维度清单、维度卡。全部为内联 SVG / 纯 CSS。 */
import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, ChevronDown, ChevronUp, Database, Minus } from 'lucide-react';
import { AreaSpark, BarSpark } from '../charts';
import { CARD_SPECS, type CardSpec } from '../meta';
import { KNOWN_RANGES, type IndicatorScore } from '../indicatorScore';
import { DIM_STATUS_COLOR } from '../../../src/components/ReportVisuals';
import { dimSkipText, dimStatusLabel } from '../dimLabel';
import { allocateWeights, dimWeightLabel } from '../weights';
import { metricColor } from '../metricColor';
import type { PersonView } from '../model';

/* ---------- 区间位置条 ---------- */

/** 把「常见区间」画成一条带，指标值用标记落在带内或带外；两端各留 35% 区间宽度作余量。 */
export function RangeBar({
  value,
  lo,
  hi,
  color,
}: {
  value: number;
  lo: number;
  hi: number;
  color: string;
}) {
  const pad = (hi - lo) * 0.35;
  const min = lo - pad;
  const max = hi + pad;
  const pos = (v: number) => Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100));
  const loP = pos(lo);
  const hiP = pos(hi);
  const vP = pos(value);
  const outside = value < min || value > max;
  return (
    <div>
      <div className="relative h-2 w-full rounded-full bg-[#D3E0EB]/80">
        <div
          className="absolute top-0 h-full rounded-full bg-[#C2D5E6]/80"
          style={{ left: `${loP}%`, width: `${Math.max(1, hiP - loP)}%` }}
        />
        <span
          className="absolute -top-0.5 h-3 w-1.5 -translate-x-1/2 rounded-full ring-2 ring-white"
          style={{ left: `${vP}%`, backgroundColor: color }}
        />
      </div>
      <div className="mt-1 flex items-center justify-between text-[11px] text-ink-muted">
        <span>{lo}</span>
        <span className="text-ink-soft">常见区间</span>
        <span>{hi}</span>
      </div>
      {outside && <p className="mt-0.5 text-[11px] text-amber-700">取值超出图示范围</p>}
    </div>
  );
}

/* ---------- 指标卡 ---------- */

export interface Tile {
  spec: CardSpec;
  series: (number | null)[];
  present: number;
  value: number;
  ind?: IndicatorScore;
  trend?: { first: number; second: number; diffPct: number };
  srcLabel: string;
  caveat?: string;
  range?: { lo: number; hi: number; source: string };
}

export function pickTiles(view: PersonView, limit = 6): Tile[] {
  const { person, score, indicators, sources } = view;
  const rowOf = (field: string) => person.dims.flatMap((d) => d.rows).find((r) => r.field === field);
  const out: Tile[] = [];
  for (const spec of CARD_SPECS) {
    const series = person.daily.map((p) => {
      const v = p[spec.field];
      return typeof v === 'number' ? v : null;
    });
    const vals = series.filter((v): v is number => v != null);
    if (vals.length < 2) continue;
    const row = rowOf(spec.field);
    const dim = person.dims.find((d) => d.rows.some((r) => r.field === spec.field));
    const dimScore = dim ? score.dims.find((d) => d.key === dim.key) : undefined;
    const trend = dim?.trends.find((t) => t.field === spec.field);
    const known = KNOWN_RANGES[spec.field];
    out.push({
      spec,
      series,
      present: vals.length,
      value: row?.value ?? vals.reduce((s, v) => s + v, 0) / vals.length,
      ind: indicators.find((i) => i.field === spec.field),
      trend: trend ? { first: trend.first, second: trend.second, diffPct: trend.diffPct } : undefined,
      srcLabel: sources[spec.field]?.label ?? '可穿戴导出',
      caveat: spec.platform
        ? '平台专有指标，不参与评分'
        : dimScore && !dimScore.counted
          ? (dimScore.skipReason ?? dim?.reason)
          : undefined,
      range: known ? { lo: known.lo, hi: known.hi, source: known.source } : undefined,
    });
    if (out.length >= limit) break;
  }
  return out;
}

function ScorePill({ ind }: { ind?: IndicatorScore }) {
  if (!ind || !ind.judged || ind.score == null) {
    return (
      <span className="shrink-0 rounded-pill border border-dashed border-[#C2D5E6] px-2 py-0.5 text-tag text-ink-muted">
        不判定
      </span>
    );
  }
  const cls =
    ind.score >= 90
      ? 'border-teal-200 bg-teal-50 text-teal-700'
      : ind.score >= 70
        ? 'border-amber-200 bg-amber-50 text-amber-700'
        : 'border-rose-200 bg-rose-50 text-rose-700';
  return (
    <span className={`shrink-0 rounded-pill border px-2 py-0.5 text-tag font-semibold ${cls}`}>
      指标分 {ind.score}
    </span>
  );
}

function DeltaChip({ trend }: { trend?: Tile['trend'] }) {
  if (!trend) return null;
  const abs = Math.abs(trend.diffPct);
  if (abs < 5) {
    return (
      <span className="inline-flex items-center gap-0.5 rounded-pill bg-[#E8F0F8] px-1.5 py-0.5 text-[11px] text-ink-muted">
        <Minus className="h-3 w-3" />
        周期内平稳
      </span>
    );
  }
  const up = trend.diffPct > 0;
  return (
    <span
      className="inline-flex items-center gap-0.5 rounded-pill bg-[#E8F0F8] px-1.5 py-0.5 text-[11px] font-semibold text-ink-soft"
      title={`前半段 ${trend.first.toFixed(1)} → 后半段 ${trend.second.toFixed(1)}`}
    >
      {up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}
      后半段 {up ? '上升' : '下降'} {abs.toFixed(1)}%
    </span>
  );
}

/** 指标卡：图标 + 名称 → 大数字 + 单位 → 变化幅度 → 趋势图 → 区间位置 → 指标分 → 来源与口径。 */
export function MetricTile({
  view,
  tile,
  onOpen,
}: {
  view: PersonView;
  tile: Tile;
  onOpen?: (field: string) => void;
}) {
  const { spec, series, present, value, ind, trend, srcLabel, caveat, range } = tile;
  const Icon = spec.icon;
  const total = view.person.daily.length;
  const sparkInfo = {
    dates: view.person.daily.map((d) => d.date),
    label: spec.label,
    unit: spec.unit,
    digits: spec.digits,
  };
  return (
    <button
      type="button"
      onClick={() => onOpen?.(spec.field)}
      className="metric-card flex flex-col text-left"
      title="查看该指标的明细与指标分"
    >
      <div className="flex items-center gap-1.5">
        <Icon className="h-4 w-4 shrink-0" style={{ color: spec.color }} />
        <span className="truncate text-body font-semibold">{spec.label}</span>
      </div>

      <div className="mt-1.5 flex flex-wrap items-baseline gap-1">
        <span className="font-mono text-[28px] font-bold leading-none">
          {value.toFixed(spec.digits)}
        </span>
        <span className="text-tag text-ink-muted">{spec.unit}</span>
      </div>
      {spec.alt && <p className="mt-0.5 text-tag text-ink-soft">{spec.alt(value)}</p>}

      <div className="mt-1.5">
        <DeltaChip trend={trend} />
      </div>

      <div className="mt-2 h-11 w-full">
        {spec.chart === 'bar' ? (
          <BarSpark points={series} color={spec.color} info={sparkInfo} />
        ) : (
          <AreaSpark points={series} color={spec.color} info={sparkInfo} />
        )}
      </div>

      {range && (
        <div className="mt-2">
          <RangeBar value={value} lo={range.lo} hi={range.hi} color={spec.color} />
        </div>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <ScorePill ind={ind} />
        {spec.platform && (
          <span className="rounded-pill bg-[#E8F0F8] px-2 py-0.5 text-tag text-ink-soft">
            平台指标
          </span>
        )}
      </div>

      <div className="mt-auto pt-2">
        <div className="flex items-center gap-1 text-tag text-ink-muted">
          <Database className="h-3 w-3 shrink-0" />
          <span className="truncate" title={srcLabel}>
            {srcLabel}
          </span>
        </div>
        <p className="mt-0.5 text-tag text-ink-muted">
          {present}/{total} 天有记录
        </p>
        {caveat && (
          <p className="mt-0.5 line-clamp-2 text-tag text-ink-muted" title={caveat}>
            口径：{caveat}
          </p>
        )}
      </div>
    </button>
  );
}

/* ---------- 维度清单 ---------- */

export function DimList({ view, onOpen }: { view: PersonView; onOpen?: (key: string) => void }) {
  const { person, score } = view;
  return (
    <ul className="space-y-1.5">
      {score.dims.map((d) => {
        const color = DIM_STATUS_COLOR[d.status];
        const fields = (person.dims.find((x) => x.key === d.key)?.rows ?? []).map((r) => r.field);
        return (
          <li key={d.key}>
            <button
              type="button"
              onClick={() => onOpen?.(d.key)}
              className="w-full rounded-btn border border-[#D3E0EB] bg-white/80 px-2.5 py-1.5 text-left transition hover:border-[#0D9488]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-tag font-semibold">{d.title}</span>
                <span className="flex shrink-0 items-baseline gap-1.5">
                  <span className="text-[11px] text-ink-muted">{dimStatusLabel(d.status, fields)}</span>
                  <span className="font-mono text-body font-bold" style={{ color }}>
                    {d.counted ? d.score : '—'}
                  </span>
                </span>
              </div>
              <div className="mt-1 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#D3E0EB]/80">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${d.counted ? d.score : 0}%`, backgroundColor: color }}
                  />
                </div>
                <span className="w-9 shrink-0 text-right text-[11px] text-ink-muted">
                  {Math.round(d.weight * 100)}%
                </span>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/* ---------- 维度卡 ---------- */

/**
 * 一个维度一张卡。
 * compact（总览用）：只给「状态 + 维度分 + 主指标 + 迷你趋势 + 一行口径」，不可展开，细节留给报告页。
 * 完整版（报告页用）：展开后给出每项指标的指标分、区间位置与逐条依据。
 */
export function DimCard({
  view,
  dimKey,
  compact = false,
  defaultOpen = false,
}: {
  view: PersonView;
  dimKey: string;
  compact?: boolean;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const { person, score, indicators } = view;
  const d = score.dims.find((x) => x.key === dimKey);
  const src = person.dims.find((x) => x.key === dimKey);
  if (!d || !src) return null;

  const color = DIM_STATUS_COLOR[d.status];
  const rows = src.rows;
  const valued = rows.filter((r) => r.value != null);
  const primary = valued[0];
  // 趋势图用指标本身的颜色（心率红、睡眠靛蓝……），状态色只管徽标与分数
  const lineColor = metricColor(primary?.field, color);
  const series = primary
    ? person.daily.map((p) => {
        const v = p[primary.field];
        return typeof v === 'number' ? v : null;
      })
    : [];
  const hasSeries = series.filter((v) => v != null).length >= 2;
  const primarySpec = CARD_SPECS.find((s) => s.field === primary?.field);
  const sparkInfo = primary
    ? {
        dates: person.daily.map((d) => d.date),
        label: primarySpec?.label ?? primary.label,
        unit: primarySpec?.unit,
        digits: primarySpec?.digits ?? 1,
      }
    : undefined;
  const note = d.status === 'missing' ? dimSkipText('missing') : (src.reason ?? d.skipReason);
  const statusText = dimStatusLabel(
    d.status,
    rows.map((r) => r.field),
  );
  const weightText = dimWeightLabel(
    d,
    allocateWeights(score.dims).find((l) => l.key === d.key),
    score.total != null,
  );

  if (compact) {
    return (
      <article className="dim-card flex h-full flex-col p-3">
        {/* 顶部状态色条：一眼分出哪些维度需要看 */}
        <span
          className="absolute inset-x-0 top-0 h-[3px]"
          style={{ backgroundColor: color, opacity: d.counted ? 0.85 : 0.3 }}
        />
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate text-body font-bold">{d.title}</h3>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <span
                className="rounded-pill px-1.5 py-0.5 text-[11px] font-semibold"
                style={{ backgroundColor: `${color}1A`, color }}
              >
                {statusText}
              </span>
              <span className="text-[11px] text-ink-muted">{weightText}</span>
            </div>
          </div>
          <div className="shrink-0 text-right">
            <div
              className="font-mono text-[26px] font-bold leading-none tabular-nums"
              style={{ color }}
            >
              {d.counted ? d.score : '—'}
            </div>
            <div className="mt-0.5 text-[11px] text-ink-muted">{d.counted ? '维度分' : '不计分'}</div>
          </div>
        </div>

        {primary && (
          <div className="mt-2 flex items-baseline justify-between gap-2 border-t border-[#E8F0F8] pt-1.5">
            <span className="truncate text-[11px] text-ink-muted">{primary.label}</span>
            <span className="shrink-0 font-mono text-tag font-bold tabular-nums">
              {primary.value}
              {primary.days != null && (
                <span className="ml-1.5 font-sans text-[11px] font-normal text-ink-muted">
                  {primary.days} 天
                </span>
              )}
            </span>
          </div>
        )}

        {hasSeries ? (
          /* 图表用绝对定位铺满：SVG 自身的宽高比不再把卡片撑高，卡片高度只由文字决定 */
          <div className="relative mt-1.5 min-h-[48px] w-full flex-1 overflow-hidden rounded-btn bg-[#F2F7FC]/70">
            <div className="absolute inset-0 px-1.5 py-0.5">
              <AreaSpark points={series} color={lineColor} info={sparkInfo} />
            </div>
          </div>
        ) : (
          <div className="mt-1.5 flex min-h-[48px] w-full flex-1 items-center justify-center rounded-btn border border-dashed border-[#D3E0EB] bg-[#F2F7FC]/60 text-[11px] text-ink-muted">
            {d.status === 'missing' ? '无数据' : '无逐日序列'}
          </div>
        )}

        {note && (
          <p className="mt-1 line-clamp-1 text-[11px] leading-relaxed text-ink-soft" title={note}>
            {note}
          </p>
        )}
      </article>
    );
  }

  return (
    <article id={`dim-${d.key}`} className="card p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-body font-bold">{d.title}</h3>
            <span
              className="rounded-pill border border-[#D3E0EB] px-2 py-0.5 text-[11px] font-semibold"
              style={{ color }}
            >
              {statusText}
            </span>
            <span className="text-[11px] text-ink-muted">{weightText}</span>
          </div>
          {note && <p className="mt-1.5 text-tag leading-relaxed text-ink-soft">{note}</p>}
        </div>
        <div className="shrink-0 text-right">
          <div className="font-mono text-[26px] font-bold leading-none" style={{ color }}>
            {d.counted ? d.score : '—'}
          </div>
          <div className="mt-1 text-[11px] text-ink-muted">
            {d.counted ? '维度分' : '不计分'}
          </div>
        </div>
      </div>

      {valued.length > 0 ? (
        <dl className="hc-rp-2 mt-3 grid gap-1.5 sm:grid-cols-2">
          {valued.map((r) => (
            <div key={r.field} className="rounded-btn bg-[#F2F7FC] px-2.5 py-1.5">
              <dt className="text-[11px] text-ink-muted">{r.label}</dt>
              <dd className="flex flex-wrap items-baseline gap-1.5">
                <span className="font-mono text-body font-bold">{r.value}</span>
                {r.days != null && <span className="text-[11px] text-ink-muted">{r.days} 天</span>}
                {r.note && <span className="w-full text-[11px] leading-relaxed text-ink-soft">{r.note}</span>}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        !note && (
          <p className="mt-3 rounded-btn bg-[#F2F7FC] px-2.5 py-2 text-tag text-ink-muted">
            无数据。
          </p>
        )
      )}

      {hasSeries && (
        <div className="mt-3 h-12 w-full">
          <AreaSpark points={series} color={lineColor} info={sparkInfo} />
        </div>
      )}

      {valued.length > 0 && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="mt-3 inline-flex items-center gap-1 text-tag font-semibold text-[#0F766E] hover:underline"
          aria-expanded={open}
        >
          {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          {open ? '收起明细与依据' : '展开明细与依据'}
        </button>
      )}

      {open && (
        <div className="mt-3 space-y-3 border-t border-[#D3E0EB] pt-3">
          {d.factors.length > 0 && (
            <div>
              <div className="text-tag font-semibold">依据</div>
              <ul className="mt-1 space-y-1">
                {d.factors.map((f) => (
                  <li key={f.key} className="rounded-btn bg-[#F2F7FC] px-2.5 py-1.5">
                    <span className="text-tag font-semibold">{f.label}</span>
                    {f.impact > 0 && (
                      <span className="ml-1.5 text-tag font-semibold text-amber-700">−{f.impact} 分</span>
                    )}
                    <span className="block text-[11px] leading-relaxed text-ink-soft">依据：{f.basis}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {valued.map((r) => {
            const ind = indicators.find((i) => i.field === r.field);
            if (!ind) return null;
            return (
              <div key={r.field} className="rounded-btn border border-[#D3E0EB] p-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-tag font-semibold">{r.label}</span>
                  <ScorePill ind={ind} />
                </div>
                {ind.range && (
                  <div className="mt-2">
                    <RangeBar
                      value={r.value as number}
                      lo={ind.range.lo}
                      hi={ind.range.hi}
                      color={metricColor(r.field, color)}
                    />
                  </div>
                )}
                <ul className="mt-2 space-y-1">
                  {ind.basis.map((b) => (
                    <li key={b} className="text-[11px] leading-relaxed text-ink-soft">
                      · {b}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}

