import { ChevronRight, type LucideIcon } from 'lucide-react';
import { MiniTrend } from './ReportVisuals';

export interface MetricOverviewCardProps {
  icon: LucideIcon;
  iconColor: string;
  label: string;
  /** 已格式化的数值；缺数据时传「—」 */
  value: string;
  unit?: string;
  /** 迷你趋势序列（少于 2 个点不画） */
  series?: number[];
  trendColor: string;
  bandColor: string;
  /** 底部一行：来源 · 质量 / 有效天数 */
  footer: string;
  /** 没有逐日序列时，在趋势区显示的一行短说明 */
  note?: string;
  isDark: boolean;
  onClick?: () => void;
}

/**
 * 健康概览指标卡：图标 + 标签 / 数值 + 单位 / 迷你趋势 / 来源与质量。
 * 只放硬信息，说明文字一律不占版面（参考行业通用健康概览范式，卡片文案与口径本项目自定）。
 */
export function MetricOverviewCard({
  icon: Icon,
  iconColor,
  label,
  value,
  unit,
  series,
  trendColor,
  bandColor,
  footer,
  note,
  isDark,
  onClick,
}: MetricOverviewCardProps) {
  const surface = isDark
    ? 'border-hc-d-line bg-hc-d-card text-slate-100'
    : 'border-hc-line bg-white text-hc-ink dark:text-hc-d-ink shadow-card';

  const inner = (
    <>
      <div className="flex items-center justify-between gap-1">
        <span className="inline-flex min-w-0 items-center gap-1.5">
          <Icon className="h-3.5 w-3.5 shrink-0" style={{ color: iconColor }} />
          {/* ⚠️ 第七阶段：text-tag（22px）→ text-body（20px）。
              实测手机竖屏里「PRV（RMSSD）」被 truncate 截掉 4px
              （scrollWidth 137 / clientWidth 133）—— 标题比数值还大是反的，
              数值才是主角（text-value 48px）。 */}
          <span className="truncate text-body font-semibold">{label}</span>
        </span>
        <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
      </div>

      <div className="mt-1 flex items-baseline gap-1">
        <span className="font-mono text-value font-bold leading-none">{value}</span>
        {unit && <span className="text-tag text-ink-soft">{unit}</span>}
      </div>

      <div className="mt-1.5 h-8 overflow-hidden">
        {series && series.length >= 2 ? (
          <MiniTrend
            values={series}
            color={trendColor}
            bandColor={bandColor}
            width={150}
            height={32}
          />
        ) : (
          note && <p className="line-clamp-2 text-tag leading-snug text-ink-soft">{note}</p>
        )}
      </div>

      {/* 第五阶段：原来 truncate 让「SDNN 日值表 · 27 天」被截掉（实测少 57px）。
         改成 line-clamp-2 + 固定两行高度 —— 换行显示，不丢字，卡片高度也不跳。 */}
      <div className="mt-1 line-clamp-2 min-h-[2.6rem] text-tag leading-snug text-ink-muted">
        {footer}
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`flex flex-col rounded-card border p-3 text-left transition hover:border-hc-brand-ink ${surface}`}
      >
        {inner}
      </button>
    );
  }

  return <div className={`flex flex-col rounded-card border p-3 ${surface}`}>{inner}</div>;
}
