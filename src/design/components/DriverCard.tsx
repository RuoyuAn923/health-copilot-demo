import {
  Camera,
  HeartPulse,
  PauseCircle,
  PlayCircle,
  ScanFace,
  ShieldCheck,
  Wind,
} from 'lucide-react';
import { DRIVER_STATE_TEXT, type DriverCardProps, type DriverState } from '../types';

const STATE_ICON: Record<DriverState, typeof ShieldCheck> = {
  recording: ShieldCheck,
  silent: ShieldCheck,
  lost: ScanFace,
  stopped: PauseCircle,
  ended: PauseCircle,
  blocked: PauseCircle,
};

const STATE_COLOR: Record<DriverState, string> = {
  recording: 'text-hc-brand',
  silent: 'text-ink-muted',
  lost: 'text-hc-notice',
  stopped: 'text-ink-muted',
  ended: 'text-ink-muted',
  blocked: 'text-ink-muted',
};

/**
 * 行车态卡片。
 *
 * 设计约束（行车安全）：
 * - 放在右上角周边视野，不占中线。
 * - 复杂路况下静默记录，不显示数值。
 * - 信号丢失时明说「暂无有效读数」，不用旧值填充。
 * - 恢复采集后由调用方保证不重显停止前的旧值。
 * - 有乘客时默认收起，避免暴露健康信息。
 */
export function DriverCard({
  state,
  metrics,
  onStop,
  onResume,
  passengerPresent = false,
}: DriverCardProps) {
  const Icon = STATE_ICON[state];
  const color = STATE_COLOR[state];
  const text = DRIVER_STATE_TEXT[state];

  // 复杂路况 / 信号丢失 / 未采集 —— 不显示数值
  const showMetrics = state === 'recording' && !passengerPresent;

  if (passengerPresent) {
    return (
      <div
        className="flex items-center gap-2 rounded-[12px] border border-hc-line bg-hc-card/90 px-3 py-2 backdrop-blur"
        aria-label="健康管家状态（已收起）"
      >
        <Icon className={`h-4 w-4 ${color}`} aria-hidden="true" />
        <span className="text-xs font-medium text-ink-soft">{text}</span>
      </div>
    );
  }

  return (
    <section
      className="w-[210px] rounded-[16px] border border-hc-line bg-hc-card/92 p-3.5 shadow-[0_4px_12px_rgba(15,23,42,0.10)] backdrop-blur"
      aria-label="主驾状态"
    >
      <div className="mb-2 flex items-center gap-2">
        <Icon className={`h-4 w-4 shrink-0 ${color}`} aria-hidden="true" />
        <span className="shrink-0 text-sm font-semibold text-ink">主驾状态</span>
        <span className={`ml-auto text-right text-xs leading-[1.35] ${color}`}>{text}</span>
      </div>

      {showMetrics && metrics && metrics.length > 0 && (
        <div className="space-y-1.5">
          {metrics.map((m) => {
            const MetricIcon = m.label.includes('呼吸') ? Wind : HeartPulse;
            return (
              <div key={m.label} className="flex items-baseline gap-2">
                <MetricIcon
                  className="h-3.5 w-3.5 shrink-0 self-center text-hc-brand"
                  aria-hidden="true"
                />
                <span className="text-meta text-ink-muted">{m.label}</span>
                <span className="ml-auto font-mono text-lg font-semibold leading-none text-ink">
                  {m.value === null ? '—' : m.value}
                </span>
                <span className="text-xs text-ink-muted">{m.unit}</span>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-2.5 flex items-center gap-2 border-t border-hc-line pt-2.5">
        <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
          <Camera className="h-3.5 w-3.5" aria-hidden="true" />
          车内摄像头
        </span>
        {(onStop || onResume) && (
          <button
            type="button"
            onClick={state === 'recording' ? onStop : onResume}
            className="hc-focus ml-auto inline-flex items-center gap-1 text-xs font-medium text-hc-brand hover:underline"
          >
            {state === 'recording' ? (
              <>
                <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                停止采集
              </>
            ) : (
              <>
                <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
                恢复采集
              </>
            )}
          </button>
        )}
      </div>
    </section>
  );
}
