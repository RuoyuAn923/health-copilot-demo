import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

/**
 * 评审模式开关。
 *
 * 真实模式（默认）：隐藏所有产品/演示文字 —— 真实数据接入后用户不该看到
 * 「数据非实测」「演示乘员」「合成数据」这类标注。
 *
 * 评审模式：显示这些标注 —— 内部演示、截图、合规说明时需要。
 *
 * 为什么不直接删除这些文字：
 * 「数据非实测」在演示场景是合规要求，删掉不可逆；包起来可切换。
 */

const STORAGE_KEY = 'healthcopilot_review_mode';

interface ReviewModeValue {
  /** true = 显示产品/演示文字。 */
  review: boolean;
  setReview: (v: boolean) => void;
  toggle: () => void;
}

const ReviewModeContext = createContext<ReviewModeValue>({
  review: false,
  setReview: () => undefined,
  toggle: () => undefined,
});

function loadInitial(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function ReviewModeProvider({ children }: { children: ReactNode }) {
  const [review, setReviewState] = useState<boolean>(loadInitial);

  const setReview = (v: boolean) => {
    setReviewState(v);
    try {
      localStorage.setItem(STORAGE_KEY, v ? '1' : '0');
    } catch {
      /* 存储不可用时仅内存生效 */
    }
  };

  useEffect(() => {
    document.documentElement.dataset.review = review ? '1' : '0';
  }, [review]);

  return (
    <ReviewModeContext.Provider value={{ review, setReview, toggle: () => setReview(!review) }}>
      {children}
    </ReviewModeContext.Provider>
  );
}

export function useReviewMode(): ReviewModeValue {
  return useContext(ReviewModeContext);
}

/**
 * 产品/演示文字容器。
 *
 * 真实模式下不渲染（不是 display:none，是真的不渲染，
 * 避免屏幕阅读器读到、避免复制到）。
 *
 * 用法：
 *   <DemoNote>数据非该对象实测</DemoNote>
 *   <DemoNote as="span" className="...">演示乘员</DemoNote>
 */
export function DemoNote({
  children,
  as: Tag = 'div',
  className,
}: {
  children: ReactNode;
  as?: 'div' | 'span' | 'p';
  className?: string;
}) {
  const { review } = useReviewMode();
  if (!review) return null;
  return <Tag className={className}>{children}</Tag>;
}

/**
 * 条件渲染产品/演示相关的整块 UI（面板、入口、卡片）。
 * 与 DemoNote 的区别：这里包的是组件而不是文字。
 */
export function DemoOnly({ children }: { children: ReactNode }) {
  const { review } = useReviewMode();
  if (!review) return null;
  return <>{children}</>;
}

/** 与 DemoOnly 相反：评审模式下隐藏（真实用户才看到的）。 */
export function RealOnly({ children }: { children: ReactNode }) {
  const { review } = useReviewMode();
  if (review) return null;
  return <>{children}</>;
}
