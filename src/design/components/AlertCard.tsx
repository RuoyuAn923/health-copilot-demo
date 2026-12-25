import { ChevronRight, HelpCircle } from 'lucide-react';
import type { AlertCardProps } from '../types';

/**
 * 异常摘要卡。
 *
 * 规则：
 * - `limit`（不能归因什么）是必填字段，类型层面保证。
 *   每条异常都要说清「可能原因 + 不能归因什么」，否则用户会把相关性读成因果。
 * - not-judged 状态用斜纹 + 「不判定」，不用琥珀 —— 琥珀是「需要注意」，
 *   而「不判定」是「我们不下结论」，两者不能混。
 */
export function AlertCard({ name, value, delta, status, why, limit, action }: AlertCardProps) {
  const isNotJudged = status === 'not-judged';

  const accent = isNotJudged
    ? 'border-l-hc-ink-mute'
    : status === 'risk'
      ? 'border-l-hc-risk'
      : 'border-l-hc-notice';

  const valueColor = isNotJudged
    ? 'text-ink-muted'
    : status === 'risk'
      ? 'text-hc-risk'
      : 'text-hc-notice';

  return (
    <article
      className={`rounded-[12px] border border-hc-line border-l-4 bg-hc-card p-4 ${accent} ${
        isNotJudged ? 'hc-stripe' : ''
      }`}
    >
      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <h3 className="text-base font-semibold text-ink">{name}</h3>
        <span className={`text-base font-semibold ${valueColor}`}>{value}</span>
        {delta && <span className="ml-auto font-mono text-meta text-ink-muted">{delta}</span>}
      </div>

      <p className="mt-2 text-sm leading-[1.55] text-ink-soft">{why}</p>

      {limit && (
        <p className="mt-1.5 flex gap-1.5 text-xs leading-[1.55] text-ink-muted">
          <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{limit}</span>
        </p>
      )}

      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="hc-focus mt-2.5 inline-flex items-center gap-0.5 text-xs font-medium text-hc-brand hover:underline"
        >
          {action.label}
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
    </article>
  );
}
