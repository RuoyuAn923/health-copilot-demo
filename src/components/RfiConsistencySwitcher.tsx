import { Car, Watch, FileText, Layers, ShieldCheck } from 'lucide-react';
import type { DualTrackScoreBreakdown, ThemeMode, ViewportMode } from '../types/health';

export type RfiComboKey = 'car_only' | 'car_watch' | 'car_medical' | 'car_watch_medical';

interface RfiConsistencySwitcherProps {
  userName: string;
  watchAvailable: boolean;
  watchConnected: boolean;
  hasMedicalHistory: boolean;
  score: DualTrackScoreBreakdown;
  onSelectCombo: (combo: RfiComboKey) => void;
  viewport: ViewportMode;
  theme: ThemeMode;
}

const COMBO_ITEMS: {
  key: RfiComboKey;
  index: string;
  title: string;
  subtitle: string;
  icon: typeof Car;
  needsWatch?: boolean;
}[] = [
  {
    key: 'car_only',
    index: '组合 ①',
    title: '纯车端 OMS',
    subtitle: '基础骨架分锚点 (4/6)',
    icon: Car,
  },
  {
    key: 'car_watch',
    index: '组合 ②',
    title: '车端 + 穿戴',
    subtitle: '受控残差平滑微调 (5/6)',
    icon: Watch,
    needsWatch: true,
  },
  {
    key: 'car_medical',
    index: '组合 ③',
    title: '车端 + 体检',
    subtitle: '激活慢病与指南专项 (5/6)',
    icon: FileText,
  },
  {
    key: 'car_watch_medical',
    index: '组合 ④',
    title: '车端 + 穿戴 + 体检',
    subtitle: '全维融合与高风险透传 (6/6)',
    icon: Layers,
    needsWatch: true,
  },
];

export function RfiConsistencySwitcher({
  userName,
  watchAvailable,
  watchConnected,
  hasMedicalHistory,
  score,
  onSelectCombo,
  viewport,
  theme,
}: RfiConsistencySwitcherProps) {
  const isDark = theme === 'dark';
  const isMobile = viewport === 'mobile_portrait';

  const currentCombo: RfiComboKey =
    watchConnected && hasMedicalHistory
      ? 'car_watch_medical'
      : watchConnected
        ? 'car_watch'
        : hasMedicalHistory
          ? 'car_medical'
          : 'car_only';

  return (
    <section
      className={`rounded-card border-2 p-4 transition-all ${
        isDark
          ? 'border-hc-brand-ink/40 bg-gradient-to-r from-hc-d-card via-hc-d-line to-hc-d-line text-slate-100'
          : 'border-hc-brand/20 bg-gradient-to-r from-white via-hc-sunken to-[#F0FAF8] text-hc-ink dark:text-hc-d-ink shadow-sm'
      }`}
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-btn bg-hc-brand px-2 py-0.5 text-xs font-bold tracking-wide text-white">
            RFI 核心评测 · B46
          </span>
          <h3 className="text-verdict font-bold text-hc-brand dark:text-white">
            同一用户（{userName}）四组合输入一致性实时对照
          </h3>
        </div>

        <span className="inline-flex items-center gap-1 rounded-full bg-hc-brand/15 px-2.5 py-0.5 text-tag font-semibold text-hc-brand-ink">
          <ShieldCheck className="h-3.5 w-3.5" />
          {score.isColdStartBuilding
            ? '冷启动建档期 · 跨组合不强行打分'
            : `核心骨架分锚定 ${score.baseSkeletonScore}.0 · 跨组合结论零矛盾`}
        </span>
      </div>

      <div className={`grid gap-2.5 ${isMobile ? 'grid-cols-2' : 'grid-cols-4'}`}>
        {COMBO_ITEMS.map((item) => {
          const Icon = item.icon;
          const disabled = !!item.needsWatch && !watchAvailable;
          const active = currentCombo === item.key;

          return (
            <button
              key={item.key}
              type="button"
              disabled={disabled}
              onClick={() => onSelectCombo(item.key)}
              title={
                disabled
                  ? '当前档案不含手表导出数据，可切至 S2/S3/S4 体验完整四组合'
                  : `切换至 ${item.title}`
              }
              className={`group flex flex-col justify-between rounded-xl border p-3 text-left transition-all ${
                disabled
                  ? isDark
                    ? 'cursor-not-allowed border-hc-d-line/60 bg-hc-d-canvas/40 text-hc-ink-soft dark:text-hc-d-ink-soft'
                    : 'cursor-not-allowed border-slate-200/70 bg-slate-50/70 text-ink-muted'
                  : active
                    ? 'border-hc-brand bg-hc-brand text-white shadow-md ring-2 ring-hc-brand/25 dark:border-sky-400 dark:bg-hc-brand-hover'
                    : isDark
                      ? 'border-hc-d-line bg-hc-d-canvas/70 text-slate-200 hover:border-hc-brand-ink'
                      : 'border-hc-line bg-white/95 text-slate-800 hover:border-hc-brand/50 hover:shadow-sm'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`rounded px-1.5 py-0.5 font-mono text-meta font-bold ${
                    active
                      ? 'bg-white/20 text-white'
                      : isDark
                        ? 'bg-slate-800 text-sky-300'
                        : 'bg-hc-brand/8 text-hc-brand'
                  }`}
                >
                  {item.index}
                </span>
                <Icon
                  className={`h-4 w-4 ${
                    active ? 'text-teal-200' : disabled ? 'text-ink-muted' : 'text-hc-brand-ink'
                  }`}
                />
              </div>

              <div className="mt-2">
                <div className="text-xs font-bold leading-tight">{item.title}</div>
                <div
                  className={`mt-0.5 text-xs leading-snug ${
                    active ? 'text-sky-100' : 'text-ink-muted'
                  }`}
                >
                  {item.subtitle}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
