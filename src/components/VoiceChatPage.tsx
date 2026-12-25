import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  BookOpen,
  Bot,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCopy,
  Clock,
  Cpu,
  Database,
  HelpCircle,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { extractSessionMemory } from '../services/llmService';
import { DemoNote } from '../design/ReviewMode';
import type {
  ChatMessage,
  DemoScenario,
  DualTrackScoreBreakdown,
  LLMConfig,
  ModelTier,
  SignalQualityReport,
  ThemeMode,
  ViewportMode,
} from '../types/health';

export type AgentToolActionId =
  | 'cabin_ac_vent'
  | 'open_trip_report'
  | 'toggle_watch'
  | 'copy_visit_summary'
  | 'trigger_soc_alert';

interface VoiceChatPageProps {
  scenario: DemoScenario;
  signalReport: SignalQualityReport;
  score: DualTrackScoreBreakdown;
  watchConnected: boolean;
  hasMedicalHistory: boolean;
  modelTier: ModelTier;
  llmConfig: LLMConfig;
  messages: ChatMessage[];
  isSending: boolean;
  onSendMessage: (text: string) => void;
  onResetChat: () => void;
  onExecuteAgentTool: (actionId: AgentToolActionId, payload?: string) => void;
  /**
   * 外侧产品栏「问答案例」选中的问题。
   * 变化时自动填入输入框 —— 案例列表已移出车机屏，这里是回填入口。
   */
  pendingQuestion?: string | null;
  viewport: ViewportMode;
  theme: ThemeMode;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export function VoiceChatPage({
  scenario,
  signalReport,
  score,
  watchConnected,
  hasMedicalHistory,
  modelTier,
  llmConfig,
  messages,
  isSending,
  onSendMessage,
  onResetChat,
  onExecuteAgentTool,
  pendingQuestion,
  viewport,
  theme,
}: VoiceChatPageProps) {
  const isDark = theme === 'dark';
  const isMobile = viewport === 'mobile_portrait';
  const [input, setInput] = useState('');

  // 外侧产品栏选了案例 → 回填输入框
  useEffect(() => {
    if (pendingQuestion) setInput(pendingQuestion);
  }, [pendingQuestion]);
  const [isListening, setIsListening] = useState(false);
  const [voiceIndex, setVoiceIndex] = useState(0);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [executedActionKeys, setExecutedActionKeys] = useState<string[]>([]);
  const [expandedAuditIds, setExpandedAuditIds] = useState<string[]>([]);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  /** 消息流容器 —— 只滚它，不滚外层页面。 */
  const messageListRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const cardSurface = isDark
    ? 'border-hc-d-line bg-hc-d-card text-slate-100'
    : 'border-hc-line bg-white text-hc-ink dark:text-hc-d-ink shadow-card';

  const liveMemory = useMemo(
    () => extractSessionMemory(messages, '', hasMedicalHistory),
    [messages, hasMedicalHistory],
  );

  const memorySlots = useMemo(
    () => [
      {
        label: '作息与睡眠',
        filled: liveMemory.mentionedLateSleep || !!liveMemory.extractedSleepHours,
        value:
          liveMemory.extractedSleepHours ??
          (liveMemory.mentionedLateSleep ? '熬夜/晚睡' : '待采集'),
      },
      {
        label: '咖啡与饮食',
        filled: liveMemory.mentionedCaffeine || liveMemory.mentionedExerciseOrDiet,
        value: liveMemory.mentionedCaffeine
          ? '摄入咖啡/浓茶'
          : liveMemory.mentionedExerciseOrDiet
            ? '饮食/运动关注'
            : '待采集',
      },
      {
        label: '夜间呼吸线索',
        filled: liveMemory.mentionedSnoringOrDryMouth,
        value: liveMemory.mentionedSnoringOrDryMouth ? '打鼾/口干' : '待采集',
      },
      {
        label: '血压与用药',
        filled: liveMemory.mentionedHomeBp || !!liveMemory.extractedBpReading,
        value:
          liveMemory.extractedBpReading ?? (liveMemory.mentionedHomeBp ? '已有记录' : '待采集'),
      },
      {
        label: '主观不适症状',
        filled: liveMemory.mentionedSymptoms,
        value: liveMemory.mentionedSymptoms ? '已记录线索' : '待采集',
      },
    ],
    [liveMemory],
  );

  const filledSlotCount = memorySlots.filter((s) => s.filled).length;

  useEffect(() => {
    // ⚠️ 只滚消息流容器，**不能**用 scrollIntoView ——
    // 它会连带滚所有祖先容器，手机上会把外层页面也滚到底，
    // 结果对话区（现在是第一屏）被顶出可视区。
    const el = messageListRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      recognitionRef.current?.stop();
      setSpeakingId(null);
      setIsListening(false);
    };
  }, [scenario.user.faceId]);

  const handleSend = (text?: string) => {
    const query = (text ?? input).trim();
    if (!query || isSending) return;
    setInput('');
    onSendMessage(query);
  };

  const triggerSimulatedVoice = () => {
    const pool = scenario.presetQuestions;
    const sampleVoiceText =
      pool[voiceIndex % Math.max(1, pool.length)]?.text ?? '帮我看看刚才行程的心率趋势有没有问题？';
    setVoiceIndex((i) => i + 1);
    setTimeout(() => {
      setInput(sampleVoiceText);
      setIsListening(false);
    }, 680);
  };

  const handleToggleVoice = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    setIsListening(true);

    const SpeechRecCtor =
      typeof window !== 'undefined'
        ? (window as unknown as Record<string, unknown>).SpeechRecognition ||
          (window as unknown as Record<string, unknown>).webkitSpeechRecognition
        : null;

    if (typeof SpeechRecCtor === 'function') {
      try {
        const rec = new (SpeechRecCtor as new () => SpeechRecognitionLike)();
        rec.lang = 'zh-CN';
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        let gotResult = false;
        rec.onresult = (event) => {
          gotResult = true;
          const transcript = event.results?.[0]?.[0]?.transcript;
          if (transcript) setInput(transcript);
          setIsListening(false);
        };
        rec.onerror = () => {
          if (!gotResult) triggerSimulatedVoice();
        };
        rec.onend = () => {
          if (!gotResult) setIsListening(false);
        };
        recognitionRef.current = rec;
        rec.start();
        return;
      } catch {
        // 回退至模拟座舱语音
      }
    }
    triggerSimulatedVoice();
  };

  const handleSpeak = (msg: ChatMessage) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingId === msg.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(msg.content.replace(/\*\*/g, ''));
    utter.lang = 'zh-CN';
    utter.rate = 1.05;
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(msg.id);
    window.speechSynthesis.speak(utter);
  };

  const handleRunToolAction = (msgId: string, actionId: AgentToolActionId, payload?: string) => {
    const key = `${msgId}_${actionId}`;
    setExecutedActionKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
    if (
      actionId === 'copy_visit_summary' &&
      payload &&
      typeof navigator !== 'undefined' &&
      navigator.clipboard
    ) {
      navigator.clipboard.writeText(payload).catch(() => {});
    }
    onExecuteAgentTool(actionId, payload);
  };

  const toggleAuditExpanded = (id: string) => {
    setExpandedAuditIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  return (
    /* 整屏填满：根元素 flex-1 + min-h-0，让对话窗口能占满可视高度。
       原来固定 h-[610px]，车机屏逻辑高只有 600px —— 必然溢出要滚。
       手机上用 order-2/-1 把对话区排到前面：
       对话是主任务，记忆板是辅助信息，不该挡在输入框上面。 */
    <div className={`grid min-h-0 flex-1 gap-4 ${isMobile ? 'grid-cols-1' : 'grid-cols-12'}`}>
      {/* 左侧精简栏：一行状态 + Agent 5 槽位记忆画像板 */}
      <div
        className={`space-y-3 overflow-y-auto rounded-card border p-4 ${cardSurface} ${
          isMobile ? 'order-2' : 'col-span-4'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* ⚠️ 第六阶段：面板标题 text-sm（24px）→ text-verdict（30px），
              与下面的「记忆槽位」（26px）拉开层级。
              ⚠️ 第七阶段：加 flex-wrap + 标题 whitespace-nowrap ——
                 打印 PDF 里这个 h2 被「重置」按钮挤到 128px 宽，
                 「Agent 记忆板」折成两行（「Agent 记忆」/「板」）。 */}
          <h2 className="whitespace-nowrap text-verdict font-bold text-hc-brand dark:text-white">
            Agent 记忆板
            <DemoNote as="span">与演示案例</DemoNote>
          </h2>
          <button
            type="button"
            onClick={() => {
              setExecutedActionKeys([]);
              setExpandedAuditIds([]);
              onResetChat();
            }}
            title="清空当前对话开启新一轮多轮问诊"
            className="inline-flex items-center gap-1 rounded-btn border border-slate-200 px-2 py-0.5 text-xs font-medium text-ink-soft transition hover:border-hc-brand hover:text-hc-brand dark:border-slate-700 dark:text-slate-300"
          >
            <RotateCcw className="h-3 w-3" />
            <span>重置</span>
          </button>
        </div>

        {/* 极简一行乘员与数据源状态
            ⚠️ 窄面板里两种极端都不行：
              flex-wrap →「纯车端」徽标孤零零掉到第二行
              truncate  →「65.9 bpm · 91分」被截成「65.9 bpm · ...」
            解法：信息本身用**元数据档 20px**（本来就该小），
            徽标允许换行但整行不再 split。 */}
        <div
          className={`flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-meta ${
            isDark ? 'bg-hc-d-canvas/80' : 'bg-hc-canvas'
          }`}
        >
          {/* ⚠️ 第五阶段：加 whitespace-nowrap —— 「65.9 bpm · 91分」被断成
             「65.9 bpm · 91」/「分」两行，右边的「纯车端」徽标把行挤窄了。
             数值本身不该断行；真放不下时让徽标先让位。 */}
          <span className="min-w-0 whitespace-nowrap font-semibold text-hc-brand dark:text-sky-300">
            {/* 「演示乘员」是演示占位名，真实模式不显示 */}
            <DemoNote as="span">{scenario.user.name} · </DemoNote>
            {signalReport.meanHrValid ?? '--'} bpm ·{' '}
            {score.isColdStartBuilding ? '建档期' : `${score.finalScore}分`}
          </span>
          <div className="flex shrink-0 items-center gap-1 text-xs">
            <span className="whitespace-nowrap rounded bg-hc-brand/10 px-1.5 py-0.5 font-semibold text-hc-brand-ink">
              {watchConnected ? '已联手表' : '纯车端'}
            </span>
            {hasMedicalHistory && (
              <span className="whitespace-nowrap rounded bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-700 dark:text-amber-300">
                含病史
              </span>
            )}
          </div>
        </div>

        {/* Agent 实时多轮问诊记忆画像板
            ⚠️ 第六阶段：原来 12 个文本全是 text-xs（20px）——
            「记忆槽位」「0/5 已采集」、5 个槽位名、5 个「待采集」完全一样大。
            改三段式：
              面板标题 26px（emph）
              槽位名 20px（body）
              计数 / 待采集 20px 灰（meta）
        */}
        <div
          className={`rounded-xl border p-2.5 ${
            isDark
              ? 'border-hc-brand-ink/35 bg-hc-d-canvas/70'
              : 'border-hc-brand-ink/25 bg-[#F4FBF9]'
          }`}
        >
          {/* 标题行：窄面板里不能硬挤一行 —— 「多轮问诊记忆槽位」和
              「0/5 已采集」各占一半会把标题折成两行（实测「已槽位」被拆开）。
              做法：标题缩短 + 计数 shrink-0 不折行。
              ⚠️ 第七阶段：打印 PDF 里「记忆槽位」被 truncate 到 26px（只剩 1 个字宽）
                 —— 计数是 shrink-0 的，把标题挤没了。
                 修法：这一行允许 flex-wrap，放不下时计数换到第二行，
                 标题本身加 whitespace-nowrap（宁可换行，不要断字）。 */}
          <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
            <span className="flex min-w-0 items-center gap-1 text-emph font-bold text-hc-brand dark:text-sky-300">
              <BrainCircuit className="h-3.5 w-3.5 shrink-0 text-hc-brand-ink" />
              <span className="whitespace-nowrap">记忆槽位</span>
            </span>
            <span className="shrink-0 whitespace-nowrap font-mono text-meta font-bold text-hc-brand-ink">
              {filledSlotCount}/5 已采集
            </span>
          </div>
          <div className="mb-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-hc-brand transition-all duration-500"
              style={{ width: `${Math.max(10, (filledSlotCount / 5) * 100)}%` }}
            />
          </div>
          <div className="grid grid-cols-1 gap-1">
            {memorySlots.map((slot) => (
              <div key={slot.label} className="flex items-center justify-between text-body">
                <span className="text-ink-soft dark:text-ink-muted">{slot.label}</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-meta font-medium ${
                    slot.filled
                      ? 'bg-hc-brand/15 font-semibold text-hc-brand-ink'
                      : 'text-ink-muted'
                  }`}
                >
                  {slot.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 精选案例已移到**外侧产品栏**（「问答案例」下拉），车机内屏不再展示案例列表。
            这里保留一行提示，让人知道可以从外面选案例提问。 */}
        <div className="rounded-btn border border-dashed border-hc-line px-3 py-2.5">
          <div className="text-note font-semibold text-ink-soft dark:text-ink-muted">
            精选案例已移至外侧工具栏
          </div>
          <div
            className={`mt-0.5 text-note ${isDark ? 'text-hc-ink-mute' : 'text-hc-ink-mute dark:text-hc-d-ink-mute'}`}
          >
            在顶部「问答案例」里选择，可直接一键提问。
          </div>
        </div>
      </div>

      {/* 右侧：极简高级双向问诊主窗口 —— 填满剩余高度 */}
      <div
        className={`flex min-h-0 flex-col overflow-hidden rounded-card border ${cardSurface} ${
          isMobile ? 'order-1 h-[520px]' : 'col-span-8'
        }`}
      >
        {/* 对话顶栏 */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-3 dark:border-hc-d-line">
          <div className="flex items-center gap-2">
            <div className="rounded-btn bg-hc-brand p-1.5 text-white">
              <Bot className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-bold text-hc-brand dark:text-white">
                HealthCopilot 端侧医疗问诊智能体
              </div>
              <div className="text-xs text-ink-muted">
                {llmConfig.mode === 'api'
                  ? `国产 API (${llmConfig.modelName || 'OpenAI 兼容'})`
                  : `${modelTier === '10B_STANDARD' ? '基础 7B' : '选装 30B'} 本地流式`}
                {' · '}六类安全门控在线
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="rounded-full bg-hc-brand/10 px-2.5 py-0.5 font-mono text-tag font-semibold text-hc-brand dark:bg-sky-500/15 dark:text-sky-300">
              多轮问答 · 第 {Math.max(1, messages.filter((m) => m.role === 'user').length)}/3+ 轮
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-tag font-semibold text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3 w-3" />
              F2 守护
            </span>
          </div>
        </div>

        {/* 消息流 */}
        <div ref={messageListRef} className="flex-1 space-y-3.5 overflow-y-auto p-4">
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            const auditExpanded = expandedAuditIds.includes(msg.id);
            const hasAuditDetails =
              !isUser &&
              !msg.isStreaming &&
              ((msg.agentSteps && msg.agentSteps.length > 0) ||
                !!msg.provenance ||
                (msg.citations && msg.citations.length > 0));

            return (
              <div
                key={msg.id}
                className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-hc-brand text-white">
                    <Bot className="h-3.5 w-3.5" />
                  </div>
                )}

                <div
                  className={`max-w-[87%] rounded-card px-3.5 py-3 text-xs leading-relaxed ${
                    isUser
                      ? 'bg-hc-brand text-white'
                      : msg.safetyIntercepted
                        ? 'border border-red-200 bg-red-50/80 text-slate-800 dark:border-red-900/60 dark:bg-red-950/30 dark:text-slate-100'
                        : isDark
                          ? 'border border-hc-d-line bg-hc-d-canvas/80 text-slate-100'
                          : 'border border-hc-line bg-hc-sunken text-slate-800'
                  }`}
                >
                  {/* 动态思考动画（首字返回前） */}
                  {!isUser && msg.isStreaming && !msg.content && (
                    <div className="flex items-center gap-2 py-1 text-xs font-medium text-hc-brand-ink">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span>正在检索 UFS 档案 → 融合多轮记忆 → 匹配指南与安全门控...</span>
                    </div>
                  )}

                  {msg.safetyIntercepted && (
                    <div className="mb-2 flex flex-wrap items-center gap-1.5 rounded-btn bg-red-600/10 px-2.5 py-1 text-xs font-bold text-red-700 dark:text-red-300">
                      <AlertOctagon className="h-3.5 w-3.5" />
                      <span>六类医疗安全门控已拦截</span>
                      {msg.matchedRedLines && msg.matchedRedLines.length > 0 && (
                        <span className="font-normal">
                          （命中：{msg.matchedRedLines.join(' / ')}）
                        </span>
                      )}
                    </div>
                  )}

                  {/* 主角 ①：清晰正文 */}
                  {msg.content && <div className="whitespace-pre-wrap">{msg.content}</div>}
                  {msg.isStreaming && msg.content && (
                    <span className="ml-1 inline-block h-3.5 w-1.5 animate-pulse bg-hc-brand align-middle" />
                  )}

                  {/* 主角 ②：结构化 30 秒复诊卡 + 一键工具与座舱联动 */}
                  {!isUser && !msg.isStreaming && msg.visitSummaryText && (
                    <div
                      className={`mt-2.5 rounded-xl border p-3 text-xs ${
                        isDark
                          ? 'border-sky-800/60 bg-hc-d-card text-slate-200'
                          : 'border-hc-brand/25 bg-white text-hc-ink-soft dark:text-hc-d-ink-soft shadow-sm'
                      }`}
                    >
                      <div className="mb-1.5 flex items-center justify-between">
                        <span className="font-bold text-hc-brand dark:text-sky-300">
                          30 秒医院复诊沟通卡
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            handleRunToolAction(msg.id, 'copy_visit_summary', msg.visitSummaryText)
                          }
                          className="inline-flex items-center gap-1 rounded-btn bg-hc-brand px-2 py-1 text-xs font-semibold text-white hover:bg-hc-brand-hover"
                        >
                          {executedActionKeys.includes(`${msg.id}_copy_visit_summary`) ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" />
                              <span>已复制</span>
                            </>
                          ) : (
                            <>
                              <ClipboardCopy className="h-3 w-3" />
                              <span>复制发给医生</span>
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed opacity-90">
                        {msg.visitSummaryText}
                      </pre>
                    </div>
                  )}

                  {!isUser && !msg.isStreaming && msg.toolActions && msg.toolActions.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {msg.toolActions.map((act) => {
                        const done = executedActionKeys.includes(`${msg.id}_${act.id}`);
                        return (
                          <button
                            key={act.id}
                            type="button"
                            onClick={() =>
                              handleRunToolAction(msg.id, act.id, msg.visitSummaryText)
                            }
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                              done
                                ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : act.id === 'trigger_soc_alert'
                                  ? 'border-red-300 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300'
                                  : 'border-hc-brand/30 bg-hc-brand/8 text-hc-brand hover:bg-hc-brand hover:text-white dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-300 dark:hover:bg-sky-600 dark:hover:text-white'
                            }`}
                          >
                            {done ? (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            ) : (
                              <Zap className="h-3.5 w-3.5 text-hc-brand-ink" />
                            )}
                            <span>{done ? `${act.label}（已执行）` : act.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* 主角 ③：智能体主动追问 + 快捷多轮回复芯片 */}
                  {!isUser && !msg.isStreaming && msg.followUpQuestion && (
                    <div
                      className={`mt-2.5 space-y-2 rounded-xl border p-2.5 ${
                        isDark
                          ? 'border-hc-brand-ink/35 bg-hc-brand/10 text-teal-100'
                          : 'border-hc-brand-ink/25 bg-[#F0FAF8] text-hc-brand'
                      }`}
                    >
                      <div className="flex items-start gap-1.5">
                        <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-hc-brand-ink" />
                        <div className="text-body">
                          {/* ⚠️ 第六阶段：「智能体追问：」和追问内容一样大。
                              改：追问标签 text-emph（26px），内容 20px。 */}
                          <span className="text-emph font-bold text-hc-brand-ink">
                            智能体追问：
                          </span>
                          <span>{msg.followUpQuestion}</span>
                        </div>
                      </div>

                      {msg.quickReplies && msg.quickReplies.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pl-5">
                          {msg.quickReplies.map((reply) => (
                            <button
                              key={reply}
                              type="button"
                              disabled={isSending}
                              onClick={() => handleSend(reply)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-left text-xs font-medium transition disabled:opacity-50 ${
                                isDark
                                  ? 'border-hc-brand-ink/50 bg-hc-d-canvas/80 text-teal-200 hover:bg-hc-brand/25'
                                  : 'border-hc-brand-ink/40 bg-white text-hc-brand hover:border-hc-brand hover:bg-hc-sunken'
                              }`}
                            >
                              <Sparkles className="h-2.5 w-2.5 shrink-0 text-hc-brand-ink" />
                              <span>{reply}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {/* 折叠层：推理轨迹 + RFI 三要素溯源 + 指南 + 朗读（默认极简单行，点击按需展开） */}
                  {!isUser && !msg.isStreaming && (
                    <div className="mt-2.5 border-t border-slate-200/60 pt-2 dark:border-hc-d-line">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        {hasAuditDetails ? (
                          <button
                            type="button"
                            onClick={() => toggleAuditExpanded(msg.id)}
                            className="inline-flex items-center gap-1 rounded-full bg-slate-200/60 px-2.5 py-0.5 font-medium text-hc-ink-soft dark:text-hc-d-ink-soft transition hover:bg-slate-200 hover:text-hc-brand dark:bg-slate-800 dark:text-slate-300"
                          >
                            <Cpu className="h-3 w-3 text-hc-brand-ink" />
                            <span>
                              {msg.agentSteps ? `${msg.agentSteps.length} 步推理` : '安全溯源'}
                              {msg.traceability?.rate != null
                                ? ` · 数字可追溯 ${Math.round(msg.traceability.rate * 100)}%`
                                : ''}
                              {' · 来源与边界'}
                            </span>
                            {auditExpanded ? (
                              <ChevronUp className="h-3 w-3" />
                            ) : (
                              <ChevronDown className="h-3 w-3" />
                            )}
                          </button>
                        ) : (
                          <span className="text-ink-muted">{msg.modelLabel}</span>
                        )}

                        <button
                          type="button"
                          onClick={() => handleSpeak(msg)}
                          className="inline-flex items-center gap-1 rounded-btn px-1.5 py-0.5 text-ink-soft transition hover:bg-slate-200/60 hover:text-hc-brand dark:hover:bg-slate-800"
                        >
                          {speakingId === msg.id ? (
                            <>
                              <VolumeX className="h-3 w-3 text-hc-brand-ink" />
                              <span>停止</span>
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3 w-3" />
                              <span>播报</span>
                            </>
                          )}
                        </button>
                      </div>

                      {auditExpanded && (
                        <div className="mt-2 space-y-2 text-xs">
                          {msg.agentSteps && msg.agentSteps.length > 0 && (
                            <div
                              className={`rounded-xl border px-2.5 py-2 ${
                                isDark
                                  ? 'border-hc-d-line bg-hc-d-card text-slate-300'
                                  : 'border-hc-brand/15 bg-hc-sunken text-hc-ink-soft dark:text-hc-d-ink-soft'
                              }`}
                            >
                              <div className="mb-1 font-bold text-hc-brand dark:text-sky-300">
                                Agent 推理与工具检索链路
                              </div>
                              {msg.agentSteps.map((step, idx) => (
                                <div key={idx} className="flex items-start gap-1.5 leading-snug">
                                  <span className="font-mono font-bold text-hc-brand-ink">
                                    {idx + 1}.
                                  </span>
                                  <span>{step}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {msg.provenance && (
                            <div
                              className={`space-y-1 rounded-xl border p-2.5 ${
                                isDark
                                  ? 'border-hc-d-line bg-hc-d-card text-slate-300'
                                  : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft'
                              }`}
                            >
                              <div className="flex items-center gap-1.5">
                                <Database className="h-3 w-3 shrink-0 text-hc-brand dark:text-sky-400" />
                                <strong className="text-hc-brand dark:text-sky-300">
                                  来源记录：
                                </strong>
                                <span>{msg.provenance.sourceRecord}</span>
                              </div>
                              <div className="flex items-center gap-1.5">
                                <Clock className="h-3 w-3 shrink-0 text-hc-brand-ink" />
                                <strong className="text-hc-brand-ink">数据时段：</strong>
                                <span>{msg.provenance.timeWindow}</span>
                              </div>
                              <div className="flex items-start gap-1.5">
                                <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0 text-amber-500" />
                                <strong className="shrink-0 text-amber-700 dark:text-amber-300">
                                  适用限制：
                                </strong>
                                <span>{msg.provenance.limitation}</span>
                              </div>
                            </div>
                          )}

                          {msg.citations && msg.citations.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {msg.citations.map((c) => (
                                <span
                                  key={c}
                                  className="inline-flex items-center gap-1 rounded-full bg-hc-brand/10 px-2 py-0.5 font-medium text-hc-brand-ink"
                                >
                                  <BookOpen className="h-2.5 w-2.5" />
                                  {c}
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center gap-2 text-ink-muted">
                            {msg.modelLabel && <span>{msg.modelLabel}</span>}
                            {msg.latencyMs && (
                              <span className="font-mono">TTFT {msg.latencyMs}ms</span>
                            )}
                            {msg.traceability?.rate != null && (
                              <span className="text-emerald-600 dark:text-emerald-400">
                                数字可追溯 {msg.traceability.traced}/{msg.traceability.total}（
                                {Math.round(msg.traceability.rate * 100)}%）
                              </span>
                            )}
                            {msg.safetyGates &&
                              msg.safetyGates.some((g) => g.status === 'unverified') && (
                                <span className="text-amber-600 dark:text-amber-400">
                                  {msg.safetyGates.filter((g) => g.status === 'unverified').length}{' '}
                                  道门控未验证
                                </span>
                              )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {isUser && (
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-hc-brand text-white">
                    <User className="h-3.5 w-3.5" />
                  </div>
                )}
              </div>
            );
          })}
          <div ref={bottomRef} />
        </div>

        {/* 底部输入栏 */}
        <div className="border-t border-slate-200/80 p-3 dark:border-hc-d-line">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleVoice}
              title="座舱语音输入（优先浏览器普通话识别，不支持时自动切换口语案例）"
              aria-label={isListening ? '停止语音输入' : '开始语音输入'}
              data-hc-icon
              className={`rounded-xl border p-2.5 transition ${
                isListening
                  ? 'animate-pulse border-red-400 bg-red-50 text-red-600'
                  : isDark
                    ? 'border-hc-d-line bg-hc-d-canvas text-slate-300 hover:bg-slate-800'
                    : 'border-hc-line bg-hc-canvas text-hc-ink-soft dark:text-hc-d-ink-soft hover:bg-slate-100'
              }`}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSend();
              }}
              placeholder={
                isListening
                  ? '正在聆听座舱语音输入...'
                  : '自由输入（如"昨晚只睡了5小时，今早血压142/90"）'
              }
              className={`min-w-0 flex-1 rounded-xl border px-3.5 py-2.5 text-xs outline-none transition focus:border-hc-brand ${
                isDark
                  ? 'border-hc-d-line bg-hc-d-canvas text-white placeholder:text-ink-soft'
                  : 'border-hc-line bg-hc-sunken text-hc-ink dark:text-hc-d-ink placeholder:text-ink-muted'
              }`}
            />

            <button
              type="button"
              disabled={!input.trim() || isSending}
              onClick={() => handleSend()}
              title="发送"
              aria-label="发送"
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-btn bg-hc-brand px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-hc-brand-hover disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>发送</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
