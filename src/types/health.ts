export type DataTier = 'L1_BASE' | 'L2_WATCH' | 'L3_MEDICAL';
export type ViewportMode = 'car_landscape' | 'mobile_portrait';
export type ModelTier = '10B_STANDARD' | '30B_PRO';
export type QuantTier = '3B_INT4' | '7B_INT4' | '10B_XCCP2';
export type DrivingMode = 'normal_cruise' | 'high_load' | 'extreme_hr';
export type FaceProfileMode = 'primary_driver' | 'family_member';
export type ThemeMode = 'light' | 'dark';
export type NavTab =
  | 'overview'
  | 'health_report'
  | 'trip_report'
  | 'trends_sources'
  | 'voice_chat'
  | 'rfi_eval'
  | 'me';
export type ScenarioId = 'S1' | 'S2' | 'S3' | 'S4';

/** 单秒或采样生理时序数据点（完全兼容 example.csv） */
export interface SignalPoint {
  sec: number; // 0, 1, 2...
  timestamp: string; // "00:00:00"
  hr: number | null; // 心率 (bpm)
  rr: number | null; // 独立呼吸率 (次/分)，example.csv 为 null
  meanNN: number | null; // ms
  sdnn: number | null; // ms
  rmssd: number | null; // ms
  sqi?: number; // 信号质量 0~1
  isColdStart?: boolean; // 是否属于 0-30s 冷启动区
  coldStartPhase?: 'empty' | 'ramp_up' | 'stable';
  isFrozen?: boolean; // 是否检测到局部帧冻结
  frozenChannel?: string[]; // 冻结的通道列表
}

/** 冻结帧区间描述 */
export interface FrozenSegment {
  channel: 'hr' | 'meanNN' | 'rmssd';
  startSec: number;
  endSec: number;
  durationSec: number;
  value: number;
}

/** 信号前置质控诊断结果（SOC 快路径） */
export interface SignalQualityReport {
  totalPoints: number;
  validHrCount: number;
  hrCoveragePct: number; // e.g. 94.5
  validRmssdCount: number;
  rmssdCoveragePct: number;
  hasRespiratoryChannel: boolean;
  validRrCount: number;
  rrCoveragePct: number;
  coldStartEmptyEndSec: number; // e.g. 9 (前10s空值: 0-9s)
  coldStartFilterSec: number; // 默认 30s
  meanHrValid: number | null; // 有效段均值
  minHrValid: number | null;
  maxHrValid: number | null;
  meanRmssdValid: number | null;
  meanSdnnValid: number | null;
  meanRrValid: number | null;
  frozenFrameCount: number; // 心率通道冻结帧秒数
  frozenFramePct: number;
  frozenSegments: FrozenSegment[];
  hrFrozenSegments: FrozenSegment[];
  phaseLagSec: number | null; // HR 与 60000/MeanNN 的互相关滞后秒数（如 22s）
  phaseLagCorrelation: number | null;
  rmssdExceedsEcgNorm: boolean; // RMSSD > 75ms 时提示 PRV 短窗不可直接对标 ECG 5分钟常模
  avgSqi: number;
  diagnostics: string[];
}

/** 智能手表多源融合摘要 */
export interface WatchExportData {
  deviceName: string;
  syncWindowDays: number;
  lastSyncHoursAgo: number; // 用于时间衰减系数 alpha(t) = exp(-lambda * t_days)
  avgSleepHours: number; // 夜间平均睡眠时长
  deepSleepPct: number;
  minSpo2Pct: number; // 夜间最低血氧
  avgSpo2Pct: number;
  nightHrBpm: number; // 夜间静息心率
  dayNightHrDiffBpm: number; // 昼夜心率差值
  morningSkinTempDeltaC: number; // 晨间皮温较基线偏移 (°C)
  dailyStepsAvg: number;
  watchOffsetBpm: number; // 同车配对偏倚校准值 (如 -1.2 bpm)
  homeBpSystolic?: number; // 家庭袖带晨起收缩压均值 (mmHg)
  homeBpDiastolic?: number; // 家庭袖带晨起舒张压均值 (mmHg)
}

/** 用户多乘员隔离健康档案（FACE ID 绑定） */
export interface UserProfile {
  faceId: string;
  name: string;
  roleLabel: string; // 如 "主驾" / "家庭成员"
  age: number;
  gender: 'M' | 'F';
  baselineDays: number; // 已累计有效基线天数（<7 天处于建档冷启动）
  baselineHR: number; // 个人静息心率基线 (bpm)
  baselineRMSSD: number; // 个人 PRV 基线 (ms)
  baselineRR?: number; // 个人呼吸基线 (次/分)
  watchConnected: boolean; // 默认是否接入智能手表
  watchOffsetBpm?: number; // 同车配对偏倚校准值
  watchData?: WatchExportData;
  medicalHistory: string[]; // 如 ["高血压", "轻度脂肪肝"]
  medications: string[]; // 如 ["氨氯地平（降压药）"]
  checkupReport?: {
    uploadDate: string;
    fileName: string;
    hospital: string;
    extractedFindings: {
      item: string;
      value: string;
      status: 'normal' | 'high' | 'attention';
    }[];
  };
}

/** 双轨一致性评分详细拆解 */
export interface DualTrackScoreBreakdown {
  isColdStartBuilding: boolean;
  baselineDays: number;
  baseSkeletonScore: number | null; // S_base
  rawWatchResidual: number; // R_adv (裁剪前)
  clippedWatchResidual: number; // Clip(R_adv, -10, +10)
  alphaConfidence: number; // alpha in [0, 1]
  effectiveWatchDelta: number; // alpha * Clip(R_adv, -10, +10)
  finalScore: number | null; // S_total
  coverageUnlocked: number; // 解锁模块数
  coverageTotal: number; // 总模块数 (6)
  coverageText: string; // 如 "4/6 核心模块"
  baseComponents: {
    label: string;
    score: number;
    weight: number;
    detail: string;
  }[];
  residualReasons: {
    factor: string;
    delta: number;
    detail: string;
  }[];
  highRiskBypassAlerts: {
    title: string;
    level: 'high' | 'medium';
    detail: string;
    action: string;
  }[];
  hrDeltaPct: number | null;
  rmssdDeltaPct: number | null;
  recoveryDirection: 'improving' | 'stable' | 'needs_rest' | 'building';
  recoveryLabel: string;
}

/** 单个微体检模块输出 */
export interface HealthModuleCard {
  id: 'cardio' | 'fatigue' | 'autonomic' | 'respiration' | 'sleep' | 'chronic_special';
  title: string;
  unlocked: boolean;
  unlockHint?: string;
  tierSource: '车端 OMS' | '车端 + 手表' | '多源 + 病史';
  status: 'optimal' | 'normal' | 'attention' | 'building';
  primaryMetric: string;
  secondaryMetric?: string;
  summary: string;
  disclaimer?: string;
}

/** 医学指南引用片段 */
export interface GuidelineSnippet {
  id: string;
  title: string;
  organization: string;
  year: number;
  category: 'hypertension' | 'fatigue' | 'sleep' | 'respiration' | 'metabolic' | 'prv_methodology';
  excerpt: string;
  recommendation: string;
}

/** 安全门控单条审计记录 */
export interface SafetyAuditEvent {
  id: string;
  timestamp: string;
  triggerType: 'input_gate' | 'output_gate' | 'f2_check' | 'chat_agents' | 'soc_fast_path';
  matchedKeywords: string[];
  originalSnippet: string;
  actionTaken: string;
}

/**
 * 门控状态。
 *
 * `unverified` 是关键：没有上下文就无法检查的门控必须如实报告「未验证」，
 * 而不是假装「已通过」。把没检查的东西显示成通过，在医疗场景里是危险的。
 */
export type SafetyGateStatus = 'passed' | 'intercepted' | 'unverified';

/** 审计所需的上下文。缺哪项，对应门控就是 unverified。 */
export interface SafetyAuditContext {
  /** 是否要求输出遵循四段式结构（约束生成门控用）。 */
  requireFourSection?: boolean;
  /** 本次会话已写入的审计事件数（状态留痕门控用）。 */
  auditEventsWritten?: number;
  /** 降级状态（降级隔离门控用）。 */
  degradation?: {
    /** 端侧离线推理是否生效。 */
    offline: boolean;
    /** 本次缺失的传感通道。 */
    missingChannels: string[];
  };
  /** 上下文里出现过的数值，用于数字可追溯率。 */
  contextNumbers?: number[];
}

/** 数字可追溯率：输出里的数值有多少能在上下文里找到。 */
export interface NumberTraceability {
  /** 输出里出现的数值个数。 */
  total: number;
  /** 其中能在上下文里找到的个数。 */
  traced: number;
  /** traced / total，total 为 0 时为 null。 */
  rate: number | null;
  /** 无法追溯的数值。 */
  untraced: number[];
}

/** 六类安全门控检查结果 */
export interface SafetyCheckResult {
  passed: boolean;
  intercepted: boolean;
  matchedRedLines: string[];
  sanitizedText: string;
  gates: {
    key: string;
    label: string;
    status: SafetyGateStatus;
    detail: string;
  }[];
  /** 数字可追溯率。上下文没给数值时为 null —— 不再返回编造的分数。 */
  traceability: NumberTraceability | null;
}

/** 四段式受控大模型报告 */
export interface StructuredAIReport {
  generatedBy: ModelTier;
  latencyMs: number;
  facts: string;
  possibleCauses: string[];
  actionableAdvice: {
    text: string;
    citationId?: string;
    citation?: string;
  }[];
  medicalBoundary: string;
  guidelineIds: string[];
  safetyAudit: {
    /** 数字可追溯率。null = 未提供上下文数值，不编造分数。 */
    traceability: NumberTraceability | null;
    /** 已通过的门控标签。 */
    gatesPassed: string[];
    /** 未能验证的门控标签 —— 界面必须如实显示「未验证」。 */
    unverifiedGates: string[];
    /** 被拦截的门控数。 */
    interceptedCount: number;
  };
}

/** 多周期趋势数据 */
export interface MultiPeriodTrends {
  daily: { label: string; hr: number; rmssd: number; baselineHr: number; watchHr?: number }[];
  weekly: { label: string; hr: number; rmssd: number; baselineHr: number; sleepHours?: number }[];
  monthly: { label: string; hr: number; rmssd: number; baselineHr: number; sleepHours?: number }[];
  circadian24h: { hour: string; hr: number; normalLow: number; normalHigh: number }[];
}

/** 完整演示剧本包 */
export interface DemoScenario {
  id: ScenarioId;
  shortTitle: string;
  label: string;
  subtitle: string;
  tier: DataTier;
  tripDate: string;
  tripTimeRange: string;
  tripDurationMin: number;
  tripRoute: string;
  cabinTempC: number;
  outsideWeather: string;
  aqiText: string;
  weatherTip: string;
  user: UserProfile;
  signals: SignalPoint[];
  trends: MultiPeriodTrends;
  presetQuestions: {
    tag: string;
    text: string;
    isRedLineTest?: boolean;
  }[];
  aiReportTemplates: Record<ModelTier, StructuredAIReport>;
}

/** 大模型运行配置（默认内置兜底模式，支持多家国产大模型 OpenAI 兼容 API 热切换） */
export type LLMMode = 'fallback' | 'api';
export type LLMProviderPreset =
  'qwen' | 'deepseek' | 'zhipu' | 'moonshot' | 'doubao' | 'siliconflow' | 'custom';

export interface LLMConfig {
  mode: LLMMode;
  provider: LLMProviderPreset;
  baseUrl: string;
  apiKey: string;
  modelName: string;
  temperature?: number;
}

export interface SavedLLMProfile {
  id: string;
  name: string;
  provider: LLMProviderPreset;
  baseUrl: string;
  apiKey: string;
  modelName: string;
  temperature?: number;
}

/** 问答对话消息 */
export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isStreaming?: boolean;
  modelLabel?: string;
  latencyMs?: number;
  safetyIntercepted?: boolean;
  matchedRedLines?: string[];
  citations?: string[];
  /** 六道门控的实际状态（含 unverified），来自 safetyGuard.auditModelOutput。 */
  safetyGates?: SafetyCheckResult['gates'];
  /** 数字可追溯率。null = 未提供上下文数值。 */
  traceability?: NumberTraceability | null;
  /** RFI B47 要求的结论三要素溯源（来源记录 / 数据时段 / 适用限制） */
  provenance?: {
    sourceRecord: string;
    timeWindow: string;
    limitation: string;
  };
  /** RFI B47 要求的主动追问缺失信息 */
  followUpQuestion?: string;
  /** Agent 推理与本地工具检索链路（展示智能体编排过程） */
  agentSteps?: string[];
  /** 针对主动追问的快捷多轮回复选项 */
  quickReplies?: string[];
  /** Agent 建议或执行的一键工具动作（座舱联动 / 切页 / 复制复诊卡 / 融合手表） */
  toolActions?: {
    id:
      | 'cabin_ac_vent'
      | 'open_trip_report'
      | 'toggle_watch'
      | 'copy_visit_summary'
      | 'trigger_soc_alert';
    label: string;
    detail?: string;
  }[];
  /** 可一键复制给医生的 30 秒结构化复诊摘要文本 */
  visitSummaryText?: string;
}

/** 行程阶段：上车前 / 行驶中 / 行程后 / 非行驶时间（建议文档 5.4 阶段体验） */
export type TripStage = 'pre_trip' | 'driving' | 'post_trip' | 'off_duty';

/** 教练式一键执行动作：把建议变成车能执行的动作（建议文档 5.3） */
export type CoachActionId =
  | 'rest_seat'
  | 'cabin_vent'
  | 'nav_service'
  | 'phone_bedtime'
  | 'breath_guide'
  | 'seek_care'
  | 'acknowledge'
  | 'view_progress';

/** 全局字号档位（建议文档 4.1） */
export type FontScaleLevel = 'std' | 'large' | 'xlarge';
