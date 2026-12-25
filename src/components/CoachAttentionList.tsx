import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { CoachActionSpec, CoachAttentionItem } from '../engine/coachVerdict';
import type { ThemeMode } from '../types/health';

interface CoachAttentionListProps {
  items: CoachAttentionItem[];
  theme: ThemeMode;
  executedActions: string[];
  onExecuteAction: (action: CoachActionSpec) => void;
}

/**
 * 需要你关注（建议文档 4.3）：首屏最多 2 条，每条带一个可执行动作。
 */
export function CoachAttentionList({
  items,
  theme,
  executedActions,
  onExecuteAction,
}: CoachAttentionListProps) {
  if (items.length === 0) return null;

  const isDark = theme === 'dark';

  return (
    <section className="space-y-2.5">
      <h3 className="text-body font-bold text-hc-brand dark:text-white">
        需要你关注（{items.length}）
      </h3>

      {items.map((item) => {
        const done = executedActions.includes(item.action.id);
        return (
          <div
            key={item.id}
            className={`flex flex-wrap items-center justify-between gap-3 rounded-card border border-l-4 border-l-amber-500 p-4 ${
              isDark ? 'border-hc-d-line bg-hc-d-card' : 'border-hc-line bg-white shadow-sm'
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span className="text-body font-semibold text-hc-ink dark:text-slate-100">
                  {item.title}
                </span>
              </div>
              <p className="mt-1 text-note leading-relaxed text-ink-soft">{item.detail}</p>
              {done && (
                <p className="mt-1.5 text-tag font-medium text-emerald-700 dark:text-emerald-300">
                  已执行：{item.action.detail}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => onExecuteAction(item.action)}
              className={`inline-flex h-12 shrink-0 items-center gap-1.5 rounded-btn border px-4 text-body font-semibold transition ${
                done
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : isDark
                    ? 'border-hc-d-line bg-hc-d-canvas text-slate-100 hover:border-amber-400'
                    : 'border-hc-line bg-white text-hc-brand hover:border-hc-brand/50 hover:bg-hc-canvas'
              }`}
            >
              {done ? <CheckCircle2 className="h-4 w-4" /> : null}
              {done ? '已执行' : item.action.label}
            </button>
          </div>
        );
      })}
    </section>
  );
}
