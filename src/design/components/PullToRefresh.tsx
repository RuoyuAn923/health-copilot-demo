import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { RotateCw } from 'lucide-react';

/**
 * 下拉刷新。
 *
 * 用途：周期报告场景 —— 用户从穿戴设备 App 回到本应用时，
 * 数据可能已经更新，下拉可以重新读取。
 *
 * 交互约定：
 * - 只在**内容滚动到顶部**时生效（往下拉才有意义）
 * - 拖动距离映射成视觉位移，超过阈值（72px）松手触发刷新
 * - 未达阈值松手回弹
 * - 刷新中显示骨架/旋转指示，**不用转圈**（行车时持续动效分散注意力）
 *
 * 只在触摸设备 + 窄视口启用；桌面鼠标拖拽不是刷新语义。
 */
export interface PullToRefreshProps {
  onRefresh: () => Promise<void> | void;
  children: ReactNode;
  /** 是否启用。 */
  enabled?: boolean;
  /** 触发刷新的阈值（px）。 */
  threshold?: number;
  /** 刷新中的提示文案。 */
  refreshingText?: string;
  className?: string;
  style?: CSSProperties;
}

export function PullToRefresh({
  onRefresh,
  children,
  enabled = true,
  threshold = 72,
  refreshingText = '正在刷新',
  className = '',
  style,
}: PullToRefreshProps) {
  const [pullDistance, setPullDistance] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isArmed, setIsArmed] = useState(false);

  const startY = useRef(0);
  const pulling = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  const active = enabled && !isRefreshing;

  const onTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (!active) return;
      // 只有已经在顶部才允许下拉
      const scroller = scrollRef.current;
      const atTop = !scroller || scroller.scrollTop <= 0;
      if (!atTop) return;
      startY.current = e.touches[0].clientY;
      pulling.current = true;
    },
    [active],
  );

  const onTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (!pulling.current || !active) return;
      const dy = e.touches[0].clientY - startY.current;
      if (dy <= 0) {
        setPullDistance(0);
        setIsArmed(false);
        return;
      }
      // 阻尼：越往下拉越沉，避免一不小心拉过头
      const damped = Math.min(dy * 0.45, 120);
      setPullDistance(damped);
      setIsArmed(damped >= threshold);
    },
    [active, threshold],
  );

  const onTouchEnd = useCallback(() => {
    if (!pulling.current) return;
    pulling.current = false;
    if (isArmed) {
      setIsRefreshing(true);
      setPullDistance(threshold * 0.6);
      Promise.resolve(onRefresh()).finally(() => {
        setIsRefreshing(false);
        setPullDistance(0);
        setIsArmed(false);
      });
    } else {
      setPullDistance(0);
      setIsArmed(false);
    }
  }, [isArmed, onRefresh, threshold]);

  // 刷新中时禁用页面滚动，避免和滚动打架
  useEffect(() => {
    if (!isRefreshing) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, [isRefreshing]);

  const progress = Math.min(pullDistance / threshold, 1);
  const showIndicator = pullDistance > 4 || isRefreshing;

  return (
    <div
      className={`relative flex min-h-0 flex-1 flex-col ${className}`}
      style={style}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
    >
      {/* 指示器：绝对定位在内容之上，位移随拖动距离 */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-10 flex justify-center overflow-hidden"
        style={{ height: pullDistance }}
        aria-hidden={!showIndicator}
      >
        <div
          className="flex items-center gap-2 rounded-pill bg-hc-card px-3 py-1.5 text-tag text-ink-soft shadow-sm"
          style={{ opacity: isRefreshing ? 1 : progress }}
        >
          <RotateCw
            className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin' : ''}`}
            style={{ transform: isRefreshing ? undefined : `rotate(${progress * 270}deg)` }}
            aria-hidden="true"
          />
          <span>{isRefreshing ? refreshingText : isArmed ? '松开刷新' : '下拉刷新'}</span>
        </div>
      </div>

      {/* 内容：下拉时整体下移 */}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-y-auto transition-transform"
        style={{ transform: pullDistance ? `translateY(${pullDistance}px)` : undefined }}
      >
        {children}
      </div>
    </div>
  );
}
