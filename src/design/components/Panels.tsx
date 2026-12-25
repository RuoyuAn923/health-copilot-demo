import { ArrowRight, Bookmark, MessageCircle } from 'lucide-react';
import type {
  ActionBarProps,
  DimBarProps,
  FactorRowProps,
  ModuleGridProps,
  StatTableProps,
} from '../types';
import type { HcStatus } from '../types';

/**
 * 分维得分条。
 *
 * score 为 null = 不判定：斜纹 + 文字，不用灰 —— 灰会被误读成「零」或「差」。
 */
export function DimBar({ label, score, max = 100, reason, onClick }: DimBarProps) {
  const na = score == null;
  const pct = na ? 0 : Math.max(0, Math.min(100, (score / max) * 100));
  const color =
    score == null
      ? 'text-ink-muted'
      : score >= 85
        ? 'text-hc-brand'
        : score >= 70
          ? 'text-hc-notice'
          : 'text-hc-risk';

  const body = (
    <>
      <span className="w-[5.5rem] shrink-0 text-sm font-medium text-ink">{label}</span>
      <span
        className={`h-2.5 flex-1 overflow-hidden rounded-full bg-hc-sunken ${na ? 'hc-stripe' : ''}`}
      >
        {!na && (
          <span
            className="block h-full rounded-full"
            style={{
              width: `${pct}%`,
              background:
                score >= 85
                  ? 'var(--cockpit-brand)'
                  : score >= 70
                    ? 'var(--cockpit-notice)'
                    : 'var(--cockpit-risk)',
            }}
          />
        )}
      </span>
      <span className={`w-[3.5rem] shrink-0 text-right text-sm font-semibold ${color}`}>
        {na ? '不判定' : score}
      </span>
    </>
  );

  return (
    <div className="py-1.5" title={reason}>
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          className="hc-focus flex w-full items-center gap-3 rounded-[8px] px-1 py-1.5 text-left transition hover:bg-hc-sunken"
        >
          {body}
        </button>
      ) : (
        // w-full 必需：内层是 flex item，缺了它会收缩到内容宽度，
        // 进度条的 flex-1 就没有空间可长（实测宽度为 0）。
        <div className="flex w-full items-center gap-3 px-1 py-1.5">{body}</div>
      )}
    </div>
  );
}

/**
 * 扣分因子行。
 *
 * 三段：扣多少 / 为什么扣 / 数据怎么来的。
 * method 可用等宽字体显示来源表名 —— 让「可追溯」落在界面上。
 */
export function FactorRow({ penalty, title, basis, method }: FactorRowProps) {
  return (
    <div className="flex gap-3 border-b border-hc-line py-3 last:border-b-0">
      <span className="w-11 shrink-0 font-mono text-sm font-semibold text-hc-notice">
        −{penalty}
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold text-ink">{title}</div>
        <div className="mt-0.5 text-meta leading-[1.55] text-ink-soft">{basis}</div>
        {method && (
          <div className="mt-1 font-mono text-meta leading-[1.6] text-ink-muted">{method}</div>
        )}
      </div>
    </div>
  );
}

/**
 * 健康模块网格。
 *
 * 空模块不隐藏 —— 隐藏会让用户以为功能不存在。
 * 斜纹 + 说明 + 补充入口，让用户知道「有这个功能，但我没有数据」。
 */
export function ModuleGrid({ modules }: ModuleGridProps) {
  const statusText: Record<HcStatus, string> = {
    normal: '可评估',
    partial: '部分数据',
    empty: '当前数据不支持',
    'not-judged': '不判定',
    missing: '缺测',
    loading: '读取中',
    error: '读取失败',
  };

  return (
    /* ⚠️ 第五阶段：`sm:grid-cols-2 lg:grid-cols-3` 是**媒体查询** ——
       它评估浏览器窗口宽度而不是设备框宽度，演示时窗口 1680px 会误命中，
       3 列挤进手机框。改用容器查询：
       <320px → 1 列 | ≥320px → 2 列 | ≥640px → 3 列 */
    <div className="hc-grid-wrap">
      <div className="hc-grid-auto hc-cols-3 gap-3">
        {modules.map((m) => {
          const isEmpty =
            m.status === 'empty' || m.status === 'not-judged' || m.status === 'missing';
          return (
            <article
              key={m.key}
              className={`rounded-[12px] border border-hc-line bg-hc-card p-4 ${
                isEmpty ? 'hc-stripe' : ''
              }`}
            >
              <h3 className="text-sm font-semibold text-ink">{m.title}</h3>
              {m.summary && (
                <p className="mt-1 text-xs leading-[1.55] text-ink-soft">{m.summary}</p>
              )}
              {isEmpty && (
                <>
                  <p className="mt-1.5 text-xs text-ink-muted">
                    {statusText[m.status]}
                    {m.needs && m.needs.length > 0 && (
                      <>
                        <br />
                        需要：{m.needs.join('、')}
                      </>
                    )}
                  </p>
                  {m.action && (
                    <button
                      type="button"
                      onClick={m.action.onClick}
                      className="hc-focus mt-2 inline-flex items-center gap-1 text-xs font-medium text-hc-brand hover:underline"
                    >
                      {m.action.label}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </>
              )}
              {!isEmpty && m.status === 'partial' && (
                <p className="mt-1.5 text-xs text-hc-notice">部分数据</p>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}

/**
 * 统计表。
 *
 * null 显示「—」，不显示 0 —— 缺测与 0 是两件事。
 */
export function StatTable({ columns, rows, footnote }: StatTableProps) {
  const fmt = (v: string | number | null, format?: string) => {
    if (v == null) return '—';
    if (format === 'number' && typeof v === 'number') {
      return new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 }).format(v);
    }
    return String(v);
  };

  return (
    <div>
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-hc-line text-xs text-ink-muted">
            {columns.map((c) => (
              <th
                key={c.key}
                scope="col"
                className={`py-2 font-medium ${c.align === 'right' ? 'text-right' : 'text-left'}`}
              >
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className="border-b border-hc-line">
              {columns.map((c) => {
                const v = r[c.key];
                const isKey = i === 0;
                return (
                  <td
                    key={c.key}
                    className={`py-2.5 ${c.align === 'right' ? 'text-right' : 'text-left'} ${
                      isKey
                        ? 'font-medium text-ink'
                        : v == null
                          ? 'text-ink-muted'
                          : 'text-ink-soft'
                    } ${c.format === 'number' && v != null ? 'font-mono' : ''}`}
                  >
                    {fmt(v, c.format)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {footnote && <p className="mt-2 text-xs leading-[1.6] text-ink-muted">{footnote}</p>}
    </div>
  );
}

/**
 * 建议与行动。
 *
 * 动作按钮挂在建议上 —— 看完不知道做什么是最常见的「看了等于没看」。
 */
export function ActionBar({ text, actions, secondary }: ActionBarProps) {
  return (
    <div>
      <p className="text-sm leading-[1.6] text-ink">{text}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {actions?.map((a) => (
          <button
            key={a.key}
            type="button"
            onClick={a.onClick}
            className="hc-focus inline-flex h-9 items-center gap-1.5 rounded-pill bg-hc-brand px-4 text-sm font-semibold text-white transition hover:bg-hc-brand-hover"
          >
            {a.label}
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ))}
        {secondary?.map((a) => (
          <button
            key={a.key}
            type="button"
            onClick={a.onClick}
            className="hc-focus inline-flex h-9 items-center gap-1.5 rounded-pill border border-hc-line bg-hc-card px-4 text-sm font-semibold text-ink-soft transition hover:bg-hc-sunken"
          >
            {a.key === 'ask' ? <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" /> : null}
            {a.key === 'focus' ? <Bookmark className="h-3.5 w-3.5" aria-hidden="true" /> : null}
            {a.label}
          </button>
        ))}
      </div>
    </div>
  );
}
