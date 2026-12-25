/**
 * 页面数据层：把 7 位受试者的周期报告整理成「报告 + 评分 + 指标分 + 助手事实」。
 * 评分与指标分口径只读复用主应用（watchScore / indicatorScore），这里不做任何新的判定。
 */
import peopleJson from './data/people.json';
import { buildPersonScore, type PersonScore } from '../../src/engine/watchScore';
import { fieldSource, UNUSED_EXPORTS } from '../../src/data/watchSources';
import { LLM_PROVIDER_PRESETS } from '../../src/services/llmService';
import type { LLMProviderPreset } from '../../src/types/health';
import { buildIndicatorScores, type IndicatorScore } from './indicatorScore';
import { dimStatusLabel } from './dimLabel';
import { allocateWeights, weightedTotal } from './weights';
import { buildWindowPerson, windowDef, type WindowKey } from './window';
import { GRADE_META } from './meta';
import type { ChatPerson, ChatPreset } from './chatTypes';
import type { FieldSourceInfo, PersonRecord, UnusedExport } from './types';

export const PEOPLE = peopleJson as unknown as PersonRecord[];

export interface PersonView {
  person: PersonRecord;
  score: PersonScore;
  indicators: IndicatorScore[];
  sources: Record<string, FieldSourceInfo>;
  unused: UnusedExport[];
  chat: ChatPerson;
}

function buildSuggestions(person: PersonRecord, total: number | null): string[] {
  const out: string[] = [];
  out.push(total != null ? `为什么总分是 ${total} 分？` : '为什么这份数据不给总分？');
  const first = person.copy.advice[0];
  if (first) out.push(`「${first.title}」具体怎么做？`);
  out.push('报告说明里有哪些口径？');
  return out;
}

function buildSources(person: PersonRecord): Record<string, FieldSourceInfo> {
  const out: Record<string, FieldSourceInfo> = {};
  for (const dim of person.dims) {
    for (const row of dim.rows) {
      const src = person.sources[row.field] ?? fieldSource(person.code, row.field);
      if (src) out[row.field] = src;
    }
  }
  return out;
}

/**
 * 总分改用「个性化权重」：没有数据的维度不参与，它原本的权重按组内优先重新分给这个人有数据的维度。
 * 基础健康分析三类指标只要有一项有数据就一定给总分（见 weights.ts）。
 * 维度分本身仍由评分引擎给出，这里只换合成方式。
 */
function personalizedScore(score: PersonScore): PersonScore {
  const wt = weightedTotal(score.dims);
  return {
    ...score,
    total: wt.total,
    totalReason: wt.reason,
    coveragePct: wt.baseCoveragePct,
    countedDims: wt.counted,
  };
}

function buildView(person: PersonRecord): PersonView {
  // 评分引擎按已发布的数据结构工作；逐日序列在本页扩展了字段，数值口径不变
  const asReport = person as unknown as Parameters<typeof buildPersonScore>[0];
  const engineScore = buildPersonScore(asReport);
  const indicators = buildIndicatorScores(asReport, engineScore);
  const score = personalizedScore(engineScore);
  const weightLines = new Map(allocateWeights(score.dims).map((l) => [l.key, l]));
  const sources = buildSources(person);
  const unused = person.unused.length > 0 ? person.unused : (UNUSED_EXPORTS[person.code] ?? []);

  const chat: ChatPerson = {
    code: person.code,
    label: person.label,
    formatLabel: person.formatLabel,
    grade: person.grade,
    gradeLabel: GRADE_META[person.grade].label,
    period: { ...person.period },
    total: score.total,
    totalReason: score.totalReason,
    coveragePct: score.coveragePct,
    countedDims: score.countedDims,
    dimCount: score.dimCount,
    headline: person.copy.headline,
    summary: [...person.copy.summary],
    advice: person.copy.advice.map((a) => ({ title: a.title, text: a.text, basis: a.basis })),
    boundary: [...person.copy.boundary],
    sourceNote: person.copy.sourceNote,
    dims: score.dims.map((d) => {
      const src = person.dims.find((x) => x.key === d.key);
      return {
        key: d.key,
        title: d.title,
        status: d.status,
        statusLabel: dimStatusLabel(
          d.status,
          (src?.rows ?? []).map((r) => r.field),
        ),
        score: d.counted ? d.score : null,
        weightPct: Math.round(d.weight * 100),
        // 不给总分时没有「本次计入」可言，一律留空，页面与提示词都只写原始权重
        effectiveWeightPct: score.total != null ? (weightLines.get(d.key)?.effectivePct ?? null) : null,
        counted: d.counted,
        skipReason: d.skipReason,
        rows: (src?.rows ?? []).map((r) => ({
          label: r.label,
          value: r.value,
          days: r.days,
          note: r.note,
        })),
        factors: d.factors.map((f) => ({
          label: f.label,
          impact: f.impact,
          basis: f.basis,
          kind: f.kind,
        })),
        trends: (src?.trends ?? []).map((t) => ({
          label: t.label,
          first: t.first,
          second: t.second,
          diffPct: t.diffPct,
          firstRange: t.firstRange,
          secondRange: t.secondRange,
        })),
      };
    }),
    indicators: indicators.map((i) => ({
      field: i.field,
      label: i.label,
      dimTitle: i.dimTitle,
      value: i.value,
      days: i.days,
      score: i.score,
      judged: i.judged,
      basis: [...i.basis],
    })),
    quality: score.quality.map((q) => ({ label: q.label, detail: q.detail })),
    unused: unused.map((u) => ({ ...u })),
    suggestions: buildSuggestions(person, score.total),
  };

  return { person, score, indicators, sources, unused, chat };
}

export const VIEWS: PersonView[] = PEOPLE.map(buildView);

export const VIEW_CODES: string[] = PEOPLE.map((p) => p.code);

const VIEW_CACHE = new Map<string, PersonView>();

/** 某位受试者在某个周期窗口下的完整视图（整周期 / 近 14 天 / 近 7 天）。 */
export function viewOf(code: string, key: WindowKey): PersonView {
  const cacheKey = `${code}@${key}`;
  const hit = VIEW_CACHE.get(cacheKey);
  if (hit) return hit;
  const base = VIEWS.find((v) => v.person.code === code) ?? VIEWS[0];
  // 整周期直接用已发布的那份视图，不重算，保证与已发布口径、已固化的分析完全一致
  const view = key === 'whole' ? base : buildView(buildWindowPerson(base.person, key));
  VIEW_CACHE.set(cacheKey, view);
  return view;
}

/** 窗口视图交给模型时附带的信息：窗口范围、窗口数值与个人基线对照、窗口内逐日数值。 */
export interface WindowPromptInfo {
  label: string;
  start: string;
  end: string;
  days: number;
  /** baseline = 个人基线，即整周期全部有效天的均值（与 whole 同值） */
  lines: { label: string; win: string; whole: string; baseline: string }[];
  daily: string[];
}

export function windowPromptInfo(code: string, key: WindowKey): WindowPromptInfo | undefined {
  const def = windowDef(key);
  if (def.days == null) return undefined;
  const whole = viewOf(code, 'whole').person;
  const win = viewOf(code, key).person;

  const lines: WindowPromptInfo['lines'] = [];
  for (const dim of win.dims) {
    const wholeDim = whole.dims.find((d) => d.key === dim.key);
    for (const row of dim.rows) {
      if (row.value == null) continue;
      const w = wholeDim?.rows.find((r) => r.field === row.field);
      const base = w?.value != null ? String(w.value) : '无';
      lines.push({
        label: `${row.label}`,
        win: `${row.value}（${row.days ?? 0} 天${row.min != null && row.max != null ? `，${row.min}~${row.max}` : ''}）`,
        whole: base,
        // 个人基线 = 整周期全部有效天的均值（不再用整周期前半段均值）
        baseline: base,
      });
    }
  }

  const daily = win.daily.map((p) => {
    const parts = Object.entries(p)
      .filter(([k, v]) => k !== 'date' && typeof v === 'number')
      .map(([k, v]) => `${k} ${v}`);
    return parts.length > 0 ? `${p.date}：${parts.join('、')}` : `${p.date}：无数据`;
  });

  return {
    label: def.label,
    start: win.period.start,
    end: win.period.end,
    days: win.period.days,
    lines,
    daily,
  };
}

/**
 * 站点默认使用的通义千问型号：设置里选「通义千问」时默认填它，推荐提示也以它为主。
 * 只读应用里的预置保持原样（qwen-plus），这里在本站点覆盖；其余型号仍可手填。
 */
const QWEN_DEFAULT_MODEL = 'qwen4-35b-a3b';
const QWEN_HINT = '推荐模型：qwen4-35b-a3b / qwen-plus / qwen-max / qwen-turbo';

export const PRESETS: ChatPreset[] = (Object.keys(LLM_PROVIDER_PRESETS) as LLMProviderPreset[]).map(
  (key) => ({
    key,
    label: LLM_PROVIDER_PRESETS[key].label,
    baseUrl: LLM_PROVIDER_PRESETS[key].baseUrl,
    defaultModel: key === 'qwen' ? QWEN_DEFAULT_MODEL : LLM_PROVIDER_PRESETS[key].defaultModel,
    hint: key === 'qwen' ? QWEN_HINT : LLM_PROVIDER_PRESETS[key].hint,
  }),
);

/** 下载用的报告文件名与地址（整周期用构建期生成的独立单文件；窗口视图在浏览器里现渲染）。 */
export function reportFileName(v: PersonView, key: WindowKey = 'whole'): string {
  const suffix = key === 'whole' ? '' : `_${windowDef(key).label.replace(/\s+/g, '')}`;
  return `健康报告_${v.person.label.replace(/\s+/g, '')}_${v.person.period.start}_${v.person.period.end}${suffix}.html`;
}

/** 下载报告的标题：窗口视图写明统计窗口，避免与整周期报告混淆。 */
export function reportTitle(v: PersonView, key: WindowKey = 'whole'): string {
  const w = windowDef(key);
  const range = `${v.person.period.start} ~ ${v.person.period.end}`;
  return key === 'whole'
    ? `周期健康报告 · ${v.person.label} · ${range}`
    : `周期健康报告 · ${v.person.label} · ${w.label}（${range}）`;
}

export function reportHref(v: PersonView): string {
  return `reports/${v.person.code}.html`;
}
