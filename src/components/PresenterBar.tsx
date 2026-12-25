import { useState } from 'react';
import {
  ChevronUp,
  ChevronDown,
  Eye,
  Monitor,
  Smartphone,
  Sun,
  Moon,
  SlidersHorizontal,
  Sparkles,
  ShieldCheck,
  Car,
  AlertOctagon,
  Gauge,
  Users,
  MessageSquareHeart,
  FileHeart,
  FileText,
  ClipboardCheck,
  Settings2,
  Watch,
} from 'lucide-react';
import { DemoNote, DemoOnly, useReviewMode } from '../design/ReviewMode';
import { RfiDeviceMatrix } from './RfiDeviceMatrix';
import { SCENARIO_LIST } from '../data/scenarios';
import { PERSPECTIVES, perspectiveLabel } from '../data/subjects';
import type {
  DrivingMode,
  FontScaleLevel,
  LLMConfig,
  ModelTier,
  ScenarioId,
  ThemeMode,
  TripStage,
  ViewportMode,
} from '../types/health';

interface PresenterBarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  subjectCode: string;
  onChangeSubject: (code: string) => void;
  scenarioId: ScenarioId;
  onSelectScenario: (id: ScenarioId) => void;
  drivingMode: DrivingMode;
  onChangeDrivingMode: (mode: DrivingMode) => void;
  stage: TripStage;
  onChangeStage: (stage: TripStage) => void;
  fontScale: FontScaleLevel;
  onChangeFontScale: (level: FontScaleLevel) => void;
  viewport: ViewportMode;
  onChangeViewport: (v: ViewportMode) => void;
  modelTier: ModelTier;
  theme: ThemeMode;
  onToggleTheme: () => void;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  llmConfig: LLMConfig;
  onOpenLlmSettings: () => void;
  /** 跳到行程报告 / RFI 专项评测（评审工具，不进车机主导航）。 */
  onNavigateTab: (tab: 'health_report' | 'trip_report' | 'rfi_eval') => void;
  /** 问答案例：选中后跳到问小P 并填入输入框。 */
  onPickPresetQuestion: (question: string) => void;
  /** 精选案例列表（来自当前剧本）。 */
  presetQuestions: { id: string; label: string; question: string }[];
  /** 座舱温度（从车内顶栏移到「显示设置」下拉，可调）。 */
  cabinTempC: number;
  onChangeCabinTemp: (c: number) => void;
}

const DRIVING_MODE_OPTIONS: {
  id: DrivingMode;
  label: string;
  icon: typeof Car;
  activeClass: string;
}[] = [
  {
    id: 'normal_cruise',
    label: '巡航',
    icon: Car,
    activeClass: 'bg-hc-brand text-white shadow-sm',
  },
  {
    id: 'high_load',
    label: '高负荷',
    icon: Gauge,
    activeClass: 'bg-amber-600 text-white shadow-sm',
  },
  {
    id: 'extreme_hr',
    label: '极端预警',
    icon: AlertOctagon,
    activeClass: 'bg-red-600 text-white shadow-sm',
  },
];

const STAGE_OPTIONS: { id: TripStage; label: string; activeClass: string }[] = [
  { id: 'pre_trip', label: '上车前', activeClass: 'bg-hc-brand text-white shadow-sm' },
  { id: 'driving', label: '行驶中', activeClass: 'bg-amber-600 text-white shadow-sm' },
  {
    id: 'post_trip',
    label: '行程后',
    activeClass: 'bg-hc-brand text-white shadow-sm',
  },
  { id: 'off_duty', label: '非行驶', activeClass: 'bg-hc-brand text-white shadow-sm' },
];

const FONT_SCALE_OPTIONS: { id: FontScaleLevel; label: string }[] = [
  { id: 'std', label: '标准' },
  { id: 'large', label: '大' },
  { id: 'xlarge', label: '特大' },
];

export function PresenterBar({
  collapsed,
  onToggleCollapse,
  subjectCode,
  onChangeSubject,
  scenarioId,
  onSelectScenario,
  drivingMode,
  onChangeDrivingMode,
  stage,
  onChangeStage,
  fontScale,
  onChangeFontScale,
  viewport,
  onChangeViewport,
  modelTier,
  theme,
  onToggleTheme,
  inspectorOpen,
  onToggleInspector,
  llmConfig,
  onOpenLlmSettings,
  onNavigateTab,
  onPickPresetQuestion,
  presetQuestions,
  cabinTempC,
  onChangeCabinTemp,
}: PresenterBarProps) {
  const isDark = theme === 'dark';
  // 评审模式：控制产品/演示文字的显隐。真实模式（默认）隐藏。
  const { review, toggle: toggleReview } = useReviewMode();
  // 车端演示控制默认收起：主行只保留「视角切换」，剧本与工况不占首屏
  const [demoOpen, setDemoOpen] = useState(false);
  // 窄屏（手机）下工具栏折叠：实测 390px 视口下整条工具栏会溢出到 483px，
  // 且按钮文字被挤成竖排。窄屏只留「更多」按钮，其余收进抽屉。
  const [moreOpen, setMoreOpen] = useState(false);
  // 问答案例下拉
  const [presetOpen, setPresetOpen] = useState(false);
  // 显示设置下拉（字号 / 视口 / 日夜）
  const [displayOpen, setDisplayOpen] = useState(false);
  // RFI 多源设备矩阵下拉（2026-12-22 从趋势页挪到外侧产品栏）
  const [deviceMatrixOpen, setDeviceMatrixOpen] = useState(false);
  const narrow = viewport === 'mobile_portrait';
  // 单独取一份，避开 TS 对 viewport 的窄化（narrow 分支里 viewport 已被判定为 mobile_portrait）。
  const currentViewport = viewport;

  const activeSubject = PERSPECTIVES.find((s) => s.code === subjectCode) ?? PERSPECTIVES[0];
  const subjectTip = (s: (typeof PERSPECTIVES)[number]): string =>
    s.periodStart ? `${s.periodStart} ~ ${s.periodEnd} · ${s.formatLabel}` : s.formatLabel;

  // 收起后仅留右上角极简悬浮胶囊，方便纯净投屏与截图
  if (collapsed) {
    return (
      <div className="fixed right-4 top-3 z-40">
        <button
          type="button"
          onClick={onToggleCollapse}
          className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-medium shadow-lg backdrop-blur-md transition ${
            isDark
              ? 'border-hc-d-line bg-hc-d-card/95 text-slate-100 hover:bg-hc-d-line'
              : 'border-hc-line bg-white/95 text-hc-ink-soft dark:text-hc-d-ink-soft hover:bg-slate-50'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5 text-hc-brand-ink" />
          <span className="font-semibold text-hc-brand dark:text-sky-300">展开演示栏</span>
          <span className="text-ink-muted">·</span>
          <span className="text-xs">{activeSubject.label}</span>
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  }

  return (
    <header
      className={`hc-outer-toolbar hc-safe-top sticky top-0 z-30 border-b backdrop-blur-md transition-colors ${
        isDark
          ? 'border-hc-d-line bg-hc-d-canvas/95 text-slate-100'
          : 'border-hc-line bg-white/95 text-slate-800'
      }`}
    >
      {/* 极简单行顶栏：主控只有「受试者视角」，视觉清爽克制。
          窄屏（手机视口）下：品牌区只留 Logo，视角切换折成下拉，
          右侧工具收进「更多」抽屉 —— 否则 390px 宽会溢出到 483px，
          按钮文字还会被挤成竖排。

          ⚠️ 宽屏**不换行**：原来是 justify-between + flex-wrap，
          三组内容各自换行，实测 1680px 宽的工具栏被撑成 3 行 114px 高。
          改成 nowrap + 中间组 min-w-0 可收缩。 */}
      <div className="mx-auto flex max-w-[1680px] flex-nowrap items-center justify-between gap-2 px-4 py-2">
        {/* 左侧品牌与双 Logo。
            shrink-0：品牌名不能被挤没（实测 h1 只剩 61px，197px 的文字被 truncate）。
            空间真不够时靠副标题的 xl:block 隐藏来让位。 */}
        <div className="flex shrink-0 items-center gap-2.5">
          <div className="flex shrink-0 items-center gap-2 rounded-btn bg-white/95 px-2.5 py-1 shadow-sm ring-1 ring-slate-200/80 dark:ring-slate-700/60">
            <img
              src="./Logo-1.png"
              alt="中国科学院杭州医学研究所"
              className="h-5 w-auto max-w-[100px] object-contain"
            />
            <span className="h-3.5 w-px bg-slate-200" />
            <img
              src="./Logo-2.png"
              alt="人工智能与智慧医疗中心"
              className="h-4 w-auto max-w-[105px] object-contain"
            />
          </div>
          <div className="hidden min-w-0 max-w-[11rem] md:block">
            {/* ⚠️ 第六阶段：品牌名原来 text-sm（13px）= 副标题 text-note（13px），
                全栏 19 个文本一个字号。改：品牌名 text-title（16px），
                副标题 text-meta（11px）—— 品牌与说明拉开 45%。

                ⚠️ max-w-[11rem]：品牌名放大后整块变宽（实测 184px，
                由 11px 的副标题「中国科学院杭州医学研究所 × 小鹏汽车」撑出来的），
                在 1280px 窗口下把「收起演示顶栏」挤出可视区 3px。
                限宽 + truncate —— 品牌名本来就比副标题重要，
                宁可截副标题也不能挤掉功能入口。 */}
            <h1
              className={`truncate text-title font-bold tracking-tight ${
                isDark ? 'text-white' : 'text-hc-brand'
              }`}
            >
              健康管家 · HealthCopilot
            </h1>
            {/* 副标题空间不够时先隐 —— 品牌名比副标题重要 */}
            <p className="hc-bar-brand-sub hidden truncate text-meta text-ink-muted xl:block">
              中国科学院杭州医学研究所 × 小鹏汽车
            </p>
          </div>
        </div>

        {/* 中央：四人视角切换 + 车端演示控制开关。
            ⚠️ 这两个是**功能入口**，不是产品文字 —— 必须永远可见。
            评审模式只管「文字标注」的显隐（DemoNote），不管功能。
            空间不够时优先压缩品牌区（它有 truncate），这里保持完整。 */}
        <div className="flex shrink-0 flex-nowrap items-center gap-2">
          {/* 数据源：7 位受试者 + 主驾一律用下拉框。
              原来宽屏铺一排按钮 —— 7 个名字把顶栏撑得很挤（实测挤到只剩
              「收起演示顶栏」半截），也不好一眼看清当前是谁。
              下拉里每项带姓名与数据周期，切换后就地生效，窄屏也是同一个控件。 */}
          <label
            className={`hc-bar-perspective flex shrink-0 items-center gap-1.5 rounded-xl px-2 py-1 ${
              isDark ? 'bg-hc-d-card' : 'bg-hc-sunken'
            }`}
            title="切换数据源：7 位受试者本人档案，或车端能力演示"
          >
            <span className="flex items-center gap-1 whitespace-nowrap text-meta font-medium text-ink-muted">
              <Users className="h-3.5 w-3.5" />
              数据源
            </span>
            <select
              value={subjectCode}
              onChange={(e) => onChangeSubject(e.target.value as typeof subjectCode)}
              aria-label="切换数据源"
              className={`hc-bar-perspective-select min-w-0 max-w-[11rem] rounded-lg border px-2 py-1 text-sm font-medium ${
                isDark
                  ? 'border-hc-d-line bg-hc-d-card text-slate-200'
                  : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft'
              }`}
            >
              {PERSPECTIVES.map((s) => (
                <option key={s.code} value={s.code} title={subjectTip(s)}>
                  {perspectiveLabel(s, review)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => setDemoOpen((v) => !v)}
            title="车端能力演示：剧本 S1–S4、行车工况与行程阶段（演示数据，非当前视角实测）"
            className={`hc-bar-compact-icon flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-tag font-medium transition ${
              demoOpen
                ? 'border-hc-brand bg-hc-brand/10 text-hc-brand dark:text-sky-300'
                : isDark
                  ? 'border-hc-d-line bg-hc-d-card text-slate-300 hover:border-slate-600'
                  : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft hover:text-hc-brand'
            }`}
          >
            <Car className="h-3 w-3" />
            <span className="hidden sm:inline">
              车端
              <DemoNote as="span">演示</DemoNote>
            </span>
            {demoOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
          {/* 问答案例：车机内页不再展示案例列表，这里下拉选中即提问。
              窄屏用原生 select，宽屏用自定义下拉（带预览文案）。 */}
          {narrow ? (
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) onPickPresetQuestion(e.target.value);
              }}
              aria-label="问答案例"
              className={`min-w-0 max-w-[8rem] rounded-lg border px-2 py-1.5 text-sm font-medium ${
                isDark
                  ? 'border-hc-d-line bg-hc-d-card text-slate-200'
                  : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft'
              }`}
            >
              <option value="">问答案例…</option>
              {presetQuestions.map((q) => (
                <option key={q.id} value={q.question}>
                  {q.label}
                </option>
              ))}
            </select>
          ) : (
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setPresetOpen((v) => !v)}
                title="问答案例：选中后自动提问"
                aria-expanded={presetOpen}
                className={`hc-bar-compact-icon flex items-center gap-1 rounded-lg border px-2 py-1 text-tag font-medium transition ${
                  presetOpen
                    ? 'border-hc-brand bg-hc-brand/10 text-hc-brand dark:text-sky-300'
                    : isDark
                      ? 'border-hc-d-line bg-hc-d-card text-slate-300 hover:border-slate-600'
                      : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft hover:text-hc-brand'
                }`}
              >
                <MessageSquareHeart className="h-3 w-3" />
                <span>问答案例</span>
                {presetOpen ? (
                  <ChevronUp className="h-3 w-3" />
                ) : (
                  <ChevronDown className="h-3 w-3" />
                )}
              </button>
              {presetOpen && (
                <div
                  className={`hc-focus absolute right-0 top-[calc(100%+6px)] z-40 w-[22rem] rounded-xl border p-1 shadow-lg ${
                    isDark ? 'border-hc-d-line bg-hc-d-card' : 'border-hc-line bg-white'
                  }`}
                >
                  {presetQuestions.map((q) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => {
                        onPickPresetQuestion(q.question);
                        setPresetOpen(false);
                      }}
                      className={`block w-full rounded-lg px-2.5 py-2 text-left transition hover:bg-hc-sunken ${
                        isDark ? 'text-slate-200' : 'text-slate-800'
                      }`}
                    >
                      <div className="text-sm font-semibold">{q.label}</div>
                      <div
                        className={`mt-0.5 text-note ${isDark ? 'text-hc-ink-mute' : 'text-hc-ink-mute dark:text-hc-d-ink-mute'}`}
                      >
                        {q.question}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {/* 评审工具入口：健康报告 / 行程报告 / RFI 专项评测。
              它们是跨页跳转入口或面向内部评审的工具，不该占车机主导航
              （主导航保持 4–5 项），但必须随时够得着 —— 所以放外侧产品栏。

              ⚠️ 「查看健康报告」原来在 CarDemoBanner 里（评审模式可见）。
              它是**功能入口**，不该跟着产品说明文字一起消失；
              但也不能留在车机屏里 —— 块级常驻会把手机端问小P 的
              520px 对话区顶出视口（实测回归）。所以挪到这里。 */}
          <button
            type="button"
            onClick={() => onNavigateTab('health_report')}
            title="查看健康报告"
            className={`hc-bar-compact-icon flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-tag font-medium transition ${
              isDark
                ? 'border-hc-d-line bg-hc-d-card text-slate-300 hover:border-slate-600'
                : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft hover:text-hc-brand'
            }`}
          >
            <FileText className="h-3 w-3" />
            <span className="hc-bar-label-optional hidden xl:inline">健康报告</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('trip_report')}
            title="行程报告：车端 rPPG 单次行程分析"
            className={`hc-bar-compact-icon flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-tag font-medium transition ${
              isDark
                ? 'border-hc-d-line bg-hc-d-card text-slate-300 hover:border-slate-600'
                : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft hover:text-hc-brand'
            }`}
          >
            <FileHeart className="h-3 w-3" />
            <span className="hc-bar-label-optional hidden xl:inline">行程报告</span>
          </button>{' '}
          <button
            type="button"
            onClick={() => onNavigateTab('rfi_eval')}
            title="RFI 专项评测：面向主机厂的对标工具"
            className={`hc-bar-compact-icon flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-tag font-medium transition ${
              isDark
                ? 'border-hc-d-line bg-hc-d-card text-slate-300 hover:border-slate-600'
                : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft hover:text-hc-brand'
            }`}
          >
            <ClipboardCheck className="h-3 w-3" />
            <span className="hc-bar-label-optional hidden xl:inline">
              RFI
              <DemoNote as="span"> 专项评测</DemoNote>
            </span>
          </button>
          {/* RFI 多源设备矩阵（8 大类设备接入状态）。
              原在趋势与多源页底部 —— 是 RFI 答复材料，不该占车机内屏版面，
              按「不要删功能、可以挪到外侧产品栏」的要求挪到这里。 */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setDeviceMatrixOpen((v) => !v)}
              aria-expanded={deviceMatrixOpen}
              title="RFI 多源生态 · 8 大类穿戴与家用体检设备接入矩阵"
              className={`hc-bar-compact-icon flex items-center gap-1 rounded-lg border px-2 py-1 text-tag font-medium transition ${
                deviceMatrixOpen
                  ? 'border-hc-brand bg-hc-brand/10 text-hc-brand dark:text-sky-300'
                  : isDark
                    ? 'border-hc-d-line bg-hc-d-card text-slate-300 hover:border-slate-600'
                    : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft hover:text-hc-brand'
              }`}
            >
              <Watch className="h-3 w-3" />
              <span className="hc-bar-label-optional hidden xl:inline">设备矩阵</span>
              {deviceMatrixOpen ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>
            {deviceMatrixOpen && (
              <div
                className={`absolute right-0 top-[calc(100%+6px)] z-40 w-[min(58rem,92vw)] rounded-xl border p-3 shadow-lg ${
                  isDark ? 'border-hc-d-line bg-hc-d-card' : 'border-hc-line bg-white'
                }`}
              >
                <RfiDeviceMatrix
                  theme={theme}
                  expanded
                  onToggle={() => setDeviceMatrixOpen(false)}
                  compact
                />
              </div>
            )}
          </div>
        </div>

        {/* 右侧：显示设置（字号 / 视口 / 日夜）+ 模型档位 + 工程透视 + 评审开关。
            ⚠️ 字号/视口/日夜合成一个「显示设置」下拉 ——
            三组平铺要 280px，加上品牌区(561)与中间组(936)共 1940px，
            在 1680px 的窗口里会把右端裁掉（实测「特大」只显示一半）。
            合成下拉后第一行总宽 ~1620px，一行放得下。 */}
        <div className="ml-auto flex shrink-0 items-center gap-1.5">
          {/* 窄屏：只留「更多」按钮，其余收进抽屉 */}
          {narrow && (
            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
              aria-label="更多设置"
              title="更多设置"
              data-hc-icon
              className={`rounded-lg border p-2 transition ${
                isDark
                  ? 'border-hc-d-line bg-hc-d-card text-slate-300'
                  : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft'
              }`}
            >
              {moreOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
          )}

          {/* 显示设置：字号档位 + 视口 + 日夜 */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setDisplayOpen((v) => !v)}
              aria-expanded={displayOpen}
              title="显示设置：字号档位 / 视口 / 日夜"
              className={`hc-bar-compact-icon flex items-center gap-1 rounded-lg border px-2 py-1 text-tag font-medium transition ${
                displayOpen
                  ? 'border-hc-brand bg-hc-brand/10 text-hc-brand dark:text-sky-300'
                  : isDark
                    ? 'border-hc-d-line bg-hc-d-card text-slate-300 hover:border-slate-600'
                    : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft hover:text-hc-brand'
              }`}
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>显示</span>
              {displayOpen ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </button>
            {displayOpen && (
              <div
                className={`absolute right-0 top-[calc(100%+6px)] z-40 w-[15rem] space-y-3 rounded-xl border p-3 shadow-lg ${
                  isDark ? 'border-hc-d-line bg-hc-d-card' : 'border-hc-line bg-white'
                }`}
              >
                {/* 字号档位 */}
                <div>
                  <div className="mb-1 text-note font-semibold text-ink-muted">字号档位</div>
                  <div className="flex items-center rounded-btn border p-0.5">
                    {FONT_SCALE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onChangeFontScale(opt.id)}
                        className={`flex-1 rounded-btn px-2 py-1 text-note font-medium transition ${
                          fontScale === opt.id
                            ? 'bg-white text-hc-brand shadow-sm dark:bg-slate-700 dark:text-white'
                            : 'text-ink-muted hover:text-slate-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 视口 */}
                <div>
                  <div className="mb-1 text-note font-semibold text-ink-muted">视口</div>
                  <div className="flex items-center rounded-btn border p-0.5">
                    <button
                      type="button"
                      onClick={() => onChangeViewport('car_landscape')}
                      title="车机 16:9 横屏"
                      className={`flex flex-1 items-center gap-1 rounded-btn px-2 py-1 text-note font-medium transition ${
                        viewport === 'car_landscape'
                          ? 'bg-white text-hc-brand shadow-sm dark:bg-slate-700 dark:text-white'
                          : 'text-ink-muted hover:text-slate-800'
                      }`}
                    >
                      <Monitor className="h-3.5 w-3.5" />
                      车机
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeViewport('mobile_portrait')}
                      title="手机竖屏"
                      className={`flex flex-1 items-center gap-1 rounded-btn px-2 py-1 text-note font-medium transition ${
                        viewport === 'mobile_portrait'
                          ? 'bg-white text-hc-brand shadow-sm dark:bg-slate-700 dark:text-white'
                          : 'text-ink-muted hover:text-slate-800'
                      }`}
                    >
                      <Smartphone className="h-3.5 w-3.5" />
                      手机
                    </button>
                  </div>
                </div>

                {/* 日夜 */}
                <div>
                  <div className="mb-1 text-note font-semibold text-ink-muted">座舱模式</div>
                  <button
                    type="button"
                    onClick={onToggleTheme}
                    className={`flex w-full items-center gap-1.5 rounded-lg border px-2 py-1.5 text-note font-medium transition ${
                      isDark
                        ? 'border-hc-d-line bg-hc-d-canvas text-amber-300'
                        : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft'
                    }`}
                  >
                    {isDark ? (
                      <Moon className="h-3.5 w-3.5" />
                    ) : (
                      <Sun className="h-3.5 w-3.5 text-amber-500" />
                    )}
                    {isDark ? '夜间座舱' : '日间座舱'}
                  </button>
                </div>

                {/* 座舱温度：原在车内顶栏，移到这里（车内顶栏只留与行车相关的）*/}
                <div>
                  <div className="mb-1 text-note font-semibold text-ink-muted">座舱温度</div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeCabinTemp(Math.max(16, cabinTempC - 0.5))}
                      aria-label="降低座舱温度"
                      data-hc-icon
                      className={`rounded-lg border px-2 py-1 text-note transition ${
                        isDark
                          ? 'border-hc-d-line bg-hc-d-canvas text-slate-200'
                          : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft'
                      }`}
                    >
                      −
                    </button>
                    <span className="flex-1 text-center font-mono text-note font-semibold text-ink">
                      {cabinTempC.toFixed(1)}°C
                    </span>
                    <button
                      type="button"
                      onClick={() => onChangeCabinTemp(Math.min(32, cabinTempC + 0.5))}
                      aria-label="升高座舱温度"
                      data-hc-icon
                      className={`rounded-lg border px-2 py-1 text-note transition ${
                        isDark
                          ? 'border-hc-d-line bg-hc-d-canvas text-slate-200'
                          : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft'
                      }`}
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* 引擎档位 */}
                <div>
                  <div className="mb-1 text-note font-semibold text-ink-muted">引擎档位</div>
                  <button
                    type="button"
                    onClick={onOpenLlmSettings}
                    className={`flex w-full items-center gap-1.5 rounded-lg border px-2 py-1.5 text-note font-medium transition ${
                      llmConfig.mode === 'api'
                        ? 'border-indigo-500/50 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : isDark
                          ? 'border-hc-d-line bg-hc-d-canvas text-slate-200'
                          : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-hc-brand-ink" />
                    {llmConfig.mode === 'api'
                      ? '国产 API'
                      : modelTier === '10B_STANDARD'
                        ? '基础 7B 流式'
                        : '选装 30B 流式'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 模型档位配置：部署相关设置，是功能入口，永远可见 */}
          {/* 引擎档位：只在「显示设置」下拉里。
              第一行放不下（品牌 561 + 中间 936 + 引擎 160 = 1657，
              加上其他控件会超 1680，右端被裁）。 */}

          {/* 工程透视：内部工程工具，真实模式不出现 */}
          <DemoOnly>
            <button
              type="button"
              onClick={onToggleInspector}
              className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-sm font-semibold transition ${
                inspectorOpen
                  ? 'border-hc-brand bg-hc-brand text-white shadow-sm'
                  : isDark
                    ? 'border-hc-d-line bg-hc-d-card text-slate-200 hover:border-slate-500'
                    : 'border-hc-brand/30 bg-hc-brand/5 text-hc-brand hover:bg-hc-brand/10'
              } ${narrow ? 'hidden' : ''}`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>工程透视</span>
            </button>
          </DemoOnly>

          <button
            type="button"
            onClick={toggleReview}
            title={
              review
                ? '当前：评审模式（显示产品/演示标注）。点击切回真实模式'
                : '当前：真实模式（隐藏产品/演示标注）。点击切到评审模式'
            }
            aria-label={review ? '切换到真实模式' : '切换到评审模式'}
            aria-pressed={review}
            data-hc-icon
            className={`rounded-lg border p-1.5 transition ${
              review
                ? 'border-hc-brand bg-hc-brand-tint text-hc-brand'
                : isDark
                  ? 'border-hc-d-line bg-hc-d-card text-hc-ink-mute dark:text-hc-d-ink-mute'
                  : 'border-hc-line bg-white text-hc-ink-mute dark:text-hc-d-ink-mute'
            } ${narrow ? 'hidden' : ''}`}
          >
            <Eye className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleCollapse}
            title="收起演示顶栏，进入纯净投屏"
            aria-label="收起演示顶栏"
            data-hc-icon
            className={`rounded-lg border p-1.5 transition ${
              isDark
                ? 'border-hc-d-line bg-hc-d-card text-slate-300 hover:bg-hc-d-line'
                : 'border-hc-line bg-white text-ink-soft hover:bg-hc-canvas hover:text-slate-800'
            } ${narrow ? 'hidden' : ''}`}
          >
            <ChevronUp className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 窄屏「更多」抽屉：把工具栏其余控制收进来，避免 390px 下横向溢出。
          抽屉用 absolute 定位在顶栏下方，不占文档流。 */}
      {narrow && moreOpen && (
        <div className="border-t border-hc-line bg-hc-canvas px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            {/* 字号档位：无障碍调节，是功能入口，永远可见 */}
            <div
              className={`flex items-center rounded-lg border p-0.5 ${
                isDark ? 'border-hc-d-line bg-hc-d-card' : 'border-hc-line bg-hc-sunken'
              }`}
              title="全局字号档位"
            >
              {FONT_SCALE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeFontScale(opt.id)}
                  className={`rounded-btn px-3 py-2 text-sm font-medium transition ${
                    fontScale === opt.id
                      ? 'bg-white text-hc-brand shadow-sm dark:bg-slate-700 dark:text-white'
                      : 'text-ink-muted hover:text-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* 视口 */}
            <div
              className={`flex items-center rounded-lg border p-0.5 ${
                isDark ? 'border-hc-d-line bg-hc-d-card' : 'border-hc-line bg-hc-sunken'
              }`}
            >
              <button
                type="button"
                onClick={() => onChangeViewport('car_landscape')}
                title="车机 16:9 横屏"
                aria-label="车机 16:9 横屏"
                data-hc-icon
                className={`rounded-btn p-2 transition ${
                  currentViewport === 'car_landscape'
                    ? 'bg-white text-hc-brand shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-ink-soft'
                }`}
              >
                <Monitor className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onChangeViewport('mobile_portrait')}
                title="手机竖屏"
                aria-label="手机竖屏"
                data-hc-icon
                className={`rounded-btn p-2 transition ${
                  currentViewport === 'mobile_portrait'
                    ? 'bg-white text-hc-brand shadow-sm dark:bg-slate-700 dark:text-white'
                    : 'text-ink-soft'
                }`}
              >
                <Smartphone className="h-4 w-4" />
              </button>
            </div>

            {/* 日夜 */}
            <button
              type="button"
              onClick={onToggleTheme}
              title={isDark ? '切换日间座舱模式' : '切换夜间座舱模式'}
              aria-label={isDark ? '切换日间座舱模式' : '切换夜间座舱模式'}
              data-hc-icon
              className={`rounded-lg border p-2 transition ${
                isDark
                  ? 'border-hc-d-line bg-hc-d-card text-amber-300'
                  : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft'
              }`}
            >
              {isDark ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4 text-amber-500" />}
            </button>

            {/* 模型档位：部署相关设置，是功能入口，永远可见 */}
            <button
              type="button"
              onClick={onOpenLlmSettings}
              title="配置端侧模型档位"
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-medium transition ${
                isDark
                  ? 'border-hc-d-line bg-hc-d-card text-slate-200'
                  : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft'
              }`}
            >
              <Sparkles className="h-4 w-4 text-hc-brand-ink" />
              {llmConfig.mode === 'api'
                ? '国产 API'
                : modelTier === '10B_STANDARD'
                  ? '基础 7B 流式'
                  : '选装 30B 流式'}
            </button>

            {/* 工程透视：内部工程工具，真实模式不出现 */}
            <DemoOnly>
              <button
                type="button"
                onClick={onToggleInspector}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                  isDark
                    ? 'border-hc-d-line bg-hc-d-card text-slate-200'
                    : 'border-hc-brand/30 bg-hc-brand/5 text-hc-brand'
                }`}
              >
                <SlidersHorizontal className="h-4 w-4" />
                工程透视
              </button>
            </DemoOnly>

            {/* 评审模式开关 */}
            <button
              type="button"
              onClick={toggleReview}
              aria-pressed={review}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-semibold transition ${
                review
                  ? 'border-hc-brand bg-hc-brand-tint text-hc-brand'
                  : isDark
                    ? 'border-hc-d-line bg-hc-d-card text-slate-300'
                    : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft'
              }`}
            >
              <Eye className="h-4 w-4" />
              {review ? '评审模式' : '真实模式'}
            </button>
          </div>
        </div>
      )}

      {/* 第二行：车端演示控制（默认收起）——剧本 S1–S4 + 行车工况 + 行程阶段 */}
      {demoOpen && (
        <div
          className={`mx-auto flex max-w-[1680px] flex-wrap items-center gap-2 border-t px-4 py-2 ${
            isDark ? 'border-hc-d-line' : 'border-hc-line'
          }`}
        >
          <span className="text-xs font-medium text-ink-muted">
            {activeSubject.isDemo
              ? '车端能力演示 · 主驾演示数据'
              : `车端能力演示（演示数据，非 ${activeSubject.label} 实测）`}
          </span>

          <div
            className={`flex items-center gap-1 rounded-xl p-1 ${
              isDark ? 'bg-hc-d-card' : 'bg-hc-sunken'
            }`}
          >
            {SCENARIO_LIST.map((sc) => {
              const active = sc.id === scenarioId;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onSelectScenario(sc.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                    active
                      ? 'bg-hc-brand text-white shadow-sm'
                      : isDark
                        ? 'text-slate-300 hover:bg-slate-700/70 hover:text-white'
                        : 'text-hc-ink-soft dark:text-hc-d-ink-soft hover:bg-white hover:text-hc-brand'
                  }`}
                >
                  {sc.shortTitle}
                </button>
              );
            })}
          </div>

          <div
            className={`flex items-center gap-0.5 rounded-xl p-1 ${
              isDark ? 'bg-hc-d-card' : 'bg-hc-sunken'
            }`}
            title="行车工况模拟：静默巡航 / 高负荷防打扰 / SOC 极端心率预警"
          >
            {DRIVING_MODE_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = drivingMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeDrivingMode(opt.id)}
                  className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition ${
                    active
                      ? opt.activeClass
                      : isDark
                        ? 'text-slate-300 hover:bg-slate-700/70'
                        : 'text-hc-ink-soft dark:text-hc-d-ink-soft hover:bg-white'
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div
            className={`flex items-center gap-0.5 rounded-xl p-1 ${
              isDark ? 'bg-hc-d-card' : 'bg-hc-sunken'
            }`}
            title="行程阶段：上车前不打扰 / 行驶中零 UI / 行程后完整交互 / 非行驶时间"
          >
            {STAGE_OPTIONS.map((opt) => {
              const active = stage === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeStage(opt.id)}
                  className={`rounded-lg px-2 py-1 text-xs font-medium transition ${
                    active
                      ? opt.activeClass
                      : isDark
                        ? 'text-slate-300 hover:bg-slate-700/70'
                        : 'text-hc-ink-soft dark:text-hc-d-ink-soft hover:bg-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </header>
  );
}
