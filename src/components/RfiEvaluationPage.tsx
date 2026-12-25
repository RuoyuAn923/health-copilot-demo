import { useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  ClipboardCheck,
  ClipboardCopy,
  Cpu,
  Layers,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Watch,
  Zap,
} from 'lucide-react';
import { computeDualTrackScore } from '../engine/consistencyScorer';
import { RFI_11_HEALTH_MODULES, RFI_DEVICE_ECOSYSTEM } from '../data/rfiMatrix';
import { ResponsiveTable } from '../design/components/ResponsiveTable';
import type { RfiComboKey } from './RfiConsistencySwitcher';
import type {
  LLMConfig,
  ModelTier,
  SignalQualityReport,
  ThemeMode,
  UserProfile,
  ViewportMode,
} from '../types/health';

interface RfiEvaluationPageProps {
  user: UserProfile;
  signalReport: SignalQualityReport;
  watchAvailable: boolean;
  watchConnected: boolean;
  hasMedicalHistory: boolean;
  modelTier: ModelTier;
  llmConfig: LLMConfig;
  rfiAiReview: string | null;
  isReviewGenerating: boolean;
  onGenerateRfiReview: () => void;
  onSelectRfiCombo: (combo: RfiComboKey) => void;
  onTriggerExtremeHrDemo: () => void;
  onOpenLlmSettings: () => void;
  viewport: ViewportMode;
  theme: ThemeMode;
}

export function RfiEvaluationPage({
  user,
  signalReport,
  watchAvailable,
  watchConnected,
  hasMedicalHistory,
  modelTier,
  llmConfig,
  rfiAiReview,
  isReviewGenerating,
  onGenerateRfiReview,
  onSelectRfiCombo,
  onTriggerExtremeHrDemo,
  onOpenLlmSettings,
  viewport,
  theme,
}: RfiEvaluationPageProps) {
  const isDark = theme === 'dark';
  const isMobile = viewport === 'mobile_portrait';
  const [moduleView, setModuleView] = useState<'vision_only' | 'vision_plus_wearable'>(
    'vision_plus_wearable',
  );
  const [copiedSummary, setCopiedSummary] = useState(false);

  const cardSurface = isDark
    ? 'border-hc-d-line bg-hc-d-card text-slate-100'
    : 'border-hc-line bg-white text-hc-ink dark:text-hc-d-ink shadow-card';

  // 实时演算 RFI B46 同一用户的 4 种输入组合一致性结果
  const fourComboRows = useMemo(() => {
    const userWithHistory: UserProfile =
      user.medicalHistory.length > 0
        ? user
        : {
            ...user,
            medicalHistory: ['原发性高血压', '轻度脂肪肝'],
            medications: ['氨氯地平（规律服用降压药）'],
          };

    const combos: {
      key: RfiComboKey;
      label: string;
      watch: boolean;
      medical: boolean;
      disabled?: boolean;
    }[] = [
      { key: 'car_only', label: '① 纯车端 OMS', watch: false, medical: false },
      {
        key: 'car_watch',
        label: '② 车端 + 穿戴',
        watch: true,
        medical: false,
        disabled: !watchAvailable,
      },
      { key: 'car_medical', label: '③ 车端 + 体检', watch: false, medical: true },
      {
        key: 'car_watch_medical',
        label: '④ 车端 + 穿戴 + 体检',
        watch: true,
        medical: true,
        disabled: !watchAvailable,
      },
    ];

    return combos.map((c) => {
      const result = computeDualTrackScore({
        user: c.medical ? userWithHistory : { ...user, medicalHistory: [], medications: [] },
        signalReport,
        watchConnected: c.watch && watchAvailable,
        watchOfflineDays: 0,
        hasMedicalHistory: c.medical,
      });
      return { ...c, result };
    });
  }, [user, signalReport, watchAvailable]);

  const currentComboKey: RfiComboKey =
    watchConnected && hasMedicalHistory
      ? 'car_watch_medical'
      : watchConnected
        ? 'car_watch'
        : hasMedicalHistory
          ? 'car_medical'
          : 'car_only';

  // ResponsiveTable 的行数据走 Record<string, unknown>，用这几个取回原始对象。
  const rfiKeyOf = (row: Record<string, unknown>): RfiComboKey =>
    (row as { __key: RfiComboKey }).__key;
  const rfiOf = (row: Record<string, unknown>) =>
    (row as { __row: (typeof fourComboRows)[number] }).__row;
  const rfiResultOf = (row: Record<string, unknown>) => rfiOf(row).result;
  const rfiDisabledOf = (row: Record<string, unknown>): boolean => rfiOf(row).disabled === true;

  const handleCopyRfiSnapshot = () => {
    const lines = [
      `【HealthCopilot · 小鹏健康管家 RFI 专项评测摘要】`,
      `对标文件：XP健康管家方案RFI.xlsx | 目标量产：2028-09-30`,
      `当前受试档案：${user.name}（${user.faceId}，建档 ${user.baselineDays} 天，基线 ${user.baselineHR} bpm）`,
      `B46 同人四组合一致性实测：`,
      ...fourComboRows.map(
        (r) =>
          `- ${r.label}：骨架分 ${r.result.baseSkeletonScore ?? '建档期'} | 修正 ${r.result.effectiveWatchDelta >= 0 ? '+' : ''}${r.result.effectiveWatchDelta} | 终评 ${r.result.finalScore ?? '建档期'} | 覆盖 ${r.result.coverageText} | 高风险透传 ${r.result.highRiskBypassAlerts.length} 条`,
      ),
      `B48 实时异常识别：有效覆盖率 ${signalReport.hrCoveragePct}%，冷启动过滤 <=30s，SOC 极端心率 12ms 零大模型延迟预警`,
      `B49 模型部署：100% 端侧本地离线，支持 3B/7B/<=10B (XCCP2.0 INT4) 与国产大模型 OpenAI 兼容网关`,
    ].join('\n');
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(lines).catch(() => {});
    }
    setCopiedSummary(true);
    window.setTimeout(() => setCopiedSummary(false), 2600);
  };

  return (
    <div className="space-y-4">
      {/* 顶部专业评测总览横幅 */}
      <section
        className={`rounded-card border p-4 ${
          isDark
            ? 'border-hc-d-line bg-gradient-to-r from-hc-d-card via-hc-d-line to-hc-d-line text-slate-100'
            : 'border-hc-brand/20 bg-gradient-to-r from-white via-hc-sunken to-[#F0FAF8] text-hc-ink dark:text-hc-d-ink shadow-sm'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-btn bg-hc-brand px-2.5 py-0.5 text-xs font-bold text-white">
                <ClipboardCheck className="h-3 w-3" />
                小鹏健康管家 RFI 专业评测版
              </span>
              <span className="rounded-full bg-hc-brand/15 px-2.5 py-0.5 font-mono text-tag font-semibold text-hc-brand-ink">
                目标量产：2028-09-30
              </span>
              <span className="rounded-full bg-indigo-500/10 px-2.5 py-0.5 text-tag font-semibold text-indigo-600 dark:text-indigo-300">
                当前引擎：
                {llmConfig.mode === 'api'
                  ? `国产 API · ${llmConfig.modelName}`
                  : `内置智能体 (${modelTier === '10B_STANDARD' ? '基础 7B' : '选装 30B'})`}
              </span>
            </div>
            <h2 className="text-base font-bold text-hc-brand dark:text-white">
              逐项对标《XP健康管家方案RFI.xlsx》实测能力看板
            </h2>
            <p className="text-xs text-ink-soft dark:text-ink-muted">
              面向主机厂技术与产品评审：覆盖多源设备接入（E10–E18）、11
              大健康模块边界（E20–E45）、四组合一致性（B46）、多轮问诊（B47）与实时异常识别（B48–B51）
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenLlmSettings}
              className="inline-flex items-center gap-1.5 rounded-btn border border-hc-brand-ink bg-hc-brand/10 px-3 py-1.5 text-xs font-semibold text-hc-brand-ink transition hover:bg-hc-brand/20"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>切换国产大模型 API</span>
            </button>
            <button
              type="button"
              onClick={handleCopyRfiSnapshot}
              className="inline-flex items-center gap-1.5 rounded-btn bg-hc-brand px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-hc-brand-hover"
            >
              {copiedSummary ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>已复制评测摘要</span>
                </>
              ) : (
                <>
                  <ClipboardCopy className="h-3.5 w-3.5" />
                  <span>复制 RFI 实测摘要</span>
                </>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* 一、RFI B46 核心考点：同一用户四组合一致性并排实测表 + 大模型交叉审查 */}
      <section className={`rounded-card border p-4 ${cardSurface}`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-hc-brand-ink" />
              <h3 className="text-title font-bold text-hc-brand dark:text-white">
                一、健康报告一致性实测台（RFI B46 · 同一用户：{user.name}）
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-ink-soft dark:text-ink-muted">
              对同一用户并排运行四种输入组合，验证车端骨架分 S_base 恒定、受控残差 ±10
              分平滑及高风险显式透传
            </p>
          </div>

          <button
            type="button"
            disabled={isReviewGenerating}
            onClick={onGenerateRfiReview}
            className="inline-flex items-center gap-1.5 rounded-btn bg-hc-brand px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-hc-brand-ink disabled:opacity-50"
          >
            {isReviewGenerating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            <span>{isReviewGenerating ? '大模型交叉评估中...' : '用当前大模型生成一致性评估'}</span>
          </button>
        </div>

        {/* 7 列宽表格（min-w-[620px]）在手机上必然横向溢出。
            改用 ResponsiveTable：窄容器变卡片列表，宽容器仍是表格。 */}
        <ResponsiveTable
          columns={[
            {
              key: 'label',
              label: '输入组合',
              cardTitle: true,
              render: (v) => <span className="font-semibold text-ink">{String(v)}</span>,
            },
            {
              key: 'base',
              label: '车端骨架分 S_base',
              align: 'right',
              render: (_v, row) => {
                const r = rfiResultOf(row);
                return (
                  <span className="font-mono font-bold">
                    {r.baseSkeletonScore !== null ? `${r.baseSkeletonScore}.0` : '建档期屏蔽'}
                  </span>
                );
              },
            },
            {
              key: 'delta',
              label: '进阶残差修正',
              align: 'right',
              render: (_v, row) => {
                const r = rfiResultOf(row);
                return (
                  <span className="font-mono font-semibold text-hc-brand">
                    {r.isColdStartBuilding
                      ? '--'
                      : `${r.effectiveWatchDelta >= 0 ? '+' : ''}${r.effectiveWatchDelta.toFixed(1)}`}
                  </span>
                );
              },
            },
            {
              key: 'final',
              label: '综合健康分',
              align: 'right',
              render: (_v, row) => {
                const r = rfiResultOf(row);
                return (
                  <span className="font-mono text-body font-bold text-ink">
                    {r.finalScore !== null ? `${r.finalScore} 分` : '建档 1/7 天'}
                  </span>
                );
              },
            },
            {
              key: 'coverage',
              label: '覆盖模块',
              render: (_v, row) => (
                <span className="text-note text-ink-soft">{rfiResultOf(row).coverageText}</span>
              ),
            },
            {
              key: 'risk',
              label: '高风险透传',
              render: (_v, row) => {
                const r = rfiResultOf(row);
                return r.highRiskBypassAlerts.length > 0 ? (
                  <span className="rounded-full bg-hc-risk-tint px-2 py-0.5 font-semibold text-hc-risk">
                    触发 {r.highRiskBypassAlerts.length} 条透传
                  </span>
                ) : (
                  <span className="text-ink-muted">无高危告警</span>
                );
              },
            },
            {
              key: 'switch',
              label: '实时切换',
              align: 'right',
              render: (_v, row) => {
                const key = rfiKeyOf(row);
                const isActive = currentComboKey === key;
                return (
                  <button
                    type="button"
                    disabled={rfiDisabledOf(row)}
                    onClick={() => onSelectRfiCombo(key)}
                    className={`rounded-lg px-2.5 py-1 text-note font-semibold transition ${
                      rfiDisabledOf(row)
                        ? 'cursor-not-allowed bg-hc-sunken text-ink-muted'
                        : isActive
                          ? 'bg-hc-brand text-white'
                          : 'border border-hc-brand/30 text-hc-brand hover:bg-hc-brand hover:text-white'
                    }`}
                  >
                    {isActive ? '当前激活' : '切换实测'}
                  </button>
                );
              },
            },
          ]}
          rows={fourComboRows.map((row) => ({
            __key: row.key,
            __row: row,
          }))}
        />

        {/* 大模型生成的 RFI 一致性评估结论框 */}
        {rfiAiReview && (
          <div
            className={`mt-3 rounded-xl border p-3.5 text-xs leading-relaxed ${
              isDark
                ? 'border-hc-brand-ink/40 bg-hc-d-canvas/80 text-slate-200'
                : 'border-hc-brand-ink/30 bg-[#F4FBF9] text-hc-ink-soft dark:text-hc-d-ink-soft'
            }`}
          >
            <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-hc-brand-ink">
              <Sparkles className="h-3.5 w-3.5" />
              <span>
                大模型 RFI B46 一致性交叉评估结论（
                {llmConfig.mode === 'api' ? `国产 API · ${llmConfig.modelName}` : '内置智能体流式'}
                ）
              </span>
            </div>
            <div className="whitespace-pre-wrap">{rfiAiReview}</div>
          </div>
        )}
      </section>

      {/* 二、RFI E20–E45 11 大健康模块「仅视觉 vs 视觉+穿戴」双口径矩阵 */}
      <section className={`rounded-card border p-4 ${cardSurface}`}>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-title font-bold text-hc-brand dark:text-white">
              二、11 大健康模块能力与医学边界对照（RFI E20–E45）
            </h3>
            <p className="text-xs text-ink-soft dark:text-ink-muted">
              清晰区分车端视觉可测能力与光学传感物理边界，杜绝无检验依据的伪医学推断
            </p>
          </div>
          <div
            className={`flex items-center rounded-xl p-1 text-xs ${
              isDark ? 'bg-hc-d-canvas' : 'bg-hc-sunken'
            }`}
          >
            <button
              type="button"
              onClick={() => setModuleView('vision_only')}
              className={`rounded-lg px-3 py-1 font-medium transition ${
                moduleView === 'vision_only'
                  ? 'bg-hc-brand text-white shadow-sm'
                  : 'text-ink-soft hover:text-slate-800 dark:text-ink-muted'
              }`}
            >
              仅视觉数据 (E20–E32)
            </button>
            <button
              type="button"
              onClick={() => setModuleView('vision_plus_wearable')}
              className={`rounded-lg px-3 py-1 font-medium transition ${
                moduleView === 'vision_plus_wearable'
                  ? 'bg-hc-brand text-white shadow-sm'
                  : 'text-ink-soft hover:text-slate-800 dark:text-ink-muted'
              }`}
            >
              视觉 + 穿戴/体检 (E33–E45)
            </button>
          </div>
        </div>

        {/* ⚠️ 第五阶段：原来 `lg:grid-cols-3` 是**媒体查询** ——
           它评估浏览器窗口宽度（演示 1680px）而不是设备框宽度，
           于是 3 列挤进手机框。改用容器查询。 */}
        <div className="hc-grid-wrap">
          <div className="hc-grid-auto hc-cols-3 gap-2.5">
            {RFI_11_HEALTH_MODULES.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col justify-between rounded-xl border p-3 ${
                  isDark ? 'border-hc-d-line bg-hc-d-canvas/60' : 'border-hc-line bg-hc-sunken'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1.5">
                    {/* ⚠️ 第六阶段：标题原来**继承**父级的 text-xs（20px），
                        而状态徽标显式写 text-tag（22px）—— 徽标比标题还大，
                        视线先被徽标抓住，看不出重点。
                        改：标题 text-emph（26px），徽标 text-meta（20px）。 */}
                    <span className="text-emph font-semibold text-hc-brand dark:text-white">
                      {String(m.index).padStart(2, '0')} {m.name}
                    </span>
                    <span
                      className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-meta font-semibold ${
                        m.tier === 'car_oms'
                          ? 'bg-hc-brand/10 text-hc-brand dark:bg-sky-500/15 dark:text-sky-300'
                          : m.tier === 'watch_unlock'
                            ? 'bg-hc-brand/15 text-hc-brand-ink'
                            : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {m.tierLabel}
                    </span>
                  </div>
                  <p className="text-body leading-relaxed text-hc-ink-soft dark:text-slate-300">
                    {moduleView === 'vision_only' ? m.carVisionCapability : m.watchFusionCapability}
                  </p>
                </div>
                <div className="mt-2 flex items-start gap-1 border-t border-slate-200/60 pt-1.5 text-meta text-ink-muted dark:border-hc-d-line">
                  <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0 text-amber-500" />
                  <span>{m.honestBoundary}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 三、多源设备清单 + 实时异常识别与量产规格汇总（RFI E10–E18 / B48–B51） */}
      <div className={`grid gap-4 ${isMobile ? 'grid-cols-1' : 'grid-cols-2'}`}>
        <section className={`rounded-card border p-4 ${cardSurface}`}>
          <div className="mb-2.5 flex items-center gap-2">
            <Watch className="h-4 w-4 text-hc-brand-ink" />
            <h3 className="text-title font-bold text-hc-brand dark:text-white">
              三、多源设备接入能力（RFI E10–E18）
            </h3>
          </div>
          <div className="space-y-1.5">
            {RFI_DEVICE_ECOSYSTEM.map((d) => (
              <div
                key={d.id}
                className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 ${
                  isDark ? 'bg-hc-d-canvas/60' : 'bg-hc-canvas'
                }`}
              >
                <div className="min-w-0">
                  {/* ⚠️ 第六阶段：设备名继承 text-xs（20px），
                      通道说明显式 text-note（22px）—— 说明比名字大；
                      状态药丸也是 text-tag（22px）。
                      改：设备名 text-emph（26px），说明/药丸 text-meta（20px）。 */}
                  <div className="text-emph font-semibold text-hc-brand dark:text-white">
                    {d.name}
                  </div>
                  {/* 接入方式是关键信息（厂商 App / 协议 / 授权方式），
                      截断等于没写。允许换行。 */}
                  <div className="hc-reason text-meta leading-snug text-ink-muted">
                    {d.protocol}
                  </div>
                </div>
                <span
                  className={`shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-meta font-semibold ${
                    d.status === 'connected_demo'
                      ? 'bg-hc-brand text-white'
                      : 'bg-hc-brand/10 text-hc-brand dark:bg-sky-500/15 dark:text-sky-300'
                  }`}
                >
                  {d.statusLabel}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className={`flex flex-col justify-between rounded-card border p-4 ${cardSurface}`}>
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Cpu className="h-4 w-4 text-hc-brand-ink" />
              {/* ⚠️ 第六阶段：屏级标题 text-sm（24px）与里面的卡片标题 26px
                  差不多大 —— 分不清哪层更大。改：屏级标题 text-title（32px）。 */}
              <h3 className="text-title font-bold text-hc-brand dark:text-white">
                四、实时异常识别与量产工程规格（B48–B51）
              </h3>
            </div>

            <div className="space-y-2">
              {/* ⚠️ 第六阶段：原来 3 个文本全是 text-xs（20px）——
                  标题「B48 实时异常识别与 SOC 快路径」、「12ms 零模型延迟」、
                  演练按钮完全一样大。改：标题 26px，其余 20px。 */}
              <div className={`rounded-xl p-3 ${isDark ? 'bg-hc-d-canvas/70' : 'bg-hc-canvas'}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-emph font-semibold text-hc-brand dark:text-sky-300">
                    <Activity className="h-3.5 w-3.5 text-hc-brand-ink" />
                    B48 实时异常识别与 SOC 快路径
                  </span>
                  <span className="shrink-0 font-mono text-meta text-hc-brand-ink">
                    12ms 零模型延迟
                  </span>
                </div>
                <p className="mt-1 text-body leading-relaxed text-hc-ink-soft dark:text-slate-300">
                  当前实测覆盖率 {signalReport.hrCoveragePct}%，冷启动过滤
                  ≤30s；极端心率持续异常绕过大模型毫秒级触发预警与座舱联动。
                </p>
                <button
                  type="button"
                  onClick={onTriggerExtremeHrDemo}
                  className="mt-2 inline-flex items-center gap-1 rounded-btn bg-red-600 px-2.5 py-1 text-meta font-semibold text-white hover:bg-red-700"
                >
                  <Zap className="h-3 w-3" />
                  <span>立即演练 SOC 极端心率预警弹窗</span>
                </button>
              </div>

              <div className={`rounded-xl p-3 ${isDark ? 'bg-hc-d-canvas/70' : 'bg-hc-canvas'}`}>
                <div className="flex items-center gap-1.5 text-emph font-semibold text-hc-brand dark:text-sky-300">
                  <ShieldCheck className="h-3.5 w-3.5 text-hc-brand-ink" />
                  B49–B51 模型量化、端侧部署与量产节点
                </div>
                <ul className="mt-1.5 space-y-1 text-meta text-hc-ink-soft dark:text-slate-300">
                  <li>
                    • 车端部署口径：基础部署最大 7B（INT4 ~4.8GB）、选装包最大
                    30B；显存与吞吐为对标仿真值，待实车实测
                  </li>
                  <li>• 安全闭环：六类医疗安全门控 + F2 逻辑自查 + FACE ID 本地 UFS 隔离</li>
                  <li>• 量产匹配：2027 Q2 实车移植 → 2027 Q4 合规冻结 → 2028-09-30 准时量产</li>
                </ul>
              </div>
            </div>
          </div>

          <p className="mt-3 border-t border-slate-200/70 pt-2 text-xs text-ink-muted dark:border-hc-d-line">
            已同步生成可编辑 Excel
            评估表《XP健康管家方案RFI_供应商评估初稿.xlsx》供韩老师与商务团队复核
          </p>
        </section>
      </div>
    </div>
  );
}
