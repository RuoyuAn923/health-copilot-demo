/**
 * 模型分析区块：只有配置了模型的人才看得到。
 * 把报告数据交给用户自己配置的大模型，换回状态总结、各维度评分与建议；结果存在本机。
 * 没配置模型的人看不到这一块，页面直接显示站点内置的那份分析。
 */
import { useEffect, useRef, useState } from 'react';
import { Bot, Download, RefreshCw, Sparkles } from 'lucide-react';
import { GRADE_META, SUB } from '../meta';
import { isConfigured, loadConfig } from '../chatLogic';
import type { ChatPreset } from '../chatTypes';
import { VIEW_CODES, viewOf, windowPromptInfo, type PersonView } from '../model';
import { WINDOWS, windowDef, type WindowKey } from '../window';
import {
  clearVerdict,
  defaultVerdict,
  fingerprintOf,
  loadVerdict,
  requestVerdict,
  saveVerdict,
  usableVerdict,
  verdictKey,
  VERDICT_PROMPT_VERSION,
  VERDICT_STATUS_LABEL,
  type StoredVerdict,
  type VerdictStatus,
} from '../verdictLogic';

const chipOf = (s: VerdictStatus): string => GRADE_META[s].chip;

function fmtTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function VerdictPanel({
  view,
  windowKey,
  presets,
  configVersion,
  onToast,
  onChanged,
}: {
  view: PersonView;
  /** 当前看的是哪个周期窗口；模型分析按窗口分别生成、分别缓存 */
  windowKey: WindowKey;
  presets: ChatPreset[];
  /** 配置变化后递增，用于刷新「是否已配置」 */
  configVersion: number;
  onToast: (msg: string) => void;
  /** 判定生成或清除后通知外层刷新（结论、维度卡、下载都要跟着变） */
  onChanged?: () => void;
}) {
  const code = view.person.code;
  const cfg = loadConfig(presets);
  const configured = isConfigured(cfg);
  const [stored, setStored] = useState<StoredVerdict | null>(null);
  const [busy, setBusy] = useState(false);
  const [batchBusy, setBatchBusy] = useState(false);
  const [batchNote, setBatchNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setStored(usableVerdict(loadVerdict(code, windowKey)));
    setError(null);
    setBusy(false);
    abortRef.current?.abort();
  }, [code, windowKey, configVersion]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const builtin = defaultVerdict(code, windowKey);
  const stale =
    !!stored && stored.fingerprint !== fingerprintOf(view.chat, cfg.modelName, windowPromptInfo(code, windowKey));

  async function generate(): Promise<void> {
    if (busy || batchBusy) return;
    setBusy(true);
    setError(null);
    const ctl = new AbortController();
    abortRef.current = ctl;
    const timer = window.setTimeout(() => ctl.abort(), 90000);
    try {
      const result = await requestVerdict(
        loadConfig(presets),
        view.chat,
        ctl.signal,
        windowPromptInfo(code, windowKey),
      );
      // 模型没给任何维度分：这份分析不采用，也不存，避免页面上的总分消失
      if (!usableVerdict(result)) {
        setError('模型这次没有给出维度分，这份分析没有采用，请再生成一次。');
        return;
      }
      const ok = saveVerdict(code, result, windowKey);
      setStored(result);
      onChanged?.();
      onToast(ok ? '模型分析已生成并存在本机' : '模型分析已生成，但浏览器不允许写入本地存储');
    } catch (err) {
      const aborted = err instanceof DOMException && err.name === 'AbortError';
      setError(
        aborted
          ? '请求超时或已中止。'
          : `模型分析失败：${err instanceof Error ? err.message : String(err)}`,
      );
    } finally {
      window.clearTimeout(timer);
      setBusy(false);
    }
  }

  /** 给 7 位受试者的每个周期窗口各生成一次，生成完就可以整体导出、固化进站点。 */
  async function generateAll(): Promise<void> {
    if (batchBusy || busy) return;
    setBatchBusy(true);
    setError(null);
    const c = loadConfig(presets);
    const failed: string[] = [];
    let done = 0;
    const total = VIEW_CODES.length * WINDOWS.length;
    let index = 0;
    for (const w of WINDOWS) {
      for (const personCode of VIEW_CODES) {
        index += 1;
        setBatchNote(`正在生成 ${index}/${total}：受试者 ${personCode} · ${w.label}`);
        const ctl = new AbortController();
        const timer = window.setTimeout(() => ctl.abort(), 90000);
        try {
          const v = viewOf(personCode, w.key);
          const result = await requestVerdict(c, v.chat, ctl.signal, windowPromptInfo(personCode, w.key));
          if (usableVerdict(result)) {
            saveVerdict(personCode, result, w.key);
            done += 1;
          } else {
            failed.push(`${personCode}·${w.label}`);
          }
        } catch {
          failed.push(`${personCode}·${w.label}`);
        } finally {
          window.clearTimeout(timer);
        }
      }
    }
    setBatchBusy(false);
    setBatchNote(null);
    setStored(usableVerdict(loadVerdict(code, windowKey)));
    onChanged?.();
    onToast(
      failed.length > 0
        ? `已生成 ${done} 份；没成功：${failed.join('、')}`
        : `已生成全部 ${done} 份模型分析，可以点「导出模型分析」`,
    );
  }

  /** 把本机已有的模型分析导出成一个 JSON 文件，用来固化进站点。 */
  function exportAll(): void {
    const verdicts: Record<string, StoredVerdict> = {};
    const missing: string[] = [];
    for (const w of WINDOWS) {
      for (const personCode of VIEW_CODES) {
        const s = usableVerdict(loadVerdict(personCode, w.key));
        if (s) verdicts[verdictKey(personCode, w.key)] = s;
        else missing.push(`${personCode}·${w.label}`);
      }
    }
    const count = Object.keys(verdicts).length;
    if (count === 0) {
      onToast('还没有可导出的模型分析，请先生成');
      return;
    }
    const payload = {
      promptVersion: VERDICT_PROMPT_VERSION,
      exportedAt: new Date().toISOString(),
      verdicts,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'model-analysis.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onToast(
      missing.length > 0 ? `已导出 ${count} 份；还缺：${missing.join('、')}` : `已导出全部 ${count} 份模型分析`,
    );
  }

  function reset(): void {
    clearVerdict(code, windowKey);
    setStored(null);
    onChanged?.();
    onToast(builtin ? '已清除本机生成的这份，页面恢复为站点内置的模型分析' : '已清除这位受试者这个窗口的模型分析');
  }

  // 没配置模型的人看不到这一块：他们看到的是站点内置的那份分析
  if (!configured) return null;

  const analysis = stored?.verdict.analysis;

  return (
    <section className="card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="flex items-center gap-1.5 text-title font-bold">
            <Bot className="h-4 w-4 text-[#0D9488]" />
            模型分析
          </h2>
          <p className={`mt-1 text-tag leading-relaxed ${SUB}`}>
            由你自己配置的大模型读取这份报告的数据后，给出状态总结、各维度评分与建议；生成后报告里的维度分与总分都按这份分析显示。
            当前窗口：{windowDef(windowKey).label}，模型分析按窗口分别生成、分别保存。
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void generate()}
            disabled={busy || batchBusy}
            className="capsule-primary h-9 px-3 text-tag disabled:opacity-60"
          >
            {busy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {busy ? '生成中…' : stored ? '重新生成' : '生成模型分析'}
          </button>
          <button
            type="button"
            onClick={() => void generateAll()}
            disabled={busy || batchBusy}
            className="capsule-secondary h-9 px-3 text-tag disabled:opacity-60"
            title="7 位受试者 × 3 个周期窗口，共 21 次调用"
          >
            {batchBusy ? <RefreshCw className="h-4 w-4 animate-spin" /> : null}
            {batchBusy ? '正在逐份生成…' : '为全部窗口生成'}
          </button>
          <button
            type="button"
            onClick={exportAll}
            disabled={busy || batchBusy}
            className="capsule-secondary h-9 px-3 text-tag disabled:opacity-60"
            title="把本机已有的模型分析导出成 JSON 文件"
          >
            <Download className="h-4 w-4" />
            导出模型分析
          </button>
          {stored && (
            <button
              type="button"
              onClick={reset}
              className="text-tag font-semibold text-ink-muted hover:underline"
            >
              清除
            </button>
          )}
        </div>
      </div>

      {batchNote && (
        <p className="mt-3 rounded-btn bg-[#F2F7FC] px-3 py-2 text-tag leading-relaxed text-ink-soft">{batchNote}</p>
      )}

      {builtin && !stored && (
        <p className="mt-3 rounded-btn bg-[#F2F7FC] px-3 py-2 text-tag leading-relaxed text-ink-soft">
          现在显示的是站点内置的模型分析（模型 {builtin.model} · {fmtTime(builtin.createdAt)}）。你重新生成后，页面改用你本机生成的这份。
        </p>
      )}

      {error && (
        <p className="mt-3 rounded-btn bg-rose-50 px-3 py-2 text-tag leading-relaxed text-rose-700">
          {error} 可在设置里点「测试连接」检查端点、模型名与密钥；浏览器跨域（CORS）限制也会导致失败。
        </p>
      )}

      {stale && (
        <p className="mt-3 rounded-btn bg-amber-50 px-3 py-2 text-tag leading-relaxed text-amber-900">
          这份分析是用模型 {stored?.model} 生成的，和当前设置的模型或数据不一致，需要重新生成。
        </p>
      )}

      {stored && (
        <div className="mt-3 space-y-3">
          <div className="rounded-btn border border-[#D3E0EB] bg-[#F2F7FC]/70 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-pill border px-2 py-0.5 text-tag font-semibold ${chipOf(stored.verdict.overall.status)}`}>
                整体：{VERDICT_STATUS_LABEL[stored.verdict.overall.status]}
              </span>
              <span className={`text-tag ${SUB}`}>模型 {stored.model} · {fmtTime(stored.createdAt)}</span>
            </div>
            <p className="mt-2 text-body font-semibold leading-relaxed">{stored.verdict.overall.summary}</p>
          </div>

          {analysis && (analysis.highlights.length > 0 || analysis.concerns.length > 0 || analysis.trend) && (
            <div className="hc-rp-2 grid gap-2 sm:grid-cols-2">
              {analysis.highlights.length > 0 && (
                <div className="rounded-btn border border-[#D3E0EB] p-3">
                  <div className="text-tag font-semibold text-teal-700">表现平稳或改善</div>
                  <ul className="mt-1 space-y-0.5 text-tag leading-relaxed text-ink-soft">
                    {analysis.highlights.map((h) => (
                      <li key={h}>· {h}</li>
                    ))}
                  </ul>
                </div>
              )}
              {analysis.concerns.length > 0 && (
                <div className="rounded-btn border border-[#D3E0EB] p-3">
                  <div className="text-tag font-semibold text-amber-700">需要留意</div>
                  <ul className="mt-1 space-y-0.5 text-tag leading-relaxed text-ink-soft">
                    {analysis.concerns.map((c) => (
                      <li key={c}>· {c}</li>
                    ))}
                  </ul>
                </div>
              )}
              {analysis.trend && (
                <p className="hc-rp-span-2 rounded-btn border border-[#D3E0EB] p-3 text-tag leading-relaxed text-ink-soft sm:col-span-2">
                  <span className="font-semibold text-ink">周期内趋势：</span>
                  {analysis.trend}
                </p>
              )}
            </div>
          )}

          <div className="hc-rp-2 grid gap-2 sm:grid-cols-2">
            {stored.verdict.dims.map((d) => (
              <div key={d.key} className="rounded-btn border border-[#D3E0EB] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-body font-semibold">{d.title}</span>
                  <span className="flex shrink-0 items-center gap-2">
                    {d.score != null && (
                      <span className="font-mono text-body font-bold text-ink">{d.score}</span>
                    )}
                    <span className={`rounded-pill border px-2 py-0.5 text-tag font-semibold ${chipOf(d.status)}`}>
                      {VERDICT_STATUS_LABEL[d.status]}
                    </span>
                  </span>
                </div>
                {d.reason && <p className="mt-1 text-tag leading-relaxed text-ink-soft">{d.reason}</p>}
                {d.evidence.length > 0 && (
                  <ul className={`mt-1 space-y-0.5 text-tag ${SUB}`}>
                    {d.evidence.map((e) => (
                      <li key={e}>· {e}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>

          {stored.verdict.advice.length > 0 && (
            <div>
              <div className="text-tag font-semibold text-ink-soft">模型建议</div>
              <ul className="hc-rp-2 mt-1 grid gap-2 sm:grid-cols-2">
                {stored.verdict.advice.map((a) => (
                  <li key={a.title} className="rounded-btn border border-[#D3E0EB] px-3 py-2">
                    <span className="text-tag font-semibold">{a.title}</span>
                    <p className="mt-0.5 text-tag leading-relaxed text-ink-soft">{a.text}</p>
                    {a.basis && <p className={`mt-0.5 text-tag ${SUB}`}>依据：{a.basis}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
