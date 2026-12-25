import { ShieldCheck, Volume2 } from 'lucide-react';
import type { CoachVerdict } from '../engine/coachVerdict';
import type { ThemeMode } from '../types/health';

interface DrivingMinimalViewProps {
  verdict: CoachVerdict;
  theme: ThemeMode;
  autoSpoken: boolean;
}

/**
 * 行驶中视图：零 UI，只留状态条与一句语音结论。
 * 设计口径（车速 > 5 km/h 时禁止模态框、Toast、浮层、列表滚动与文本输入）
 * 写在工程透视抽屉里，不出现在页面上。
 */
export function DrivingMinimalView({ verdict, theme, autoSpoken }: DrivingMinimalViewProps) {
  const isDark = theme === 'dark';

  const surface = isDark
    ? 'border-hc-d-line bg-hc-d-card text-slate-100'
    : 'border-hc-line bg-white text-hc-ink dark:text-hc-d-ink shadow-card';

  return (
    <div className="space-y-4">
      {/* 状态条：行驶中唯一允许更新的界面元素 */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-card border p-3.5 ${surface}`}
      >
        <span className="inline-flex items-center gap-2 rounded-pill bg-hc-brand/12 px-3 py-1 text-tag font-semibold text-hc-brand-ink">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-hc-brand opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-hc-brand" />
          </span>
          行车中 · 静默守护
        </span>

        <span className="inline-flex items-center gap-1.5 text-tag text-ink-soft">
          <ShieldCheck className="h-3.5 w-3.5 text-hc-brand-ink" />
          端侧离线 · 数据本地加密
        </span>
      </div>

      {/* 只播结论，不播数字细节 */}
      <div className={`rounded-card border p-4 ${surface}`}>
        <div className="flex items-center gap-1.5 text-tag font-semibold text-hc-brand-ink">
          <Volume2 className="h-3.5 w-3.5" />
          {autoSpoken ? '已语音播报结论' : '进入行车状态后自动播报结论'}
        </div>
        <p className="mt-1.5 text-title font-semibold text-hc-ink dark:text-slate-100">
          {verdict.headline}
        </p>
        <p className="mt-2 text-tag text-ink-muted">驻车后可查看完整报告与可执行动作。</p>
      </div>
    </div>
  );
}
