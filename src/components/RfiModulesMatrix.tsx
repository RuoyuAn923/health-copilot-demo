import { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, ShieldAlert, Sparkles } from 'lucide-react';
import { RFI_11_HEALTH_MODULES, type RfiModuleTier } from '../data/rfiMatrix';
import type { ThemeMode, ViewportMode } from '../types/health';

interface RfiModulesMatrixProps {
  watchConnected: boolean;
  hasMedicalHistory: boolean;
  viewport: ViewportMode;
  theme: ThemeMode;
}

type FilterKey = 'all' | RfiModuleTier;

const FILTER_TABS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: '全部 11 项' },
  { key: 'car_oms', label: '车端直接支持 (4)' },
  { key: 'watch_unlock', label: '穿戴解锁 (3)' },
  { key: 'medical_qa_unlock', label: '体检/问诊解锁 (3)' },
  { key: 'tcm_qa_only', label: '可选问卷 (1)' },
];

export function RfiModulesMatrix({
  watchConnected,
  hasMedicalHistory,
  theme,
}: RfiModulesMatrixProps) {
  // 默认折叠，保持首页极简高级感；汇报 RFI 11 大模块边界时一键展开
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState<FilterKey>('all');
  const isDark = theme === 'dark';
  // ⚠️ 第五阶段：原来 `isMobile ? 'grid-cols-1' : 'grid-cols-2 lg:grid-cols-3'`
  // 里的 isMobile 分支已被容器查询取代，这里不再需要 —— 删掉避免未使用变量。

  const visibleModules =
    filter === 'all'
      ? RFI_11_HEALTH_MODULES
      : RFI_11_HEALTH_MODULES.filter((m) => m.tier === filter);

  const isModuleActiveNow = (tier: RfiModuleTier): boolean => {
    if (tier === 'car_oms') return true;
    if (tier === 'watch_unlock') return watchConnected;
    if (tier === 'medical_qa_unlock') return hasMedicalHistory;
    return false;
  };

  return (
    <section
      className={`rounded-card border p-4 transition-colors ${
        isDark
          ? 'border-hc-d-line bg-hc-d-card text-slate-100'
          : 'border-hc-line bg-white text-hc-ink dark:text-hc-d-ink shadow-sm'
      }`}
    >
      {/* 标题与能力分层概览 */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-btn bg-hc-brand px-2 py-0.5 text-xs font-bold text-white">
              RFI 11 大模块边界矩阵
            </span>
            <h3 className="text-verdict font-bold text-hc-brand dark:text-white">
              医学严谨性声明：分源解锁 · 拒绝无依据硬编
            </h3>
          </div>
          <p className="text-xs text-ink-soft dark:text-ink-muted">
            完整回应 RFI 表格 E21–E44 全部 11 类健康模块：明确区分「车端视觉直接支持」与「需穿戴 /
            体检报告解锁」的物理与临床边界
          </p>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
            isDark
              ? 'border-hc-d-line bg-hc-d-canvas text-sky-300 hover:bg-slate-800'
              : 'border-hc-line bg-hc-canvas text-hc-brand hover:bg-slate-100'
          }`}
        >
          <span>{expanded ? '收起矩阵' : '展开 11 大模块矩阵'}</span>
          {expanded ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {expanded && (
        <div className="mt-3.5 space-y-3">
          {/* 分类筛选胶囊 */}
          <div className="flex flex-wrap gap-1.5">
            {FILTER_TABS.map((t) => {
              const active = filter === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setFilter(t.key)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? 'bg-hc-brand text-white shadow-sm'
                      : isDark
                        ? 'bg-hc-d-canvas text-slate-300 hover:bg-slate-800'
                        : 'bg-hc-sunken text-hc-ink-soft dark:text-hc-d-ink-soft hover:bg-slate-200/70'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* 11 模块卡片网格
              ⚠️ 第五阶段：原来 `lg:grid-cols-3` 是**媒体查询** ——
              它评估浏览器窗口宽度（演示 1680px）而不是设备框宽度，
              于是 3 列挤进手机框。改用容器查询。 */}
          <div className="hc-grid-wrap">
            <div className="hc-grid-auto hc-cols-3 gap-2.5">
              {visibleModules.map((mod) => {
                const activeNow = isModuleActiveNow(mod.tier);
                const badgeColor =
                  mod.tier === 'car_oms'
                    ? 'bg-hc-brand/10 text-hc-brand dark:bg-sky-500/15 dark:text-sky-300'
                    : mod.tier === 'watch_unlock'
                      ? 'bg-hc-brand/15 text-hc-brand-ink'
                      : mod.tier === 'medical_qa_unlock'
                        ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                        : 'bg-slate-200/70 text-hc-ink-soft dark:bg-slate-800 dark:text-slate-300';

                return (
                  <div
                    key={mod.id}
                    className={`flex flex-col justify-between rounded-xl border p-3 transition ${
                      activeNow
                        ? isDark
                          ? 'border-hc-brand-ink/40 bg-hc-d-canvas/80'
                          : 'border-hc-brand-ink/30 bg-[#F9FCFB]'
                        : isDark
                          ? 'border-hc-d-line bg-hc-d-canvas/40 opacity-85'
                          : 'border-hc-line bg-hc-sunken'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-1.5">
                        {/* ⚠️ 第六阶段：标题原来继承父级 text-xs（20px），
                            状态徽标显式 text-tag（22px）—— 徽标比标题大。
                            改：模块名 text-emph（26px），徽标 text-meta（20px）。 */}
                        <div className="flex min-w-0 items-center gap-1.5 text-emph font-semibold text-hc-brand dark:text-white">
                          <span className="font-mono text-meta text-ink-muted">
                            {String(mod.index).padStart(2, '0')}
                          </span>
                          <span className="truncate">{mod.name}</span>
                        </div>
                        <span
                          className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-meta font-semibold ${badgeColor}`}
                        >
                          {mod.tierLabel}
                        </span>
                      </div>

                      <p className="text-body leading-relaxed text-hc-ink-soft dark:text-slate-300">
                        <strong className="text-hc-brand dark:text-sky-300">
                          {watchConnected || hasMedicalHistory ? '多源能力：' : '车端视觉：'}
                        </strong>
                        {watchConnected || hasMedicalHistory
                          ? mod.watchFusionCapability
                          : mod.carVisionCapability}
                      </p>
                    </div>

                    <div className="mt-2.5 space-y-1 border-t border-slate-200/60 pt-2 dark:border-hc-d-line">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-ink-muted">
                          依赖：{mod.requiredSources.join(' / ')}
                        </span>
                        {activeNow ? (
                          <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="h-3 w-3" />
                            当前激活
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-0.5 font-medium text-amber-600 dark:text-amber-400">
                            <Sparkles className="h-3 w-3" />
                            待补充数据源
                          </span>
                        )}
                      </div>
                      <div className="flex items-start gap-1 text-xs text-ink-muted">
                        <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0 text-amber-500" />
                        <span>{mod.honestBoundary}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
