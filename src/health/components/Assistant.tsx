/** 健康助手：按钮打开的右侧抽屉。接入访问者自己的大模型；未配置时降级为报告原文回答。 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Mic, Send, Settings, Square, Volume2, X } from 'lucide-react';
import {
  isRecognitionSupported,
  isSpeechSupported,
  speak,
  startListening,
  stopSpeaking,
} from '../../../src/services/speech';
import {
  ask,
  cleanText,
  isConfigured,
  loadConfig,
  metaClass,
  welcomeMessage,
  AUTOREAD_KEY,
  type ChatMessage,
} from '../chatLogic';
import type { ChatPreset } from '../chatTypes';
import { chatPersonWithVerdict } from '../chatVerdict';
import type { PersonView } from '../model';
import type { StoredVerdict } from '../verdictLogic';
import { windowDef, type WindowKey } from '../window';

function Bubble({
  m,
  speakingId,
  onSpeak,
  inline,
}: {
  m: ChatMessage;
  speakingId: string | null;
  onSpeak: (id: string, text: string) => void;
  /** 内嵌模式：车机屏只有 ~430px 高，气泡与旁注压一档 */
  inline?: boolean;
}) {
  if (m.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className={inline ? 'chat-bubble-u text-[13px] py-1.5' : 'chat-bubble-u'}>{m.text}</div>
      </div>
    );
  }
  const paras = cleanText(m.text)
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const id = `msg-${m.text.slice(0, 24)}-${m.meta ?? ''}`;
  const speaking = speakingId === id;
  return (
    <div className="flex flex-col gap-1">
      <div className={inline ? 'chat-bubble-a text-[13px] py-1.5 leading-relaxed' : 'chat-bubble-a'}>
        {paras.length === 0 ? (
          <p>…</p>
        ) : (
          paras.map((p, i) => (
            <p key={p} className={i === 0 ? '' : 'mt-1.5'}>
              {p}
            </p>
          ))
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 pl-1">
        {m.meta && (
          <span className={inline ? `text-[11px] ${metaClass(m.meta)}` : metaClass(m.meta)}>{m.meta}</span>
        )}
        {m.basis && (
          <span className={inline ? 'text-[11px] text-ink-muted' : 'text-tag text-ink-muted'}>
            依据：{m.basis}
          </span>
        )}
        <button
          type="button"
          onClick={() => onSpeak(id, cleanText(m.text))}
          className={`icon-btn h-6 w-6 ${speaking ? 'is-speaking' : ''}`}
          aria-label="播报这条回答"
          title="播报"
        >
          <Volume2 className="h-3.5 w-3.5" />
        </button>
      </div>
      {m.notice && <p className="pl-1 text-[11px] text-amber-700">{m.notice}</p>}
    </div>
  );
}

export function Assistant({
  view,
  verdict,
  windowKey,
  open,
  inline,
  presets,
  speakingId,
  onSpeak,
  onClose,
  onOpenSettings,
  onToast,
  configVersion,
  pendingQuestion,
  onPendingHandled,
}: {
  view: PersonView;
  /** 当前窗口的模型分析；有它时助手按页面同一口径回答 */
  verdict: StoredVerdict | null;
  windowKey: WindowKey;
  open: boolean;
  /**
   * 内嵌模式：不做成右侧抽屉，而是占满父容器。
   * 站点里助手是浮层；接进 demo 的「健康问答」导航页时要占满内容区，
   * 否则浮层会被车机屏裁掉。
   */
  inline?: boolean;
  presets: ChatPreset[];
  speakingId: string | null;
  onSpeak: (id: string, text: string) => void;
  onClose: () => void;
  onOpenSettings: () => void;
  onToast: (msg: string) => void;
  /** 配置变化后递增，用于刷新状态行 */
  configVersion: number;
  /** 外侧「问答案例」选中的一句：收到就自动发出去 */
  pendingQuestion?: string | null;
  /** pendingQuestion 已被消费（外侧据此清空，避免重复发送） */
  onPendingHandled?: () => void;
}) {
  const code = view.person.code;
  // 助手看到的数字、文字必须与页面一致：页面有模型分析时，助手也按这份分析回答
  const chat = useMemo(() => chatPersonWithVerdict(view, verdict), [view, verdict]);
  // 换人或换窗口就是另一份报告，对话记录分开存，避免把上一个窗口的回答带进来
  const sessionKey = `${code}@${windowKey}`;
  const [messages, setMessages] = useState<Record<string, ChatMessage[]>>({});
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [streaming, setStreaming] = useState<string | null>(null);
  const [autoRead, setAutoRead] = useState(false);
  const [showProvenance, setShowProvenance] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const logRef = useRef<HTMLDivElement | null>(null);

  const cfg = loadConfig(presets);
  const configured = isConfigured(cfg);
  const list = messages[sessionKey] ?? [];

  useEffect(() => {
    try {
      setAutoRead(window.localStorage.getItem(AUTOREAD_KEY) === '1');
    } catch {
      setAutoRead(false);
    }
  }, []);

  useEffect(() => {
    setMessages((prev) => {
      if (prev[sessionKey] && prev[sessionKey].length > 0) return prev;
      return { ...prev, [sessionKey]: [welcomeMessage(chat)] };
    });
  }, [sessionKey, chat]);

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [list.length, streaming, open]);

  // 外侧「问答案例」选中 → 直接发出去（用 ref 去重，避免同一句被发两次）
  const lastPending = useRef<string | null>(null);
  useEffect(() => {
    const q = pendingQuestion?.trim();
    if (!q || q === lastPending.current) return;
    lastPending.current = q;
    void send(q);
    onPendingHandled?.();
  }, [pendingQuestion]);

  async function send(raw: string): Promise<void> {
    const q = raw.trim();
    if (!q || busy) return;
    const history: ChatMessage[] = [...list, { role: 'user', text: q }];
    setMessages((prev) => ({ ...prev, [sessionKey]: history }));
    setInput('');
    setBusy(true);
    setStreaming('');

    const ctl = new AbortController();
    abortRef.current = ctl;
    const timer = window.setTimeout(() => ctl.abort(), 90000);
    try {
      const replies = await ask(chat, history, q, loadConfig(presets), ctl.signal, (t) =>
        setStreaming(t),
      );
      setMessages((prev) => ({ ...prev, [sessionKey]: [...(prev[sessionKey] ?? []), ...replies] }));
      if (autoRead && replies[0] && isSpeechSupported()) speak(replies[0].text);
    } finally {
      window.clearTimeout(timer);
      abortRef.current = null;
      setBusy(false);
      setStreaming(null);
    }
  }

  if (!open) return null;

  return (
    <div
      className={
        inline
          ? 'flex h-full w-full flex-col'
          : 'fixed inset-0 z-50 flex justify-end'
      }
    >
      {!inline && (
        <div className="fixed inset-0 bg-[#101828]/25" onClick={onClose} aria-hidden="true" />
      )}
      <aside
        className={
          inline
            ? 'relative z-10 flex h-full w-full flex-col bg-white'
            : 'drawer relative z-10 flex h-full w-full max-w-[440px] flex-col shadow-xl'
        }
        aria-label="健康助手"
      >
        <header
          className={
            inline
              ? 'flex items-start justify-between gap-2 border-b border-[#D3E0EB] bg-white px-3 py-2'
              : 'flex items-start justify-between gap-2 border-b border-[#D3E0EB] bg-white px-4 py-3'
          }
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Bot className={inline ? 'h-3.5 w-3.5 text-[#0D9488]' : 'h-4 w-4 text-[#0D9488]'} />
              <h2 className={inline ? 'text-[15px] font-bold' : 'text-body font-bold'}>健康助手</h2>
            </div>
            <p className={inline ? 'mt-0.5 truncate text-[11px] text-ink-muted' : 'mt-0.5 truncate text-tag text-ink-muted'}>
              周期报告解读 · {view.person.label} · {windowDef(windowKey).label} · {view.person.period.start} ~{' '}
              {view.person.period.end}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onOpenSettings}
              className="icon-btn"
              aria-label="模型设置"
              title="模型设置"
            >
              <Settings className="h-4 w-4" />
            </button>
            {!inline && (
              <button type="button" onClick={onClose} className="icon-btn" aria-label="关闭助手">
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </header>
        <div
          className={
            inline
              ? 'border-b border-[#D3E0EB] bg-white/70 px-3 py-1.5'
              : 'border-b border-[#D3E0EB] bg-white/70 px-4 py-2'
          }
        >
          {!configured && (
            <p
              className={inline ? 'text-[11px] text-amber-700' : 'text-tag text-amber-700'}
              data-config-version={configVersion}
            >
              未配置模型：助手只做报告原文回答，不做推理。
              <button
                type="button"
                onClick={onOpenSettings}
                className="ml-1 font-semibold underline"
              >
                打开设置
              </button>
              可接入你自己的大模型。
            </p>
          )}
          <button
            type="button"
            onClick={() => setShowProvenance((v) => !v)}
            className={
              inline
                ? 'mt-1 text-[11px] font-semibold text-[#0F766E] hover:underline'
                : 'mt-1 text-tag font-semibold text-[#0F766E] hover:underline'
            }
          >
            {showProvenance ? '收起数据来源与口径' : '查看数据来源与口径'}
          </button>
          {showProvenance && (
            <div className="mt-1 space-y-1 text-tag leading-relaxed text-ink-muted">
              <p>{chat.sourceNote}</p>
              <p>
                覆盖：可判定 {chat.countedDims}/{chat.dimCount} 维度，权重覆盖 {chat.coveragePct}%
                {chat.total != null ? `，总分 ${chat.total}` : '，不给总分'}
              </p>
              {chat.modelAnalysis && (
                <p>
                  口径：当前页面与助手都按已生成的模型分析显示（{chat.modelAnalysis.statusLabel}，模型{' '}
                  {chat.modelAnalysis.model}，生成于 {chat.modelAnalysis.createdAt}）。
                </p>
              )}
              <p>口径：维度分与指标分口径不同，指标分只用于解释维度分；不判定的维度不给结论。</p>
              <p>范围：模型只看得到当前这一位受试者的数据，不做横向比较。</p>
              <p>模式：{configured ? `已接入模型 ${cfg.modelName}` : '未配置模型，仅报告原文回答'}</p>
            </div>
          )}
        </div>

        <div
          ref={logRef}
          className={
            inline
              ? 'flex-1 space-y-2 overflow-y-auto px-3 py-2'
              : 'flex-1 space-y-3 overflow-y-auto px-4 py-3'
          }
        >
          {list.map((m, i) => (
            <Bubble key={`${sessionKey}-${i}`} m={m} speakingId={speakingId} onSpeak={onSpeak} inline={inline} />
          ))}
          {streaming !== null && (
            <div className="flex flex-col gap-1">
              <div className="chat-bubble-a">
                <p>{cleanText(streaming) || '正在读取报告并生成回答…'}</p>
              </div>
            </div>
          )}
        </div>

        <div
          className={
            inline
              ? 'border-t border-[#D3E0EB] bg-white px-3 py-2'
              : 'border-t border-[#D3E0EB] bg-white px-4 py-3'
          }
        >
          <div className={inline ? 'mb-1.5 flex flex-wrap gap-1' : 'mb-2 flex flex-wrap gap-1.5'}>
            {chat.suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void send(s)}
                className={
                  inline
                    ? 'rounded-pill border border-[#D3E0EB] bg-white px-2 py-0.5 text-left text-[11px] leading-tight text-ink-soft transition hover:border-[#0D9488] hover:text-[#0D9488]'
                    : 'chat-chip'
                }
                disabled={busy}
              >
                {s}
              </button>
            ))}
          </div>
          <form
            onSubmit={(ev) => {
              ev.preventDefault();
              if (busy) {
                abortRef.current?.abort();
                return;
              }
              void send(input);
            }}
            className="flex items-center gap-2"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={busy ? '正在生成回答，可点右侧按钮停止' : '问问这份报告，例如：为什么是这个总分'}
              className={
                inline
                  ? 'h-8 min-w-0 flex-1 rounded-pill border border-[#D3E0EB] bg-white px-3 text-[13px] outline-none focus:border-[#0D9488]'
                  : 'h-10 min-w-0 flex-1 rounded-pill border border-[#D3E0EB] bg-white px-3.5 text-note outline-none focus:border-[#0D9488]'
              }
              aria-label="向健康助手提问"
            />
            {isRecognitionSupported() && (
              <button
                type="button"
                onClick={() => {
                  if (startListening((t) => void send(t), (msg) => onToast(`语音识别失败：${msg}`))) {
                    onToast('正在聆听…');
                  }
                }}
                className={
                  inline
                    ? 'icon-btn h-8 w-8 border border-[#D3E0EB]'
                    : 'icon-btn h-10 w-10 border border-[#D3E0EB]'
                }
                aria-label="语音输入"
                title="语音输入"
              >
                <Mic className="h-4 w-4" />
              </button>
            )}
            <button
              type="submit"
              className={
                inline
                  ? 'icon-btn h-8 w-8 bg-[#0D9488] text-white hover:bg-[#0F766E]'
                  : 'icon-btn h-10 w-10 bg-[#0D9488] text-white hover:bg-[#0F766E]'
              }
              aria-label={busy ? '停止' : '发送'}
            >
              {busy ? <Square className="h-4 w-4" /> : <Send className="h-4 w-4" />}
            </button>
          </form>
          <label
            className={
              inline
                ? 'mt-1.5 flex items-center gap-1.5 text-[11px] text-ink-muted'
                : 'mt-2 flex items-center gap-1.5 text-tag text-ink-muted'
            }
          >
            <input
              type="checkbox"
              checked={autoRead}
              onChange={(e) => {
                const v = e.target.checked;
                setAutoRead(v);
                try {
                  window.localStorage.setItem(AUTOREAD_KEY, v ? '1' : '0');
                } catch {
                  /* 忽略 */
                }
                if (!v) stopSpeaking();
              }}
            />
            回答后自动播报
          </label>
        </div>
      </aside>
    </div>
  );
}
