import { useId, useRef, useState, type ReactNode } from 'react';
import { HelpCircle } from 'lucide-react';

/**
 * 口径说明 tooltip。
 *
 * 替代「铺开一整段说明文字」的写法 —— 那些文字（「维度状态一览：颜色表示
 * 状态，条长表示维度得分…」）占了整行版面，却只在用户想深究时才有意义。
 *
 * 用法：
 *   <InfoTip text="P25–P75 是个人周期内参考带，不是临床参考区间" />
 *
 * 无障碍：触发器是 button，aria-expanded + role="tooltip"，
 * Esc 关闭，焦点移出关闭。
 */
export interface InfoTipProps {
  text: ReactNode;
  /** 触发器上显示的文字（默认只显示 ⓘ 图标）。 */
  label?: ReactNode;
  /** 触发器位置。 */
  align?: 'left' | 'right';
  className?: string;
}

export function InfoTip({ text, label, align = 'left', className = '' }: InfoTipProps) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const tipId = useId();

  return (
    <span
      ref={wrapRef}
      className={`relative inline-flex ${className}`}
      onMouseLeave={() => setOpen(false)}
      onBlur={(e) => {
        if (!wrapRef.current?.contains(e.relatedTarget as Node)) setOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setOpen(false);
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setOpen(true)}
        aria-expanded={open}
        aria-describedby={open ? tipId : undefined}
        className="hc-focus inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-[6px] px-1 py-0.5 text-ink-muted transition hover:text-hc-brand"
      >
        <HelpCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        {label != null && <span className="text-[0.8125rem]">{label}</span>}
        {!label && <span className="sr-only">查看说明</span>}
      </button>
      {open && (
        <span
          id={tipId}
          role="tooltip"
          className={`hc-tip absolute top-[calc(100%+6px)] z-30 w-[min(22rem,60vw)] rounded-[10px] border border-hc-line bg-hc-card px-3 py-2 text-[0.8125rem] leading-[1.55] text-ink-soft shadow-[0_8px_24px_rgba(15,23,42,0.14)] ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {text}
        </span>
      )}
    </span>
  );
}
