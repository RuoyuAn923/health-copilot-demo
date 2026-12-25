import { useEffect, useRef, useState } from 'react';
import { Mic, Volume2 } from 'lucide-react';
import type { CoachVerdict } from '../engine/coachVerdict';
import { isRecognitionSupported, speak, startListening, stopSpeaking } from '../services/speech';
import type { ThemeMode } from '../types/health';

interface DrivingVoicePanelProps {
  verdict: CoachVerdict;
  theme: ThemeMode;
}

/**
 * 行驶中语音问答（建议文档 5.4）
 * 行驶中可语音询问，回答控制在 25 字内；不提供文本输入，不展示长内容。
 */
export function DrivingVoicePanel({ verdict, theme }: DrivingVoicePanelProps) {
  const isDark = theme === 'dark';
  const recognitionSupported = isRecognitionSupported();

  const [listening, setListening] = useState(false);
  const [question, setQuestion] = useState<string | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const handleRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    return () => {
      handleRef.current?.stop();
    };
  }, []);

  const handleToggleListen = () => {
    setError(null);
    if (listening) {
      handleRef.current?.stop();
      handleRef.current = null;
      setListening(false);
      return;
    }

    // barge-in：用户开口即停止正在播放的播报
    stopSpeaking();

    const handle = startListening(
      (text) => {
        setListening(false);
        setQuestion(text);
        // 行驶中只回结论，不回数字细节
        setAnswer(verdict.headline);
        speak(verdict.headline);
      },
      (message) => {
        setListening(false);
        setError(message);
      },
    );

    if (!handle) {
      setError('当前浏览器不支持语音识别');
      return;
    }
    handleRef.current = handle;
    setListening(true);
  };

  const surface = isDark
    ? 'border-hc-d-line bg-hc-d-card text-slate-100'
    : 'border-hc-line bg-white text-hc-ink dark:text-hc-d-ink shadow-card';

  return (
    <div className="space-y-4">
      <div className={`rounded-card border p-5 ${surface}`}>
        <h2 className="text-title font-bold text-hc-brand dark:text-white">行车中 · 语音问答</h2>
        <p className="mt-2 text-note leading-relaxed text-ink-soft">
          行驶中不提供文本输入与长内容浏览，可直接语音询问，例如「我今天状态怎么样」。回答控制在 25
          字内，只给结论。
        </p>

        <button
          type="button"
          onClick={handleToggleListen}
          disabled={!recognitionSupported}
          className={`mt-4 inline-flex h-12 w-full items-center justify-center gap-2 rounded-btn px-5 text-body font-semibold text-white transition disabled:opacity-50 ${
            listening ? 'bg-amber-600 hover:bg-amber-700' : 'bg-hc-brand hover:bg-hc-brand-hover'
          }`}
        >
          <Mic className="h-4 w-4" />
          {listening
            ? '正在聆听 · 点击结束'
            : recognitionSupported
              ? '语音提问'
              : '当前浏览器不支持语音识别'}
        </button>

        {error && (
          <p className="mt-3 rounded-btn bg-amber-500/10 px-3 py-2 text-note text-hc-ink-soft dark:text-hc-d-ink-soft">
            {error}
          </p>
        )}

        {question && (
          <div className="mt-4 space-y-2">
            <p className="text-note text-ink-muted">你的问题：{question}</p>
            <div className="rounded-btn bg-hc-brand/10 px-3 py-2.5">
              <div className="flex items-center gap-1.5 text-tag font-semibold text-hc-brand-ink">
                <Volume2 className="h-3.5 w-3.5" />
                已语音回答
              </div>
              <p className="mt-1 text-body font-medium text-hc-ink dark:text-slate-100">{answer}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
