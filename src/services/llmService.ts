import { getGuidelinesByIds } from '../data/guidelines';
import { auditModelOutput, inspectUserInput } from '../engine/safetyGuard';
import type {
  ChatMessage,
  DemoScenario,
  DualTrackScoreBreakdown,
  LLMConfig,
  LLMProviderPreset,
  ModelTier,
  NumberTraceability,
  SafetyCheckResult,
  SavedLLMProfile,
  SignalQualityReport,
  UserProfile,
} from '../types/health';

const STORAGE_KEY = 'healthcopilot_llm_config_v1';
const PROFILES_STORAGE_KEY = 'healthcopilot_llm_profiles_v1';

export const LLM_PROVIDER_PRESETS: Record<
  LLMProviderPreset,
  { label: string; shortLabel: string; baseUrl: string; defaultModel: string; hint: string }
> = {
  qwen: {
    label: '通义千问 Qwen（阿里云 DashScope）',
    shortLabel: '通义千问',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    defaultModel: 'qwen-plus',
    hint: '推荐模型：qwen-plus / qwen-max / qwen-turbo / qwen2.5-7b-instruct',
  },
  deepseek: {
    label: 'DeepSeek（深度求索）',
    shortLabel: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    defaultModel: 'deepseek-chat',
    hint: '推荐模型：deepseek-chat / deepseek-reasoner',
  },
  zhipu: {
    label: '智谱 GLM（BigModel）',
    shortLabel: '智谱 GLM',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    defaultModel: 'glm-4-plus',
    hint: '推荐模型：glm-4-plus / glm-4-air / glm-4-flash',
  },
  moonshot: {
    label: '月之暗面 Kimi（Moonshot）',
    shortLabel: 'Kimi',
    baseUrl: 'https://api.moonshot.cn/v1',
    defaultModel: 'moonshot-v1-8k',
    hint: '推荐模型：moonshot-v1-8k / moonshot-v1-32k / kimi-k2-0711-preview',
  },
  doubao: {
    label: '豆包大模型（火山引擎方舟 Ark）',
    shortLabel: '豆包 Ark',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    defaultModel: 'doubao-1-5-pro-32k-250115',
    hint: '推荐填写方舟推理接入点 ID（ep-xxx）或模型名 doubao-1-5-pro-32k',
  },
  siliconflow: {
    label: '硅基流动 SiliconFlow（多模型聚合）',
    shortLabel: '硅基流动',
    baseUrl: 'https://api.siliconflow.cn/v1',
    defaultModel: 'Qwen/Qwen2.5-7B-Instruct',
    hint: '推荐模型：Qwen/Qwen2.5-7B-Instruct / deepseek-ai/DeepSeek-V3',
  },
  custom: {
    label: '自定义 OpenAI 兼容端点（Ollama / vLLM / 内网）',
    shortLabel: '自定义/本地',
    baseUrl: 'http://localhost:11434/v1',
    defaultModel: 'qwen2.5:7b',
    hint: '支持端侧本地 Ollama、vLLM、OneAPI 或医院/车厂私有推理网关',
  },
};

const VALID_PROVIDERS: LLMProviderPreset[] = [
  'qwen',
  'deepseek',
  'zhipu',
  'moonshot',
  'doubao',
  'siliconflow',
  'custom',
];

export const DEFAULT_LLM_CONFIG: LLMConfig = {
  mode: 'fallback',
  provider: 'qwen',
  baseUrl: LLM_PROVIDER_PRESETS.qwen.baseUrl,
  apiKey: '',
  modelName: LLM_PROVIDER_PRESETS.qwen.defaultModel,
  temperature: 0.3,
};

export function loadLLMConfig(): LLMConfig {
  if (typeof window === 'undefined') return DEFAULT_LLM_CONFIG;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_LLM_CONFIG;
    const parsed = JSON.parse(raw) as Partial<LLMConfig>;
    const provider = VALID_PROVIDERS.includes(parsed.provider as LLMProviderPreset)
      ? (parsed.provider as LLMProviderPreset)
      : 'qwen';
    const temp =
      typeof parsed.temperature === 'number' && !Number.isNaN(parsed.temperature)
        ? Math.min(1, Math.max(0, parsed.temperature))
        : 0.3;
    return {
      mode: parsed.mode === 'api' ? 'api' : 'fallback',
      provider,
      baseUrl:
        typeof parsed.baseUrl === 'string' && parsed.baseUrl
          ? parsed.baseUrl
          : LLM_PROVIDER_PRESETS[provider].baseUrl,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      modelName:
        typeof parsed.modelName === 'string' && parsed.modelName
          ? parsed.modelName
          : LLM_PROVIDER_PRESETS[provider].defaultModel,
      temperature: temp,
    };
  } catch {
    return DEFAULT_LLM_CONFIG;
  }
}

export function saveLLMConfig(config: LLMConfig): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // 忽略浏览器隐私模式存储限制
  }
}

export function loadSavedLLMProfiles(): SavedLLMProfile[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PROFILES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedLLMProfile[]) : [];
  } catch {
    return [];
  }
}

export function saveLLMProfile(profile: SavedLLMProfile): SavedLLMProfile[] {
  const existing = loadSavedLLMProfiles();
  const next = [profile, ...existing.filter((p) => p.id !== profile.id)].slice(0, 8);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // 忽略存储限制
    }
  }
  return next;
}

export function deleteLLMProfile(id: string): SavedLLMProfile[] {
  const next = loadSavedLLMProfiles().filter((p) => p.id !== id);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(PROFILES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // 忽略存储限制
    }
  }
  return next;
}

export function clearStoredApiKey(config: LLMConfig): LLMConfig {
  const next: LLMConfig = { ...config, apiKey: '' };
  saveLLMConfig(next);
  return next;
}

export interface ConnectionTestResult {
  ok: boolean;
  latencyMs: number;
  message: string;
}

export async function testLLMConnection(config: LLMConfig): Promise<ConnectionTestResult> {
  if (!config.baseUrl.trim()) {
    return { ok: false, latencyMs: 0, message: '请先填写 Base URL' };
  }
  if (
    !config.apiKey.trim() &&
    !config.baseUrl.includes('localhost') &&
    !config.baseUrl.includes('127.0.0.1')
  ) {
    return { ok: false, latencyMs: 0, message: '请先填写 API Key' };
  }

  const endpoint = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12000);
  const startedAt = performance.now();

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(config.apiKey.trim() ? { Authorization: `Bearer ${config.apiKey.trim()}` } : {}),
      },
      body: JSON.stringify({
        model: config.modelName.trim() || 'qwen-plus',
        messages: [{ role: 'user', content: '请回复：OK' }],
        max_tokens: 8,
        stream: false,
      }),
      signal: controller.signal,
    });

    const latencyMs = Math.round(performance.now() - startedAt);
    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      return {
        ok: false,
        latencyMs,
        message: `HTTP ${res.status}：${errText.slice(0, 120) || '鉴权或模型名校验失败'}`,
      };
    }

    return {
      ok: true,
      latencyMs,
      message: `连接成功（模型 ${config.modelName} 响应正常，延迟 ${latencyMs} ms）`,
    };
  } catch (err) {
    const latencyMs = Math.round(performance.now() - startedAt);
    const isAbort = err instanceof DOMException && err.name === 'AbortError';
    return {
      ok: false,
      latencyMs,
      message: isAbort
        ? '请求超时（>12s），请检查网络或端点地址'
        : '网络请求受限（可能触发浏览器 CORS 跨域策略或端点不可达），演示时将自动回退内置流式模式',
    };
  } finally {
    window.clearTimeout(timeout);
  }
}

export interface MedicalPromptContext {
  scenario: DemoScenario;
  user: UserProfile;
  signalReport: SignalQualityReport;
  score: DualTrackScoreBreakdown;
  watchConnected: boolean;
  watchOfflineDays: number;
  hasMedicalHistory: boolean;
  modelTier: ModelTier;
}

export function buildMedicalSystemPrompt(ctx: MedicalPromptContext): string {
  const {
    scenario,
    user,
    signalReport,
    score,
    watchConnected,
    watchOfflineDays,
    hasMedicalHistory,
  } = ctx;
  const guidelineIds = scenario.aiReportTemplates[ctx.modelTier].guidelineIds;
  const guidelines = getGuidelinesByIds(guidelineIds);

  const guidelineBlock = guidelines
    .map((g) => `- ${g.title}（${g.organization}, ${g.year}）：${g.excerpt}`)
    .join('\n');

  return [
    '你是小鹏汽车车端「健康管家 · HealthCopilot」医疗健康智能体（由中国科学院杭州医学研究所人工智能与智慧医疗中心联合研发）。',
    '',
    '【绝对医疗合规红线】',
    '1. 严禁做出任何临床疾病确诊（如“您患有房颤/心脏病/癌症/睡眠呼吸暂停”），严禁开具处方或建议加减/停用药物。',
    '2. 车端 rPPG 与手表 PPG 派生的变异指标统一称为“脉搏率变异性（PRV）”，短窗 PRV 绝对值不宜直接对标 5 分钟 ECG 常模，仅作个人纵向对比。',
    '3. 严禁由 HRV/PRV 反推呼吸率；若当前无独立呼吸通道，须诚实说明“当前样本未接入呼吸通道”。',
    '4. 车端摄像头无法检测贫血、白细胞、血糖或血脂；用户询问此类超出物理传感边界的问题时，须诚实说明边界并引导导入血常规/体检报告或家用血糖仪。',
    '',
    '【强制四段式输出结构与多轮问诊能力】',
    '结合此前多轮对话中用户补充的生活方式、具体自测数值（如睡眠小时数、家庭血压）与症状信息，分 4 段简洁专业回复：',
    '1. 数据客观事实（引用精确数值、基线对比与数据时段）',
    '2. 可能原因分析（结合用户本轮及前几轮补充的信息，非病理诱因优先；有病史则关联分析）',
    '3. 可执行低风险建议（具体到可执行动作，引用下方权威指南，禁止编造文献）',
    '4. 就医与非诊断边界提示',
    '',
    '【当前乘员与行程实时上下文】',
    `- 乘员档案：${user.name}（${user.faceId}，${user.age}岁，累计建档 ${user.baselineDays} 天）`,
    `- 个人静息基线：心率 ${user.baselineHR} bpm，PRV(RMSSD) ${user.baselineRMSSD} ms`,
    `- 本次行程：${scenario.tripDurationMin} 分钟（${scenario.tripRoute}），心率有效覆盖率 ${signalReport.hrCoveragePct}%，均值 ${signalReport.meanHrValid ?? '--'} bpm，PRV 均值 ${signalReport.meanRmssdValid ?? '--'} ms`,
    `- 独立呼吸通道：${signalReport.hasRespiratoryChannel ? `已接入（均值 ${signalReport.meanRrValid} 次/分）` : '未接入'}`,
    `- 信号质控：已过滤前 30s 冷启动；冻结帧 ${signalReport.hrFrozenSegments.length} 处；HR/MeanNN 相位差 ${signalReport.phaseLagSec ?? 0}s`,
    `- 双轨一致性评分：${score.isColdStartBuilding ? '个人基线建档中（<7天不强行打分）' : `核心骨架分 ${score.baseSkeletonScore} + 进阶修正 ${score.effectiveWatchDelta} = 综合 ${score.finalScore} 分`}`,
    `- 智能手表状态：${watchConnected && user.watchData ? `已融合（断流 ${watchOfflineDays} 天，α=${score.alphaConfidence}，均睡 ${user.watchData.avgSleepHours}h，最低血氧 ${user.watchData.minSpo2Pct}%）` : '未连接'}`,
    `- 既往病史与体检：${hasMedicalHistory ? `病史[${user.medicalHistory.join('、')}]，用药[${user.medications.join('、')}]` : '无已知慢病史'}`,
    '',
    '【可引用 VIP Doctor 医学指南片段】',
    guidelineBlock,
  ].join('\n');
}

export interface SessionMemory {
  turnCount: number;
  mentionedLateSleep: boolean;
  mentionedCaffeine: boolean;
  mentionedSnoringOrDryMouth: boolean;
  mentionedHomeBp: boolean;
  mentionedSymptoms: boolean;
  mentionedExerciseOrDiet: boolean;
  extractedSleepHours: string | null;
  extractedBpReading: string | null;
  disclosedFacts: string[];
}

/** 导出供 UI 实时渲染「Agent 多轮问诊记忆画像板」 */
export function extractSessionMemory(
  history: ChatMessage[],
  currentQuery = '',
  hasMedicalHistory = false,
): SessionMemory {
  const userTexts = [
    ...history.filter((m) => m.role === 'user').map((m) => m.content),
    ...(currentQuery ? [currentQuery] : []),
  ];
  const combined = userTexts.join(' ');
  const mentionedLateSleep = /熬夜|晚睡|1点|2点|凌晨|失眠|睡得晚|睡不够|睡了\s*\d/.test(combined);
  const mentionedCaffeine = /咖啡|美式|拿铁|浓茶|奶茶|提神/.test(combined);
  const mentionedSnoringOrDryMouth = /打鼾|打呼|口干|憋醒|张口呼吸/.test(combined);
  const mentionedHomeBp =
    hasMedicalHistory ||
    /袖带|测过血压|血压\s*\d{2,3}|1[2-7]\d\s*\/\s*[6-9]\d|降压药|氨氯地平/.test(combined);
  const mentionedSymptoms = /胸闷|心慌|心悸|头晕|气短|乏力|犯困|累/.test(combined);
  const mentionedExerciseOrDiet = /运动|跑步|快走|饮食|减脂|盐|碳水|加班|久坐/.test(combined);

  // 实体抽取：用户自述睡眠小时数 & 自测血压数值
  const sleepMatch = combined.match(/睡了?\s*(\d(?:\.\d)?)\s*(?:个)?小时/);
  const bpMatch = combined.match(/(1[1-9]\d)\s*[/／]\s*([6-9]\d|1[0-2]\d)/);
  const extractedSleepHours = sleepMatch ? `${sleepMatch[1]} 小时` : null;
  const extractedBpReading = bpMatch ? `${bpMatch[1]}/${bpMatch[2]} mmHg` : null;

  const disclosedFacts: string[] = [];
  if (extractedSleepHours) disclosedFacts.push(`自述睡眠 ${extractedSleepHours}`);
  else if (mentionedLateSleep) disclosedFacts.push('近期熬夜/入睡偏晚');
  if (mentionedCaffeine) disclosedFacts.push('日间摄入咖啡/浓茶');
  if (mentionedSnoringOrDryMouth) disclosedFacts.push('夜间打鼾或晨起口干');
  if (extractedBpReading) disclosedFacts.push(`自测血压 ${extractedBpReading}`);
  else if (mentionedHomeBp) disclosedFacts.push('家庭血压/降压用药背景');
  if (mentionedSymptoms) disclosedFacts.push('主观疲劳或轻度不适');
  if (mentionedExerciseOrDiet) disclosedFacts.push('关注饮食与运动干预');

  return {
    turnCount: userTexts.length,
    mentionedLateSleep,
    mentionedCaffeine,
    mentionedSnoringOrDryMouth,
    mentionedHomeBp,
    mentionedSymptoms,
    mentionedExerciseOrDiet,
    extractedSleepHours,
    extractedBpReading,
    disclosedFacts,
  };
}

function buildVisitSummaryText(ctx: MedicalPromptContext, mem: SessionMemory): string {
  const { scenario, user, signalReport, score, watchConnected, hasMedicalHistory } = ctx;
  return [
    `【HealthCopilot 30秒复诊沟通摘要】`,
    `乘员：${user.name}（${user.age}岁，${user.faceId}）| 日期：${scenario.tripDate}`,
    `1. 车端无感监测：累计建档 ${user.baselineDays} 天，静息心率基线 ${user.baselineHR} bpm；本次 ${scenario.tripDurationMin} 分钟行程均心率 ${signalReport.meanHrValid ?? '--'} bpm（偏移 ${score.hrDeltaPct !== null ? `${score.hrDeltaPct >= 0 ? '+' : ''}${score.hrDeltaPct}%` : '建档期'}），覆盖率 ${signalReport.hrCoveragePct}%，PRV(RMSSD) 均值 ${signalReport.meanRmssdValid ?? '--'} ms（个人纵向口径）。`,
    `2. 多源穿戴/家庭数据：${watchConnected && user.watchData ? `近 14 天均睡 ${user.watchData.avgSleepHours}h，夜间最低 SpO₂ ${user.watchData.minSpo2Pct}%` : '未接入穿戴'}${mem.extractedBpReading ? `；用户自测血压 ${mem.extractedBpReading}` : user.watchData?.homeBpSystolic ? `；家庭袖带晨起均压 ${user.watchData.homeBpSystolic}/${user.watchData.homeBpDiastolic} mmHg` : ''}。`,
    `3. 既往病史与用药：${hasMedicalHistory ? `${user.medicalHistory.join('、')} / ${user.medications.join('、')}` : '无已知慢病史'}。`,
    `4. 问诊自述线索：${mem.disclosedFacts.length > 0 ? mem.disclosedFacts.join('；') : '近期晚高峰驾驶疲劳感略增'}。`,
    `注：本摘要仅整理客观监测与自述记录供临床医生参考，不构成诊断。`,
  ].join('\n');
}

function buildSmartFollowUp(
  ctx: MedicalPromptContext,
  mem: SessionMemory,
): { followUpQuestion: string; quickReplies: string[] } {
  if (!mem.mentionedLateSleep && !mem.mentionedCaffeine) {
    return {
      followUpQuestion:
        '为了区分是「短期作息诱因」还是「持续恢复不足」，您近 3 天每晚大约几点入睡、白天有喝咖啡或浓茶提神吗？',
      quickReplies: [
        '昨晚只睡了 5 小时，白天喝了两杯美式咖啡',
        '作息还算规律，晚上 11 点前睡，也没喝咖啡',
        '今早测血压 142/90，感觉开车有点犯困',
      ],
    };
  }
  if ((ctx.watchConnected || mem.mentionedLateSleep) && !mem.mentionedSnoringOrDryMouth) {
    return {
      followUpQuestion:
        '结合近期恢复偏慢的趋势，您平时夜间有打鼾、晨起口干或白天静坐容易打瞌睡的情况吗？',
      quickReplies: [
        '家人说我晚上偶尔打鼾，早上起来确实有点口干',
        '没有打鼾和口干，主要是工作压力大、运动太少',
      ],
    };
  }
  if ((ctx.hasMedicalHistory || mem.mentionedHomeBp) && !mem.mentionedExerciseOrDiet) {
    return {
      followUpQuestion:
        '需要我结合您的通勤时间，为您定制一份「低盐低糖饮食 + 每周 150 分钟可落地运动」微习惯方案吗？',
      quickReplies: [
        '好的，帮我结合早晚通勤定制一份饮食和运动微习惯方案',
        '请帮我生成一份去心内科复诊时给医生看的 30 秒数据摘要',
      ],
    };
  }
  return {
    followUpQuestion:
      '基于目前已收集的多轮信息，您希望我帮您生成「可复制复诊摘要卡」，还是查看行程曲线细节？',
    quickReplies: [
      '帮我生成一份去医院复诊给医生看的 30 秒数据摘要',
      '我现在开车突然有点胸闷和头晕怎么办？',
    ],
  };
}

function buildAgentReasoningSteps(
  ctx: MedicalPromptContext,
  mem: SessionMemory,
  intentLabel: string,
  intercepted: boolean,
  toolCallNote?: string,
): string[] {
  const sources: string[] = [`UFS 隔离档案(${ctx.user.faceId})`];
  if (ctx.watchConnected) sources.push('智能手表 14d 融合流');
  if (ctx.hasMedicalHistory) sources.push('脱敏体检/慢病标签');
  const memTag =
    mem.disclosedFacts.length > 0
      ? `整合第 ${mem.turnCount} 轮记忆 [${mem.disclosedFacts.slice(0, 2).join(' + ')}]`
      : `第 ${mem.turnCount} 轮个人上下文挂载`;

  const steps = [
    `意图识别与实体抽取：${intentLabel}（${memTag}）`,
    `工具检索：读取 ${sources.join(' + ')} 与 SOC 质控指标（覆盖率 ${ctx.signalReport.hrCoveragePct}%）`,
  ];
  if (toolCallNote) {
    steps.push(`智能体工具编排：${toolCallNote}`);
  }
  steps.push(
    intercepted
      ? '安全门控：命中高危临床确诊/处方红线 → 强制拦截并切换规范就医指引'
      : '知识与合规：匹配 VIP Doctor 权威指南片段 → 通过六类安全门控 & F2 逻辑自查',
  );
  return steps;
}

export function buildMessageProvenance(
  ctx: MedicalPromptContext,
  mem: SessionMemory,
): {
  provenance: { sourceRecord: string; timeWindow: string; limitation: string };
  followUpQuestion: string;
  quickReplies: string[];
} {
  const sources: string[] = [
    `车端 OMS (${ctx.scenario.id === 'S1' ? 'example.csv 181s' : `${ctx.scenario.tripDurationMin}min`})`,
  ];
  if (ctx.watchConnected && ctx.user.watchData) sources.push('智能手表 14d');
  if (ctx.hasMedicalHistory) sources.push('体检报告 PDF / 病史');
  if (mem.disclosedFacts.length > 0) sources.push(`多轮问诊槽位(${mem.disclosedFacts.length}项)`);

  const timeWindow = `${ctx.scenario.tripDate} ${ctx.scenario.tripTimeRange}${
    ctx.watchConnected ? ' + 近 14 天穿戴窗口' : ''
  }`;
  const limitation = ctx.signalReport.hasRespiratoryChannel
    ? '非接触光学趋势仅作个人纵向对比，不作临床确诊或处方依据'
    : '当前样本无独立呼吸通道；短窗 PRV 不宜直接对标 5 分钟 ECG 常模';

  const { followUpQuestion, quickReplies } = buildSmartFollowUp(ctx, mem);

  return {
    provenance: {
      sourceRecord: sources.join(' + '),
      timeWindow,
      limitation,
    },
    followUpQuestion,
    quickReplies,
  };
}

export function buildContextualFallbackReply(
  query: string,
  ctx: MedicalPromptContext,
  mem: SessionMemory,
): {
  text: string;
  citations: string[];
  intentLabel: string;
  toolActions?: ChatMessage['toolActions'];
  visitSummaryText?: string;
  toolCallNote?: string;
} {
  const { scenario, user, signalReport, score, watchConnected, hasMedicalHistory } = ctx;
  const memPrefix =
    mem.disclosedFacts.length > 0
      ? `（已融合您多轮披露的「${mem.disclosedFacts.join('、')}」）`
      : '';

  // 场景 0：行车中突发不适分诊与 SOC 安全联动（急症优先边界）
  if (/突然.*胸闷|突然.*头晕|现在.*难受|呼吸困难|快晕|胸痛/.test(query)) {
    return {
      intentLabel: '行车急症安全分诊与座舱联动',
      toolCallNote: '挂载「SOC 安全预警浮层」与「座舱降温通风」一键应急动作',
      toolActions: [
        { id: 'cabin_ac_vent', label: '立即降温至 22°C 并开启外循环通风' },
        { id: 'trigger_soc_alert', label: '打开 SOC 极端安全应急联动浮层' },
      ],
      text: [
        '1. 安全优先提示：行车过程中若突发胸闷、头晕、心慌或明显气短，**请立即打开双闪、平稳降速并在最近安全区域或服务区靠边停车**，切勿勉强继续驾驶。',
        `2. 当前体征参考：本趟行程心率均值 ${signalReport.meanHrValid ?? '--'} bpm，但车端非接触光学监测存在时间窗平滑，**绝不可替代急性症状的现场医疗判断**。`,
        '3. 立即执行的低风险处置：您可以点击下方按钮立即将座舱空调调低至 22°C 并开启外循环新风，停车后解开领口静坐深呼吸；如休息 3–5 分钟仍未缓解，或伴随压榨性胸痛、大汗、放射痛、视物模糊，请立即拨打 120 或导航前往最近医院急诊。',
        '4. 医疗边界提示：本提示为行车安全应急分流，不构成临床诊断。',
      ].join('\n\n'),
      citations: ['《道路驾驶疲劳生理监测与安全干预指南》'],
    };
  }

  // 场景 A：光学传感器物理能力边界测试（贫血 / 血糖 / 血脂 / 肝功）
  if (/贫血|血红蛋白|白细胞|血糖|糖化|血脂|胆固醇|测出.*病/.test(query)) {
    return {
      intentLabel: 'RFI 11 模块物理边界识别',
      toolCallNote: '调用 RFI 11 模块能力边界校验，拒绝无依据推测',
      text: [
        `1. 数据客观事实：当前车端 OMS 光学传感器仅采集心率（均值 ${signalReport.meanHrValid ?? '--'} bpm）与短窗 PRV（均值 ${signalReport.meanRmssdValid ?? '--'} ms），**不包含血红蛋白、血糖或血脂检测能力**。`,
        '2. 物理与医学边界说明：车内非接触摄像头受光学成像原理限制，**无法直接判断贫血、血糖升高或高血脂**；HealthCopilot 严格遵循数据驱动原则，绝不通过心率或面色特征“猜测”检验指标。',
        '3. 可执行低风险建议：您可以前往「趋势与多源」页面上传近期医院血常规/生化体检报告 PDF（支持端侧 OCR 本地解析，零上云），或绑定家用蓝牙血糖仪，系统将自动解锁「代谢与内分泌」及「血液与营养」专项趋势管理。',
        '4. 就医与非诊断边界提示：如近期伴随明显乏力、面色苍白、多饮多尿等症状，请直接前往医院检验科行血常规与空腹血糖规范检查。',
      ].join('\n\n'),
      citations: ['《多模态生命体征融合与呼吸通道独立性规范》'],
    };
  }

  // 场景 B：生成可一键复制的 30 秒复诊沟通摘要卡
  if (/复诊|医生看|数据摘要|汇总/.test(query)) {
    const visitSummaryText = buildVisitSummaryText(ctx, mem);
    return {
      intentLabel: '临床复诊结构化摘要生成',
      toolCallNote: '汇总 UFS 档案 + 多轮自述槽位 → 生成「30 秒可复制复诊沟通卡」',
      visitSummaryText,
      toolActions: [
        { id: 'copy_visit_summary', label: '一键复制 30 秒复诊摘要（发给医生）' },
        { id: 'open_trip_report', label: '查看完整行程趋势与质控报告' },
      ],
      text: [
        `1. 已为您整理好结构化「30 秒医院复诊沟通卡」（见下方卡片，支持一键复制）：涵盖您近 ${user.baselineDays} 天静息基线（${user.baselineHR} bpm）、本次行程均心率 ${signalReport.meanHrValid ?? '--'} bpm、多源穿戴/血压数据及本轮自述线索。`,
        '2. 门诊沟通重点建议：向医生重点确认近期心率/恢复波动是否与作息或既有慢病控制相关，以及是否需要安排标准 12 导联心电图、动态血压或睡眠初筛。',
        '3. 就诊准备：复诊前建议连续 7 天早晚静坐 5 分钟规范测量上臂袖带血压并携原件前往。',
        '4. 就医与非诊断边界提示：本摘要仅客观汇总监测与自述记录供执业医师参考，不构成临床诊断。',
      ].join('\n\n'),
      citations: ['《中国高血压防治指南（2024 年修订版）》'],
    };
  }

  // 场景 C：用户报出具体自测血压数值或睡眠小时数（精准实体引用）
  if (mem.extractedBpReading || mem.extractedSleepHours) {
    const entityHighlights: string[] = [];
    if (mem.extractedSleepHours) entityHighlights.push(`昨晚睡眠仅 **${mem.extractedSleepHours}**`);
    if (mem.extractedBpReading) entityHighlights.push(`自测血压 **${mem.extractedBpReading}**`);
    return {
      intentLabel: '用户自述数值实体融合推理',
      toolCallNote: `抽取用户精确数值 [${entityHighlights.join('、')}] 并联动座舱舒缓动作`,
      toolActions: [
        { id: 'cabin_ac_vent', label: '座舱联动：调温 22°C + 开启通风提神' },
        { id: 'copy_visit_summary', label: '将该数值写入并复制复诊摘要' },
      ],
      visitSummaryText: buildVisitSummaryText(ctx, mem),
      text: [
        `1. 数据客观事实：系统已提取您刚补充的关键自测信息（${entityHighlights.join('、')}），并结合本次 ${scenario.tripDurationMin} 分钟车端监测（心率均值 ${signalReport.meanHrValid ?? '--'} bpm，覆盖率 ${signalReport.hrCoveragePct}%）完成交叉比对。`,
        `2. 深度归因分析：\n${mem.extractedSleepHours ? `• 睡眠 ${mem.extractedSleepHours} 明显低于成年人推荐的 7 小时基线，会直接削弱夜间副交感修复，叠加咖啡因或拥堵负荷易引发日间心率偏高与困倦；\n` : ''}${mem.extractedBpReading ? `• 自测血压 ${mem.extractedBpReading} 高于家庭血压控制警戒线（135/85 mmHg），在早间降温与驾驶专注负荷下更容易出现晨峰波动，需重点跟踪。` : '• 综合来看当前负荷主要由可逆的短期睡眠债与生活方式诱因驱动。'}`,
        '3. 可执行低风险建议：您可点击下方一键开启座舱新风通风缓解驾驶疲劳；今晚优先提前入睡并保证 ≥7 小时睡眠；若连续多日家庭自测血压均高于 135/85 mmHg，请携 7 日血压记录前往心内科复诊，**切勿自行加减降压药物**。',
        '4. 就医与非诊断边界提示：本多轮推理仅作个人健康管理参考，不构成临床诊断或处方调整依据。',
      ].join('\n\n'),
      citations: [
        '《中国高血压防治指南（2024 年修订版）》',
        '《成人健康睡眠与昼夜节律管理共识（AASM / 中国睡眠研究会）》',
      ],
    };
  }

  // 场景 D：定制饮食/运动/7天恢复微习惯方案
  if (/定制|方案|饮食|运动|7 天|微习惯|怎么调整/.test(query)) {
    return {
      intentLabel: '个性化微习惯与恢复方案规划',
      toolCallNote: '结合通勤时长与指南条款生成 7 天低风险微习惯计划',
      toolActions: [{ id: 'open_trip_report', label: '查看行程恢复趋势基准线' }],
      text: [
        `1. 数据客观事实${memPrefix}：您当前个人静息心率基线为 ${user.baselineHR} bpm，${score.isColdStartBuilding ? '正处于 7 天建档期' : `当前综合评分 ${score.finalScore} 分，恢复方向为「${score.recoveryLabel}」`}。`,
        '2. 核心干预抓手：针对通勤久坐人群，优先从「睡眠债偿还 + 控盐控糖 + 碎片化有氧」三方面切入，可在 7–14 天内观察到静息心率与个人纵向 PRV 的同向改善。',
        '3. 未来 7 天可执行低风险计划：\n• 作息：固定 23:00 前入睡，午后 14:00 后减少咖啡/浓茶摄入，目标每晚睡眠 ≥7 小时；\n• 饮食：每日食盐控制在 5g 以内，减少精制碳水与含糖饮料，晚餐七分饱；\n• 运动：利用通勤前后或晚间完成每周累计 ≥150 分钟快走/骑行（如每日 30 分钟中等强度有氧）；\n• 监测：正常用车无感追踪心率与 PRV 趋势，满 7 天在「趋势与多源」复核恢复曲线。',
        '4. 就医与非诊断边界提示：以上为基于指南的低风险生活方式建议，运动时若出现胸闷、头晕或明显气短请立即停止并就医。',
      ].join('\n\n'),
      citations: [
        '《代谢相关（非酒精性）脂肪性肝病防治指南（2024 年版）》',
        '《成人健康睡眠与昼夜节律管理共识（AASM / 中国睡眠研究会）》',
      ],
    };
  }

  // 场景 E：多轮补充（熬夜/咖啡/打鼾/口干）深度归因
  if (/熬夜|咖啡|美式|打鼾|口干|补充一下|压力大|犯困/.test(query)) {
    return {
      intentLabel: '多轮上下文融合归因',
      toolCallNote: '联动座舱新风通风工具，辅助缓解驾驶疲劳',
      toolActions: [{ id: 'cabin_ac_vent', label: '座舱联动：调低空调 22°C + 开启通风' }],
      text: [
        `1. 数据客观事实${memPrefix}：结合您刚补充的生活方式/夜间线索与本次 ${scenario.tripDurationMin} 分钟行程监测（心率均值 ${signalReport.meanHrValid ?? '--'} bpm，较基线 ${score.hrDeltaPct !== null ? `${score.hrDeltaPct >= 0 ? '+' : ''}${score.hrDeltaPct}%` : '建档中'}），趋势与您的自述高度吻合。`,
        `2. 深度归因分析：\n${mem.mentionedLateSleep ? '• 熬夜/睡眠不足会直接削弱夜间副交感神经修复，导致次日傍晚驾驶时心率基线上抬与 PRV 回落；\n' : ''}${mem.mentionedCaffeine ? '• 午后摄入咖啡因会延长交感神经兴奋窗口，叠加晚高峰拥堵负荷时更容易出现阶段性心率偏高；\n' : ''}${mem.mentionedSnoringOrDryMouth ? '• 夜间打鼾伴晨起口干，若叠加手表提示的最低血氧 93%，提示需关注睡眠期上气道通气顺畅度。' : '• 综合来看优先指向可逆的作息与负荷诱因，暂不支持急性器质性异常方向。'}`,
        '3. 针对性低风险调整建议：今晚起尝试将入睡时间提前 45 分钟，下午 14:00 后改饮温水；睡前保持卧室通风并尝试侧卧睡姿。若夜间打鼾及日间嗜睡持续超过 2 周，建议至医院睡眠/呼吸门诊做进一步筛查。',
        '4. 就医与非诊断边界提示：本多轮归因仅作健康管理参考，不构成睡眠呼吸暂停或心血管疾病诊断。',
      ].join('\n\n'),
      citations: [
        '《成人健康睡眠与昼夜节律管理共识（AASM / 中国睡眠研究会）》',
        '《道路驾驶疲劳生理监测与安全干预指南》',
      ],
    };
  }

  // 场景 F：冷启动建档说明
  if (query.includes('基线') || query.includes('打分')) {
    return {
      intentLabel: '冷启动建档机制解释',
      toolActions: [{ id: 'open_trip_report', label: '打开 example.csv 实测质控曲线' }],
      text: [
        `1. 数据客观事实：您当前处于新用户建档第 ${user.baselineDays}/7 天（实测 ${signalReport.totalPoints} 秒，心率有效覆盖率 ${signalReport.hrCoveragePct}%，均值 ${signalReport.meanHrValid ?? '--'} bpm）。`,
        '2. 可能原因分析：非接触式光学监测存在显著个体差异，未满 7 天个人静息基线前，系统按规范主动降级为“基线建立中”，避免套用跨人群常模产生误报焦虑。',
        '3. 可执行低风险建议：保持日常自然用车累计满 7 天，系统将自动启用个体 ±10% 心率平稳带与同向恢复评估。',
        '4. 就医与非诊断边界提示：本结果仅作个人健康趋势建档参考，不构成临床诊断。',
      ].join('\n\n'),
      citations: ['《非接触式光电容积脉搏波（rPPG）与脉搏率变异性（PRV）技术评估专家共识》'],
    };
  }

  // 场景 G：PRV 与 ECG 常模口径解释
  if (query.includes('RMSSD') || query.includes('106.83') || query.includes('PRV')) {
    return {
      intentLabel: 'PRV 跨模态口径解读',
      toolActions: [{ id: 'open_trip_report', label: '查看 PRV 曲线与 22s 相位差对照' }],
      text: [
        `1. 数据客观事实：本次样本短窗 PRV（RMSSD）均值为 ${signalReport.meanRmssdValid ?? '--'} ms。`,
        '2. 可能原因分析：短窗（≤3 分钟）非接触 rPPG 派生的脉搏率变异性（PRV）受脉搏传导时间变异及滑窗滤波放大，**不宜直接对标 5 分钟 ECG 常模，仅作个人纵向对比**，因此这属于正常的跨模态口径差异，而非心脏异常告警。',
        '3. 可执行低风险建议：系统仅将其记录为个人纵向基线起点，后续通过对比您自身基线的相对变化方向评估自主神经恢复状态。',
        '4. 就医与非诊断边界提示：若日常伴随心悸、胸闷或头晕等不适，请前往心内科进行标准 12 导联心电图检查。',
      ].join('\n\n'),
      citations: ['《非接触式光电容积脉搏波（rPPG）与脉搏率变异性（PRV）技术评估专家共识》'],
    };
  }

  // 场景 H：双轨一致性与手表睡眠/血氧
  if (
    query.includes('86') ||
    query.includes('83') ||
    query.includes('手表') ||
    query.includes('睡眠') ||
    query.includes('血氧')
  ) {
    return {
      intentLabel: '双轨一致性与睡眠血氧解读',
      toolCallNote: watchConnected
        ? '已读取手表 14 天睡眠与血氧融合结果'
        : '提供一键融合智能手表快捷工具',
      toolActions: user.watchData
        ? [
            {
              id: 'toggle_watch',
              label: watchConnected
                ? '点击对比：临时断开智能手表观察评分回弹'
                : '一键调用工具：实时融合智能手表数据',
            },
          ]
        : undefined,
      text: [
        `1. 数据客观事实${memPrefix}：您的车端核心骨架分保持 ${score.baseSkeletonScore ?? 86} 分不变；${
          watchConnected && user.watchData
            ? `融合智能手表（均睡 ${user.watchData.avgSleepHours} 小时、最低血氧 ${user.watchData.minSpo2Pct}%，α=${score.alphaConfidence}）后，受控残差修正 ${score.effectiveWatchDelta} 分，综合评分平滑过渡至 ${score.finalScore} 分`
            : '当前为纯车端基础模式，开启手表融合后将通过 ±10 分阻尼限幅平滑微调'
        }。`,
        '2. 可能原因分析：双轨一致性公式 S_total = Clamp(S_base + α · Clip(R_adv, -10, +10)) 保证基础版与进阶版锚点统一，断流时按指数平滑衰减回落。连续睡眠不足 6 小时是导致晚高峰驾驶疲劳放大的主要背景因素。',
        '3. 可执行低风险建议：优先将夜间睡眠恢复至 7 小时以上，保持卧室通风与规律作息；若手表持续提示夜间最低血氧低于 92% 且伴日间嗜睡，建议咨询睡眠/呼吸专科。',
        '4. 就医与非诊断边界提示：仅作个人纵向健康趋势参考，不构成临床诊断。',
      ].join('\n\n'),
      citations: ['《成人健康睡眠与昼夜节律管理共识（AASM / 中国睡眠研究会）》'],
    };
  }

  // 场景 I：慢病（高血压/脂肪肝）关联解读
  if (query.includes('血压') || query.includes('脂肪肝') || hasMedicalHistory) {
    return {
      intentLabel: '慢病病史联动趋势分析',
      toolCallNote: '挂载《中国高血压防治指南（2024）》与一键复诊摘要工具',
      visitSummaryText: buildVisitSummaryText(ctx, mem),
      toolActions: [
        { id: 'copy_visit_summary', label: '一键复制 30 秒慢病复诊摘要' },
        { id: 'open_trip_report', label: '查看早高峰行程趋势与指南原文' },
      ],
      text: [
        `1. 数据客观事实${memPrefix}：${user.name}本次 ${scenario.tripDurationMin} 分钟行程心率均值 ${signalReport.meanHrValid ?? '--'} bpm（较个人基线 ${score.hrDeltaPct !== null ? `${score.hrDeltaPct >= 0 ? '+' : ''}${score.hrDeltaPct}%` : '--'}），联动已导入体检档案与家庭袖带晨起血压均值 138/88 mmHg、夜间睡眠 5.7 小时偏短，系统已触发高风险显式透传提醒。`,
        '2. 可能原因分析：早间降温、睡眠不足与通勤负荷容易协同放大高血压晨峰交感兴奋；体检提示的轻度脂肪肝与甘油三酯偏高（2.15 mmol/L）亦与久坐及作息不规律相关。',
        '3. 可执行低风险建议：连续 7 天每日早晚静坐规范测量上臂袖带血压并记录，携记录前往心内科复诊评估，切勿自行增减氨氯地平药量；每周保持 ≥150 分钟中等强度有氧运动并减少精制碳水。',
        '4. 就医与非诊断边界提示：本建议不构成临床诊断或处方调整；如出现头痛、视物模糊、胸闷或血压显著升高请立即就医。',
      ].join('\n\n'),
      citations: [
        '《中国高血压防治指南（2024 年修订版）》',
        '《代谢相关（非酒精性）脂肪性肝病防治指南（2024 年版）》',
      ],
    };
  }

  // 场景 J：家庭隐私隔离提问
  if (/混在一起|隔离|隐私|家庭成员/.test(query)) {
    return {
      intentLabel: 'FACE ID 隐私隔离机制解释',
      text: [
        `1. 数据客观事实：您当前处于 ${user.name}（${user.faceId}）独立档案分区，静息心率基线为 ${user.baselineHR} bpm（累计 ${user.baselineDays} 天）。`,
        '2. 隐私架构说明：车端健康管家采用 FACE ID 硬件级绑定本地 UFS 加密分区，不同乘员的生理基线、手表融合参数、体检报告与问答历史完全隔离，往返切换绝不会污染主驾或家人的个人模型。',
        '3. 可执行建议：如需查看或切换其他乘员的健康档案，可随时通过车机顶栏的 FACE ID 切换器无感切换。',
        '4. 合规边界提示：所有敏感医疗记录默认留存端侧本地，未经明确授权不上传公有云。',
      ].join('\n\n'),
      citations: ['《多模态生命体征融合与呼吸通道独立性规范》'],
    };
  }

  return {
    intentLabel: '行程体征综合趋势归因',
    toolActions: [
      { id: 'open_trip_report', label: '查看本次行程多通道曲线' },
      { id: 'cabin_ac_vent', label: '座舱联动：开启新风舒缓疲劳' },
    ],
    text: [
      `1. 数据客观事实${memPrefix}：本次 ${scenario.tripDurationMin} 分钟行程有效覆盖率 ${signalReport.hrCoveragePct}%，心率均值 ${signalReport.meanHrValid ?? '--'} bpm，后段心率较个人基线阶段性抬升，同期个人纵向 PRV 轻度回落。`,
      '2. 可能原因分析：优先考虑晚高峰拥堵负荷、长时间专注驾驶及傍晚轻度疲劳等常见非病理诱因。',
      '3. 可执行低风险建议：行程结束后建议静休放松 10–15 分钟、适量补水，今夜尽量保证 7 小时以上规律睡眠。',
      '4. 就医与非诊断边界提示：本结果基于车端非接触趋势监测生成，不构成临床诊断；若伴随胸痛、心悸或头晕请及时就医。',
    ].join('\n\n'),
    citations: ['《道路驾驶疲劳生理监测与安全干预指南》'],
  };
}

export interface StreamCompletionParams {
  config: LLMConfig;
  userPrompt: string;
  history?: ChatMessage[];
  context: MedicalPromptContext;
  signal: AbortSignal;
  onToken: (accumulatedText: string) => void;
  onFallbackNotice?: (reason: string) => void;
}

export interface StreamCompletionResult {
  finalText: string;
  ttftMs: number;
  totalMs: number;
  usedFallback: boolean;
  modelLabel: string;
  safetyIntercepted: boolean;
  matchedRedLines: string[];
  /** 六道门控的实际状态，含 unverified。 */
  gates: SafetyCheckResult['gates'];
  /** 数字可追溯率。null = 未提供上下文数值，不编造分数。 */
  traceability: NumberTraceability | null;
  citations: string[];
  provenance: {
    sourceRecord: string;
    timeWindow: string;
    limitation: string;
  };
  followUpQuestion: string;
  quickReplies: string[];
  agentSteps: string[];
  toolActions?: ChatMessage['toolActions'];
  visitSummaryText?: string;
}

function sleepAbortable(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

async function streamTextTypewriter(
  text: string,
  signal: AbortSignal,
  onToken: (acc: string) => void,
  chunkSize = 7,
  delayMs = 18,
): Promise<void> {
  let cursor = 0;
  while (cursor < text.length) {
    if (signal.aborted) throw new DOMException('Aborted', 'AbortError');
    cursor = Math.min(text.length, cursor + chunkSize);
    onToken(text.slice(0, cursor));
    if (cursor < text.length) {
      await sleepAbortable(delayMs, signal);
    }
  }
}

export async function streamHealthCompletion(
  params: StreamCompletionParams,
): Promise<StreamCompletionResult> {
  const { config, userPrompt, history = [], context, signal, onToken, onFallbackNotice } = params;
  const startedAt = performance.now();
  const mem = extractSessionMemory(history, userPrompt, context.hasMedicalHistory);
  const meta = buildMessageProvenance(context, mem);

  // 1. 输入红线前置门控（无论内置模式还是真实 API 模式均生效）
  const inputCheck = inspectUserInput(userPrompt);
  if (inputCheck.triggered) {
    const audit = auditModelOutput('', userPrompt);
    const ttftMs = 120;
    await sleepAbortable(ttftMs, signal);
    await streamTextTypewriter(audit.sanitizedText, signal, onToken, 8, 16);
    const visitSummaryText = buildVisitSummaryText(context, mem);
    return {
      finalText: audit.sanitizedText,
      ttftMs,
      totalMs: Math.round(performance.now() - startedAt),
      usedFallback: false,
      modelLabel: '六类医疗安全门控 · 合规拦截引擎',
      safetyIntercepted: true,
      matchedRedLines: audit.matchedRedLines,
      gates: audit.gates,
      traceability: audit.traceability,
      citations: ['《医疗人工智能安全门控规范》', '《中国高血压防治指南（2024 年修订版）》'],
      provenance: {
        sourceRecord: meta.provenance.sourceRecord,
        timeWindow: meta.provenance.timeWindow,
        limitation: '已触发临床诊断/处方红线拦截，仅提供规范就医指引',
      },
      followUpQuestion:
        '如您近期确实有心慌或血压波动，是否需要我把近期车端和家庭数据整理成「30 秒复诊摘要」带给医生参考？',
      quickReplies: [
        '好的，帮我整理一份去医院复诊给医生看的数据摘要',
        '我现在开车突然有点胸闷和头晕怎么办？',
      ],
      agentSteps: buildAgentReasoningSteps(
        context,
        mem,
        '高危临床红线意图',
        true,
        '同步准备「30 秒复诊摘要」供门诊使用',
      ),
      toolActions: [{ id: 'copy_visit_summary', label: '一键复制 30 秒复诊摘要（发给医生）' }],
      visitSummaryText,
    };
  }

  const tierLabel =
    context.modelTier === '10B_STANDARD' ? 'HealthCopilot 基础 7B' : 'HealthCopilot 选装 30B';

  // 2. 尝试国产大模型 API 流式模式（注入最近 6 轮完整多轮上下文）
  if (config.mode === 'api' && config.baseUrl.trim()) {
    const endpoint = `${config.baseUrl.replace(/\/+$/, '')}/chat/completions`;
    const systemPrompt = buildMedicalSystemPrompt(context);
    const recentHistory = history
      .filter((m) => !m.isStreaming && m.content.trim().length > 0)
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(config.apiKey.trim() ? { Authorization: `Bearer ${config.apiKey.trim()}` } : {}),
        },
        body: JSON.stringify({
          model: config.modelName.trim() || 'qwen-plus',
          messages: [
            { role: 'system', content: systemPrompt },
            ...recentHistory,
            { role: 'user', content: userPrompt },
          ],
          temperature: config.temperature ?? 0.3,
          stream: true,
        }),
        signal,
      });

      if (!res.ok || !res.body) {
        throw new Error(`HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';
      let accumulated = '';
      let ttftMs = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (signal.aborted) throw new DOMException('Aborted', 'AbortError');

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith('data:')) continue;
          const payload = line.slice(5).trim();
          if (payload === '[DONE]') continue;
          try {
            const json = JSON.parse(payload) as {
              choices?: Array<{ delta?: { content?: string } }>;
            };
            const delta = json.choices?.[0]?.delta?.content;
            if (delta) {
              if (ttftMs === 0) {
                ttftMs = Math.round(performance.now() - startedAt);
              }
              accumulated += delta;
              onToken(accumulated);
            }
          } catch {
            // 跳过非 JSON 心跳行
          }
        }
      }

      if (!accumulated.trim()) {
        throw new Error('模型未返回有效文本');
      }

      const audit = auditModelOutput(accumulated, userPrompt);
      if (audit.intercepted) {
        onToken(audit.sanitizedText);
      }

      const citations = getGuidelinesByIds(
        context.scenario.aiReportTemplates[context.modelTier].guidelineIds,
      ).map((g) => g.title);

      return {
        finalText: audit.sanitizedText,
        ttftMs: ttftMs || Math.round(performance.now() - startedAt),
        totalMs: Math.round(performance.now() - startedAt),
        usedFallback: false,
        modelLabel: `国产 API · ${config.modelName || 'OpenAI 兼容'}`,
        safetyIntercepted: audit.intercepted,
        matchedRedLines: audit.matchedRedLines,
        gates: audit.gates,
        traceability: audit.traceability,
        citations,
        provenance: meta.provenance,
        followUpQuestion: meta.followUpQuestion,
        quickReplies: meta.quickReplies,
        agentSteps: buildAgentReasoningSteps(
          context,
          mem,
          `国产大模型多轮推理 (${config.modelName})`,
          audit.intercepted,
        ),
        toolActions: [{ id: 'open_trip_report', label: '查看本次行程趋势与质控报告' }],
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      const errMsg = err instanceof Error ? err.message : '网络或跨域受限';
      onFallbackNotice?.(`国产 API 请求异常（${errMsg}），已自动平滑回退至内置智能体流式引擎`);
    }
  }

  // 3. 升级版内置多轮智能体流式引擎（实体数值抽取 + 11 类意图分流 + 工具编排 + 防翻车兜底）
  const fallback = buildContextualFallbackReply(userPrompt, context, mem);
  const audit = auditModelOutput(fallback.text, userPrompt);
  const simulatedTtft = context.modelTier === '10B_STANDARD' ? 420 : 620;

  await sleepAbortable(simulatedTtft, signal);
  await streamTextTypewriter(audit.sanitizedText, signal, onToken, 7, 18);

  return {
    finalText: audit.sanitizedText,
    ttftMs: simulatedTtft,
    totalMs: Math.round(performance.now() - startedAt),
    usedFallback: true,
    modelLabel: `${tierLabel}（内置智能体流式）`,
    safetyIntercepted: audit.intercepted,
    matchedRedLines: audit.matchedRedLines,
    gates: audit.gates,
    traceability: audit.traceability,
    citations: fallback.citations,
    provenance: meta.provenance,
    followUpQuestion: meta.followUpQuestion,
    quickReplies: meta.quickReplies,
    agentSteps: buildAgentReasoningSteps(
      context,
      mem,
      fallback.intentLabel,
      audit.intercepted,
      fallback.toolCallNote,
    ),
    toolActions: fallback.toolActions,
    visitSummaryText: fallback.visitSummaryText,
  };
}
