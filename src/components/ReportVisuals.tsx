/** 报告可视化件：总分环、健康教练形象、维度状态条、逐日完整度热力条、睡眠结构条、图表统计头。
 *  全部为内联 SVG / 纯 CSS，无外部资源、无品牌元素。 */
import { useId } from 'react';
import type { WatchDailyPoint, WatchDimStatus } from '../types/watchReport';
import { personalBand } from '../engine/watchScore';

/**
 * 维度状态色 —— 内联 SVG 用 CSS 变量（SVG 支持 var()，主题切换自动跟随）。
 * ⚠️ canvas / ECharts 里不能用 var()，那边走 canvasPalette。
 */
export const DIM_STATUS_COLOR: Record<WatchDimStatus, string> = {
  ok: 'var(--hc-data-1)',
  attention: 'var(--hc-notice)',
  notice: 'var(--hc-brand-ink)',
  not_judged: 'var(--hc-ink-mute)',
  insufficient: 'var(--hc-ink-mute)',
  missing: 'var(--hc-line)',
};

export const DIM_STATUS_LABEL: Record<WatchDimStatus, string> = {
  ok: '在常见区间',
  attention: '关注',
  notice: '提示',
  not_judged: '不判定',
  insufficient: '数据不足',
  missing: '未接入',
};

interface ScoreRingProps {
  /** 0–100；null 表示不给分（显示 centerLabel） */
  value: number | null;
  size?: number;
  stroke?: number;
  color: string;
  trackColor: string;
  centerLabel: string;
  centerSub?: string;
  textColor?: string;
  subColor?: string;
}

export function ScoreRing({
  value,
  size = 96,
  stroke = 10,
  color,
  trackColor,
  centerLabel,
  centerSub,
  textColor = 'var(--hc-ink)',
  subColor = 'var(--hc-ink-mute)',
}: ScoreRingProps) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = value == null ? 0 : Math.max(0, Math.min(100, value));
  const dash = (c * pct) / 100;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={centerSub ? `${centerLabel}，${centerSub}` : centerLabel}
      className="shrink-0"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={trackColor}
        strokeWidth={stroke}
      />
      {value != null && (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c - dash}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      )}
      <text
        x="50%"
        y={centerSub ? '46%' : '50%'}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={size * 0.3}
        fontWeight={700}
        fill={textColor}
      >
        {centerLabel}
      </text>
      {centerSub && (
        <text
          x="50%"
          y="70%"
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={size * 0.12}
          fill={subColor}
        >
          {centerSub}
        </text>
      )}
    </svg>
  );
}

interface CoachAvatarProps {
  /** 形象底色（跟随结论状态色） */
  accent: string;
  /** 浅色/深色底 */
  isDark?: boolean;
  size?: number;
}

/**
 * 健康顾问形象。
 *
 * ⚠️ 原来是一枚「圆底 + 黑色实心头肩剪影」，看着像通用占位图标，没有辨识度。
 *    现在改成：**圆盘 + 柔光 + 有领口的白大褂剪影 + 质感状态徽章**，
 *    同一套设计语言（渐变 + 细描边 + 统一柔光）也用在 HcBodyPortrait 上。
 *
 * ⚠️ accent 是**硬编码 hex**（GRADE_META.ring，会进 canvas），
 *    所以这里不依赖 CSS 变量，直接用 hex + 透明度叠层次。
 */
export function CoachAvatar({ accent, isDark = false, size = 72 }: CoachAvatarProps) {
  const raw = useId();
  const uid = `ca${raw.replace(/[^a-zA-Z0-9]/g, '')}`;
  /* 底盘：浅色用白→淡蓝，深色用卡色→近黑 */
  const plateTop = 'var(--hc-card)';
  const plateBottom = 'var(--hc-sunken)';
  /* 白大褂的领口 / 袖口颜色：跟底盘同族，浅色下是白，深色下是深色 */
  const coat = 'var(--hc-card)';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 72 72"
      role="img"
      aria-label="健康顾问形象"
      className="shrink-0"
    >
      <defs>
        {/* 外圈柔光：让头像从卡片背景上"浮"起来 */}
        <radialGradient id={`${uid}-halo`} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor={accent} stopOpacity={isDark ? 0.36 : 0.26} />
          <stop offset="0.62" stopColor={accent} stopOpacity={isDark ? 0.12 : 0.08} />
          <stop offset="1" stopColor={accent} stopOpacity="0" />
        </radialGradient>
        {/* 底盘：上亮下暗，做出一点厚度 */}
        <linearGradient id={`${uid}-plate`} x1="0.28" y1="0" x2="0.72" y2="1">
          <stop offset="0" stopColor={plateTop} />
          <stop offset="1" stopColor={plateBottom} />
        </linearGradient>
        {/* 人形：上实下淡，代替纯色剪影 */}
        <linearGradient id={`${uid}-fig`} x1="0.3" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor={accent} />
          <stop offset="1" stopColor={accent} stopOpacity="0.58" />
        </linearGradient>
        {/* 面部高光 */}
        <radialGradient id={`${uid}-face`} cx="0.36" cy="0.3" r="0.55">
          <stop offset="0" stopColor="#fff" stopOpacity="0.4" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        {/* 人形裁剪到圆盘内 —— 不裁的话肩膀会溢出圆盘，画像就"破相"了 */}
        <clipPath id={`${uid}-plate-clip`}>
          <circle cx="36" cy="36" r="30.5" />
        </clipPath>
      </defs>

      {/* 柔光 */}
      <circle cx="36" cy="36" r="35" fill={`url(#${uid}-halo)`} />
      {/* 圆盘 */}
      <circle cx="36" cy="36" r="30.5" fill={`url(#${uid}-plate)`} />

      <g clipPath={`url(#${uid}-plate-clip)`}>
        {/* 颈（先画，两端被肩与头压住） */}
        <path d="M31.4 34 L31.4 47.4 C31.4 49.4 40.6 49.4 40.6 47.4 L40.6 34 Z" fill={accent} fillOpacity="0.85" />
        {/* 肩 + 白大褂：一条连续曲线，不用矩形条 */}
        <path
          d="M10 74 C10 56.6 20.8 44.6 36 44.6 C51.2 44.6 62 56.6 62 74 Z"
          fill={`url(#${uid}-fig)`}
        />
        {/* 领口：浅 V 领带，把通用人形变成"健康顾问"（不再是深 V 箭头） */}
        <path
          d="M29.6 45 C31.4 50 33.6 52.6 36 54.2 C38.4 52.6 40.6 50 42.4 45 C39.4 46.4 32.6 46.4 29.6 45 Z"
          fill={coat}
        />
        {/* 头 */}
        <ellipse cx="36" cy="27.2" rx="9.9" ry="10.7" fill={`url(#${uid}-fig)`} />
        <ellipse cx="36" cy="27.2" rx="9.9" ry="10.7" fill={`url(#${uid}-face)`} />
      </g>

      {/* 圆盘描边 */}
      <circle cx="36" cy="36" r="30.5" fill="none" stroke={accent} strokeOpacity="0.3" strokeWidth="1.6" />

      {/* 状态徽章：先挖一圈底盘色把肩膀"打穿"，再落内芯，边缘更干净 */}
      <circle cx="55" cy="54.5" r="10.6" fill={plateTop} />
      <circle cx="55" cy="54.5" r="10.6" fill="none" stroke={accent} strokeOpacity="0.28" strokeWidth="1.2" />
      <circle cx="55" cy="54.5" r="7.9" fill={accent} fillOpacity={isDark ? 0.26 : 0.2} />
      <circle cx="55" cy="54.5" r="7.9" fill="none" stroke={accent} strokeOpacity="0.5" strokeWidth="1.1" />
      <path
        d="M51.5 54.6 L53.9 57 L58.6 52.1"
        fill="none"
        stroke={accent}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export interface DimStripItem {
  key: string;
  title: string;
  status: WatchDimStatus;
  /** null = 未参与计算 */
  score: number | null;
}

/** 维度状态条：8 个维度一眼看完，颜色 = 状态，条长 = 维度得分。 */
export function DimStatusStrip({
  dims,
  isDark = false,
  compact = false,
}: {
  dims: DimStripItem[];
  isDark?: boolean;
  /** 窄容器（导出预览）用 4 列，避免状态文字被截断 */
  compact?: boolean;
}) {
  return (
    /* 容器查询栅格：按容器实际宽度决定列数。
       原来用 lg:grid-cols-8，桌面窗口（1911px）里看 1200px 逻辑宽的车机框
       会误命中，8 张卡各占 ~140px，字号翻倍后标题全被截断。 */
    <div className={`hc-grid-wrap ${compact ? '' : ''}`}>
      <div className={`hc-grid-auto ${compact ? 'hc-cols-4' : 'hc-cols-8'} gap-2`}>
        {dims.map((d) => {
          const color = DIM_STATUS_COLOR[d.status];
          /* ⚠️ 原来卡片**上下各有一条 5px 全宽圆角条**：
               顶部一条纯色（状态色），底部一条进度条（得分）。
               实测它们夹着卡片内容，像两条装饰横线 —— 既读不出数值
               （5px 高的条），又破坏了卡片轮廓（用户反馈「上下两条线很丑」）。

               现在改成：
                 · 左侧 4px 状态色条（贴卡片左边，像状态标签）
                 · 去掉底部进度条 —— 得分已经用**彩色数字**表达了，
                   再画一条条是重复信息
               未判定 / 未接入的维度**不画色条**（用灰字 + 锁/破折号区分），
               免得 8 张卡一排全是色条、又回到「看不出重点」。 */
          const hasScore = d.score != null;
          return (
            <div
              key={d.key}
              className={`relative overflow-hidden rounded-card border py-2 pl-3 pr-2 ${
                isDark ? 'border-hc-d-line bg-slate-900/40' : 'border-hc-line bg-slate-50/70'
              }`}
            >
              {hasScore && (
                <span
                  aria-hidden
                  className="absolute inset-y-0 left-0 w-1"
                  style={{ backgroundColor: color }}
                />
              )}
              {/* ⚠️ 第七阶段：维度名 text-emph（26px）→ text-body（20px）。
                  状态条是**一行 8 张**的小卡，每张 ~140px 宽 ——
                  26px 的名字（「心血管与心率」6 字 ≈ 156px）根本放不下，
                  实测被 truncate 截掉。而且 8 张卡各一个 26px 粗体名，
                  整排全是大字，反而看不出哪个维度重要。
                  现在 20px，一行扫过去能看全 8 个名字。 */}
              <div className="truncate text-body font-semibold leading-tight">{d.title}</div>
              <div className="mt-0.5 flex items-baseline justify-between gap-1">
                <span
                  className={`font-mono text-lg font-bold tabular-nums ${hasScore ? '' : 'text-ink-muted'}`}
                  style={hasScore ? { color } : undefined}
                >
                  {d.score != null ? d.score : '—'}
                </span>
                <span className="truncate text-fine text-ink-muted">
                  {DIM_STATUS_LABEL[d.status]}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface CompletenessRow {
  field: keyof WatchDailyPoint;
  label: string;
}

/** 逐日数据完整度热力条：每个指标一行，一格一天，有数据为实色、缺失为浅灰。 */
export function CompletenessGrid({
  daily,
  rows,
  isDark = false,
}: {
  daily: WatchDailyPoint[];
  rows: CompletenessRow[];
  isDark?: boolean;
}) {
  const cols = daily.length;
  if (cols === 0) return null;
  const missingCls = isDark ? 'bg-slate-700/60' : 'bg-slate-200';
  return (
    <div className="space-y-1.5">
      {rows.map((r) => {
        const present = daily.filter((d) => d[r.field] != null).length;
        return (
          <div key={r.field as string} className="flex items-center gap-2">
            <span className="w-20 shrink-0 truncate text-xs">{r.label}</span>
            <div
              className="grid flex-1 gap-[2px]"
              style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
            >
              {daily.map((d) => {
                const v = d[r.field];
                return (
                  <span
                    key={d.date}
                    title={`${d.date}：${v == null ? '无数据' : v}`}
                    className={`h-3 rounded-[2px] ${v != null ? 'bg-hc-brand/75' : missingCls}`}
                  />
                );
              })}
            </div>
            <span className="w-14 shrink-0 text-right text-xs text-ink-muted">
              {present}/{cols}
            </span>
          </div>
        );
      })}
      <div className="flex items-center gap-2 text-xs text-ink-muted">
        <span className="w-20 shrink-0" />
        <span className="flex flex-1 justify-between">
          <span>{daily[0].date}</span>
          <span>{daily[cols - 1].date}</span>
        </span>
        <span className="w-14 shrink-0" />
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-[2px] bg-hc-brand/75" />
          当天有数据
        </span>
        <span className="inline-flex items-center gap-1">
          <span className={`h-2.5 w-2.5 rounded-[2px] ${missingCls}`} />
          当天缺失
        </span>
        <span>右侧数字为「有效天数 / 周期天数」</span>
      </div>
    </div>
  );
}

/** 睡眠结构条：深睡 / REM / 其余时段 / 睡眠中清醒，按周期均值占比。 */
export function SleepStructureBar({
  total,
  deep,
  rem,
  awake,
}: {
  total: number;
  deep: number;
  rem: number;
  awake: number;
}) {
  const rest = Math.max(0, total - deep - rem - awake);
  /* 睡眠结构条四段：**同色相递进**（深青 → 青 → 浅青 → 灰蓝）。
     ⚠️ 橙色不参与 —— 它在别处代表「需关注」，这里是中性数据分类。
     ⚠️ 紫色也不参与 —— 紫色按色板约定只做装饰。 */
  const parts = [
    { key: 'deep', label: '深睡', value: deep, color: '#1A6089' },
    { key: 'rem', label: 'REM', value: rem, color: '#208EB6' },
    { key: 'awake', label: '睡眠中清醒', value: awake, color: '#8FB8D4' },
    { key: 'rest', label: '其余时段', value: rest, color: '#C6D2DE' },
  ];
  const sum = parts.reduce((s, p) => s + p.value, 0) || 1;
  return (
    <div>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-200/70 dark:bg-slate-700/50">
        {parts.map((p) =>
          p.value > 0 ? (
            <div
              key={p.key}
              style={{ width: `${(p.value / sum) * 100}%`, backgroundColor: p.color }}
              title={`${p.label} ${p.value.toFixed(1)} 分钟`}
            />
          ) : null,
        )}
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-fine text-ink-muted">
        {parts.map((p) => (
          <span key={p.key} className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: p.color }} />
            {p.label} {p.value.toFixed(0)} 分（{((p.value / sum) * 100).toFixed(0)}%）
          </span>
        ))}
      </div>
    </div>
  );
}

/** 图表统计头：均值 / 最低 / 最高 / 有效天数，避免只给曲线不给数。 */
export function StatTrio({ values, unit }: { values: number[]; unit: string }) {
  if (values.length === 0) return null;
  const mean = values.reduce((s, v) => s + v, 0) / values.length;
  const items = [
    { k: '均值', v: mean.toFixed(1) },
    { k: '最低', v: Math.min(...values).toFixed(1) },
    { k: '最高', v: Math.max(...values).toFixed(1) },
    // 「有效天数」4 个字在打印的窄格里放不下（实测被 truncate 成「有..」），
    // 缩短成「天数」，完整含义靠 title 提示。
    { k: '天数', v: String(values.length) },
  ];
  return (
    /* ⚠️ 第七阶段：grid-cols-4 + gap-1 + truncate 在**打印**里挤成一团 ——
       A4 页面上 3 张趋势卡并排，每格只有 ~28px，
       实测「96.4」和「93.7」**贴在一起没缝**（「96.493.798.0 27」），
       标签「有效天数」被 truncate 成「有..」。

       修法：
       1. gap-1 → gap-1.5（给数值之间留缝）
       2. 每格加 min-w-0 + 值不 truncate（数值不能截，截了就是错数据）
       3. 标签用 truncate 但**加 title**（原来就有 title），
          且把「有效天数」缩短成「天数」—— 3 个字能放下，
          完整含义靠 title 提示
       4. 值用 text-fine（17px）而不是 text-meta（20px）—— 打印时更省地方 */
    <div className="grid grid-cols-4 gap-1.5 text-center">
      {items.map((i) => (
        <div
          key={i.k}
          className="min-w-0 rounded-btn bg-slate-100/70 px-0.5 py-1 dark:bg-slate-800/60"
        >
          <div className="font-mono text-fine font-semibold tabular-nums">{i.v}</div>
          <div className="truncate text-fine text-ink-muted" title={`${i.k}（${unit}）`}>
            {i.k}
          </div>
        </div>
      ))}
    </div>
  );
}

/** 迷你趋势线：折线 + 个人周期参考带（P25–P75）。少于 2 个点不渲染。 */
export function MiniTrend({
  values,
  color,
  bandColor,
  width = 120,
  height = 34,
}: {
  values: number[];
  color: string;
  bandColor: string;
  width?: number;
  height?: number;
}) {
  if (values.length < 2) return null;
  const band = personalBand(values);
  const pad = 3;
  const min = Math.min(...values, band ? band.p25 : Infinity);
  const max = Math.max(...values, band ? band.p75 : -Infinity);
  const span = max - min || 1;
  const y = (v: number) => height - pad - ((v - min) / span) * (height - pad * 2);
  const x = (i: number) => pad + (i / (values.length - 1)) * (width - pad * 2);
  const pts = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="shrink-0"
      aria-hidden="true"
    >
      {band && (
        <rect
          x={0}
          y={y(band.p75)}
          width={width}
          height={Math.max(1, y(band.p25) - y(band.p75))}
          fill={bandColor}
          opacity={0.16}
        />
      )}
      <polyline
        points={pts}
        fill="none"
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}
