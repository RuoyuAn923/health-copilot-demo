import { ShieldCheck, Users, UserPlus } from 'lucide-react';
import type { ThemeMode, ViewportMode } from '../types/health';
import type { WatchPersonReport } from '../types/watchReport';

/**
 * 家庭成员视角（FACE ID ②）。
 *
 * 七位受试者**各自独立**，本批数据里没有任何一位的家庭成员档案。
 * 这里如实呈现空状态：
 * - 不拿别的受试者的数据冒充家人；
 * - 不编造家庭成员档案（数字、人数一律不虚构）。
 *
 * 家庭成员档案要出现，需要家庭成员本人：FACE ID 硬件绑定 + 单独授权 + 各自的数据导出。
 */
export function FamilyMembersPage({
  person,
  theme,
  viewport,
  onBack,
}: {
  person: WatchPersonReport;
  theme: ThemeMode;
  viewport: ViewportMode;
  /** 回到本人档案（FACE ID ① 主驾） */
  onBack: () => void;
}) {
  const isDark = theme === 'dark';
  const isMobile = viewport === 'mobile_portrait';

  const card = isDark
    ? 'border-hc-d-line bg-hc-d-card text-slate-100'
    : 'border-hc-line bg-white text-hc-ink dark:text-hc-d-ink shadow-card';

  return (
    <div className={`space-y-3.5 ${isMobile ? 'pb-2' : ''}`}>
      {/* 标题条：说明当前看的是谁的家人 */}
      <section className={`rounded-card border p-4 ${card}`}>
        <div className="flex items-center gap-3">
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
              isDark ? 'bg-hc-d-line text-slate-200' : 'bg-hc-line text-hc-ink-soft'
            }`}
          >
            <Users className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div className="text-title font-bold">家庭成员</div>
            <div className="mt-0.5 truncate text-note text-ink-muted">
              {person.label} 的家人 · 档案为空
            </div>
          </div>
        </div>
      </section>

      {/* 空状态：说明为什么是空的，以及怎样才能有数据 */}
      <section className={`rounded-card border p-4 ${card}`}>
        <div className="flex items-center gap-2">
          <UserPlus className="h-5 w-5 text-hc-brand" aria-hidden="true" />
          <h2 className="text-title font-bold">0 人 · 未接入</h2>
        </div>

        <p className="mt-3 text-body leading-relaxed text-ink-soft">
          {person.label}
          的账号下还没有导入任何家庭成员档案。家庭成员的健康数据不会随本人的设备导出一起到达，
          需要家庭成员本人单独完成接入。
        </p>

        <ul className="mt-3 space-y-2 text-body leading-relaxed text-ink-soft">
          <li className="flex gap-2">
            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-hc-brand" aria-hidden="true" />
            <span>家庭成员本人需在车机完成 FACE ID 绑定与授权，档案独立分区存放。</span>
          </li>
          <li className="flex gap-2">
            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-hc-brand" aria-hidden="true" />
            <span>每位成员各自导出自己的可穿戴记录后，才会进入这里的健康分析。</span>
          </li>
          <li className="flex gap-2">
            <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-hc-brand" aria-hidden="true" />
            <span>本批交付的数据只包含 7 位受试者本人的记录，不含任何家庭成员档案。</span>
          </li>
        </ul>

        <div className="mt-4 flex items-start gap-2 rounded-btn bg-hc-canvas px-3 py-2.5 dark:bg-hc-d-canvas">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-hc-brand-ink" aria-hidden="true" />
          <p className="text-note leading-relaxed text-ink-soft">
            顶栏「数据源」里的 7 位是<strong className="font-semibold">各自独立的受试者</strong>
            （周期各不相同，不作横向比较），并不是这一位的家人 —— 切换查看对象请用那个下拉框。
          </p>
        </div>

        <button
          type="button"
          onClick={onBack}
          className="mt-4 h-12 w-full rounded-btn border border-hc-line bg-white px-4 text-body font-semibold text-hc-brand transition hover:border-hc-brand/50 hover:bg-hc-canvas dark:border-hc-d-line dark:bg-hc-d-canvas dark:text-slate-100"
        >
          返回本人档案
        </button>
      </section>
    </div>
  );
}
