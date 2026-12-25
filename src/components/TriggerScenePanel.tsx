import { Bell, Volume2 } from 'lucide-react';
import type { ThemeMode } from '../types/health';

export interface TriggerScene {
  id: string;
  timing: string;
  content: string;
  interactive: boolean;
  speech: string;
}

export const TRIGGER_SCENES: TriggerScene[] = [
  {
    id: 'trip_end',
    timing: '行程结束',
    content: '本次结论卡（1 结论 + 1 动作）',
    interactive: true,
    speech: '行程结束。今天恢复不足，建议到家后休息十分钟。',
  },
  {
    id: 'long_drive',
    timing: '连续驾驶 ≥ 2 小时',
    content: '疲劳提醒（图标 + 语音 + 短句）',
    interactive: false,
    speech: '已连续驾驶两小时，建议在安全区域休息十分钟。',
  },
  {
    id: 'morning',
    timing: '清晨首次上车',
    content: '晨峰血压提示（环境贴士）',
    interactive: false,
    speech: '清晨血压波动较大，建议先在车内静坐五分钟再出发。',
  },
  {
    id: 'arrive_home',
    timing: '到达常驻地点',
    content: '下班到家，睡眠建议',
    interactive: true,
    speech: '到家了。今晚建议提前半小时休息。',
  },
  {
    id: 'baseline_dev',
    timing: '数据偏离个人基线 ±10%',
    content: '异常提醒 + 停车后补齐详情',
    interactive: false,
    speech: '心率较平时偏离超过百分之十，停车后为您补齐详情。',
  },
];

interface TriggerScenePanelProps {
  theme: ThemeMode;
  speechSupported: boolean;
  activeSceneId: string | null;
  onTrigger: (scene: TriggerScene) => void;
}

/**
 * 场景化触发（建议文档 5.1）：不等待用户打开 App，在对的时刻自己出现。
 * 仅播报的场景不提供任何交互；可交互场景才推送完整结论卡。
 */
export function TriggerScenePanel({
  theme,
  speechSupported,
  activeSceneId,
  onTrigger,
}: TriggerScenePanelProps) {
  const isDark = theme === 'dark';

  return (
    <section
      className={`rounded-card border p-4 ${
        isDark ? 'border-hc-d-line bg-hc-d-card' : 'border-hc-line bg-white shadow-sm'
      }`}
    >
      <div className="flex items-center gap-2">
        <Bell className="h-4 w-4 text-hc-brand-ink" />
        <h3 className="text-body font-bold text-hc-brand dark:text-white">
          场景化触发（主动触达演示）
        </h3>
      </div>
      <p className="mt-1 text-note text-ink-soft">
        所有触发场景的第一句话都是结论，不是数字；行驶中只播报，不给交互。
      </p>

      <div className="mt-3 space-y-2">
        {TRIGGER_SCENES.map((scene) => {
          const active = activeSceneId === scene.id;
          return (
            <div
              key={scene.id}
              className={`flex flex-wrap items-center justify-between gap-3 rounded-btn border px-3 py-2.5 ${
                active
                  ? 'border-hc-brand-ink bg-hc-brand/8'
                  : isDark
                    ? 'border-hc-d-line bg-hc-d-canvas'
                    : 'border-hc-line bg-hc-canvas'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-body font-semibold text-hc-ink dark:text-slate-100">
                    {scene.timing}
                  </span>
                  <span
                    className={`rounded-pill px-2 py-0.5 text-tag font-semibold ${
                      scene.interactive
                        ? 'bg-hc-brand/10 text-hc-brand dark:bg-sky-500/15 dark:text-sky-300'
                        : 'bg-amber-500/15 text-amber-800 dark:text-amber-200'
                    }`}
                  >
                    {scene.interactive ? '完整交互' : '仅播报'}
                  </span>
                </div>
                <p className="mt-0.5 text-note text-ink-soft">{scene.content}</p>
              </div>

              <button
                type="button"
                onClick={() => onTrigger(scene)}
                disabled={!speechSupported}
                className={`inline-flex h-12 shrink-0 items-center gap-1.5 rounded-btn border px-4 text-body font-semibold transition disabled:opacity-50 ${
                  isDark
                    ? 'border-hc-d-line bg-hc-d-card text-slate-100 hover:border-hc-brand-ink'
                    : 'border-hc-line bg-white text-hc-brand hover:border-hc-brand/50'
                }`}
              >
                <Volume2 className="h-4 w-4" />
                触发
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
