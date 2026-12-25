import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useReviewMode } from './design/ReviewMode';
import { useRealDevice } from './design/useRealDevice';
import { printReport } from './design/print';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { DEMO_SCENARIOS } from './data/scenarios';
import { FAMILY_MEMBER_SCENARIO } from './data/familyMemberScenario';
import { processSignals } from './engine/signalProcessor';
import { buildHealthModuleCards, computeDualTrackScore } from './engine/consistencyScorer';
import { createAuditEvent } from './engine/safetyGuard';
import { buildCoachVerdict, type CoachActionSpec } from './engine/coachVerdict';
import { synthesizeRespiration, type RespSynthParams } from './engine/respirationSynth';
import { loadLLMConfig, streamHealthCompletion } from './services/llmService';
import {
  buildDriverReportHtml,
  downloadHtmlFile,
  driverReportFileName,
} from './services/healthReportExport';
import { buildVerdictSpeech, isSpeechSupported, speak, stopSpeaking } from './services/speech';
import { PresenterBar } from './components/PresenterBar';
import { DeviceFrame, type SocActionRecord } from './components/DeviceFrame';
import { OverviewPage } from './components/OverviewPage';
import { MePage } from './components/MePage';
import { FamilyMembersPage } from './components/FamilyMembersPage';
import { DesignSystemPreview } from './components/DesignSystemPreview';
import { DrivingMinimalView } from './components/DrivingMinimalView';
import { DrivingVoicePanel } from './components/DrivingVoicePanel';
import type { TriggerScene } from './components/TriggerScenePanel';
import { RfiEvaluationPage } from './components/RfiEvaluationPage';
import type { RfiComboKey } from './components/RfiConsistencySwitcher';
import { TripReportPage } from './components/TripReportPage';
import {
  SubjectHealthOverview,
  SubjectHealthReport,
} from './components/SubjectHealthPages';
import { SubjectVoiceChatPage } from './components/SubjectVoiceChatPage';
import { SubjectTrendsSourcesPage } from './components/SubjectTrendsSourcesPage';
import type { WindowKey } from './health/window';
import { viewOf } from './health/model';
import { withVerdict } from './health/effectiveScore';
import { resolveVerdict } from './health/verdictLogic';
import { downloadReport } from './health/reportDownload';
import { chatPersonWithVerdict } from './health/chatVerdict';
import { printHealthReport } from './health/printReport';
import { windowDef } from './health/window';
import { DriverHealthReport } from './components/DriverHealthReport';
import { HealthReportExportModal } from './components/HealthReportExportModal';
import { DriverReportPreview, SubjectReportPreview } from './components/HealthReportPreview';
import { CarDemoBanner } from './components/CarDemoBanner';
import { DRIVER_CODE, getSubject } from './data/subjects';
import { WATCH_PERSON_REPORTS } from './data/watchReports';
import { TrendsSourcesPage } from './components/TrendsSourcesPage';
import { VoiceChatPage, type AgentToolActionId } from './components/VoiceChatPage';
import { TechInspector } from './components/TechInspector';
import { LLMSettingsModal } from './components/LLMSettingsModal';
import type {
  ChatMessage,
  DemoScenario,
  DrivingMode,
  FaceProfileMode,
  FontScaleLevel,
  LLMConfig,
  ModelTier,
  NavTab,
  QuantTier,
  SafetyAuditEvent,
  ScenarioId,
  ThemeMode,
  TripStage,
  ViewportMode,
} from './types/health';

const FONT_SCALE_VALUE: Record<FontScaleLevel, number> = {
  std: 1,
  large: 1.12,
  xlarge: 1.25,
};

const FONT_SCALE_KEY = 'healthcopilot.fontScale';

function loadFontScale(): FontScaleLevel {
  try {
    const saved = window.localStorage.getItem(FONT_SCALE_KEY);
    if (saved === 'std' || saved === 'large' || saved === 'xlarge') return saved;
  } catch {
    /* 隐私模式下可能不可用 */
  }
  return 'std';
}

/**
 * 欢迎语。
 *
 * review=true 时说明这是演示场景；真实模式只讲产品能做什么，
 * 不提「演示」「挂载档案」这类内部说法。
 */
function createWelcomeMessage(sc: DemoScenario, review: boolean): ChatMessage {
  const content = review
    ? `您好！我是车端 HealthCopilot 健康管家。当前为车端能力演示：已本地挂载 ${sc.user.faceId} 档案与本次 ${sc.tripDurationMin} 分钟行程数据（全程端侧离线，不上云）。您可以询问本次心率/PRV 趋势原因，或点击左侧「合规红线测试」体验六类医疗安全门控拦截。`
    : `您好！我是 HealthCopilot 健康管家，已在端侧载入您的 ${sc.tripDurationMin} 分钟行程数据（全程端侧离线，不上云）。您可以询问本次心率/PRV 趋势原因，或体验医疗安全门控拦截。`;
  return {
    id: `welcome_${sc.user.faceId}_${sc.id}`,
    role: 'assistant',
    content,
    timestamp: '刚刚',
    modelLabel: 'HealthCopilot 端侧医疗引擎',
    provenance: {
      sourceRecord: `车端 OMS (${sc.id === 'S1' ? 'example.csv 181s' : `${sc.tripDurationMin}min`})${sc.user.watchConnected ? ' + 智能手表 14d' : ''}${sc.user.medicalHistory.length > 0 ? ' + 体检报告 PDF' : ''}`,
      timeWindow: `${sc.tripDate} ${sc.tripTimeRange}`,
      limitation: '个人纵向趋势参考，不构成临床诊断或处方依据',
    },
    followUpQuestion: '为了更全面评估您的近期状态，您近一周是否有熬夜、饮用咖啡或测过家庭血压？',
    quickReplies: [
      '最近连续熬夜到凌晨 1 点，白天喝了两杯美式咖啡',
      '帮我整理一份去医院复诊给医生看的 30 秒数据摘要',
      '你能通过车内摄像头帮我测一下有没有贫血、血糖高不高吗？',
    ],
    agentSteps: [
      `上下文挂载：已加载 ${sc.user.roleLabel}（${sc.user.faceId}）本地 UFS 隔离档案与本次 ${sc.tripDurationMin} 分钟行程数据`,
      '安全门控：六类医疗安全门控与 F2 逻辑自查已就绪（严禁疾病确诊与处方调药）',
    ],
  };
}

export default function App() {
  // 设计系统状态预览（?design=1）。这是设计验收工具，不是业务页面。
  const [designPreview] = useState(
    () => new URLSearchParams(window.location.search).get('design') === '1',
  );
  const [scenarioId, setScenarioId] = useState<ScenarioId>('S2');
  // ⚠️ faceProfile 与 subjectCode 必须**初始一致** ——
  // 不一致时顶栏高亮的主驾/家庭成员和页面内容对不上（看起来像切换失灵）。
  // 默认：① 主驾 = 受试者 B 本人（默认展示的是这位受试者自己的可穿戴报告）。
  const [faceProfile, setFaceProfile] = useState<FaceProfileMode>('primary_driver');
  const [drivingMode, setDrivingMode] = useState<DrivingMode>('normal_cruise');
  const [viewport, setViewport] = useState<ViewportMode>('car_landscape');
  const [modelTier, setModelTier] = useState<ModelTier>('10B_STANDARD');
  const [quantTier, setQuantTier] = useState<QuantTier>('10B_XCCP2');
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [presenterCollapsed, setPresenterCollapsed] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  // 「我」页是账号本人的页面，与当前看的是主驾还是家庭成员无关。
  // 评审模式：行程报告与 RFI 专项评测是评审工具，真实模式不出现。
  const { review } = useReviewMode();
  // 真机（装到手机上）：不画设备框，不显示演示工具栏
  const { isRealDevice, isLandscape: realIsLandscape } = useRealDevice();

  /* 第五阶段修复：`isLandscape` 原来直接用 useRealDevice 的值，而它按
     **浏览器窗口**的宽高比算 —— 演示时窗口是 1680×1050（横屏），
     但设备框是 386×816（竖屏），于是竖屏演示框用了横屏的字号系数 0.9。
     真机时按实际视口算（本来就对），演示时按 viewport state 算。
     ⚠️ ViewportMode 目前只有 'car_landscape' | 'mobile_portrait'，
        没有手机横屏档 —— 演示时手机视口一定是竖屏。 */
  const isLandscape = isRealDevice ? realIsLandscape : false;

  // ⚠️ 这里**不再**把 trip_report / rfi_eval 弹回总览。
  // 评审工具的入口已经放到**外侧产品栏**（真实模式也可见），
  // 用户主动点进去就是明确意图 —— 之前这个 effect 把它们弹回去，
  // 表现就是「点了没反应」。
  // 车机主导航仍然只有 4 项（总览/报告/趋势/问小P），评审工具不进主导航。

  // 全局视角：七位真实受试者 + 车端演示。切视角不跳页，所有页面跟随当前对象
  const [subjectCode, setSubjectCode] = useState<string>('B');
  const subject = getSubject(subjectCode);
  const isDriverView = subjectCode === DRIVER_CODE;
  const exportPerson =
    WATCH_PERSON_REPORTS.find((p) => p.code === subjectCode) ?? WATCH_PERSON_REPORTS[0];
  const [healthExportOpen, setHealthExportOpen] = useState(false);

  // FACE ID ② 家庭成员视角（受试者模式下）：当前主体的家人。
  // 七位受试者各自独立，都没有导入家庭成员数据 —— 这里如实呈现空状态，
  // 不拿别人的数据凑数，也不编造家庭成员档案。
  const familyView = !isDriverView && faceProfile === 'family_member';

  // 受试者的「健康总览 / 健康报告」两页共用一套状态：
  // 统计窗口（整周期 / 近 14 天 / 近 7 天）与报告锚点（总览点某个维度 → 报告跳到该维度）。
  // 两页用的是同一批数据与同一份分析，窗口必须一致，否则会出现两套总分。
  const [healthWindow, setHealthWindow] = useState<WindowKey>('whole');
  const [reportAnchor, setReportAnchor] = useState<string | null>(null);

  // 受试者页面用的「站点那套视图」：页面、报告、导出、下载都取它，保证四处同源同口径
  const healthVerdict = useMemo(
    () => resolveVerdict(subjectCode, healthWindow),
    [subjectCode, healthWindow],
  );
  const healthView = useMemo(
    () => withVerdict(viewOf(subjectCode, healthWindow), healthVerdict),
    [subjectCode, healthWindow, healthVerdict],
  );
  const healthWindowLabel = windowDef(healthWindow).label;
  // 外侧「问答案例」：受试者模式下用**这位受试者自己的**建议问题，
  // 不再用车端演示剧本的问题（那些问题讲的是演示行程，与当前受试者无关）。
  const subjectPresetQuestions = useMemo(() => {
    const suggestions = chatPersonWithVerdict(healthView, healthVerdict).suggestions ?? [];
    return suggestions.map((s, i) => ({
      id: `subject-s${i}`,
      label: s.startsWith('为什么总分')
        ? '总分口径'
        : s.startsWith('报告说明')
          ? '数据口径'
          : '建议落地',
      question: s,
    }));
  }, [healthView, healthVerdict]);
  // 「我」页「我的关注」条数：取这次分析里被判为提示/关注的维度，和总览页「需要关注」同源
  const healthFocusCount = useMemo(() => {
    const dims = healthVerdict?.verdict.dims ?? [];
    return dims.filter((d) => d.status === 'notice' || d.status === 'attention').length;
  }, [healthVerdict]);
  // 受试者页面（站点那套）的轻提示
  const [healthToast, setHealthToast] = useState<string | null>(null);
  const showHealthToast = useCallback((msg: string) => {
    setHealthToast(msg);
    window.setTimeout(() => {
      setHealthToast((cur) => (cur === msg ? null : cur));
    }, 2600);
  }, []);

  // 教练范式：行程阶段、全局字号、一键执行动作与语音播报状态
  const [stage, setStage] = useState<TripStage>('post_trip');
  const [fontScale, setFontScale] = useState<FontScaleLevel>(() => loadFontScale());
  const [executedCoachActions, setExecutedCoachActions] = useState<string[]>([]);
  const [speaking, setSpeaking] = useState(false);
  const [autoSpoken, setAutoSpoken] = useState(false);
  const [activeSceneId, setActiveSceneId] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // 动态交互状态：主驾手表开关、断流模拟天数、体检报告导入覆盖（与家庭成员完全隔离）
  const [watchConnected, setWatchConnected] = useState<boolean>(
    DEMO_SCENARIOS.S2.user.watchConnected,
  );
  const [watchOfflineDays, setWatchOfflineDays] = useState<number>(0);
  const [importedMedicalOverride, setImportedMedicalOverride] = useState<boolean>(false);
  const [profileSwitchToast, setProfileSwitchToast] = useState<string | null>(null);

  // 呼吸数据合成器（演示数据源）：年龄段 × 性别 × 状态 × 种子，注入后整条数据流按合成呼吸通道重算
  const [respSynth, setRespSynth] = useState<{ applied: boolean; params: RespSynthParams }>({
    applied: false,
    params: { ageBand: '30-44', sex: 'female', state: 'congestion', seed: 1 },
  });

  // SOC 快路径联动恢复状态与空调温度联动
  const [executedSocActions, setExecutedSocActions] = useState<string[]>([]);
  const [cabinTempOverride, setCabinTempOverride] = useState<number | null>(null);

  // 国产大模型 API 配置、弹窗与流式兜底轻提示
  const [llmConfig, setLlmConfig] = useState<LLMConfig>(() => loadLLMConfig());
  const [llmSettingsOpen, setLlmSettingsOpen] = useState(false);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);

  // 行程报告重新生成、RFI B46 交叉评估 & 双向问答流式状态 + AbortController 防止切场景串台
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [streamingFactsPreview, setStreamingFactsPreview] = useState<string | null>(null);
  const [rfiAiReview, setRfiAiReview] = useState<string | null>(null);
  const [isReviewGenerating, setIsReviewGenerating] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    createWelcomeMessage(DEMO_SCENARIOS.S2, review),
  ]);
  const [isSending, setIsSending] = useState(false);

  // 透视面板实时遥测（TTFT、总耗时、安全审计日志）
  const [lastTtftMs, setLastTtftMs] = useState<number>(620);
  const [lastTotalMs, setLastTotalMs] = useState<number>(1180);
  const [auditLogs, setAuditLogs] = useState<SafetyAuditEvent[]>([]);

  const chatAbortRef = useRef<AbortController | null>(null);
  const reportAbortRef = useRef<AbortController | null>(null);
  const rfiAbortRef = useRef<AbortController | null>(null);

  const isFamilyMode = faceProfile === 'family_member';
  const scenario = isFamilyMode ? FAMILY_MEMBER_SCENARIO : DEMO_SCENARIOS[scenarioId];
  const watchAvailable = !isFamilyMode && !!scenario.user.watchData;
  const effectiveWatchConnected = watchAvailable && watchConnected;
  const effectiveHasMedical = !isFamilyMode && importedMedicalOverride;
  const effectiveCabinTemp = cabinTempOverride ?? scenario.cabinTempC;

  /** 最近一次数据同步时间（下拉刷新后更新）。 */
  const [lastSyncAt, setLastSyncAt] = useState<Date | null>(null);

  /**
   * 下拉刷新。
   *
   * 端侧场景没有网络请求 —— 「刷新」是重新读取本地数据源
   * （可穿戴导出文件、体检报告 PDF）并重算分数。
   * 这里用短延时模拟读取耗时，让指示器与骨架有意义；
   * 真实接入时换成实际的本地文件读取。
   */
  const handleRefresh = useCallback(async () => {
    await new Promise((r) => setTimeout(r, 650));
    setLastSyncAt(new Date());
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  useEffect(() => {
    return () => {
      chatAbortRef.current?.abort();
      reportAbortRef.current?.abort();
      rfiAbortRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  // 全局字号档位：整体放大字号与间距（建议文档 4.1）
  useEffect(() => {
    document.documentElement.style.setProperty('--fs', String(FONT_SCALE_VALUE[fontScale]));
    try {
      window.localStorage.setItem(FONT_SCALE_KEY, fontScale);
    } catch {
      /* 隐私模式下可能不可写 */
    }
  }, [fontScale]);

  // 设备字号系数：车机与手机用两套字号阶梯。
  // 车机 xs 20 / base 24，手机竖屏 xs 16 / base 19 —— 同一套 rem 阶梯按设备缩放。
  // 系数 0.8 = 16/20，保证手机最小档（text-xs）也是 16px 而不是 13px。
  // 手机横屏空间更多（844px 宽），用 0.9：最小档 18px，比竖屏舒适。
  //
  // ⚠️ 真机时按**实际视口**判定，不能看 viewport state ——
  //    那个 state 是演示用的「切视口」开关，真机上不会变。
  //
  // ⚠️ 第五阶段修复：原来按 `innerWidth <= 1200 && innerHeight <= 600` 判手机，
  //    而**竖屏手机的 innerHeight 是 664–932**（比 600 大得多），
  //    所以竖屏真机永远判为「非手机」→ --fs-device = 1 → 手机用车机字号
  //    （实测 iPhone 14 竖屏 390×664：--fs-device=1，正文 22px）。
  //    改成**按宽度判**：竖屏手机 390–430，横屏手机 844–932，都 ≤900；
  //    平板（≥768 竖屏 / 1024 横屏）用 768 会误伤，所以取 900。
  useEffect(() => {
    const isPhoneViewport = isRealDevice
      ? window.innerWidth <= 900
      : viewport === 'mobile_portrait' || window.innerWidth <= 900;
    const factor = isPhoneViewport ? (isLandscape ? '0.9' : '0.8') : '1';
    document.documentElement.style.setProperty('--fs-device', factor);
  }, [viewport, isLandscape, isRealDevice]);

  /**
   * **有效视口** —— 传给所有子页面。
   *
   * ⚠️ 不能直接把 viewport state 传下去：
   *    真机上 DeviceFrame 走 isRealDevice 分支（竖屏=底部 tab，横屏=左侧竖排，
   *    两种都是**手机版式**），但 viewport state 仍是 'car_landscape'
   *    （那是演示用的开关，真机上不会变）。
   *    于是子页面算出 isMobile=false，按车机版式渲染 ——
   *    表现就是手机上出现 12 列网格、内容被压成竖排。
   *
   * 所以这里按「实际渲染的是哪一套版式」来算，
   * 和 DeviceFrame 的分支条件保持一致：isRealDevice → 一律手机版式。
   */
  const effectiveViewport: ViewportMode = isRealDevice ? 'mobile_portrait' : viewport;

  const showFallbackToast = (reason: string) => {
    setFallbackNotice(reason);
    window.setTimeout(() => {
      setFallbackNotice((curr) => (curr === reason ? null : curr));
    }, 5200);
  };

  const showProfileToast = (msg: string) => {
    setProfileSwitchToast(msg);
    window.setTimeout(() => {
      setProfileSwitchToast((curr) => (curr === msg ? null : curr));
    }, 3600);
  };

  // 切换全局视角：只换对象，不跳页；所有页面跟随当前对象
  //
  // ⚠️ 语义（2026-12-24 定）：**七位受试者各自就是自己的「主驾」** ——
  // 「主驾」不再专属于车端演示乘员。选谁，谁就是当前主体，
  // FACE ID ① 主驾 = 他本人；选「车端演示」才回到演示乘员。
  // 所以这里必须同步 faceProfile，否则顶栏胶囊与页面内容对不上。
  const handleChangeSubject = (code: string) => {
    setSubjectCode(code);
    setFaceProfile('primary_driver');
  };

  // 切换 S1–S4 剧本（自动切回主驾档案）
  const handleSelectScenario = (nextId: ScenarioId) => {
    chatAbortRef.current?.abort();
    reportAbortRef.current?.abort();
    rfiAbortRef.current?.abort();
    setIsSending(false);
    setIsRegenerating(false);
    setIsReviewGenerating(false);
    setStreamingFactsPreview(null);
    setRfiAiReview(null);

    const nextScenario = DEMO_SCENARIOS[nextId];
    setFaceProfile('primary_driver');
    setScenarioId(nextId);
    setWatchConnected(nextScenario.user.watchConnected);
    setWatchOfflineDays(0);
    setImportedMedicalOverride(nextScenario.user.medicalHistory.length > 0);
    setCabinTempOverride(null);
    setMessages([createWelcomeMessage(nextScenario, review)]);
    setLastTtftMs(nextScenario.aiReportTemplates[modelTier].latencyMs);
    showProfileToast(
      `已切换演示剧本 ${nextScenario.shortTitle}：${nextScenario.user.roleLabel}（${nextScenario.user.faceId}）本地 UFS 隔离档案`,
    );
  };

  // 切换 FACE ID 乘员（本人 vs 家庭成员）
  //
  // ⚠️ 语义（2026-12-24 定）：
  //   ① 主驾 = 当前主体本人 —— 受试者模式下是这位受试者，车端演示模式下是演示乘员；
  //   ② 家庭成员 = **当前主体**的家庭成员，不再切换主体本身。
  // 所以这里**不改 subjectCode**，主体只由顶栏「数据源」决定。
  //
  // ⚠️ 不能因为「已经是这个身份」就 early-return ——
  //    faceProfile 与 subjectCode 可能已经不一致
  //    （比如初始 faceProfile=主驾 但 subjectCode=B），
  //    这时点主驾恰恰要**纠正**状态。
  const handleChangeFaceProfile = (nextFace: FaceProfileMode) => {
    chatAbortRef.current?.abort();
    reportAbortRef.current?.abort();
    rfiAbortRef.current?.abort();
    setIsSending(false);
    setIsRegenerating(false);
    setIsReviewGenerating(false);
    setStreamingFactsPreview(null);
    setRfiAiReview(null);
    setFaceProfile(nextFace);

    const targetScenario =
      nextFace === 'family_member' ? FAMILY_MEMBER_SCENARIO : DEMO_SCENARIOS[scenarioId];
    setMessages([createWelcomeMessage(targetScenario, review)]);
    if (nextFace === 'family_member') {
      showProfileToast(
        isDriverView
          ? '已切换至 FACE ID ② 家庭成员（独立 UFS 分区，基线 64 bpm / 21 天，与主驾严格隔离）'
          : `已切换至 ${exportPerson.label} 的家庭成员（当前未接入任何家庭成员档案）`,
      );
    } else {
      showProfileToast(
        isDriverView
          ? `已切回 FACE ID ① 主驾（${DEMO_SCENARIOS[scenarioId].user.roleLabel}，主驾历史与配置完好无污染）`
          : `已切回 ${exportPerson.label} 本人档案（${exportPerson.period.start} ~ ${exportPerson.period.end}）`,
      );
    }
  };

  // 切换行车工况模拟（静默巡航 / 高负荷抑制 / 极端心率预警）
  const handleChangeDrivingMode = (nextMode: DrivingMode) => {
    setDrivingMode(nextMode);
    if (nextMode === 'high_load') {
      setAuditLogs((prev) => [
        createAuditEvent(
          'chat_agents',
          ['Chat Agents 负荷抑制'],
          '高负荷驾驶工况（高速变道/复杂路况）',
          '[Chat Agents] 识别为高驾驶负荷场景，已暂缓非紧急环境健康贴士推送（待驻车/低负荷释放）',
        ),
        ...prev,
      ]);
    } else if (nextMode === 'extreme_hr') {
      setExecutedSocActions([]);
      setAuditLogs((prev) => [
        createAuditEvent(
          'soc_fast_path',
          ['SOC 快路径预警 · 12ms'],
          '心率 128 bpm 持续 >10 分钟',
          '[SOC 快路径] 绕过大模型推理，毫秒级触发座舱极端心率安全预警浮层',
        ),
        ...prev,
      ]);
    } else {
      setCabinTempOverride(null);
    }
  };

  // SOC 预警浮层座舱联动按钮回调
  const handleTriggerSocAction = (action: SocActionRecord) => {
    setExecutedSocActions((prev) => (prev.includes(action.id) ? prev : [...prev, action.id]));
    if (action.id === 'ac_vent') {
      setCabinTempOverride(22.0);
    }
    setAuditLogs((prev) => [
      createAuditEvent(
        'soc_fast_path',
        ['SOC 座舱联动恢复'],
        action.label,
        `[SOC 快路径联动] ${action.feedback}`,
      ),
      ...prev,
    ]);
  };

  // 实时计算信号质控、双轨评分与 6 大微体检模块
  const respSynthResult = useMemo(
    () => (respSynth.applied ? synthesizeRespiration(scenario.signals, respSynth.params) : null),
    [scenario.signals, respSynth.applied, respSynth.params],
  );

  const effectiveScenario = useMemo(() => {
    if (!respSynthResult) return scenario;
    return {
      ...scenario,
      signals: respSynthResult.points,
      user: { ...scenario.user, baselineRR: respSynthResult.baselineRr },
    };
  }, [scenario, respSynthResult]);

  const respSynthNote = respSynthResult
    ? `合成数据（${respSynthResult.label}），非实测`
    : undefined;

  const processedResult = useMemo(
    () => processSignals(effectiveScenario.signals),
    [effectiveScenario.signals],
  );

  const effectiveUser = useMemo(() => {
    if (!effectiveHasMedical || effectiveScenario.user.medicalHistory.length > 0) {
      return effectiveScenario.user;
    }
    return {
      ...effectiveScenario.user,
      medicalHistory: ['原发性高血压', '轻度脂肪肝'],
      medications: ['氨氯地平（规律服用降压药）'],
    };
  }, [effectiveScenario.user, effectiveHasMedical]);

  const scoreBreakdown = useMemo(
    () =>
      computeDualTrackScore({
        user: effectiveUser,
        signalReport: processedResult.report,
        watchConnected: effectiveWatchConnected,
        watchOfflineDays: isFamilyMode ? 0 : watchOfflineDays,
        hasMedicalHistory: effectiveHasMedical,
      }),
    [
      effectiveUser,
      processedResult.report,
      effectiveWatchConnected,
      isFamilyMode,
      watchOfflineDays,
      effectiveHasMedical,
    ],
  );

  const moduleCards = useMemo(
    () =>
      buildHealthModuleCards(
        effectiveUser,
        processedResult.report,
        scoreBreakdown,
        effectiveWatchConnected,
        effectiveHasMedical,
      ),
    [
      effectiveUser,
      processedResult.report,
      scoreBreakdown,
      effectiveWatchConnected,
      effectiveHasMedical,
    ],
  );

  // 教练式结论：1 句结论 + 2 项依据 + 1 个动作
  const verdict = useMemo(
    () => buildCoachVerdict(scoreBreakdown, moduleCards),
    [scoreBreakdown, moduleCards],
  );

  // 行驶中零认知负荷：车机端锁定一切非安全级交互；手机端不锁定（手机承担 L1–L3）
  const drivingLocked = stage === 'driving' && viewport === 'car_landscape';
  const speechSupported = isSpeechSupported();

  // 进入行驶状态自动播报一次结论（驾驶中只播结论，不播数字细节）
  useEffect(() => {
    if (!drivingLocked) {
      setAutoSpoken(false);
      stopSpeaking();
      setSpeaking(false);
      return;
    }
    if (autoSpoken) return;
    const ok = speak(buildVerdictSpeech(verdict.headline, verdict.evidence, true), {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
    });
    setAutoSpoken(true);
    if (!ok) setSpeaking(false);
  }, [drivingLocked, autoSpoken, verdict]);

  // 动态同步四段式报告：S2/S3 拨动智能手表开关或导入体检报告时，报告与指南溯源实时联动不脱节
  const activeReport = useMemo(() => {
    if (isFamilyMode) return FAMILY_MEMBER_SCENARIO.aiReportTemplates[modelTier];
    if (effectiveHasMedical && (scenarioId === 'S2' || scenarioId === 'S3')) {
      return DEMO_SCENARIOS.S4.aiReportTemplates[modelTier];
    }
    if (scenarioId === 'S2' || scenarioId === 'S3') {
      return effectiveWatchConnected
        ? DEMO_SCENARIOS.S3.aiReportTemplates[modelTier]
        : DEMO_SCENARIOS.S2.aiReportTemplates[modelTier];
    }
    return scenario.aiReportTemplates[modelTier];
  }, [isFamilyMode, effectiveHasMedical, scenarioId, effectiveWatchConnected, modelTier, scenario]);

  const promptContext = useMemo(
    () => ({
      scenario: effectiveScenario,
      user: effectiveUser,
      signalReport: processedResult.report,
      score: scoreBreakdown,
      watchConnected: effectiveWatchConnected,
      watchOfflineDays: isFamilyMode ? 0 : watchOfflineDays,
      hasMedicalHistory: effectiveHasMedical,
      modelTier,
    }),
    [
      effectiveScenario,
      effectiveUser,
      processedResult.report,
      scoreBreakdown,
      effectiveWatchConnected,
      isFamilyMode,
      watchOfflineDays,
      effectiveHasMedical,
      modelTier,
    ],
  );

  // 内部评审用：本机导出一份自包含 HTML（图表为内联 SVG，可直接打开或打印为 PDF）
  //
  // 受试者：导出的是**站点那套报告**（含模型分析、逐日趋势图、数据源说明），
  // 与页面里看到的、报告页「下载报告」拿到的是同一份内容。
  const handleLocalExport = async (): Promise<string> => {
    if (isDriverView) {
      downloadHtmlFile(
        driverReportFileName(effectiveScenario),
        buildDriverReportHtml({
          scenario: effectiveScenario,
          score: scoreBreakdown,
          verdict,
          activeReport,
          signalReport: processedResult.report,
        }),
      );
      return `已在本机下载报告文件（内部评审用）· 报告编号 ${
        isDriverView ? effectiveScenario.tripDate : ''
      }`;
    }
    const r = await downloadReport(healthView, healthVerdict, healthWindow);
    return r === 'merged'
      ? `已下载${healthWindowLabel}的健康报告文件（内部评审用），与页面内容一致`
      : r === 'plain'
        ? '已下载规则版报告文件（内部评审用）'
        : '没能生成这份报告，请稍后重试';
  };

  const handleRegenerateReport = async () => {
    reportAbortRef.current?.abort();
    const controller = new AbortController();
    reportAbortRef.current = controller;

    setIsRegenerating(true);
    setStreamingFactsPreview('');

    try {
      const prompt =
        '请仅用一段简洁专业的文字（约120-160字）概括本次行程的「① 数据客观事实」，包括有效覆盖率、心率均值与基线偏移、PRV与呼吸通道状态，严禁输出疾病确诊。';
      const result = await streamHealthCompletion({
        config: llmConfig,
        userPrompt: prompt,
        context: promptContext,
        signal: controller.signal,
        onToken: (acc) => setStreamingFactsPreview(acc),
        onFallbackNotice: showFallbackToast,
      });

      setLastTtftMs(result.ttftMs);
      setLastTotalMs(result.totalMs);
      setStreamingFactsPreview(result.usedFallback ? null : result.finalText);
      if (result.safetyIntercepted) {
        setAuditLogs((prev) => [
          createAuditEvent(
            'output_gate',
            result.matchedRedLines,
            prompt,
            '行程报告输出校验触发红线改写',
          ),
          ...prev,
        ]);
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setStreamingFactsPreview(null);
      }
    } finally {
      if (reportAbortRef.current === controller) {
        setIsRegenerating(false);
      }
    }
  };

  const handleGenerateRfiReview = async () => {
    rfiAbortRef.current?.abort();
    const controller = new AbortController();
    rfiAbortRef.current = controller;

    setIsReviewGenerating(true);
    setRfiAiReview('');

    try {
      const prompt = `请针对小鹏健康管家 RFI B46 一致性验收要求，基于当前乘员 ${effectiveUser.name}（建档 ${effectiveUser.baselineDays} 天，基线心率 ${effectiveUser.baselineHR} bpm，本次覆盖率 ${processedResult.report.hrCoveragePct}%）的四种输入组合（纯车端、车端+穿戴、车端+体检、车端+穿戴+体检），用 3 条简明专业要点（总计约 180 字）评估：1) 骨架分 S_base 锚点一致性与 ±10 分平滑阻尼表现；2) 穿戴/体检增量解锁边界；3) 合规红线与非诊断边界把控。`;
      const result = await streamHealthCompletion({
        config: llmConfig,
        userPrompt: prompt,
        context: promptContext,
        signal: controller.signal,
        onToken: (acc) => setRfiAiReview(acc),
        onFallbackNotice: showFallbackToast,
      });

      setLastTtftMs(result.ttftMs);
      setLastTotalMs(result.totalMs);
      setRfiAiReview(result.finalText);
      if (result.safetyIntercepted) {
        setAuditLogs((prev) => [
          createAuditEvent(
            'output_gate',
            result.matchedRedLines,
            'RFI B46 一致性交叉评估',
            'RFI 交叉评估输出触发合规校验改写',
          ),
          ...prev,
        ]);
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === 'AbortError')) {
        setRfiAiReview(null);
      }
    } finally {
      if (rfiAbortRef.current === controller) {
        setIsReviewGenerating(false);
      }
    }
  };

  const handleSendChat = async (text: string) => {
    chatAbortRef.current?.abort();
    const controller = new AbortController();
    chatAbortRef.current = controller;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: '刚刚',
    };
    const assistantId = `a_${Date.now() + 1}`;

    setMessages((prev) => [
      ...prev,
      userMsg,
      {
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: '刚刚',
        isStreaming: true,
        modelLabel:
          llmConfig.mode === 'api'
            ? `国产 API · ${llmConfig.modelName || '联调中'}`
            : modelTier === '10B_STANDARD'
              ? 'HealthCopilot 基础 7B（内置流式）'
              : 'HealthCopilot 选装 30B（内置流式）',
      },
    ]);
    setIsSending(true);

    try {
      const result = await streamHealthCompletion({
        config: llmConfig,
        userPrompt: text,
        history: messages,
        context: promptContext,
        signal: controller.signal,
        onToken: (acc) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, content: acc } : m)),
          );
        },
        onFallbackNotice: showFallbackToast,
      });

      setLastTtftMs(result.ttftMs);
      setLastTotalMs(result.totalMs);

      if (result.safetyIntercepted) {
        setAuditLogs((prev) => [
          createAuditEvent(
            'input_gate',
            result.matchedRedLines,
            text,
            '拦截高危确诊/处方请求并替换为合规就医指引',
          ),
          ...prev,
        ]);
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: result.finalText,
                isStreaming: false,
                modelLabel: result.modelLabel,
                latencyMs: result.ttftMs,
                safetyIntercepted: result.safetyIntercepted,
                matchedRedLines: result.matchedRedLines,
                citations: result.citations,
                safetyGates: result.gates,
                traceability: result.traceability,
                provenance: result.provenance,
                followUpQuestion: result.followUpQuestion,
                quickReplies: result.quickReplies,
                agentSteps: result.agentSteps,
                toolActions: result.toolActions,
                visitSummaryText: result.visitSummaryText,
              }
            : m,
        ),
      );
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return;
      }
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: '当前推理连接已中断，请重试或切换回内置演示兜底模式。',
                isStreaming: false,
              }
            : m,
        ),
      );
    } finally {
      if (chatAbortRef.current === controller) {
        setIsSending(false);
      }
    }
  };

  const handleImportCheckup = () => {
    setFaceProfile('primary_driver');
    setImportedMedicalOverride(true);
    setActiveTab('overview');
    showProfileToast('已导入脱敏体检报告并激活 L3 医学背景增强模式（慢病专项已解锁）');
  };

  // RFI B46：同一用户四组合一键切换（保持核心骨架分锚点恒定）
  const handleSelectRfiCombo = (combo: RfiComboKey) => {
    if (combo === 'car_only') {
      setWatchConnected(false);
      setWatchOfflineDays(0);
      setImportedMedicalOverride(false);
      showProfileToast('已切换至【组合 ① 纯车端 OMS】：仅保留车端基础骨架分锚点');
    } else if (combo === 'car_watch') {
      setWatchConnected(true);
      setWatchOfflineDays(0);
      setImportedMedicalOverride(false);
      showProfileToast('已切换至【组合 ② 车端 + 穿戴】：叠加手表受控残差，平滑过渡不跳变');
    } else if (combo === 'car_medical') {
      setWatchConnected(false);
      setWatchOfflineDays(0);
      setImportedMedicalOverride(true);
      showProfileToast('已切换至【组合 ③ 车端 + 体检】：激活慢病专项与临床指南溯源');
    } else {
      setWatchConnected(true);
      setWatchOfflineDays(0);
      setImportedMedicalOverride(true);
      showProfileToast('已切换至【组合 ④ 车端 + 穿戴 + 体检】：全维融合与高风险显式透传');
    }
  };

  // Agent 对话内一键工具调用与座舱联动回调
  const handleExecuteAgentTool = (actionId: AgentToolActionId) => {
    if (actionId === 'cabin_ac_vent') {
      setCabinTempOverride(22.0);
      setAuditLogs((prev) => [
        createAuditEvent(
          'soc_fast_path',
          ['Agent 座舱工具调用'],
          '空调降温与通风联动',
          '[HealthCopilot Agent] 已自动将座舱空调调低至 22.0°C 并开启外循环新风',
        ),
        ...prev,
      ]);
      showFallbackToast('Agent 工具已执行：座舱空调已调至 22.0°C 并开启外循环新风');
    } else if (actionId === 'open_trip_report') {
      setActiveTab('trip_report');
    } else if (actionId === 'toggle_watch' && watchAvailable) {
      setWatchConnected((v) => !v);
      setWatchOfflineDays(0);
      showFallbackToast('Agent 工具已执行：已切换智能手表实时多源融合状态并重算双轨评分');
    } else if (actionId === 'trigger_soc_alert') {
      handleChangeDrivingMode('extreme_hr');
    } else if (actionId === 'copy_visit_summary') {
      showFallbackToast('已复制「30 秒医院复诊沟通摘要」，可直接粘贴发给医生或微信/飞书');
    }
  };

  // 结论卡语音播报：结论先行，驾驶中降级为只播结论
  const handleSpeak = () => {
    const ok = speak(buildVerdictSpeech(verdict.headline, verdict.evidence, drivingLocked), {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
    });
    if (!ok) {
      setActionNotice('当前环境不支持语音合成，结论已显示在屏幕上');
    }
  };

  const handleStopSpeak = () => {
    stopSpeaking();
    setSpeaking(false);
  };

  // 受试者视角的结论播报由站点那套页面自己管（SubjectHealthOverview 内部持有 speakingId），
  // 主应用的 handleSpeak / handleStopSpeak 只服务主驾（车端演示）视角。

  // 一键执行：把建议变成车能执行的动作（建议文档 5.3）
  const handleExecuteCoachAction = (action: CoachActionSpec) => {
    setExecutedCoachActions((prev) => (prev.includes(action.id) ? prev : [...prev, action.id]));

    if (action.id === 'cabin_vent') {
      setCabinTempOverride(24.0);
    }
    if (action.navTo) {
      setActiveTab(action.navTo);
    }

    setAuditLogs((prev) => [
      createAuditEvent(
        'chat_agents',
        ['教练式一键执行'],
        action.label,
        `[教练动作] ${action.detail}`,
      ),
      ...prev,
    ]);

    const notice = `${action.label}：${action.detail}`;
    setActionNotice(notice);
    window.setTimeout(() => {
      setActionNotice((curr) => (curr === notice ? null : curr));
    }, 5000);
  };

  // 场景化触发：仅播报的场景不提供交互
  const handleTriggerScene = (scene: TriggerScene) => {
    setActiveSceneId(scene.id);
    speak(scene.speech, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false),
    });
  };

  const handlePrintReport = async () => {
    /* 受试者视角：打印的是我们那份周期健康报告 —— 单独渲染成一份独立文档再打印
       （白底、A4 分页、依据自动展开），不是把「我」页或车机外壳打出来。
       主驾（车端演示）视角仍走 demo 原有的打印。 */
    if (!isDriverView) {
      const r = await printHealthReport(healthView, healthVerdict, healthWindow, {
        onReady: () => showHealthToast('正在打开打印框，可另存为 PDF'),
      });
      showHealthToast(r === 'printed' ? '已调起打印，可另存为 PDF' : '没能准备这份报告，请稍后重试');
      return;
    }
    printReport({
      title: isDriverView ? '车端健康报告' : `${exportPerson.label} · 健康报告`,
      subtitle: isDriverView
        ? `${effectiveScenario.tripDate} · ${effectiveScenario.tripDurationMin} 分钟行程`
        : `${exportPerson.period.start} ~ ${exportPerson.period.end} · 可穿戴`,
      reportNo: isDriverView
        ? `HR-DRIVER-${effectiveScenario.tripDate.replace(/-/g, '')}`
        : `HR-${exportPerson.code}-${exportPerson.period.end.replace(/-/g, '')}`,
      generatedAt: new Date().toLocaleString('zh-CN', { hour12: false }),
    });
  };

  /**
   * 外侧产品栏「问答案例」选中 → 跳到问小P 并回填输入框。
   * 案例列表已移出车机屏，这里是唯一的选取入口。
   */
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const handlePickPresetQuestion = useCallback((question: string) => {
    setPendingQuestion(question);
    setActiveTab('voice_chat');
  }, []);

  /** 外侧产品栏跳到评审工具页（健康报告 / 行程报告 / RFI）。 */
  const handleNavigateReviewTab = useCallback(
    (tab: 'health_report' | 'trip_report' | 'rfi_eval') => {
      setActiveTab(tab);
    },
    [],
  );

  if (designPreview) {
    return <DesignSystemPreview theme={theme} />;
  }

  return (
    <div
      className={`flex h-screen flex-col overflow-hidden transition-colors ${
        theme === 'dark'
          ? 'bg-hc-d-canvas text-slate-100'
          : 'bg-hc-canvas text-hc-ink dark:text-hc-d-ink'
      }`}
    >
      {/* 真机上不显示演示工具栏（视口切换/字号档位/模型档位/工程透视）。
          那是给评审用的，生产环境不该出现。
          深浅色切换仍保留 —— 真机上用户可能想切。 */}
      {!isRealDevice && (
        <PresenterBar
          collapsed={presenterCollapsed}
          onToggleCollapse={() => setPresenterCollapsed((v) => !v)}
          subjectCode={subjectCode}
          onChangeSubject={handleChangeSubject}
          scenarioId={scenarioId}
          onSelectScenario={handleSelectScenario}
          drivingMode={drivingMode}
          onChangeDrivingMode={handleChangeDrivingMode}
          stage={stage}
          onChangeStage={setStage}
          fontScale={fontScale}
          onChangeFontScale={setFontScale}
          viewport={viewport}
          onChangeViewport={setViewport}
          modelTier={modelTier}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
          inspectorOpen={inspectorOpen}
          onToggleInspector={() => setInspectorOpen((v) => !v)}
          llmConfig={llmConfig}
          onOpenLlmSettings={() => setLlmSettingsOpen(true)}
          onNavigateTab={handleNavigateReviewTab}
          onPickPresetQuestion={handlePickPresetQuestion}
          presetQuestions={
            isDriverView
              ? effectiveScenario.presetQuestions.map((q) => ({
                  id: q.text,
                  label: q.tag,
                  question: q.text,
                }))
              : subjectPresetQuestions
          }
          cabinTempC={effectiveCabinTemp}
          onChangeCabinTemp={(c) => setCabinTempOverride(c)}
        />
      )}

      {/* API 异常自动平滑回退轻提示 */}
      {fallbackNotice && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2">
          <div className="flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900 shadow-lg dark:border-amber-800 dark:bg-amber-950/95 dark:text-amber-200">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-600" />
            <span>{fallbackNotice}</span>
          </div>
        </div>
      )}

      {/* 教练动作执行反馈；行驶中不弹 Toast，只走状态条与语音 */}
      {actionNotice && !drivingLocked && (
        <div className="fixed bottom-5 left-1/2 z-50 -translate-x-1/2">
          <div className="flex items-center gap-2 rounded-pill border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-900 shadow-lg dark:border-emerald-800 dark:bg-emerald-950/95 dark:text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{actionNotice}</span>
          </div>
        </div>
      )}

      {/* 真机上去掉演示用的外边距与内边距 —— 内容区自己管安全区 */}
      <div className={isRealDevice ? 'min-h-0 flex-1' : 'min-h-0 flex-1 px-4 py-3'}>
        <DeviceFrame
          viewport={effectiveViewport}
          theme={theme}
          activeTab={activeTab}
          onChangeTab={setActiveTab}
          userName={effectiveUser.name}
          /* ① 主驾的副标题：受试者模式下是他本人，车端演示模式下是演示乘员 */
          primaryDriverName={
            isDriverView ? DEMO_SCENARIOS[scenarioId].user.name : exportPerson.label
          }
          /* ② 家庭成员：受试者模式下尚无数据，明说「未接入」 */
          faceFamilyHint={isDriverView ? '' : '未接入'}
          faceId={effectiveUser.faceId}
          faceProfile={faceProfile}
          onChangeFaceProfile={handleChangeFaceProfile}
          drivingMode={drivingMode}
          drivingLocked={drivingLocked}
          stage={stage}
          executedSocActions={executedSocActions}
          onTriggerSocAction={handleTriggerSocAction}
          onDismissExtremeHr={() => setDrivingMode('normal_cruise')}
          onRefresh={handleRefresh}
          onSwipeBack={{
            // 手机 tab 是平级的，「返回」= 回到总览
            canGoBack: activeTab !== 'overview',
            onBack: () => setActiveTab('overview'),
            backLabel: '总览',
          }}
        >
          {drivingLocked ? (
            activeTab === 'voice_chat' ? (
              <DrivingVoicePanel verdict={verdict} theme={theme} />
            ) : (
              <DrivingMinimalView verdict={verdict} theme={theme} autoSpoken={autoSpoken} />
            )
          ) : (
            <>
              {activeTab !== 'health_report' && !(activeTab === 'overview' && !isDriverView) && (
                <CarDemoBanner
                  subjectLabel={subject.label}
                  isDemo={isDriverView}
                  theme={theme}
                  onOpenHealthReport={() => setActiveTab('health_report')}
                />
              )}
              {activeTab === 'overview' &&
                (isDriverView ? (
                  <OverviewPage
                    scenario={scenario}
                    score={scoreBreakdown}
                    modules={moduleCards}
                    watchConnected={effectiveWatchConnected}
                    drivingMode={drivingMode}
                    faceProfile={faceProfile}
                    cabinTempC={effectiveCabinTemp}
                    viewport={effectiveViewport}
                    theme={theme}
                    profileSwitchToast={profileSwitchToast}
                    onNavigate={setActiveTab}
                    stage={stage}
                    drivingLocked={drivingLocked}
                    verdict={verdict}
                    executedActions={executedCoachActions}
                    onExecuteAction={handleExecuteCoachAction}
                    speechSupported={speechSupported}
                    speaking={speaking}
                    autoSpoken={autoSpoken}
                    onSpeak={handleSpeak}
                    onStopSpeak={handleStopSpeak}
                    signalReport={processedResult.report}
                    points={processedResult.points}
                    watchAvailable={watchAvailable}
                    onToggleWatch={() => {
                      setWatchConnected((v) => !v);
                      setWatchOfflineDays(0);
                    }}
                  />
                ) : familyView ? (
                  /* FACE ID ② 家庭成员：本批数据没有家庭成员档案，如实给空状态 */
                  <FamilyMembersPage
                    person={exportPerson}
                    theme={theme}
                    viewport={effectiveViewport}
                    onBack={() => setFaceProfile('primary_driver')}
                  />
                ) : (
                  /* 受试者视角的总览页：换成「周期健康评分」站点那套 ——
                     状态总结 + 总分环 + 维度卡逐日趋势，与站点、下载版同源同口径 */
                  <SubjectHealthOverview
                    code={exportPerson.code}
                    windowKey={healthWindow}
                    onWindowChange={setHealthWindow}
                    onToast={showHealthToast}
                    onOpenReport={(anchor) => {
                      setReportAnchor(anchor ?? null);
                      setActiveTab('health_report');
                    }}
                  />
                ))}

              {activeTab === 'me' && (
                <MePage
                  person={exportPerson}
                  theme={theme}
                  viewport={effectiveViewport}
                  lastSyncAt={lastSyncAt}
                  /* 「我」页的跳转要带落点：我的关注 → 报告的洞察与建议，
                     数据来源与授权 → 报告的数据源层；主驾视角没有这套分层，仍旧只到报告页。 */
                  onOpenReport={(anchor) => {
                    if (isDriverView) {
                      setActiveTab('health_report');
                      return;
                    }
                    setReportAnchor(anchor ?? null);
                    setActiveTab('health_report');
                  }}
                  /* 受试者视角：「家庭成员」入口 = 当前主体的家人档案（当前无数据 → 空状态页）。
                     7 位受试者之间切换走顶栏「数据源」下拉，不塞在这里 —— 他们不是一家人。 */
                  onOpenMembers={
                    isDriverView
                      ? undefined
                      : () => {
                          setFaceProfile('family_member');
                          setActiveTab('overview');
                        }
                  }
                  membersLabel={isDriverView ? undefined : '家庭成员'}
                  membersValue={isDriverView ? undefined : '0 人 · 未接入'}
                  focusCount={isDriverView ? undefined : healthFocusCount}
                  /* 健康形象：受试者视角用报告页同一份维度状态（模型分析那份），
                     免得同一个维度在「我」页和报告里显示两种说法。 */
                  portraitDims={isDriverView ? undefined : healthView.score.dims}
                  onOpenExport={() => setHealthExportOpen(true)}
                  onOpenPrint={handlePrintReport}
                />
              )}

              {activeTab === 'rfi_eval' && (
                <RfiEvaluationPage
                  user={effectiveUser}
                  signalReport={processedResult.report}
                  watchAvailable={watchAvailable}
                  watchConnected={effectiveWatchConnected}
                  hasMedicalHistory={effectiveHasMedical}
                  modelTier={modelTier}
                  llmConfig={llmConfig}
                  rfiAiReview={rfiAiReview}
                  isReviewGenerating={isReviewGenerating}
                  onGenerateRfiReview={handleGenerateRfiReview}
                  onSelectRfiCombo={handleSelectRfiCombo}
                  onTriggerExtremeHrDemo={() => handleChangeDrivingMode('extreme_hr')}
                  onOpenLlmSettings={() => setLlmSettingsOpen(true)}
                  viewport={effectiveViewport}
                  theme={theme}
                />
              )}

              {activeTab === 'trip_report' && (
                <TripReportPage
                  scenario={effectiveScenario}
                  processedPoints={processedResult.points}
                  signalReport={processedResult.report}
                  activeReport={activeReport}
                  modelTier={modelTier}
                  watchConnected={effectiveWatchConnected}
                  respSynthNote={respSynthNote}
                  isRegenerating={isRegenerating}
                  streamingFactsPreview={streamingFactsPreview}
                  onRegenerateReport={handleRegenerateReport}
                  viewport={effectiveViewport}
                  theme={theme}
                />
              )}

              {activeTab === 'health_report' &&
                (isDriverView ? (
                  <DriverHealthReport
                    scenario={effectiveScenario}
                    score={scoreBreakdown}
                    modules={moduleCards}
                    verdict={verdict}
                    activeReport={activeReport}
                    signalReport={processedResult.report}
                    watchConnected={effectiveWatchConnected}
                    hasMedicalHistory={effectiveHasMedical}
                    viewport={effectiveViewport}
                    theme={theme}
                    onExport={() => setHealthExportOpen(true)}
                  />
                ) : familyView ? (
                  <FamilyMembersPage
                    person={exportPerson}
                    theme={theme}
                    viewport={effectiveViewport}
                    onBack={() => setFaceProfile('primary_driver')}
                  />
                ) : (
                  /* 受试者的健康报告：站点那套四层报告（概览 / 指标详情 / 洞察与建议 / 趋势） */
                  <SubjectHealthReport
                    code={exportPerson.code}
                    windowKey={healthWindow}
                    onWindowChange={setHealthWindow}
                    onToast={showHealthToast}
                    anchor={reportAnchor}
                    onBack={() => {
                      setReportAnchor(null);
                      setActiveTab('overview');
                    }}
                    onOpenAssistant={() => setActiveTab('voice_chat')}
                    onChangeSubject={handleChangeSubject}
                  />
                ))}

              {/* 健康报告文件导出：渲染在屏幕框内，铺满车机屏；总览页与报告页都可打开 */}
              <HealthReportExportModal
                open={healthExportOpen}
                title={isDriverView ? '主驾 · 健康报告' : `${exportPerson.label} · 健康报告`}
                subtitle={
                  isDriverView
                    ? `${effectiveScenario.tripDate} · ${effectiveScenario.tripDurationMin} 分钟行程`
                    : `${exportPerson.period.start} ~ ${exportPerson.period.end} · 可穿戴`
                }
                reportNo={
                  isDriverView
                    ? `HR-DRIVER-${effectiveScenario.tripDate.replace(/-/g, '')}`
                    : `HR-${exportPerson.code}-${exportPerson.period.end.replace(/-/g, '')}`
                }
                theme={theme}
                viewport={effectiveViewport}
                onClose={() => setHealthExportOpen(false)}
                onLocalExport={handleLocalExport}
              >
                {isDriverView ? (
                  <DriverReportPreview
                    scenario={effectiveScenario}
                    score={scoreBreakdown}
                    verdict={verdict}
                    activeReport={activeReport}
                    signalReport={processedResult.report}
                  />
                ) : (
                  <SubjectReportPreview
                    view={healthView}
                    verdict={healthVerdict}
                    windowLabel={healthWindow === 'whole' ? undefined : healthWindowLabel}
                  />
                )}
              </HealthReportExportModal>

              {activeTab === 'trends_sources' &&
                (isDriverView ? (
                  /* 主驾（车端演示）视角：demo 原有的行程趋势与多源接入演示 */
                  <TrendsSourcesPage
                    scenario={effectiveScenario}
                    score={scoreBreakdown}
                    watchConnected={effectiveWatchConnected}
                    watchAvailable={watchAvailable}
                    watchOfflineDays={isFamilyMode ? 0 : watchOfflineDays}
                    hasMedicalHistory={effectiveHasMedical}
                    onToggleWatch={() => {
                      setWatchConnected((v) => !v);
                      setWatchOfflineDays(0);
                    }}
                    onChangeOfflineDays={setWatchOfflineDays}
                    onImportCheckup={handleImportCheckup}
                    viewport={effectiveViewport}
                    theme={theme}
                  />
                ) : familyView ? (
                  <FamilyMembersPage
                    person={exportPerson}
                    theme={theme}
                    viewport={effectiveViewport}
                    onBack={() => setFaceProfile('primary_driver')}
                  />
                ) : (
                  /* 受试者视角：换成我们自己的健康分析 —— 逐日趋势、数据完整度、
                     数据源覆盖与跨源对照（7 位受试者用下拉框切换） */
                  <SubjectTrendsSourcesPage
                    code={exportPerson.code}
                    windowKey={healthWindow}
                    onWindowChange={setHealthWindow}
                    onChangeSubject={handleChangeSubject}
                    theme={theme}
                    viewport={effectiveViewport}
                  />
                ))}

              {activeTab === 'voice_chat' &&
                (isDriverView ? (
                  <VoiceChatPage
                    scenario={effectiveScenario}
                    signalReport={processedResult.report}
                    score={scoreBreakdown}
                    watchConnected={effectiveWatchConnected}
                    hasMedicalHistory={effectiveHasMedical}
                    modelTier={modelTier}
                    llmConfig={llmConfig}
                    messages={messages}
                    isSending={isSending}
                    onSendMessage={handleSendChat}
                    onResetChat={() => {
                      chatAbortRef.current?.abort();
                      setIsSending(false);
                      setMessages([createWelcomeMessage(scenario, review)]);
                    }}
                    onExecuteAgentTool={handleExecuteAgentTool}
                    pendingQuestion={pendingQuestion}
                    viewport={effectiveViewport}
                    theme={theme}
                  />
                ) : familyView ? (
                  <FamilyMembersPage
                    person={exportPerson}
                    theme={theme}
                    viewport={effectiveViewport}
                    onBack={() => setFaceProfile('primary_driver')}
                  />
                ) : (
                  /* 受试者侧的「问小P」：车机那套界面 + 这位受试者当前统计窗口的真实分析数据。
                     不讲车端演示剧本（否则页面 89 分、助手讲的是别人的行程数据） */
                  <SubjectVoiceChatPage
                    code={exportPerson.code}
                    windowKey={healthWindow}
                    onToast={showHealthToast}
                    pendingQuestion={pendingQuestion}
                    onPendingHandled={() => setPendingQuestion(null)}
                    viewport={effectiveViewport}
                    theme={theme}
                  />
                ))}

              {/* 受试者页面（站点那套）的轻提示：下载报告、窗口切换等反馈 */}
              {healthToast && (
                <div className="pointer-events-none fixed bottom-8 left-1/2 z-[70] -translate-x-1/2 rounded-pill bg-[#262522]/90 px-4 py-2 text-tag text-white shadow-lg">
                  {healthToast}
                </div>
              )}
            </>
          )}
        </DeviceFrame>
      </div>

      {/* 右侧可折叠：工程与安全透视抽屉 */}
      <TechInspector
        open={inspectorOpen}
        presenterCollapsed={presenterCollapsed}
        onClose={() => setInspectorOpen(false)}
        scenario={effectiveScenario}
        activeReport={activeReport}
        signalReport={processedResult.report}
        score={scoreBreakdown}
        modelTier={modelTier}
        quantTier={quantTier}
        onChangeQuantTier={setQuantTier}
        llmConfig={llmConfig}
        lastTtftMs={lastTtftMs}
        lastTotalMs={lastTotalMs}
        auditLogs={auditLogs}
        theme={theme}
        viewport={effectiveViewport}
        watchAvailable={watchAvailable}
        watchConnected={effectiveWatchConnected}
        hasMedicalHistory={effectiveHasMedical}
        onSelectRfiCombo={handleSelectRfiCombo}
        respSynthApplied={respSynth.applied}
        respSynthParams={respSynth.params}
        onChangeRespSynthParams={(next) => setRespSynth((prev) => ({ ...prev, params: next }))}
        onApplyRespSynth={() => setRespSynth((prev) => ({ ...prev, applied: true }))}
        onResetRespSynth={() => setRespSynth((prev) => ({ ...prev, applied: false }))}
        speechSupported={speechSupported}
        activeSceneId={activeSceneId}
        onTriggerScene={handleTriggerScene}
      />

      {/* 右上角：端侧模型档位与国产大模型 API 设置弹窗 */}
      <LLMSettingsModal
        open={llmSettingsOpen}
        config={llmConfig}
        modelTier={modelTier}
        onChangeModelTier={(nextTier) => {
          setModelTier(nextTier);
          setStreamingFactsPreview(null);
          setLastTtftMs(scenario.aiReportTemplates[nextTier].latencyMs);
        }}
        theme={theme}
        onClose={() => setLlmSettingsOpen(false)}
        onSave={setLlmConfig}
      />
    </div>
  );
}
