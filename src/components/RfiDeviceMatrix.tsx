import { ChevronDown, ChevronUp } from 'lucide-react';
import { RFI_DEVICE_ECOSYSTEM } from '../data/rfiMatrix';
import type { ThemeMode } from '../types/health';

interface RfiDeviceMatrixProps {
  theme: ThemeMode;
  /** 是否已展开设备清单（受控） */
  expanded: boolean;
  onToggle: () => void;
  /** 紧凑模式：外侧产品栏弹层里用，标题更小 */
  compact?: boolean;
}

/**
 * RFI 全品类多源穿戴与家用体检设备接入矩阵。
 *
 * 8 大类设备的接入状态（已联调 3 类 / 协议就绪 5 类）。
 *
 * ⚠️ **它是 RFI 答复材料，不是产品功能** ——
 * 但按「不要删功能，可以挪到外侧产品栏」的要求，
 * 现在从车机内屏挪到了**外侧产品栏**（趋势与多源页不再占版面），
 * 入口随时可开，内容一点没少。
 */
export function RfiDeviceMatrix({
  theme,
  expanded,
  onToggle,
  compact = false,
}: RfiDeviceMatrixProps) {
  const isDark = theme === 'dark';
  const cardSurface = isDark ? 'border-hc-d-line bg-hc-d-card' : 'border-hc-line bg-white';

  return (
    <section className={`rounded-card border p-4 ${cardSurface}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-btn bg-hc-brand px-2 py-0.5 text-note font-bold text-white">
            RFI 多源生态 · E10–E18
          </span>
          <h3
            className={`${compact ? 'text-xs' : 'text-sm'} font-bold text-hc-brand dark:text-white`}
          >
            支持 8 大类穿戴与家用体检设备（已联调 3 类 · 协议可扩展 5 类）
          </h3>
        </div>
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={expanded}
          className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
            isDark
              ? 'border-hc-d-line bg-hc-d-canvas text-sky-300 hover:bg-slate-800'
              : 'border-hc-line bg-hc-canvas text-hc-brand hover:bg-slate-100'
          }`}
        >
          <span>{expanded ? '收起设备清单' : '展开设备矩阵'}</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {expanded && (
        /* ⚠️ 第五阶段：`sm:grid-cols-2 lg:grid-cols-4` 是**媒体查询** ——
           演示时窗口 1680px 会误命中，4 列挤进设备框（每列 ~100px），
           设备名被压成竖排（「安卓智能手 / 表」）。改用容器查询：
           <320px → 1 列 | ≥320px → 2 列 | ≥640px → 3 列 | ≥900px → 4 列 */
        <div className="hc-grid-wrap mt-3.5">
          <div className="hc-grid-auto hc-cols-4 gap-2.5">
            {RFI_DEVICE_ECOSYSTEM.map((dev) => {
              const isDemo = dev.status === 'connected_demo';
              return (
                <div
                  key={dev.id}
                  className={`flex flex-col justify-between rounded-xl border p-3 ${
                    isDemo
                      ? isDark
                        ? 'border-hc-brand-ink/50 bg-hc-d-canvas/80'
                        : 'border-hc-brand-ink/40 bg-[#F2FBF9]'
                      : isDark
                        ? 'border-hc-d-line bg-hc-d-canvas/50'
                        : 'border-hc-line bg-hc-sunken'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-1.5">
                      {/* 设备名不换行 —— 竖排的「安卓智能手 / 表」很难读。
                          名字比状态药丸重要，名字长了就让药丸换行到下面。
                          ⚠️ 第六阶段：设备名原来继承父级 text-xs（20px），
                          状态药丸显式 text-tag（22px）—— 药丸比名字大。
                          改：设备名 text-emph（26px），药丸 text-meta（20px）。 */}
                      <span className="min-w-0 text-emph font-semibold text-hc-brand dark:text-white">
                        {dev.name}
                      </span>
                      <span
                        className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-meta font-semibold ${
                          isDemo
                            ? 'bg-hc-brand text-white'
                            : isDark
                              ? 'bg-slate-800 text-sky-300'
                              : 'bg-hc-brand/10 text-hc-brand'
                        }`}
                      >
                        {dev.statusLabel}
                      </span>
                    </div>
                    <p className="mt-1.5 text-body leading-relaxed text-ink-soft dark:text-ink-muted">
                      {dev.signals}
                    </p>
                  </div>
                  <div className="mt-2 border-t border-slate-200/60 pt-1.5 text-meta text-ink-muted dark:border-hc-d-line">
                    通道：{dev.protocol}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
