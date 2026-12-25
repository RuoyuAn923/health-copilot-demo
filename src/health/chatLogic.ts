/**
 * 助手逻辑（与渲染无关的纯函数）：模型配置、提示词、输入输出安全门控、报告原文兜底、流式读取。
 * 密钥只读写 localStorage，只发往用户自己配置的端点。
 */
import { auditModelOutput, inspectUserInput } from '../engine/safetyGuard';
import type { ChatDim, ChatPerson, ChatPreset } from './chatTypes';

export const CONFIG_KEY = 'subjectsviz_llm_config_v1';
export const AUTOREAD_KEY = 'subjectsviz_autoread_v1';
const DEFAULT_PROVIDER = 'qwen';

export interface LlmConfig {
  provider: string;
  baseUrl: string;
  apiKey: string;
  modelName: string;
  temperature: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  basis?: string;
  meta?: string;
  notice?: string;
}

export function presetOf(presets: ChatPreset[], key: string): ChatPreset | undefined {
  return presets.find((p) => p.key === key);
}

export function loadConfig(presets: ChatPreset[]): LlmConfig {
  // 站点自己的配置键优先；没有就回落主应用的模型设置 ——
  // 主应用的「国产大模型 API 设置」写的是 healthcopilot_llm_config_v1，
  // 两个配置的字段形状一致，站点这套页面的「重新生成分析」因此可以直接用主应用里配好的模型，
  // 不需要在站点这边再配一次。
  const keys = [CONFIG_KEY, 'healthcopilot_llm_config_v1'];
  for (const key of keys) {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const p = JSON.parse(raw) as Partial<LlmConfig>;
      return {
        provider: typeof p.provider === 'string' ? p.provider : DEFAULT_PROVIDER,
        baseUrl: typeof p.baseUrl === 'string' ? p.baseUrl : '',
        apiKey: typeof p.apiKey === 'string' ? p.apiKey : '',
        modelName: typeof p.modelName === 'string' ? p.modelName : '',
        temperature:
          typeof p.temperature === 'number' && !Number.isNaN(p.temperature)
            ? Math.min(1, Math.max(0, p.temperature))
            : 0.3,
      };
    } catch {
      /* 存储不可用或内容损坏，试下一个键 */
    }
  }
  const d = presetOf(presets, DEFAULT_PROVIDER);
  return {
    provider: DEFAULT_PROVIDER,
    baseUrl: d?.baseUrl ?? '',
    apiKey: '',
    modelName: d?.defaultModel ?? '',
    temperature: 0.3,
  };
}

export function saveConfig(cfg: LlmConfig): boolean {
  try {
    window.localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
    return true;
  } catch {
    return false;
  }
}

export const isConfigured = (cfg: LlmConfig): boolean =>
  !!cfg.baseUrl.trim() && (!!cfg.apiKey.trim() || /localhost|127\.0\.0\.1/.test(cfg.baseUrl));

const headersFor = (cfg: LlmConfig): Record<string, string> => ({
  'Content-Type': 'application/json',
  ...(cfg.apiKey.trim() ? { Authorization: `Bearer ${cfg.apiKey.trim()}` } : {}),
});

export function cleanText(t: string): string {
  return t
    .replace(/\r/g, '')
    .replace(/\*\*/g, '')
    .replace(/^#{1,6}\s*/gm, '')
    .replace(/^\s*[-*]\s+/gm, '· ')
    .trim();
}

export function metaClass(meta?: string): string {
  if (!meta) return '';
  if (meta.indexOf('模型回答') === 0)
    return 'rounded-pill border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-tag text-teal-700';
  if (meta.indexOf('报告原文') === 0)
    return 'rounded-pill border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-tag text-amber-700';
  return 'rounded-pill border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-tag text-rose-700';
}

/* ---------- 提示词 ---------- */

/** 权重文字：本次计入总分的权重与原始权重不同时两个都写，避免只报原始权重。 */
function weightText(d: ChatDim): string {
  if (d.effectiveWeightPct == null || d.effectiveWeightPct === d.weightPct) {
    return `权重 ${d.weightPct}%`;
  }
  return `本次计入总分 ${d.effectiveWeightPct}%（原始权重 ${d.weightPct}%）`;
}

export function buildSystemPrompt(p: ChatPerson): string {
  const ma = p.modelAnalysis;
  const dims = p.dims
    .map((d) => {
      const head = `- ${d.title}｜${d.statusLabel}｜${
        d.counted
          ? `维度分 ${d.score}｜${weightText(d)}`
          : `不参与计算（${d.skipReason ?? '口径不足'}）`
      }${d.reason ? `｜判定理由：${d.reason}` : ''}`;
      const factors = d.factors.map(
        (f) =>
          `  · ${f.label}${f.impact > 0 ? `（扣 ${f.impact} 分）` : '（观察项，不扣分）'}；依据：${f.basis}`,
      );
      return [head, ...factors].join('\n');
    })
    .join('\n');
  const indicators = p.indicators
    .map(
      (i) =>
        `- ${i.label}：${i.value == null ? '无有效数值' : i.value}${
          i.days != null ? `（${i.days} 天有效）` : ''
        }｜${i.judged && i.score != null ? `指标分 ${i.score}` : '不判定'}｜${i.basis.join('；')}`,
    )
    .join('\n');
  const advice = p.advice.map((a) => `- ${a.title}：${a.text}（依据：${a.basis}）`).join('\n');
  const quality = p.quality.map((q) => `- ${q.label}：${q.detail}`).join('\n');
  const unused = p.unused.map((u) => `- ${u.label}（${u.file}）：${u.why}`).join('\n');

  return [
    '你是「健康助手」，只根据下面这一份周期健康报告的数据回答问题。',
    '',
    '【硬性边界】',
    '1. 不做临床诊断或确诊，不开处方，不建议加、减、停任何药物。',
    '2. 不编造参考区间、参考人群数据或生物年龄；报告里没有的数值一律说没有。',
    '3. 不得由心率变异性（HRV / PRV / SDNN）反推呼吸频率。',
    '4. 不与其他受试者横向比较，只做个人周期内的纵向比较。',
    '5. 标为「不判定 / 数据不足 / 未接入」的维度与指标不给结论，只说明原因。',
    '6. 分数只反映偏离幅度，不反映严重程度；报告仅作健康趋势参考。',
    ...(ma
      ? [
          '7. 页面上的总分、维度分、维度状态与状态总结都来自下面「模型分析」这一份；回答分数、状态、总结类问题时只引用那里的数字与文字。报告数据里的规则引擎分数只在用户明确问「规则口径」时才提，并说明页面不显示它。',
        ]
      : []),
    '',
    '【输出格式】中文，280 字以内，分 4 段，每段一行：',
    '1. 结论：一句话直接回答。',
    '2. 依据：引用报告里的具体数值与时段。',
    '3. 建议：可执行、低风险的动作。',
    '4. 口径：说明这份报告的数据口径与适用范围；涉及确诊或用药时提示就医。',
    '最后另起一行写：依据：<本次引用到的数据项，用顿号分隔>。',
    '',
    '【报告数据】',
    `对象：${p.label}（${p.formatLabel}），周期 ${p.period.start} ~ ${p.period.end}，有效 ${p.period.validDays}/${p.period.days} 天`,
    `等级：${p.gradeLabel}；${
      p.total != null ? `总分 ${p.total}` : `本周期不给总分，覆盖 ${p.coveragePct}%`
    }（${p.totalReason}）`,
    ma ? `规则引擎一句话结论（页面在有模型分析时不显示）：${p.headline}` : `一句话结论：${p.headline}`,
    ma ? '规则引擎摘要（页面在有模型分析时不显示，只用于解释口径）：' : '摘要：',
    ...p.summary.map((s) => `- ${s}`),
    ma
      ? '维度（状态｜维度分｜权重｜判定理由；页面此时不显示规则扣分因子）：'
      : '维度（状态｜维度分｜权重｜判定理由｜扣分与观察因子）：',
    dims,
    '指标明细（数值｜指标分｜依据）：',
    indicators,
    ma ? '规则引擎建议（页面在有模型分析时不显示）：' : '建议：',
    advice,
    ...(ma
      ? [
          '模型分析（页面当前显示的口径）：',
          `· 整体状态：${ma.statusLabel}`,
          `· 状态总结：${ma.summary}`,
          ...(ma.highlights.length > 0 ? ['· 表现平稳或改善：', ...ma.highlights.map((h) => `  - ${h}`)] : []),
          ...(ma.concerns.length > 0 ? ['· 需要留意：', ...ma.concerns.map((c) => `  - ${c}`)] : []),
          ...(ma.trend ? [`· 周期内趋势：${ma.trend}`] : []),
          ...(ma.advice.length > 0
            ? ['· 模型建议：', ...ma.advice.map((a) => `  - ${a.title}：${a.text}（依据：${a.basis}）`)]
            : []),
          `· 生成模型：${ma.model}，生成时间 ${ma.createdAt}`,
        ]
      : []),
    '数据边界：',
    ...p.boundary.map((b) => `- ${b}`),
    '口径与数据质量（不扣健康分）：',
    quality,
    ...(unused ? ['导出中未纳入结论的文件：', unused] : []),
    p.sourceNote,
  ].join('\n');
}

export function buildMessages(
  p: ChatPerson,
  history: ChatMessage[],
  question: string,
): { role: string; content: string }[] {
  const messages: { role: string; content: string }[] = [
    { role: 'system', content: buildSystemPrompt(p) },
  ];
  history
    .slice(0, -1)
    .slice(-6)
    .forEach((m) => messages.push({ role: m.role, content: m.text }));
  messages.push({ role: 'user', content: question });
  return messages;
}

export function interceptText(labels: string[]): string {
  return [
    `这类问题涉及临床确诊或用药调整，助手不能回答（识别到：${labels.join('、')}）。`,
    '这份周期报告只由可穿戴设备导出的数据生成，只能用于个人周期内的健康趋势参考，不能用于确诊疾病，也不能替代医生开具或调整处方。',
    '建议把报告里的数值与时段整理好，带去正规医院对应科室，由医生结合病史、体格检查与必要的检验检查判断；用药请严格遵医嘱，不要自行加服、停用或更改剂量。',
    '如果出现剧烈胸痛、呼吸困难、突发晕厥等急症，请立即就近急诊或拨打 120。',
  ].join('\n');
}

/* ---------- 报告原文兜底 ---------- */

interface KnowledgeItem {
  label: string;
  text: string;
  hay: string;
}

function knowledgeItems(p: ChatPerson): KnowledgeItem[] {
  const items: KnowledgeItem[] = [];
  items.push({
    label: '总分口径',
    text: `${
      p.total != null ? `总分 ${p.total} 分` : `本周期不给总分，覆盖 ${p.coveragePct}%`
    }：${p.totalReason}。`,
    hay: '总分 分数 怎么算 权重 覆盖 为什么',
  });
  if (p.modelAnalysis) {
    const ma = p.modelAnalysis;
    items.push({ label: '状态总结', text: ma.summary, hay: `状态总结 总结 结论 ${ma.summary}` });
    ma.highlights.forEach((h) => items.push({ label: '表现平稳或改善', text: h, hay: `${h} 亮点 改善 平稳` }));
    ma.concerns.forEach((c) => items.push({ label: '需要留意', text: c, hay: `${c} 关注 留意 问题` }));
    if (ma.trend) items.push({ label: '周期内趋势', text: ma.trend, hay: `${ma.trend} 趋势 变化` });
    ma.advice.forEach((a) =>
      items.push({
        label: `模型建议 · ${a.title}`,
        text: `${a.title}：${a.text}（依据：${a.basis}）`,
        hay: `${a.title} ${a.text} 建议 怎么办 怎么做`,
      }),
    );
  }
  items.push({ label: '一句话结论', text: p.headline, hay: `结论 总结 概览 情况 ${p.headline}` });
  p.summary.forEach((s) => items.push({ label: '报告摘要', text: s, hay: s }));
  p.dims.forEach((d) => {
    items.push({
      label: `${d.title}维度`,
      text: `${d.title}：${d.statusLabel}${
        d.counted
          ? `，维度分 ${d.score}，${weightText(d)}`
          : `，不参与计算（${d.skipReason ?? '口径不足'}）`
      }。`,
      hay: `${d.title} ${d.statusLabel} 维度分 权重`,
    });
    if (d.reason) {
      items.push({ label: `${d.title} · 判定理由`, text: d.reason, hay: `${d.title} ${d.reason} 理由 为什么` });
    }
    d.factors.forEach((f) =>
      items.push({
        label: `${d.title} · ${f.impact > 0 ? '扣分因子' : '观察项'}`,
        text: `${f.label}${f.impact > 0 ? `（扣 ${f.impact} 分）` : '（观察项，不扣分）'}。依据：${f.basis}`,
        hay: `${d.title} ${f.label} ${f.basis} 扣分 为什么`,
      }),
    );
    d.trends.forEach((t) =>
      items.push({
        label: `${d.title} · 周期内变化`,
        text: `${t.label}：前半段 ${t.first.toFixed(1)} → 后半段 ${t.second.toFixed(1)}（${
          t.diffPct > 0 ? '+' : ''
        }${t.diffPct.toFixed(1)}%）。`,
        hay: `${t.label} 趋势 变化 前后半段 上升 下降`,
      }),
    );
  });
  p.indicators.forEach((i) =>
    items.push({
      label: `指标分 · ${i.label}`,
      text: `${i.label}：${i.value == null ? '无有效数值' : i.value}${
        i.days != null ? `（${i.days} 天有效）` : ''
      }，${i.judged && i.score != null ? `指标分 ${i.score}` : '不判定'}。${i.basis.join('；')}`,
      hay: `${i.label} ${i.dimTitle} 指标分 区间 扣分`,
    }),
  );
  p.advice.forEach((a) =>
    items.push({
      label: `建议 · ${a.title}`,
      text: `${a.title}：${a.text}（依据：${a.basis}）`,
      hay: `${a.title} ${a.text} 建议 怎么办 怎么做`,
    }),
  );
  p.boundary.forEach((b) =>
    items.push({ label: '报告说明', text: b, hay: `${b} 报告说明 口径 适用范围 不能说明 边界 局限 注意` }),
  );
  p.quality.forEach((q) =>
    items.push({ label: '口径与数据质量', text: `${q.label}：${q.detail}`, hay: `${q.label} ${q.detail} 质量 口径` }),
  );
  p.unused.forEach((u) =>
    items.push({ label: '未纳入结论的文件', text: `${u.label}（${u.file}）：${u.why}`, hay: `${u.label} ${u.why}` }),
  );
  return items;
}

function bigrams(s: string): Set<string> {
  const t = s.replace(/[\s，。、：:；;？?！!（）()·\-—~「」]/g, '');
  const out = new Set<string>();
  for (let i = 0; i + 1 < t.length; i += 1) out.add(t.slice(i, i + 2));
  return out;
}

export function localAnswer(
  p: ChatPerson,
  q: string,
  meta = '报告原文回答 · 未配置模型',
): ChatMessage {
  const qg = bigrams(q);
  const need = qg.size <= 2 ? 1 : 2;
  const hits = knowledgeItems(p)
    .map((it) => {
      const hg = bigrams(it.hay);
      let n = 0;
      qg.forEach((g) => {
        if (hg.has(g)) n += 1;
      });
      return { it, n };
    })
    .filter((x) => x.n >= need)
    .sort((a, b) => b.n - a.n)
    .slice(0, 3);

  if (hits.length === 0) {
    return {
      role: 'assistant',
      meta,
      text: '报告里没有直接对应的内容。可以换一种问法，例如：为什么是这个总分？某项指标为什么扣分？报告说明里有哪些口径？',
      basis: `${p.label} 周期报告`,
    };
  }
  return {
    role: 'assistant',
    meta,
    text: [
      '以下为报告原文摘录（未调用大模型，不做推理）：',
      ...hits.map((x, i) => `${i + 1}. ${x.it.text}`),
    ].join('\n'),
    basis: Array.from(new Set(hits.map((x) => x.it.label))).join('、'),
  };
}

export function splitBasis(text: string): { body: string; basis?: string } {
  const lines = cleanText(text).split('\n');
  let basis: string | undefined;
  for (let i = lines.length - 1; i >= 0; i -= 1) {
    const m = lines[i].match(/^\s*依据[：:]\s*(.+)$/);
    if (m) {
      basis = m[1].replace(/[。.]$/, '').trim();
      lines.splice(i, 1);
      break;
    }
  }
  return { body: lines.join('\n').trim(), basis };
}

export function welcomeMessage(p: ChatPerson): ChatMessage {
  const total =
    p.total != null ? `总分 ${p.total} 分` : `覆盖 ${p.coveragePct}%（本周期不给总分）`;
  const ask =
    p.total != null
      ? '可以问我为什么是这个分数、某项指标为什么扣分，或者报告说明里有哪些口径。'
      : '可以问我为什么不给总分、某项指标为什么不判定，或者报告说明里有哪些口径。';
  return {
    role: 'assistant',
    text: `已读取${p.label}的周期报告：${p.period.start} ~ ${p.period.end}，有效 ${p.period.validDays}/${p.period.days} 天，${total}。${ask}`,
    basis: `${p.formatLabel} · ${p.period.start} ~ ${p.period.end}`,
  };
}

/* ---------- 调用模型 ---------- */

async function readStream(
  body: ReadableStream<Uint8Array>,
  onDelta: (t: string) => void,
): Promise<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let out = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const raw of lines) {
      const line = raw.trim();
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const j = JSON.parse(payload) as {
          choices?: { delta?: { content?: string }; message?: { content?: string } }[];
        };
        const d = j?.choices?.[0]?.delta?.content ?? j?.choices?.[0]?.message?.content ?? '';
        if (typeof d === 'string' && d) {
          out += d;
          onDelta(out);
        }
      } catch {
        /* 忽略非 JSON 行 */
      }
    }
  }
  return out;
}

export async function requestModel(
  cfg: LlmConfig,
  messages: { role: string; content: string }[],
  signal: AbortSignal,
  onDelta: (t: string) => void,
): Promise<string> {
  const endpoint = `${cfg.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const payload = {
    model: cfg.modelName,
    messages,
    temperature: cfg.temperature,
    max_tokens: 800,
    stream: true,
  };
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: headersFor(cfg),
    body: JSON.stringify(payload),
    signal,
  });
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}：${(t || '鉴权或模型名校验失败').slice(0, 160)}`);
  }
  if (res.body) {
    const text = await readStream(res.body, onDelta);
    if (text.trim()) return text;
  }
  // 端点不支持流式时退回一次性返回
  const res2 = await fetch(endpoint, {
    method: 'POST',
    headers: headersFor(cfg),
    body: JSON.stringify({ ...payload, stream: false }),
    signal,
  });
  if (!res2.ok) {
    const t = await res2.text().catch(() => '');
    throw new Error(`HTTP ${res2.status}：${(t || '鉴权或模型名校验失败').slice(0, 160)}`);
  }
  const j = (await res2.json()) as { choices?: { message?: { content?: string } }[] };
  const content = j?.choices?.[0]?.message?.content ?? '';
  if (!content) throw new Error('模型返回为空');
  onDelta(content);
  return content;
}

export async function testConnection(cfg: LlmConfig): Promise<{ ok: boolean; text: string }> {
  if (!cfg.baseUrl.trim()) return { ok: false, text: '请先填写 Base URL。' };
  if (!isConfigured(cfg)) return { ok: false, text: '请先填写 API Key（本地端点可留空）。' };
  const ctl = new AbortController();
  const timer = window.setTimeout(() => ctl.abort(), 15000);
  const startedAt = performance.now();
  try {
    const res = await fetch(`${cfg.baseUrl.replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST',
      headers: headersFor(cfg),
      body: JSON.stringify({
        model: cfg.modelName,
        messages: [{ role: 'user', content: '请回复：OK' }],
        max_tokens: 8,
        stream: false,
      }),
      signal: ctl.signal,
    });
    const ms = Math.round(performance.now() - startedAt);
    if (!res.ok) {
      const t = await res.text().catch(() => '');
      return { ok: false, text: `HTTP ${res.status}：${(t || '鉴权或模型名校验失败').slice(0, 120)}` };
    }
    return { ok: true, text: `连接成功（模型 ${cfg.modelName} 响应正常，延迟 ${ms} ms）。记得点保存。` };
  } catch (err) {
    return {
      ok: false,
      text:
        err instanceof DOMException && err.name === 'AbortError'
          ? '请求超时（>15s），请检查网络或端点地址。'
          : '网络请求失败：端点不可达，或浏览器跨域（CORS）限制。',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

/** 一次完整的提问：输入门控 → 模型或兜底 → 输出门控。 */
export async function ask(
  p: ChatPerson,
  history: ChatMessage[],
  question: string,
  cfg: LlmConfig,
  signal: AbortSignal,
  onDelta: (t: string) => void,
): Promise<ChatMessage[]> {
  const gate = inspectUserInput(question);
  if (gate.triggered) {
    return [
      { role: 'assistant', text: interceptText(gate.matchedLabels), meta: '安全门控', basis: '输入门控规则' },
    ];
  }
  if (!isConfigured(cfg)) return [localAnswer(p, question)];

  let raw = '';
  try {
    raw = await requestModel(cfg, buildMessages(p, history, question), signal, onDelta);
  } catch (err) {
    const aborted = err instanceof DOMException && err.name === 'AbortError';
    const reason = aborted
      ? '请求超时或已中止。'
      : `模型请求失败：${err instanceof Error ? err.message : String(err)}`;
    return [
      {
        role: 'assistant',
        text: `${reason}\n可点右上角设置检查端点、模型名与密钥；浏览器跨域（CORS）限制也会导致失败。下面先给出报告原文摘录。`,
        meta: '请求失败',
      },
      localAnswer(p, question, '报告原文回答 · 模型请求失败'),
    ];
  }

  const audit = auditModelOutput(raw, '');
  let text = raw;
  let notice: string | undefined;
  if (audit.intercepted) {
    text = audit.sanitizedText;
    notice = `输出校验门控已改写：${audit.matchedRedLines.join('、')}`;
  }
  const split = splitBasis(text);
  return [
    {
      role: 'assistant',
      text: split.body || cleanText(raw),
      basis: split.basis ?? `${p.label} 周期报告（${p.period.start} ~ ${p.period.end}）`,
      meta: `模型回答 · ${cfg.modelName}`,
      notice,
    },
  ];
}
