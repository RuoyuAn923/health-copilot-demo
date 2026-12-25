import { useCallback, useRef, useState, type CSSProperties, type ReactNode } from 'react';

/**
 * 左滑返回手势。
 *
 * 手机的 tab 是平级的（总览/报告/趋势/问小P/我），没有真正的层级栈。
 * 所以这里的「返回」语义是**回到总览** —— 从任意 tab 左滑回到首页。
 *
 * 交互约定：
 * - 只在触摸设备启用（鼠标拖拽不是手势语义）
 * - 只在**内容区左侧 32px 内**起手（避免和横向滚动、卡片滑动冲突）
 * - 横向位移 > 64px 且纵向位移 < 横向位移（确认是横向意图）才触发
 * - 跟手位移：内容随手指左移，露出下面的「总览」提示
 * - 松手未达阈值则回弹
 * - 已在总览时不做任何事
 */
export interface SwipeBackProps {
  /** 是否可以返回（当前是否在非根页面）。 */
  canGoBack: boolean;
  /** 触发返回。 */
  onBack: () => void;
  /** 返回后要去的页面名（用于跟手提示）。 */
  backLabel?: string;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

const START_EDGE = 32; // 起手区宽度（px）
const TRIGGER = 64; // 触发阈值（px）
const MAX_SHIFT = 96; // 跟手位移上限（px）

export function SwipeBack({
  canGoBack,
  onBack,
  backLabel = '总览',
  children,
  className = '',
  style,
}: SwipeBackProps) {
  const [shift, setShift] = useState(0);
  const startX = useRef(0);
  const startY = useRef(0);
  const tracking = useRef(false);
  const decided = useRef<'none' | 'swipe' | 'scroll'>('none');

  const onTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (!canGoBack) return;
      const t = e.touches[0];
      // 只有从左边缘起手才可能是返回手势
      if (t.clientX > START_EDGE) return;
      startX.current = t.clientX;
      startY.current = t.clientY;
      tracking.current = true;
      decided.current = 'none';
    },
    [canGoBack],
  );

  const onTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (!tracking.current || !canGoBack) return;
      const t = e.touches[0];
      const dx = t.clientX - startX.current;
      const dy = t.clientY - startY.current;

      if (decided.current === 'none') {
        // 还没判定方向：横向意图明显才接管，否则认为是页面滚动
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        decided.current = Math.abs(dx) > Math.abs(dy) ? 'swipe' : 'scroll';
      }
      if (decided.current !== 'swipe') return;

      // 跟手：内容左移，左侧露出「返回」提示
      const next = Math.max(-MAX_SHIFT, Math.min(0, dx));
      setShift(next);
    },
    [canGoBack],
  );

  const onTouchEnd = useCallback(() => {
    if (!tracking.current) return;
    tracking.current = false;
    if (decided.current === 'swipe' && shift <= -TRIGGER) {
      onBack();
    }
    setShift(0);
    decided.current = 'none';
  }, [onBack, shift]);

  const armed = shift <= -TRIGGER;

  return (
    <div
      className={`relative overflow-hidden ${className}`}
      style={style}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
    >
      {/* 返回提示（内容左移时从左侧露出） */}
      {canGoBack && (
        <div
          className="pointer-events-none absolute inset-y-0 left-0 flex items-center gap-1.5 pl-3 text-tag font-semibold"
          style={{
            color: armed ? 'var(--cockpit-brand)' : 'var(--cockpit-muted)',
            opacity: shift < 0 ? Math.min(1, -shift / TRIGGER) : 0,
          }}
          aria-hidden="true"
        >
          <ChevronLeftIcon />
          <span>{backLabel}</span>
        </div>
      )}

      {/* 内容：跟手左移
          ⚠️ 第五阶段修复：这里原来只有 `transition-transform`，
          **没有高度约束**，而且**不是 flex 容器** —— 于是内层
          PullToRefresh 的 `flex-1` 完全失效（flex-1 只在 flex 容器里有效），
          内容撑到 10187px，被外层 `overflow-hidden`（433px）裁掉，
          而外层自己 `overflowY=hidden` 又不能滚。

          实测（iPhone 14 竖屏 / 横屏，触摸设备）：
            竖屏 285 个文本只有 32 个可见（11%），滚不动
            横屏 285 个只有 22 个可见（8%），滚不动
            桌面（无触摸，走别的分支）正常

          修法：包一层 `flex h-full flex-col`，让内层的 flex-1 生效，
          高度被外层约束住，内层 overflow-y-auto 就能正常滚。 */}
      <div
        className="flex h-full min-h-0 flex-col transition-transform"
        style={{
          transform: shift ? `translateX(${shift}px)` : undefined,
          transitionDuration: shift ? '0ms' : '220ms',
          transitionTimingFunction: shift ? 'ease-out' : 'cubic-bezier(0.2, 0, 0, 1)',
        }}
      >
        {children}
      </div>
    </div>
  );
}

function ChevronLeftIcon() {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M15 18l-6-6 6-6" />
    </svg>
  );
}
