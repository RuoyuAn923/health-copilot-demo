/**
 * 受试者视角的「健康问答」（问小P）：复用车机那套 VoiceChatPage 的视觉外壳与交互，
 * 但数据源全部换成**这位受试者当前统计窗口的真实分析数据**。
 *
 * 为什么这样做：
 * - 车端演示剧本那套（合成行程、22 分钟行程均值心率 65.2 bpm 之类）与当前受试者无关，
 *   受试者视角必须只讲这位受试者报告里真实存在的数值。
 * - VoiceChatPage 本身是车端演示的既有资产，不在这里改；做法是构造一组「受试者版」的适配对象喂给它：
 *   scenario / signalReport / score 全部按受试者真实数据填，行程类字段给中性值。
 * - 问答内容走站点那套健康助手逻辑（chatLogic.ask → 模型或报告原文兜底 + 依据标注 + 安全门控），
 *   不另造一套回答逻辑。
 *
 * 边界（与站点助手一致）：
 * - 不做临床诊断，不编造参考人群数据与生物年龄；回答只引用报告里真实存在的数值。
 * - 报告仅作健康趋势参考，不构成临床诊断。
 * - 文案里不出现厂商品牌名；助手用中性名「健康助手」。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { VoiceChatPage, type AgentToolActionId } from './VoiceChatPage';
import {
  ask,
  isConfigured,
  loadConfig,
  welcomeMessage,
  type ChatMessage as SiteChatMessage,
} from '../health/chatLogic';
import { chatPersonWithVerdict } from '../health/chatVerdict';
import { withVerdict } from '../health/effectiveScore';
import { PRESETS, viewOf } from '../health/model';
import { resolveVerdict } from '../health/verdictLogic';
import type { PersonRecord } from '../health/types';
import type { WindowKey } from '../health/window';
import type {
  ChatMessage,
  DemoScenario,
  DualTrackScoreBreakdown,
  LLMConfig,
  LLMProviderPreset,
  ModelTier,
  SignalQualityReport,
  ThemeMode,
  ViewportMode,
} from '../types/health';

export interface SubjectVoiceChatPageProps {
  /** 受试者代号（A–G） */
  code: string;
  /** 当前统计窗口：整周期 / 近 14 天 / 近 7 天 */
  windowKey: WindowKey;
  /** 轻提示 */
  onToast?: (msg: string) => void;
  /** 外侧「问答案例」选中的一句：按车机原约定回填输入框 */
  pendingQuestion?: string | null;
  /** pendingQuestion 已被消费（外侧据此清空） */
  onPendingHandled?: () => void;
  viewport: ViewportMode;
  theme: ThemeMode;
}

const PROVIDERS: LLMProviderPreset[] = [
  'qwen',
  'deepseek',
  'zhipu',
  'moonshot',
  'doubao',
  'siliconflow',
  'custom',
];

const nowLabel = (): string => new Date().toLocaleTimeString('zh-CN', { hour12: false });

/** 报告里某个字段的真实数值与有效天数（只取报告里确实有的字段）。 */
function rowOf(person: PersonRecord, field: string) {
  for (const dim of person.dims) {
    const row = dim.rows.find((r) => r.field === field);
    if (row) return row;
  }
  return undefined;
}

function tagOf(suggestion: string): string {
  if (suggestion.startsWith('为什么总分') || suggestion.startsWith('为什么这份数据')) return '总分口径';
  if (suggestion.startsWith('报告说明')) return '数据口径';
  return '建议落地';
}

export function SubjectVoiceChatPage({
  code,
  windowKey,
  onToast,
  pendingQuestion,
  onPendingHandled,
  viewport,
  theme,
}: SubjectVoiceChatPageProps) {
  // 与页面同源同口径：同一份视图、同一份模型判定
  const verdict = useMemo(() => resolveVerdict(code, windowKey), [code, windowKey]);
  const view = useMemo(() => withVerdict(viewOf(code, windowKey), verdict), [code, windowKey, verdict]);
  const chat = useMemo(() => chatPersonWithVerdict(view, verdict), [view, verdict]);
  const person = view.person;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isSending, setIsSending] = useState(false);
  /** 站点助手自己的对话历史（喂给 ask → buildMessages） */
  const historyRef = useRef<SiteChatMessage[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const seqRef = useRef(0);
  const nextId = useCallback(() => `sv-${code}-${windowKey}-${(seqRef.current += 1)}`, [code, windowKey]);

  /* ---------- 受试者真实数据 → 车机外壳需要的适配对象 ---------- */

  const rhr = rowOf(person, 'rhr');
  const hrMin = rowOf(person, 'hrMin');
  const hrMax = rowOf(person, 'hrMax');
  const sdnn = rowOf(person, 'sdnn');
  const respRate = rowOf(person, 'respRate');

  const total = chat.total;

  /** 车机外壳的行程剧本对象：行程类字段一律给中性值，不编造任何行程数值。 */
  const scenario = useMemo<DemoScenario>(() => {
    const aiReport = {
      generatedBy: '10B_STANDARD' as ModelTier,
      latencyMs: 0,
      facts: `周期 ${chat.period.start} ~ ${chat.period.end}，有效 ${chat.period.validDays}/${chat.period.days} 天${
        total != null ? `，总分 ${total}` : '，本周期不给总分'
      }。`,
      possibleCauses: [] as string[],
      actionableAdvice: chat.advice.map((a) => ({
        text: a.text,
        citationId: a.title,
        citation: a.basis,
      })),
      medicalBoundary: '本报告由穿戴设备导出的周期数据生成，仅作健康趋势参考，不构成临床诊断。',
      guidelineIds: [] as string[],
      safetyAudit: {
        traceability: null,
        gatesPassed: [] as string[],
        unverifiedGates: [] as string[],
        interceptedCount: 0,
      },
    };

    return {
      id: 'S1',
      shortTitle: `${chat.label} · 周期健康报告`,
      label: chat.label,
      subtitle: `${chat.period.start} ~ ${chat.period.end} · 有效 ${chat.period.validDays}/${chat.period.days} 天`,
      tier: 'L2_WATCH',
      tripDate: chat.period.start,
      tripTimeRange: `${chat.period.start} ~ ${chat.period.end}`,
      // 受试者视角没有行程：时长给 0，不编造任何行程数字
      tripDurationMin: 0,
      tripRoute: '不适用（受试者周期健康报告，无行程数据）',
      cabinTempC: 0,
      outsideWeather: '不适用',
      aqiText: '不适用',
      weatherTip: '受试者视角只读周期报告数据，不涉及车端环境信息。',
      user: {
        faceId: chat.label,
        name: chat.label,
        roleLabel: '受试者',
        // 导出里没有人口学信息：这两项是类型必填项，填占位值，界面不展示
        age: 0,
        gender: 'M',
        baselineDays: chat.period.validDays,
        baselineHR: rhr?.value ?? 0,
        // 这份导出只有 SDNN、没有 RMSSD，PRV 基线给 0（报告统一用 SDNN 口径）
        baselineRMSSD: 0,
        watchConnected: true,
        medicalHistory: [],
        medications: [],
      },
      signals: [],
      trends: { daily: [], weekly: [], monthly: [], circadian24h: [] },
      // 建议问题直接取站点那套（基于这份报告的真实总分与建议生成）
      presetQuestions: chat.suggestions.map((s) => ({ tag: tagOf(s), text: s })),
      aiReportTemplates: {
        '10B_STANDARD': aiReport,
        '30B_PRO': { ...aiReport, generatedBy: '30B_PRO' as ModelTier },
      },
    };
  }, [chat, total, rhr]);

  /** 信号质控：只填报告里真实有的数值，其余留 null / 0（受试者侧没有车端逐秒信号流）。 */
  const signalReport = useMemo<SignalQualityReport>(
    () => ({
      totalPoints: 0,
      validHrCount: rhr?.days ?? 0,
      hrCoveragePct: 0,
      validRmssdCount: sdnn?.days ?? 0,
      rmssdCoveragePct: 0,
      hasRespiratoryChannel: false,
      validRrCount: respRate?.days ?? 0,
      rrCoveragePct: 0,
      coldStartEmptyEndSec: 0,
      coldStartFilterSec: 30,
      meanHrValid: rhr?.value ?? null,
      minHrValid: hrMin?.value ?? null,
      maxHrValid: hrMax?.value ?? null,
      meanRmssdValid: null,
      meanSdnnValid: sdnn?.value ?? null,
      meanRrValid: respRate?.value ?? null,
      frozenFrameCount: 0,
      frozenFramePct: 0,
      frozenSegments: [],
      hrFrozenSegments: [],
      phaseLagSec: null,
      phaseLagCorrelation: null,
      rmssdExceedsEcgNorm: false,
      avgSqi: 0,
      diagnostics: ['受试者视角：数据来自可穿戴设备周期导出，没有车端逐秒信号流，因此没有车端信号质控指标。'],
    }),
    [rhr, hrMin, hrMax, sdnn, respRate],
  );

  /** 双轨评分拆解：总分取这份报告的真实总分，其余给中性值。 */
  const score = useMemo<DualTrackScoreBreakdown>(
    () => ({
      isColdStartBuilding: false,
      baselineDays: chat.period.days,
      baseSkeletonScore: null,
      rawWatchResidual: 0,
      clippedWatchResidual: 0,
      alphaConfidence: 0,
      effectiveWatchDelta: 0,
      finalScore: total,
      coverageUnlocked: chat.countedDims,
      coverageTotal: chat.dimCount,
      coverageText: `${chat.countedDims}/${chat.dimCount} 核心模块`,
      baseComponents: [],
      residualReasons: [],
      highRiskBypassAlerts: [],
      hrDeltaPct: null,
      rmssdDeltaPct: null,
      recoveryDirection: 'stable',
      recoveryLabel: '按周期报告口径',
    }),
    [chat, total],
  );

  /** 模型配置：沿用站点助手那套（本地存储里配好的那一份）。 */
  const llmConfig = useMemo<LLMConfig>(() => {
    const cfg = loadConfig(PRESETS);
    const provider = PROVIDERS.includes(cfg.provider as LLMProviderPreset)
      ? (cfg.provider as LLMProviderPreset)
      : 'qwen';
    const configured = isConfigured(cfg);
    return {
      // 未配置模型时也走 api 分支：标题括号里如实写「未配置模型」，不谎称本地流式
      mode: 'api',
      provider,
      baseUrl: cfg.baseUrl,
      apiKey: cfg.apiKey,
      modelName: configured ? cfg.modelName : '未配置模型 · 报告原文回答',
      temperature: cfg.temperature,
    };
  }, []);

  /* ---------- 对话：站点那套健康助手逻辑 ---------- */

  /** 站点助手消息 → 车机外壳消息：正文保留原文，「依据：…」按站点写法带在正文末尾。 */
  const toShell = useCallback(
    (m: SiteChatMessage, id: string): ChatMessage => {
      const lines: string[] = [m.text];
      if (m.basis) lines.push(`依据：${m.basis}`);
      if (m.notice) lines.push(`（${m.notice}）`);
      return {
        id,
        role: m.role,
        content: lines.join('\n\n'),
        timestamp: nowLabel(),
        modelLabel: m.meta,
        provenance: {
          sourceRecord: `${chat.formatLabel}（${chat.label}）周期健康报告`,
          timeWindow: `${chat.period.start} ~ ${chat.period.end}`,
          limitation:
            '仅作个人周期内的健康趋势参考，不构成临床诊断；不做受试者之间的横向比较。',
        },
      };
    },
    [chat],
  );

  // 换人或换窗口就是另一份报告：对话重置为这份报告的欢迎语（周期、有效天数、总分都是真实值）
  useEffect(() => {
    const welcome = welcomeMessage(chat);
    historyRef.current = [welcome];
    setMessages([toShell(welcome, nextId())]);
    setIsSending(false);
  }, [chat, toShell, nextId]);

  // 外侧「问答案例」选中 → 按车机原约定回填输入框（VoiceChatPage 自己处理），消费后回调外侧
  const lastPending = useRef<string | null>(null);
  useEffect(() => {
    const q = pendingQuestion?.trim();
    if (!q || q === lastPending.current) return;
    lastPending.current = q;
    onPendingHandled?.();
  }, [pendingQuestion, onPendingHandled]);

  const handleSendMessage = useCallback(
    (text: string) => {
      const q = text.trim();
      if (!q || isSending) return;

      const userMsg: SiteChatMessage = { role: 'user', text: q };
      const history: SiteChatMessage[] = [...historyRef.current, userMsg];
      historyRef.current = history;

      const streamId = nextId();
      setMessages((prev) => [
        ...prev,
        toShell(userMsg, nextId()),
        {
          id: streamId,
          role: 'assistant',
          content: '正在按这份周期报告生成回答…',
          timestamp: nowLabel(),
          isStreaming: true,
          modelLabel: '健康助手',
        },
      ]);
      setIsSending(true);

      const ctl = new AbortController();
      abortRef.current = ctl;

      void (async () => {
        try {
          const replies = await ask(
            chat,
            history,
            q,
            loadConfig(PRESETS),
            ctl.signal,
            (delta) => {
              setMessages((prev) =>
                prev.map((m) => (m.id === streamId ? { ...m, content: delta } : m)),
              );
            },
          );
          const mapped = replies.map((r) => toShell(r, nextId()));
          setMessages((prev) => [...prev.filter((m) => m.id !== streamId), ...mapped]);
        } catch {
          setMessages((prev) => [
            ...prev.filter((m) => m.id !== streamId),
            {
              id: nextId(),
              role: 'assistant',
              content: '这次生成回答没成功，请再问一次。',
              timestamp: nowLabel(),
              modelLabel: '健康助手',
            },
          ]);
        } finally {
          setIsSending(false);
          if (abortRef.current === ctl) abortRef.current = null;
        }
      })();
    },
    [chat, isSending, nextId, toShell],
  );

  const handleResetChat = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsSending(false);
    const welcome = welcomeMessage(chat);
    historyRef.current = [welcome];
    setMessages([toShell(welcome, nextId())]);
  }, [chat, nextId, toShell]);

  /** 受试者侧没有车端工具：接到调用只提示，不执行任何车端动作。 */
  const handleExecuteAgentTool = useCallback(
    (_actionId: AgentToolActionId, _payload?: string) => {
      onToast?.('受试者视角不提供车端联动动作，这里只做周期报告解读。');
    },
    [onToast],
  );

  useEffect(
    () => () => {
      abortRef.current?.abort();
    },
    [],
  );

  return (
    <VoiceChatPage
      scenario={scenario}
      signalReport={signalReport}
      score={score}
      watchConnected
      hasMedicalHistory={false}
      modelTier="10B_STANDARD"
      llmConfig={llmConfig}
      messages={messages}
      isSending={isSending}
      onSendMessage={handleSendMessage}
      onResetChat={handleResetChat}
      onExecuteAgentTool={handleExecuteAgentTool}
      pendingQuestion={pendingQuestion}
      viewport={viewport}
      theme={theme}
    />
  );
}
