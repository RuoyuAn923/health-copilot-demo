import type { ReactNode } from 'react';

/**
 * 响应式表格。
 *
 * 宽表格（列多、列宽大）在手机上做横向滚动体验很差：
 * - 重要信息常被藏在右侧，需要横向滚动才看得到
 * - 手指在窄屏上做横向滚动容易误触
 *
 * 所以：窄容器下改成**卡片列表**，宽容器下才是表格。
 *
 * 关键：判断依据是**容器宽度**（@container），不是浏览器窗口宽度。
 * 设备框里内容只有 358px，但窗口可能有 1911px —— 用媒体查询会判错。
 */

export interface ResponsiveTableColumn {
  key: string;
  label: string;
  align?: 'left' | 'right';
  /** 卡片里作为标题显示（默认第一列）。 */
  cardTitle?: boolean;
  /** 卡片里是否显示（默认全部显示，false 则只在表格里显示）。 */
  inCard?: boolean;
  render: (value: unknown, row: Record<string, unknown>) => ReactNode;
}

export interface ResponsiveTableProps {
  columns: ResponsiveTableColumn[];
  rows: Record<string, unknown>[];
  /** 表格下方的说明。 */
  footnote?: ReactNode;
  /** 空状态。 */
  empty?: ReactNode;
  /** 点击整行（表格行与卡片都响应）。 */
  onRowClick?: (row: Record<string, unknown>) => void;
}

/**
 * 容器查询断点：
 * - <640px：卡片列表
 * - ≥640px：表格
 *
 * 写成 CSS 变量驱动的形式，避免每个调用方都要写 @container。
 */
export function ResponsiveTable({
  columns,
  rows,
  footnote,
  empty,
  onRowClick,
}: ResponsiveTableProps) {
  if (rows.length === 0) {
    return <>{empty ?? null}</>;
  }

  const titleCol = columns.find((c) => c.cardTitle) ?? columns[0];
  const cardCols = columns.filter((c) => c.inCard !== false);

  return (
    <div className="hc-rt">
      {/* 宽容器：表格 */}
      <div className="hc-rt-table hc-overflow-x">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-hc-line">
              {columns.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={`py-2 font-semibold text-ink-muted ${
                    c.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr
                key={i}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`border-b border-hc-line last:border-b-0 ${
                  onRowClick ? 'cursor-pointer transition hover:bg-hc-sunken' : ''
                }`}
              >
                {columns.map((c) => (
                  <td
                    key={c.key}
                    className={`py-2.5 ${c.align === 'right' ? 'text-right' : 'text-left'} ${
                      c === titleCol ? 'font-medium text-ink' : 'text-ink-soft'
                    }`}
                  >
                    {c.render(row[c.key], row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 窄容器：卡片列表 */}
      <ul className="hc-rt-cards">
        {rows.map((row, i) => (
          <li
            key={i}
            onClick={onRowClick ? () => onRowClick(row) : undefined}
            className={`hc-rt-card ${onRowClick ? 'cursor-pointer' : ''}`}
          >
            <div className="hc-rt-card-title">{titleCol.render(row[titleCol.key], row)}</div>
            <dl className="hc-rt-card-rows">
              {cardCols
                .filter((c) => c !== titleCol)
                .map((c) => (
                  <div key={c.key} className="hc-rt-card-row">
                    <dt>{c.label}</dt>
                    <dd>{c.render(row[c.key], row)}</dd>
                  </div>
                ))}
            </dl>
          </li>
        ))}
      </ul>

      {footnote && <div className="mt-2 text-xs leading-[1.6] text-ink-muted">{footnote}</div>}
    </div>
  );
}
