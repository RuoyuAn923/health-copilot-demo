import { BookOpen, Database, HelpCircle } from 'lucide-react';
import type { EvidencePanelProps } from '../types';

/**
 * 证据面板：来源 / 口径 / 覆盖率 / 文献。
 *
 * 设计要点：**常驻**。任何数字旁边都能看到它从哪来、怎么算的，
 * 不用点开抽屉。这是「确定性内核 + 可解释」在界面上的落点。
 */
export function EvidencePanel({
  source,
  method,
  coverage,
  refs,
  revision,
  status = 'normal',
  emptyText,
}: EvidencePanelProps) {
  const isEmpty = status === 'empty' || status === 'not-judged';

  return (
    <aside
      className={`flex flex-col gap-4 rounded-[16px] border border-hc-line bg-hc-card p-4 ${
        isEmpty ? 'hc-stripe' : ''
      }`}
      aria-label="分析依据"
    >
      <h2 className="text-sm font-semibold text-ink">分析依据</h2>

      {isEmpty ? (
        <p className="text-xs leading-[1.6] text-ink-muted">
          {emptyText ?? '当前数据不支持，无法说明口径。'}
        </p>
      ) : (
        <>
          {source && (
            <div className="flex gap-2">
              <Database className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-xs text-ink-muted">数据来源</div>
                <div className="text-sm font-medium text-ink">{source}</div>
              </div>
            </div>
          )}

          {method && (
            <div className="flex gap-2">
              <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
              <div className="min-w-0">
                <div className="text-meta text-ink-muted">统计口径</div>
                <div className="font-mono text-meta leading-[1.6] text-ink-soft">{method}</div>
              </div>
            </div>
          )}

          {coverage && (
            <div className="flex gap-2">
              <div
                className="mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 border-ink-muted"
                aria-hidden="true"
              />
              <div>
                <div className="text-meta text-ink-muted">覆盖率</div>
                <div className="font-mono text-sm text-ink">
                  {coverage.covered}/{coverage.total}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {refs && refs.length > 0 && (
        <div className="flex gap-2">
          <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
          <div className="min-w-0">
            <div className="text-xs text-ink-muted">文献</div>
            <ul className="mt-1 space-y-1">
              {refs.map((r) => (
                <li key={r.title} className="text-xs leading-[1.55] text-ink-soft">
                  {r.url ? (
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="hc-focus underline decoration-hc-line underline-offset-2 hover:decoration-hc-brand"
                    >
                      {r.title}
                    </a>
                  ) : (
                    r.title
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {revision && (
        <div className="mt-auto border-t border-hc-line pt-2 font-mono text-meta text-ink-muted">
          {revision}
        </div>
      )}
    </aside>
  );
}
