import type { ReactNode } from 'react';
import { ArrowRight, CircleSlash } from 'lucide-react';
import type { HcLevel, HcStatus } from '../types';
import '../states.css';

/**
 * 状态药丸。
 *
 * 语义色必须挣取 —— 只有真正需要行动时才出现琥珀/红。
 * normal 用中性色，partial/empty/not-judged 用中性 + 斜纹底。
 */
export interface PillProps {
  status: HcStatus;
  label?: string;
  children?: ReactNode;
  className?: string;
}

const STATUS_LABEL: Record<HcStatus, string> = {
  normal: '可评估',
  partial: '部分数据',
  empty: '当前数据不支持',
  'not-judged': '不判定',
  missing: '缺测',
  loading: '读取中',
  error: '读取失败',
};

export function Pill({ status, label, children, className = '' }: PillProps) {
  const text = children ?? label ?? STATUS_LABEL[status];

  const cls =
    status === 'normal' ? 'bg-hc-brand-tint text-hc-brand' : 'bg-hc-sunken text-ink-muted';

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-pill px-2 py-0.5 text-[0.8125rem] font-semibold ${cls} ${className}`}
    >
      {text}
    </span>
  );
}

/**
 * 语义色药丸（需关注 / 建议就医）。
 * 与 Pill 分开：语义色必须挣取，不能和数据状态混用。
 */
export function LevelPill({
  level,
  children,
  className = '',
}: {
  level: HcLevel;
  children: ReactNode;
  className?: string;
}) {
  const cls =
    level === 'risk'
      ? 'bg-hc-risk-tint text-hc-risk'
      : level === 'notice'
        ? 'bg-hc-notice-tint text-hc-notice'
        : level === 'ok'
          ? 'bg-hc-brand-tint text-hc-brand'
          : 'bg-hc-sunken text-ink-muted';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-pill px-2 py-0.5 text-[0.8125rem] font-semibold ${cls} ${className}`}
    >
      {children}
    </span>
  );
}

/**
 * 空状态。
 *
 * 「空」不等于「没有」—— 用斜纹 + 说明 + 补充入口，
 * 让用户知道「有这个功能，但我没数据」，而不是以为功能不存在。
 */
export interface EmptyStateProps {
  /** 一句话说清是什么状态。 */
  title: string;
  /** 需要什么才能有数据。 */
  needs?: string[];
  /** 补充数据的入口。 */
  action?: { label: string; onClick: () => void };
  /** 紧凑模式（卡片内）。 */
  compact?: boolean;
  className?: string;
}

export function EmptyState({
  title,
  needs,
  action,
  compact = false,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`hc-stripe rounded-[12px] border border-hc-line bg-hc-card ${
        compact ? 'p-3' : 'p-4'
      } ${className}`}
    >
      <div className="flex items-start gap-2">
        <CircleSlash className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
        <div className="min-w-0">
          <div className="text-[0.875rem] font-semibold text-ink">{title}</div>
          {needs && needs.length > 0 && (
            <div className="mt-1 text-[0.8125rem] leading-[1.55] text-ink-muted">
              需要：{needs.join('、')}
            </div>
          )}
          {action && (
            <button
              type="button"
              onClick={action.onClick}
              className="hc-focus mt-2 inline-flex items-center gap-1 text-[0.8125rem] font-semibold text-hc-brand hover:underline"
            >
              {action.label}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
