/**
 * 模型判定：把结构化报告数据交给「用户自己配置的大模型」，换回状态判定 + 理由 + 建议。
 *
 * 边界（与助手一致）：
 * - 密钥只读 localStorage，只发往用户填写的端点；不写进源码、构建产物或发布内容。
 * - 维度分由模型按「水平轴（与常见区间的关系）+ 变化轴（前半段→后半段趋势）」双轴定位给出（0–100 整数），总分由系统按权重加权；模型不给总分、不给单项指标分。
 * - 没有数据的维度一律锁死为 insufficient 且不给分，模型不能把它升级成正常。
 * - 输出走安全门控；模型写出的数值若在报告数据里找不到，会记一条自查提醒（只留在内存里，不显示、不进报告）。
 * - 结果按「受试者 + 数据指纹 + 模型」缓存，同一份数据不会两次生成两份判定。
 * - 站点可以内置一份已经生成好的分析（defaultVerdicts），本机没有缓存时用它，
 *   这样别人打开链接就能直接看到结果。
 */
import { auditModelOutput } from '../../xpeng-health-demo/src/engine/safetyGuard';
import { isConfigured, type LlmConfig } from './chatLogic';
import type { ChatPerson } from './chatTypes';
import { DEFAULT_VERDICTS } from './defaultVerdicts';
import { parseJsonLoose } from './jsonRepair';
import { stripBandNotation } from './textClean';
import type { WindowPromptInfo } from './model';
import type { WindowKey } from './window';

export const VERDICT_KEY = 'subjectsviz_verdict_v1';
export const VERDICT_PROMPT_VERSION = 'v10';

export type VerdictStatus = 'ok' | 'notice' | 'attention' | 'insufficient';

export const VERDICT_STATUS_LABEL: Record<VerdictStatus, string> = {
  ok: '未见不利变化',
  notice: '提示',
  attention: '关注',
  insufficient: '数据不足，不判定',
};

export interface VerdictDim {
  key: string;
  title: string;
  status: VerdictStatus;
  /** 模型给的维度分（0–100 整数）；数据不足或缺失维度为 null，总分由系统按权重加权 */
  score: number | null;
  reason: string;
  evidence: string[];
}

export interface VerdictAdvice {
  title: string;
  text: string;
  basis: string;
}

/** 模型写出的完整健康分析：与状态判定配套，用整段文字把这份周期数据讲清楚。 */
export interface ModelAnalysis {
  /** 本周期表现平稳或改善的方面 */
  highlights: string[];
  /** 本周期需要留意的方面 */
  concerns: string[];
  /** 周期内前后半段趋势的整体解读 */
  trend: string;
}

export interface ModelVerdict {
  overall: { status: VerdictStatus; summary: string };
  analysis: ModelAnalysis;
  dims: VerdictDim[];
  advice: VerdictAdvice[];
}

export interface StoredVerdict {
  fingerprint: string;
  model: string;
  createdAt: string;
  verdict: ModelVerdict;
  warnings: string[];
}

const STATUSES: VerdictStatus[] = ['ok', 'notice', 'attention', 'insufficient'];

/* ---------- 提示词 ---------- */

export function buildVerdictPrompt(p: ChatPerson, win?: WindowPromptInfo): string {
  // 整周期不传 win：只有窗口视图才在末尾追加「统计窗口」段落
  const noDataNote = win
    ? '本窗口这项指标的有效天数不足或没有数据（必须判为 insufficient）'
    : '这份导出没有这项指标的数据（必须判为 insufficient）';
  // 窗口视图里趋势行是「窗口内前段 → 窗口内后段」，与整周期的「前半段 → 后半段」区分开，避免和基线混用
  const firstLabel = win ? '窗口内前段' : '前半段';
  const secondLabel = win ? '窗口内后段' : '后半段';
  const dims = p.dims
    .map((d) => {
      const eff = d.effectiveWeightPct;
      const weight =
        d.counted && eff != null
          ? `原始权重 ${d.weightPct}%｜本次计入总分 ${eff}%`
          : `原始权重 ${d.weightPct}%｜本次不计入总分`;
      const head = `- key=${d.key}｜${d.title}｜规则状态：${d.statusLabel}｜${weight}${
        d.counted ? '' : `｜${noDataNote}`
      }`;
      const rows = d.rows
        .map((r) => `  · ${r.label}：${r.value == null ? '无有效数值' : r.value}${r.days != null ? `（${r.days} 天）` : ''}${r.note ? `；${r.note}` : ''}`)
        .join('\n');
      const factors = d.factors
        .map((f) => `  · ${f.label}${f.impact > 0 ? `（规则扣 ${f.impact} 分）` : '（观察项）'}；依据：${f.basis}`)
        .join('\n');
      const trends = d.trends
        .map((t) => `  · ${t.label}：${firstLabel} ${t.first} → ${secondLabel} ${t.second}（${t.diffPct > 0 ? '+' : ''}${t.diffPct}%）`)
        .join('\n');
      return [head, rows, factors, trends].filter(Boolean).join('\n');
    })
    .join('\n');

  const indicators = p.indicators
    .map(
      (i) =>
        `- ${i.label}（${i.dimTitle}）：${i.value == null ? '无有效数值' : i.value}${i.days != null ? `（${i.days} 天）` : ''}｜${i.basis.join('；')}`,
    )
    .join('\n');

  return [
    '你是「周期健康报告」的判定员。下面是一份由穿戴设备导出的周期数据形成的结构化报告。',
    '请只根据这些数据，给出这份报告的结论判定。',
    '',
    '【硬性边界】',
    '1. 不做临床诊断或确诊，不开处方，不建议加、减、停任何药物。',
    '2. 不得编造报告里没有的数值、参考区间、参考人群数据或生物年龄；引用数值必须照抄下面给出的写法。',
    '3. 不得由心率变异性（HRV / PRV / SDNN）反推呼吸频率。',
    '4. 不与其他受试者横向比较，只做个人周期内的纵向比较。',
    '5. 标为「这份导出没有这项指标的数据」的维度必须判为 insufficient，score 写 null，不给结论。',
    '6. 给每个有数据的维度一个 0–100 的整数分。这个分数按「水平轴」和「变化轴」两条线定位，不按感觉给，也不按扣分表加减：',
    '【水平轴】这个维度相对常见区间处在什么位置：',
    '  · 规则状态是「在常见区间」或「无不利变化」→ 水平档 L0（有参考区间的指标都落在区间内）；',
    '  · 规则状态是「提示」：最大偏离不到区间宽度的 20% → L1；20%–50% → L2；超过 50% → L3；',
    '  · 规则状态是「关注」：最大偏离不超过 50% → L2；超过 50% → L3。',
    '  偏离幅度只写在「指标明细」里（偏离 X，占区间宽度 Y%），算水平档时以那里的数值为准；规则状态和实际越界对不上时，以「指标明细」里的偏离幅度为准。维度里没有任何有参考区间的指标时（例如 SDNN、日均心率、锻炼时长），水平档一律记 L0：不因为没有区间就扣分。',
    '【变化轴】只看「指标明细」里的方向标签：',
    '  · T0 无不利：没有方向不利的趋势；',
    '  · T1 一项不利：只有 1 项方向不利；',
    '  · T2 多项不利：2 项及以上方向不利。',
    '  「方向不利」和「方向含义需结合场景」都算方向不利，「变化不明显」「方向为改善」不算。',
    '【维度档位】按下表取，不要另立标准：',
    '  · L0 + T0 → 95–100',
    '  · L0 + T1，或 L1 + T0 / T1 → 85–94',
    '  · L0 + T2，或 L1 + T2，或 L2（不管 T 几档） → 70–84',
    '  · L3（不管 T 几档） → 50–69',
    '  · 多项指标同时严重偏离、属于需要优先处理的明显异常 → 低于 50',
    '  档位内再取值：偏离越深、不利项越多越靠近下限；没有偏离也没有不利趋势就靠近上限。',
    '  除了水平档是 L2/L3，或本维度有 2 项以上方向不利（变化档 T2），本维度分不得低于 85；不要因为某一两项轻微下降就把整个维度压到 60 分以下。',
    '【维度状态】status 必须和分数档位一致：95–100 → ok；85–94 与 70–84 → notice；50–69 与低于 50 → attention；没有数据 → insufficient 且 score 写 null。',
    '  只使用「指标明细」里已经写明的常见区间，不要自造区间，也不要把常见区间说成别的受试者的基线。',
    '7. 不要给总分，总分由系统按权重加权得到；也不要给单项指标打分。',
    '8. 个人基线指这份数据整周期全部有效天的均值，也就是指标行给出的数值；已由系统算好，不要自己重算，也不要把它说成参考人群的基线。',
    '9. 「个人基线」是整周期全部有效天的均值；「前后半段变化」是这份数据内部前半段均值到后半段均值的变化。两者不是一回事：不要把前后半段变化的百分比说成「较基线变化」，也不要把前半段数值说成基线数值。写「前半段 → 后半段」（窗口视图写「窗口内前段 → 窗口内后段」）时只能用趋势行给出的两个数，并写明是前段到后段；写「较基线」时只能用指标行给出的整周期均值作基线。整周期视图里指标行的数值就是基线本身，因此整周期里禁止出现「较基线 / 较个人基线 + 百分比」这种写法，整周期只写「前半段 → 后半段」的变化。',
    '10. 不要写数据里没有的逐日计数：任何「连续 N 天…」「N 天里有 M 天…」「连续多日…」「N 天记录中持续低于 / 高于…」「多数天数…」这类基于逐日数据的统计或概括都不要写，数据里没有给逐日统计结论。指标行括号里的天数是「有效天数」，不是「连续低于 / 高于某个值的天数」，不要把它写成连续天数。也不要自造阈值，引用数值只能照抄下面给出的写法。',
    '11. overall.summary（状态总结）只写这份数据里已有指标的整体状态，结尾给一两条可执行的建议；不要出现「XX 缺失 / 没有数据 / 未接入 / 数据不足」这类内容，没有数据的维度直接不提。',
    '12. 不要自己编造数据里没有的均值或百分比：某项指标在数据里没有给出「前半段 → 后半段」时，不要写它的前后半段数值或变化，只写「没有可比较的趋势」。',
    '',
    '【输出格式】只输出一个 JSON 对象，不要写解释文字、不要用 Markdown 代码块：',
    '{',
    '  "overall": { "status": "ok|notice|attention", "summary": "一段话讲清已有指标的整体状态，并在结尾给一两条可执行的建议，100 字左右，一口气读完；不要提哪些指标没有数据或数据不足" },',
    '  "analysis": {',
    '    "highlights": ["本周期表现平稳或改善的方面，最多 3 条，每条 40 字以内"],',
    '    "concerns": ["本周期需要留意的方面，最多 3 条，每条 40 字以内"],',
    '    "trend": "把数据里给出的前段到后段的变化连起来讲清楚，80 字以内；只照抄趋势行给出的两个数（整周期写「前半段 → 后半段」，窗口写「窗口内前段 → 窗口内后段」），不要自己算别的均值或百分比；没有可比较的趋势时写「没有可比较的趋势」"',
    '  },',
    '  "dims": [ { "key": "上面给出的 key", "status": "ok|notice|attention|insufficient", "score": 0 到 100 的整数或 null, "reason": "判定理由，50 字以内", "evidence": ["引用到的数据项，最多 3 条，每条 40 字以内"] } ],',
    '  "advice": [ { "title": "12 字以内", "text": "可执行、低风险的动作，60 字以内", "basis": "报告里的依据，40 字以内" } ]',
    '}',
    'dims 必须覆盖上面每一个 key；advice 最多 3 条。',
    'analysis 是这份报告的完整健康分析：只根据上面的数据写，写成人能直接读的整句，不要写判定规则、阈值或扣分口径。',
    '',
    '【报告数据】',
    `对象：${p.label}（${p.formatLabel}），周期 ${p.period.start} ~ ${p.period.end}，有效 ${p.period.validDays}/${p.period.days} 天`,
    `规则引擎结论：${p.gradeLabel}；${p.total != null ? `总分 ${p.total}` : `本周期不给总分，覆盖 ${p.coveragePct}%`}（${p.totalReason}）`,
    `规则引擎一句话结论：${p.headline}`,
    '维度（key｜名称｜规则状态｜权重；下面依次是指标、规则扣分与观察因子、周期内前段到后段的变化。规则状态就是第 6 条水平轴的起点：规则状态「在常见区间」对应水平档 L0，「提示」对应 L1 起，「关注」对应 L2 起；偏离幅度写在「指标明细」里，按第 6 条的表定到哪一档。你给的档位与规则状态明显对不上时，在 reason 里写明理由）：',
    dims,
    '指标明细（每项指标的数值就是整周期全部有效天的均值，也就是个人基线）：',
    indicators,
    '口径与数据质量（不扣健康分）：',
    p.quality.map((q) => `- ${q.label}：${q.detail}`).join('\n'),
    '报告说明（数据口径与适用范围）：',
    p.boundary.map((b) => `- ${b}`).join('\n'),
    '',
    '【本次总分的权重分配】',
    '总分只由有数据的维度加权得到；没有数据或不判定的维度不参与，它原本的权重已按「同组优先」重新分给这个人还有数据的维度（同一分组内按原始权重等比分；整组都没有数据时再分给另一组）。',
    ...p.dims.map((d) =>
      d.counted && d.effectiveWeightPct != null
        ? `- ${d.title}：本次计入 ${d.effectiveWeightPct}%（原始 ${d.weightPct}%）`
        : `- ${d.title}：本次不计入（原始 ${d.weightPct}%；${d.skipReason ?? '无数据或不判定'}）`,
    ),
    `有数据的维度原始权重合计 ${p.coveragePct}%；${p.total != null ? `按上面的权重，规则维度分加权后的总分是 ${p.total}` : '基础健康分析三类指标都没有数据且覆盖不足 40%，系统不给总分'}。`,
    '如果你把某个维度判为 insufficient，它就不再计入总分，系统会重新分配权重并重算总分；你不要自己算总分，也不要把这里的数字当成最终总分。',
    '你不需要自己算总分，但写「权重」「占比」时只能引用这里给出的本次权重。',
    // 整周期不传 win：不追加「统计窗口」段落
    ...(win
      ? [
          '',
          '【统计窗口】',
          `本次只判定${win.label}（${win.start} ~ ${win.end}，共 ${win.days} 天）。上面「报告数据」里的维度、指标与趋势都只统计这个窗口。`,
          '个人基线取整周期全部有效天的均值（下面「窗口指标与基线对照」里给出）；不要把窗口数值和整周期数值混用。',
          '维度行里标为「本窗口这项指标的有效天数不足或没有数据」的维度必须判为 insufficient，score 写 null，不给结论。',
          '窗口太短时不要写前段到后段的变化，没有可比较的趋势就写「本窗口没有可比较的趋势」。',
          '下面「窗口指标与基线对照」里的「个人基线」是整周期全部有效天的均值；维度趋势行里的「窗口内前段 → 窗口内后段」是这个窗口内部两段的均值。两者不是一回事，写数值和百分比时不要混用，也不要把其中一种说成另一种。',
          '窗口指标与基线对照（窗口数值 vs 个人基线）：',
          ...win.lines.map((l) => `  · ${l.label}：窗口 ${l.win}｜个人基线 ${l.baseline}`),
          '窗口视图里每项指标只有「窗口数值」和「个人基线」两个数，不要使用「整周期均值」这个词（个人基线就是整周期全部有效天的均值）。',
          '写「较个人基线」时只能照抄上面给出的「窗口数值」和「个人基线」两个数，不要自己计算它们的差值或百分比；窗口里出现的百分比只能来自趋势行的「窗口内前段 → 窗口内后段」，并写明是窗口内前段到后段。',
          '窗口内逐日数值（只列当天有数据的字段）：',
          ...win.daily.map((d) => `  ${d}`),
          '窗口内逐日数值只供你判断，不要在结论里写任何逐日统计或概括（「连续多日…」「N 天里有 M 天…」「多数天数…」「每天都…」「持续低于 / 高于某个值的天数」等），报告数据里没有给逐日统计结论。',
        ]
      : []),
  ].join('\n');
}

/* ---------- 解析与校验 ---------- */

const asStatus = (v: unknown): VerdictStatus | null =>
  typeof v === 'string' && (STATUSES as string[]).includes(v) ? (v as VerdictStatus) : null;

const asText = (v: unknown, max: number): string =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';

/** 模型给的维度分：只接受 0–100 的数，四舍五入成整数；其余一律当作没给。 */
const asScore = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
  if (!Number.isFinite(n) || n < 0 || n > 100) return null;
  return Math.round(n);
};

function numbersIn(text: string): number[] {
  const out: number[] = [];
  const re = /-?\d+(?:\.\d+)?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push(Number(m[0]));
  return out;
}

/** 模型写出的带单位数值，若在报告数据里找不到就记一条待复核。 */
function findUnbackedNumbers(text: string, source: string): string[] {
  const known = new Set(numbersIn(source).map((n) => n.toFixed(1)));
  const out: string[] = [];
  const re = /(\d+(?:\.\d+)?)\s*(bpm|步|%|℃|次\/分|次|分钟|小时|天)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const n = Number(m[1]);
    if (!known.has(n.toFixed(1))) out.push(`${m[1]}${m[2]}`);
  }
  return out;
}

export function parseVerdict(raw: string, p: ChatPerson, prompt: string): { verdict: ModelVerdict; warnings: string[] } {
  const warnings: string[] = [];
  const candidates = parseJsonLoose(raw);
  // 优先用带维度数组的那一份：思考型模型可能先写别的 JSON 对象，再写最终答案
  const withDims = candidates.find((x) => Array.isArray((x.obj as Record<string, unknown>)?.dims));
  const chosen = withDims ?? candidates[0];
  if (!chosen) {
    throw new Error(
      `模型输出不是可解析的 JSON（输出前 200 字：${raw.slice(0, 200).replace(/\s+/g, ' ')}）`,
    );
  }
  if (chosen.repaired) warnings.push('模型输出不是严格的 JSON，已自动修复后采用');
  const obj = chosen.obj as Record<string, unknown>;

  const byKey = new Map(p.dims.map((d) => [d.key, d]));
  const dims: VerdictDim[] = [];
  const rawDims = Array.isArray(obj.dims) ? obj.dims : [];
  for (const item of rawDims) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const key = typeof rec.key === 'string' ? rec.key : '';
    const src = byKey.get(key);
    if (!src) continue; // 模型编出来的维度直接丢掉
    let status = asStatus(rec.status);
    if (!src.counted) {
      if (status !== 'insufficient') warnings.push(`${src.title}：这份导出没有数据，已锁定为不判定`);
      status = 'insufficient';
    } else if (!status) {
      status = 'insufficient';
      warnings.push(`${src.title}：模型没有给出可识别的状态`);
    }
    // 没有数据的维度、或模型自己判为数据不足的维度，一律不给分
    let score: number | null = null;
    if (src.counted && status !== 'insufficient') {
      score = asScore(rec.score);
      if (score == null) warnings.push(`${src.title}：模型没有给出可识别的维度分`);
    }
    const evidence = Array.isArray(rec.evidence)
      ? rec.evidence.map((e) => asText(e, 80)).filter(Boolean).slice(0, 3)
      : [];
    dims.push({
      key,
      title: src.title,
      status,
      score,
      reason: stripBandNotation(asText(rec.reason, 100)),
      evidence: evidence.map((e) => stripBandNotation(e)),
    });
  }
  // 模型漏掉的维度补成「未给出判定」
  for (const d of p.dims) {
    if (!dims.some((x) => x.key === d.key)) {
      dims.push({
        key: d.key,
        title: d.title,
        status: d.counted ? 'insufficient' : 'insufficient',
        score: null,
        reason: d.counted ? '模型没有给出这个维度的判定。' : '这份导出没有这项指标的数据。',
        evidence: [],
      });
      if (d.counted) warnings.push(`${d.title}：模型漏判，已按不判定处理`);
    }
  }

  // 完整健康分析：模型没写就留空，页面上不显示这一块
  const rawAnalysis = (obj.analysis ?? {}) as Record<string, unknown>;
  const asLines = (v: unknown): string[] =>
    Array.isArray(v) ? v.map((x) => asText(x, 100)).filter(Boolean).slice(0, 3) : [];
  const analysis: ModelAnalysis = {
    highlights: asLines(rawAnalysis.highlights).map((t) => stripBandNotation(t)),
    concerns: asLines(rawAnalysis.concerns).map((t) => stripBandNotation(t)),
    trend: stripBandNotation(asText(rawAnalysis.trend, 600)),
  };

  const overallRaw = (obj.overall ?? {}) as Record<string, unknown>;
  const overallStatus = asStatus(overallRaw.status);
  // 整体结论：模型一般写在 summary，也认几个常见别名；
  // 都没有时用模型自己写的关切与亮点兜底，不在页面上留「模型没有给出整体结论」这种空话
  const summaryRaw =
    asText(overallRaw.summary, 240) ||
    asText(overallRaw.conclusion, 240) ||
    asText(overallRaw.text, 240) ||
    asText(overallRaw.overall, 240);
  const overall = {
    status: overallStatus && overallStatus !== 'insufficient' ? overallStatus : ('notice' as VerdictStatus),
    summary: stripBandNotation(
      summaryRaw ||
        [analysis.concerns[0], analysis.highlights[0]].filter(Boolean).join('；') ||
        analysis.trend ||
        '模型没有给出整体结论。',
    ),
  };
  if (!overallStatus) warnings.push('整体状态无法识别，已按「提示」显示');
  if (!summaryRaw && overall.summary !== '模型没有给出整体结论。') {
    warnings.push('模型没有单独写整体结论，已用模型自己写的分析文字代替');
  }

  const advice: VerdictAdvice[] = [];
  const rawAdvice = Array.isArray(obj.advice) ? obj.advice : [];
  for (const item of rawAdvice.slice(0, 3)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const title = asText(rec.title, 24);
    const text = asText(rec.text, 140);
    if (!title || !text) continue;
    advice.push({
      title: stripBandNotation(title),
      text: stripBandNotation(text),
      basis: stripBandNotation(asText(rec.basis, 100)),
    });
  }

  // 安全门控：命中红线就整体改写，并提示
  const flat = JSON.stringify({ overall, analysis, dims, advice });
  const audit = auditModelOutput(flat, '');
  if (audit.intercepted) warnings.push(`输出校验门控已改写：${audit.matchedRedLines.join('、')}`);

  // 数值核对
  const texts = [
    overall.summary,
    ...analysis.highlights,
    ...analysis.concerns,
    analysis.trend,
    ...dims.flatMap((d) => [d.reason, ...d.evidence]),
    ...advice.flatMap((a) => [a.text, a.basis]),
  ];
  const unbacked = Array.from(new Set(texts.flatMap((t) => findUnbackedNumbers(t, prompt))));
  if (unbacked.length > 0) warnings.push(`模型写出的数值在报告数据里找不到：${unbacked.join('、')}`);

  return { verdict: { overall, analysis, dims, advice }, warnings };
}

/* ---------- 指纹与缓存 ---------- */

function hash(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

export function fingerprintOf(p: ChatPerson, model: string, win?: WindowPromptInfo): string {
  return hash(`${VERDICT_PROMPT_VERSION}|${model}|${buildVerdictPrompt(p, win)}`);
}

type Store = Record<string, StoredVerdict>;

function readStore(): Store {
  try {
    const raw = window.localStorage.getItem(VERDICT_KEY);
    return raw ? (JSON.parse(raw) as Store) : {};
  } catch {
    return {};
  }
}

/** 缓存键：整周期沿用受试者编号，窗口视图加后缀，互不覆盖。 */
export function verdictKey(code: string, key: WindowKey = 'whole'): string {
  return key === 'whole' ? code : `${code}@${key}`;
}

export function loadVerdict(code: string, key: WindowKey = 'whole'): StoredVerdict | null {
  const v = readStore()[verdictKey(code, key)];
  if (!v) return null;
  // 旧版本存下来的判定没有 analysis / score 字段：补成空值，页面上自然不显示这一块
  if (!v.verdict.analysis) {
    v.verdict.analysis = { highlights: [], concerns: [], trend: '' };
  }
  for (const d of v.verdict.dims) {
    if (d.score === undefined) d.score = null;
  }
  return v;
}

/**
 * 这份分析能不能用：必须至少给出一个维度分。
 * 旧提示词存下来的分析没有维度分，直接采用会让所有维度变成「不计分」、总分消失，
 * 所以这类分析一律不采用，页面退回规则版，等重新生成。
 */
export function usableVerdict(v: StoredVerdict | null): StoredVerdict | null {
  if (!v) return null;
  return v.verdict.dims.some((d) => typeof d.score === 'number') ? v : null;
}

/** 站点内置的那份分析（发布时随站点一起带上）。 */
export function defaultVerdict(code: string, key: WindowKey = 'whole'): StoredVerdict | null {
  return DEFAULT_VERDICTS[verdictKey(code, key)] ?? null;
}

/** 页面实际采用的分析：本机自己生成的优先，其次是站点内置的。 */
export function resolveVerdict(code: string, key: WindowKey = 'whole'): StoredVerdict | null {
  return usableVerdict(loadVerdict(code, key)) ?? usableVerdict(defaultVerdict(code, key));
}

export function saveVerdict(code: string, v: StoredVerdict, key: WindowKey = 'whole'): boolean {
  try {
    const store = readStore();
    store[verdictKey(code, key)] = v;
    window.localStorage.setItem(VERDICT_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

export function clearVerdict(code: string, key: WindowKey = 'whole'): void {
  try {
    const store = readStore();
    delete store[verdictKey(code, key)];
    window.localStorage.setItem(VERDICT_KEY, JSON.stringify(store));
  } catch {
    /* 存储不可用时忽略 */
  }
}

/* ---------- 调用 ---------- */

export async function requestVerdict(
  cfg: LlmConfig,
  p: ChatPerson,
  signal: AbortSignal,
  win?: WindowPromptInfo,
): Promise<StoredVerdict> {
  if (!isConfigured(cfg)) throw new Error('还没有配置模型：请先在设置里填端点、模型名与 API Key');
  const prompt = buildVerdictPrompt(p, win);
  const endpoint = `${cfg.baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(cfg.apiKey.trim() ? { Authorization: `Bearer ${cfg.apiKey.trim()}` } : {}),
    },
    body: JSON.stringify({
      model: cfg.modelName,
      messages: [
        { role: 'system', content: '你只输出 JSON，不输出任何多余文字。' },
        { role: 'user', content: prompt },
      ],
      temperature: 0,
      max_tokens: 4096,
      stream: false,
    }),
    signal,
  });
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}：${(t || '鉴权或模型名校验失败').slice(0, 160)}`);
  }
  const j = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = j?.choices?.[0]?.message?.content ?? '';
  if (!content) throw new Error('模型返回为空');
  const { verdict, warnings } = parseVerdict(content, p, prompt);
  return {
    fingerprint: fingerprintOf(p, cfg.modelName, win),
    model: cfg.modelName,
    createdAt: new Date().toISOString(),
    verdict,
    warnings,
  };
}
