/**
 * 受试者下拉框（站点作用域内）。
 *
 * 为什么要有它：demo 顶栏已经有一个全局的受试者切换，但「数据源」这类按人给结论的
 * 内容，页面里再放一个下拉框，就能就地换人查看 —— 不用回到顶栏，
 * 也不用把 7 位受试者的内容一次铺开（那会挤成一团）。
 *
 * 绑的是全局受试者状态（App 持有），所以下拉框换人 = 顶栏换人，各页始终一致。
 */
import { useMemo } from 'react';
import { GRADE_META } from '../meta';
import { VIEW_CODES, viewOf } from '../model';
import { withVerdict } from '../effectiveScore';
import { resolveVerdict } from '../verdictLogic';
import type { WindowKey } from '../window';

export function SubjectPicker({
  code,
  windowKey,
  onChange,
  label = '受试者',
}: {
  /** 当前受试者代号 */
  code: string;
  /** 当前统计窗口：下拉框里的总分跟着窗口走 */
  windowKey: WindowKey;
  onChange: (code: string) => void;
  /** 下拉框前面的文字 */
  label?: string;
}) {
  const options = useMemo(
    () =>
      VIEW_CODES.map((c) => {
        const v = withVerdict(viewOf(c, windowKey), resolveVerdict(c, windowKey));
        return {
          code: c,
          label: v.person.label,
          total: v.score.total,
          grade: GRADE_META[v.person.grade].label,
        };
      }),
    [windowKey],
  );

  return (
    <label className="flex min-w-0 shrink-0 items-center gap-2">
      <span className="hidden text-tag text-ink-muted sm:inline">{label}</span>
      <select
        value={code}
        onChange={(e) => onChange(e.target.value)}
        aria-label={`选择${label}`}
        className="h-9 max-w-[260px] truncate rounded-pill border border-[#D3E0EB] bg-white px-3 text-tag font-semibold text-ink-soft outline-none transition focus:border-[#0D9488]"
      >
        {options.map((o) => (
          <option key={o.code} value={o.code}>
            {`${o.label} · ${o.total != null ? `${o.total} 分` : '不给总分'} · ${o.grade}`}
          </option>
        ))}
      </select>
    </label>
  );
}
