/**
 * 语音播报（建议文档 5.5）
 * 能力：结论先行播报、文本规整、按句分段与打断、驾驶中降级、一键重听。
 * 全部基于浏览器 Web Speech API，不依赖任何后端。
 */

const CN_DIGITS = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

function intToChinese(n: number): string {
  if (n < 0) return `负${intToChinese(-n)}`;
  if (n < 10) return CN_DIGITS[n];
  if (n < 20) return `十${n % 10 === 0 ? '' : CN_DIGITS[n % 10]}`;
  if (n < 100) return `${CN_DIGITS[Math.floor(n / 10)]}十${n % 10 === 0 ? '' : CN_DIGITS[n % 10]}`;
  if (n < 1000) {
    const hundreds = Math.floor(n / 100);
    const rest = n % 100;
    if (rest === 0) return `${CN_DIGITS[hundreds]}百`;
    return `${CN_DIGITS[hundreds]}百${rest < 10 ? `零${CN_DIGITS[rest]}` : intToChinese(rest)}`;
  }
  return String(n)
    .split('')
    .map((d) => CN_DIGITS[Number(d)])
    .join('');
}

/** 76.2 → 七十六点二 */
export function numberToChinese(raw: string): string {
  const [intPart, decPart] = raw.split('.');
  const intCn = intToChinese(Number(intPart));
  if (!decPart) return intCn;
  return `${intCn}点${decPart
    .split('')
    .map((d) => CN_DIGITS[Number(d)] ?? d)
    .join('')}`;
}

/** 文本规整：去 Markdown、去括号补充说明、单位与符号读成中文 */
export function normalizeForSpeech(text: string): string {
  let t = text;
  t = t.replace(/[*#`_>~|]/g, '');
  t = t.replace(/（[^）]*）/g, '');
  t = t.replace(/\([^)]*\)/g, '');
  t = t.replace(/(\d+(?:\.\d+)?)\s*bpm/gi, (_, n: string) => `${numberToChinese(n)}次每分`);
  t = t.replace(/(\d+(?:\.\d+)?)\s*mmHg/gi, (_, n: string) => `${numberToChinese(n)}毫米汞柱`);
  t = t.replace(/(\d+(?:\.\d+)?)\s*ms\b/g, (_, n: string) => `${numberToChinese(n)}毫秒`);
  t = t.replace(/(\d+(?:\.\d+)?)\s*°C/g, (_, n: string) => `${numberToChinese(n)}摄氏度`);
  t = t.replace(/(\d+(?:\.\d+)?)\s*%/g, (_, n: string) => `百分之${numberToChinese(n)}`);
  t = t.replace(/PRV/g, '心率变异性');
  t = t.replace(/OMS/g, '车内监测');
  t = t.replace(/UFS/g, '本地存储');
  t = t.replace(/\s+/g, ' ').trim();
  return t;
}

/** 按句号切分，逐句播报，便于打断 */
export function splitSentences(text: string): string[] {
  const parts = text.match(/[^。！？!?；;]+[。！？!?；;]?/g);
  if (!parts) return [text];
  return parts.map((s) => s.trim()).filter((s) => s.length > 0);
}

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

/** 打断：用户再次开口或点击停止时立即静音 */
export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  window.speechSynthesis.cancel();
}

export interface SpeakOptions {
  onStart?: () => void;
  onEnd?: () => void;
}

export function speak(text: string, options: SpeakOptions = {}): boolean {
  if (!isSpeechSupported()) return false;
  // barge-in：新的播报请求立即打断旧播报
  window.speechSynthesis.cancel();

  const sentences = splitSentences(normalizeForSpeech(text));
  if (sentences.length === 0) return false;

  options.onStart?.();
  let remaining = sentences.length;
  const finish = () => {
    remaining -= 1;
    if (remaining === 0) options.onEnd?.();
  };

  sentences.forEach((sentence) => {
    const utter = new SpeechSynthesisUtterance(sentence);
    utter.lang = 'zh-CN';
    utter.rate = 1.0;
    utter.onend = finish;
    utter.onerror = finish;
    window.speechSynthesis.speak(utter);
  });

  return true;
}

/**
 * 组装结论播报文本。
 * 驾驶中降级：只播结论，不播数字细节（数字需要注意力）。
 */
export function buildVerdictSpeech(
  headline: string,
  evidence: { label: string; value: string }[],
  driving: boolean,
): string {
  if (driving) return headline;
  if (evidence.length === 0) return headline;
  const detail = evidence.map((e) => `${e.label}${e.value}`).join('，');
  return `${headline}。依据：${detail}。`;
}

/* ---------- 语音提问（行驶中可询问，回答控制在 25 字内） ---------- */

interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type RecognitionCtor = new () => RecognitionLike;

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isRecognitionSupported(): boolean {
  return getRecognitionCtor() !== null;
}

export function startListening(
  onResult: (text: string) => void,
  onError?: (message: string) => void,
): { stop: () => void } | null {
  const Ctor = getRecognitionCtor();
  if (!Ctor) return null;

  const recognition = new Ctor();
  recognition.lang = 'zh-CN';
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.onresult = (event) => {
    const first = event.results[0];
    const transcript = first && first[0] ? first[0].transcript : '';
    if (transcript) onResult(transcript);
  };
  recognition.onerror = (event) => {
    onError?.(event.error ?? '语音识别失败');
  };
  recognition.onend = () => {
    /* 单轮识别结束即可，无需额外处理 */
  };
  recognition.start();

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        /* 已停止 */
      }
    },
  };
}
