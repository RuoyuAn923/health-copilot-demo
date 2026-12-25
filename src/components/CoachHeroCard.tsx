import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  ShieldAlert,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { CoachActionSpec, CoachVerdict, VerdictLevel } from '../engine/coachVerdict';
import type { DualTrackScoreBreakdown, NavTab, ThemeMode, ViewportMode } from '../types/health';

interface CoachHeroCardProps {
  verdict: CoachVerdict;
  score: DualTrackScoreBreakdown;
  theme: ThemeMode;
  viewport: ViewportMode;
  executedActions: string[];
  speechSupported: boolean;
  speaking: boolean;
  onExecuteAction: (action: CoachActionSpec) => void;
  onSpeak: () => void;
  onStopSpeak: () => void;
  onNavigate: (tab: NavTab) => void;
}

const LEVEL_STYLE: Record<
  VerdictLevel,
  {
    label: string;
    icon: typeof CheckCircle2;
    iconWrap: string;
    tag: string;
  }
> = {
  good: {
    label: '状态平稳',
    icon: CheckCircle2,
    iconWrap: 'bg-hc-brand/12 text-hc-brand-ink',
    tag: 'bg-hc-brand/12 text-hc-brand-ink',
  },
  watch: {
    label: '需要关注',
    icon: AlertTriangle,
    iconWrap: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    tag: 'bg-amber-500/15 text-amber-800 dark:text-amber-200',
  },
  risk: {
    label: '风险提示',
    icon: ShieldAlert,
    iconWrap: 'bg-red-600 text-white',
    tag: 'bg-red-600/15 text-red-700 dark:text-red-300',
  },
  building: {
    label: '建档中',
    icon: Clock,
    iconWrap: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    tag: 'bg-sky-500/15 text-sky-800 dark:text-sky-200',
  },
};

/**
 * 今日结论卡（建议文档 4.3 / 4.4）
 * 状态图标 32px + 结论 20–22px + 依据 14px + 主按钮 48px 高。
 * 评分环已移出首屏，这里只保留一个辅助数字。
 */
export function CoachHeroCard({
  verdict,
  score,
  theme,
  viewport,
  executedActions,
  speechSupported,
  speaking,
  onExecuteAction,
  onSpeak,
  onStopSpeak,
  onNavigate,
}: CoachHeroCardProps) {
  const isDark = theme === 'dark';
  const isMobile = viewport === 'mobile_portrait';
  const level = LEVEL_STYLE[verdict.level];
  const LevelIcon = level.icon;
  const primaryDone = executedActions.includes(verdict.primaryAction.id);

  const surface = isDark
    ? 'border-hc-d-line bg-hc-d-card text-slate-100'
    : 'border-hc-line bg-white text-hc-ink dark:text-hc-d-ink shadow-card';

  return (
    <section className={`rounded-card border p-5 ${surface}`}>
      <div className="flex items-start gap-3.5">
        {/* 状态图标 32px：颜色 + 图标 + 文字三重编码 */}
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-btn ${level.iconWrap}`}
          aria-hidden="true"
        >
          <LevelIcon className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-pill px-2.5 py-0.5 text-tag font-semibold ${level.tag}`}
            >
              <LevelIcon className="h-3.5 w-3.5" />
              {level.label}
            </span>
            <span className="text-tag text-ink-muted">今日结论 · 行程后推送</span>
          </div>

          {/* 一句话结论：结论优先，不是数字 */}
          <h2 className="mt-2 text-title font-bold leading-snug text-hc-brand dark:text-white">
            {verdict.headline}
          </h2>

          {/* 依据：最多 2 项 */}
          {verdict.evidence.length > 0 && (
            <p className="mt-2 text-note text-ink-soft">
              依据：
              {verdict.evidence.map((item, index) => (
                <span key={item.label}>
                  {index > 0 && ' · '}
                  {item.label} {item.value}
                </span>
              ))}
            </p>
          )}

          {/* 评分降级为辅助数字，完整链路在「工程透视」抽屉中 */}
          <p className="mt-1 text-tag text-ink-muted">
            {score.finalScore !== null
              ? `综合分 ${score.finalScore}（仅作趋势参考）`
              : `基线累计 ${score.baselineDays}/7 天，暂不打分`}
          </p>
        </div>
      </div>

      {/* 动作区：每屏仅一个主色按钮，高 48px */}
      <div className={`mt-4 flex flex-wrap gap-2.5 ${isMobile ? 'flex-col' : 'items-center'}`}>
        <button
          type="button"
          onClick={() => onExecuteAction(verdict.primaryAction)}
          className={`inline-flex h-12 items-center justify-center gap-2 rounded-btn px-5 text-body font-semibold text-white transition ${
            primaryDone
              ? 'bg-emerald-600 hover:bg-emerald-700'
              : 'bg-hc-brand hover:bg-hc-brand-hover'
          } ${isMobile ? 'w-full' : ''}`}
        >
          {primaryDone ? '已执行 · ' : ''}
          {verdict.primaryAction.label}
        </button>

        <button
          type="button"
          onClick={speaking ? onStopSpeak : onSpeak}
          disabled={!speechSupported}
          className={`inline-flex h-12 items-center justify-center gap-2 rounded-btn border px-4 text-body font-semibold transition ${
            isDark
              ? 'border-hc-d-line bg-hc-d-canvas text-slate-100 hover:border-slate-500 disabled:opacity-50'
              : 'border-hc-line bg-white text-hc-brand hover:border-hc-brand/50 hover:bg-hc-canvas disabled:opacity-50'
          } ${isMobile ? 'w-full' : ''}`}
        >
          {speaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          {speaking ? '停止播报' : speechSupported ? '语音播报' : '当前环境不支持语音'}
        </button>

        <button
          type="button"
          onClick={() => onNavigate('trip_report')}
          className={`inline-flex h-12 items-center justify-center gap-1.5 rounded-btn px-3 text-body font-medium text-ink-soft transition hover:text-hc-brand dark:hover:text-sky-300 ${
            isMobile ? 'w-full' : ''
          }`}
        >
          查看详情
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {primaryDone && (
        <p className="mt-3 rounded-btn bg-emerald-500/10 px-3 py-2 text-note font-medium text-emerald-700 dark:text-emerald-300">
          {verdict.primaryAction.detail}
        </p>
      )}
    </section>
  );
}
