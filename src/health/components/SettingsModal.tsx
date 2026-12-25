/** 模型设置弹窗：预置常见服务商 + 自定义端点。密钥只存本机 localStorage，只发往所填端点。 */
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import {
  isConfigured,
  loadConfig,
  saveConfig,
  testConnection,
  type LlmConfig,
} from '../chatLogic';
import type { ChatPreset } from '../chatTypes';

export function SettingsModal({
  open,
  presets,
  onClose,
  onSaved,
  onToast,
}: {
  open: boolean;
  presets: ChatPreset[];
  onClose: () => void;
  onSaved: () => void;
  onToast: (msg: string) => void;
}) {
  const [cfg, setCfg] = useState<LlmConfig>(() => loadConfig(presets));
  const [status, setStatus] = useState<{ text: string; kind: 'ok' | 'err' | '' }>({
    text: '',
    kind: '',
  });

  useEffect(() => {
    if (open) {
      setCfg(loadConfig(presets));
      setStatus({ text: '', kind: '' });
    }
  }, [open, presets]);

  if (!open) return null;

  const hint = presets.find((p) => p.key === cfg.provider)?.hint ?? '';

  const set = (k: keyof LlmConfig, v: string) => setCfg((prev) => ({ ...prev, [k]: v }));

  function onProviderChange(key: string): void {
    const p = presets.find((x) => x.key === key);
    setCfg((prev) => ({
      ...prev,
      provider: key,
      baseUrl: p?.baseUrl ?? prev.baseUrl,
      modelName: p?.defaultModel ?? prev.modelName,
    }));
  }

  function save(): void {
    const ok = saveConfig(cfg);
    onSaved();
    if (!ok) {
      onToast('浏览器不允许写入本地存储，配置只在本次会话有效');
      return;
    }
    setStatus({
      text: isConfigured(cfg)
        ? '已保存到本机浏览器。'
        : '已保存。当前没有可用密钥，助手仍只做报告原文回答。',
      kind: 'ok',
    });
  }

  function clearKey(): void {
    const next = { ...cfg, apiKey: '' };
    setCfg(next);
    saveConfig(next);
    onSaved();
    setStatus({ text: '已清除本机保存的密钥。', kind: 'ok' });
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-[#101828]/30" onClick={onClose} aria-hidden="true" />
      <div
        className="card relative z-10 w-full max-w-[520px] p-5 shadow-xl"
        role="dialog"
        aria-modal="true"
        aria-label="模型设置"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-title font-bold">模型设置</h2>
            <p className="mt-0.5 text-tag text-ink-muted">
              密钥只保存在本机浏览器，只发往你填写的端点；不填也能用，助手会降级为报告原文回答。
            </p>
          </div>
          <button type="button" onClick={onClose} className="icon-btn" aria-label="关闭设置">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <label className="block">
            <span className="text-tag font-semibold">服务商</span>
            <select
              value={cfg.provider}
              onChange={(e) => onProviderChange(e.target.value)}
              className="mt-1 h-10 w-full rounded-btn border border-[#D3E0EB] bg-white px-3 text-note outline-none focus:border-[#0D9488]"
            >
              {presets.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>
            {hint && <span className="mt-1 block text-tag text-ink-muted">{hint}</span>}
          </label>

          <label className="block">
            <span className="text-tag font-semibold">Base URL</span>
            <input
              value={cfg.baseUrl}
              onChange={(e) => set('baseUrl', e.target.value)}
              placeholder="https://api.example.com/v1"
              className="mt-1 h-10 w-full rounded-btn border border-[#D3E0EB] px-3 text-note outline-none focus:border-[#0D9488]"
            />
          </label>

          <label className="block">
            <span className="text-tag font-semibold">模型名</span>
            <input
              value={cfg.modelName}
              onChange={(e) => set('modelName', e.target.value)}
              placeholder="例如：qwen4-35b-a3b"
              className="mt-1 h-10 w-full rounded-btn border border-[#D3E0EB] px-3 text-note outline-none focus:border-[#0D9488]"
            />
          </label>

          <label className="block">
            <span className="text-tag font-semibold">API Key</span>
            <input
              type="password"
              value={cfg.apiKey}
              onChange={(e) => set('apiKey', e.target.value)}
              placeholder="只存本机浏览器，不会上传到页面服务器"
              autoComplete="off"
              className="mt-1 h-10 w-full rounded-btn border border-[#D3E0EB] px-3 text-note outline-none focus:border-[#0D9488]"
            />
          </label>
        </div>

        {status.text && (
          <p
            className={`mt-3 rounded-btn px-2.5 py-1.5 text-tag ${
              status.kind === 'ok'
                ? 'bg-emerald-50 text-emerald-700'
                : status.kind === 'err'
                  ? 'bg-rose-50 text-rose-700'
                  : 'bg-[#E8F0F8] text-ink-soft'
            }`}
          >
            {status.text}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={save} className="capsule-primary">
              保存
            </button>
            <button
              type="button"
              onClick={() => {
                setStatus({ text: '正在测试连接…', kind: '' });
                void testConnection(cfg).then((r) => setStatus({ text: r.text, kind: r.ok ? 'ok' : 'err' }));
              }}
              className="capsule-secondary"
            >
              测试连接
            </button>
          </div>
          <button
            type="button"
            onClick={clearKey}
            className="text-tag font-semibold text-rose-700 hover:underline"
          >
            清除本机密钥
          </button>
        </div>
      </div>
    </div>
  );
}
