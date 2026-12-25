import { useId } from 'react';
import type { ScoreRingProps } from '../types';

/**
 * 总分环。
 *
 * 规则：
 * - value 为 null 时不画环，改画说明 —— 数据不足就不给分，不给「低分」误导。
 * - caption 是口径声明，不允许省略：分数是「个人纵向相对分」，不是健康评级。
 * - ci 为 null 时不显示区间，不编造。
 */
export function ScoreRing({
  value,
  ci = null,
  max = 100,
  level = 'ok',
  caption,
  reason,
  ariaLabel,
  size = 'md',
}: ScoreRingProps) {
  const titleId = useId();

  /* 几何：viewBox 固定 120×120，靠 CSS 缩放到实际像素。
     描边宽度用**百分比**表达（vector-effect 不适用于 stroke-dasharray 的比例计算），
     所以换算成 viewBox 单位：strokeWidth = 120 × 比例。 */
  const R = 52;
  const C = 2 * Math.PI * R;

  const color = {
    ok: 'var(--cockpit-brand)',
    notice: 'var(--cockpit-notice)',
    risk: 'var(--cockpit-risk)',
    neutral: 'var(--cockpit-muted)',
  }[level];

  /* 尺寸档（实际渲染像素，不是逻辑像素）：
     'xs' 车机首屏 —— 104px 太���，92 分的环在 1200×600 的屏上根本抓不住视线，
          144px 是「一眼能看见」的下限（描边 12px，环内数字 52px）。
     'sm' 手机 —— 120px 在 390px 宽的真机上溢出视口 11px
          （演示框里 133px 物理，溢出 17px），降到 96px。
     'md' 大环 168px
     环越大描边也要相对粗一点，否则视觉重量不够。

     ⚠️ 第五阶段：手机端环会溢出屏幕框 —— 环是固定像素，不随 --fs-device 缩放，
     所以必须在手机档单独给更小的值。 */
  const ringBox =
    size === 'xs'
      ? 'h-[144px] w-[144px] shrink-0'
      : size === 'sm'
        ? 'h-[96px] w-[96px] shrink-0'
        : 'h-[168px] w-[168px] shrink-0';

  /* 描边比例：xs 12px/144px = 8.3%，md 保持 10/120 = 8.3% */
  const strokeRatio = 0.083;
  const strokeW = +(120 * strokeRatio).toFixed(2);

  /* 环内数字：xs 用 text-4xl（52px）—— 144px 的环配 30px 数字会显得空
     sm 环从 120px 降到 96px，数字同步从 text-3xl 降到 text-2xl */
  const ringNum = size === 'xs' ? 'text-4xl' : size === 'sm' ? 'text-2xl' : 'text-4xl';

  if (value === null) {
    // ⚠️ 不给总分时**不能把理由塞进圆环**。
    // 圆环是放一个数字的容器，144px 里塞一整句理由会：
    //   1. 把「不给总分」断成「不给总 / 分」
    //   2. 理由文字溢出到环外，压住下方的 caption
    // （实测：104px 的环塞不下；144px 只能放下四个字，仍然不要放整句）
    //
    // 改成：环里只放「不给总分」四个字（能放下），
    // 理由和口径说明移到环外，与 caption 同级。
    return (
      <div className="flex flex-col items-center gap-2" aria-labelledby={titleId}>
        <div
          className={`hc-stripe flex ${ringBox} items-center justify-center rounded-full border border-hc-line text-center`}
          role="img"
          aria-label={ariaLabel ?? '本期不给总分'}
        >
          <div className="text-meta font-semibold leading-tight text-ink-muted">不给总分</div>
        </div>
        {reason && (
          <div className="max-w-[13rem] text-center text-meta leading-[1.5] text-ink-muted">
            {reason}
          </div>
        )}
        <div className="text-center text-meta leading-[1.5] text-ink-muted">{caption}</div>
      </div>
    );
  }

  const ratio = Math.max(0, Math.min(1, value / max));
  const offset = C * (1 - ratio);

  return (
    /* ⚠️ 第五阶段：加 min-w-0 —— 作为 flex 子项时，
       min-width 默认是 auto，内容（304px 的 caption）会把这一列撑开，
       挤掉左边的文字列。min-w-0 允许它收缩。 */
    <div className="flex min-w-0 flex-col items-center gap-2">
      <div className={`relative ${ringBox}`} role="img" aria-label={ariaLabel}>
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
          <circle
            cx="60"
            cy="60"
            r={R}
            fill="none"
            stroke="var(--cockpit-sunken)"
            strokeWidth={strokeW}
          />
          <circle
            cx="60"
            cy="60"
            r={R}
            fill="none"
            stroke={color}
            strokeWidth={strokeW}
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={offset}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className={`${ringNum} font-semibold leading-none tracking-[-0.03em] text-ink`}>
            {value}
          </div>
          {ci && (
            <div className="mt-1.5 font-mono text-meta text-ink-muted">
              {ci[0]} – {ci[1]}
            </div>
          )}
        </div>
      </div>
      {/* 口径声明：不许省略，但也要能排在一行。
          144px 的环下面留 19rem —— 实测「个人纵向相对分 · 非健康评级」
          在 16rem 下会断成两行，把整张卡往下撑。

          ⚠️ 第五阶段：原来只有 max-w-[19rem]（304px）没有 w-full，
          在手机窄列（~120px）里 max-width 不起作用（内容按自己的宽度排），
          结果整块溢出卡片被裁掉（实测「个人纵向相对分 · 非健…级」右侧被切）。
          改成 `w-full max-w-[19rem]` —— 宽度跟随容器，超出 19rem 才封顶。 */}
      <div className="w-full max-w-[19rem] text-center text-meta leading-[1.5] text-ink-muted">
        {caption}
      </div>
    </div>
  );
}
