import { useId, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { usePrintMode } from '../print';
import '../states.css';

/**
 * 渐进披露容器。
 *
 * 核心交互模式：**默认只显示 L1 结论，L2 明细点开才看**。
 * 现状是 L1+L2+L3 全铺开，导致「每屏一个焦点」做不到。
 *
 * 展开状态由调用方控制（受控）还是内部管（不受控）都行：
 * - 不传 expanded → 内部自管
 * - 传 expanded → 受控，便于「展开全部/收起全部」这类批量操作
 *
 * 打印时强制展开：打印媒体下内容必须全部可见（用浏览器自带的
 * Ctrl+P 也一样），否则打印出来只有标题没有内容。
 */
export interface CollapsibleProps {
  /** 折叠时可见的标题行。 */
  title: ReactNode;
  /** 右侧计数等辅助信息（如「需关注 2 项」）。 */
  hint?: ReactNode;
  /** 展开后的内容。 */
  children: ReactNode;
  defaultExpanded?: boolean;
  expanded?: boolean;
  onExpandedChange?: (expanded: boolean) => void;
  /** 标题行的额外类名。 */
  className?: string;
}

export function Collapsible({
  title,
  hint,
  children,
  defaultExpanded = false,
  expanded,
  onExpandedChange,
  className = '',
}: CollapsibleProps) {
  const [inner, setInner] = useState(defaultExpanded);
  const isPrinting = usePrintMode();
  const contentId = useId();

  // 打印时永远展开（无论受控还是非受控）
  const isOpen = isPrinting || (expanded ?? inner);

  const toggle = () => {
    if (isPrinting) return;
    const next = !isOpen;
    if (expanded === undefined) setInner(next);
    onExpandedChange?.(next);
  };

  return (
    <div className={className}>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={isOpen}
        aria-controls={contentId}
        className="hc-focus flex w-full items-center gap-2 rounded-[8px] px-1 py-1.5 text-left transition hover:bg-hc-sunken"
      >
        <span className="min-w-0 flex-1 text-[0.9375rem] font-semibold text-ink">{title}</span>
        {hint != null && <span className="shrink-0 text-[0.875rem] text-ink-muted">{hint}</span>}
        {!isPrinting &&
          (isOpen ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
          ))}
      </button>
      {isOpen && (
        <div id={contentId} className="mt-1.5">
          {children}
        </div>
      )}
    </div>
  );
}
