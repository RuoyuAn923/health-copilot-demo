/**
 * 去掉模型文案里漏出来的内部档位记号。
 *
 * v9 提示词让模型按「水平档 L0–L3 × 变化档 T0–T2」定位分数，模型偶尔会把
 * 这套只给判定员看的代码写进 reason（例如「…，L0+T1。」「水平档 L3。」
 * 「取 70–84 档偏上」）。这些代码对读者没有意义，属于判定口径泄漏，
 * 不该出现在用户可见文案里。
 *
 * 处理原则：只动判定口径本身，不改模型的判断内容——数值、结论、措辞一律保留。
 * 按分句处理：
 * - 整句都是内部口径（以「按 / 取 / 记 / 属 / 水平 / 对应」开头，或整句就是一个代码）→ 整句去掉；
 * - 内部口径夹在实质内容里（例：「偏离占区间宽度15%属L1」）→ 只摘掉代码连同紧邻的连接词，
 *   保留前半句的事实。
 */

/** 单个档位代码：L0 / T1（后面不能再跟数字，避免误伤 4096 之类的数值）。 */
const CODE = '[LT]\\s*[0-3](?!\\d)';
/** 组合代码：L0+T1。 */
const CODE_PAIR = `${CODE}\\s*\\+\\s*${CODE}`;
/** 档位区间说法：70–84 档、95–100 档（数字是二到三位，前后不能再接数字，免得误伤 6,000–10,000 步）。 */
const BAND_RANGE =
  '(?<!\\d)\\d{2}\\s*[–\\-~至]\\s*\\d{2,3}(?!\\d)\\s*(?:档(?:偏上|偏高|偏下|偏低|偏中)?(?:下段|上段)?|下段|上段)';
/** 指代档位本身的说法：该档、档内。 */
const BAND_REF = '该档(?:偏上|偏高|偏下|偏低|偏中)?(?:值|下限|上限)?|档内(?:下限|上限)?';
/** 偏离幅度占区间宽度的比例：内部归一化口径，读者只需看偏离了多少。 */
const RATIO = '(?:偏离(?:仅)?占区间宽度|占区间宽度)\\s*\\d+(?:\\.\\d+)?\\s*%(?:（\\s*）)?';
/** 代码、档位说法或偏离比例。 */
const INTERNAL = `(?:${CODE_PAIR}|${CODE}|${BAND_RANGE}|${BAND_REF}|${RATIO})`;
/** 代码前面紧挨着的连接词：取 L2、按 L3 定档、属 L1、记 L0。 */
const LEAD = '(?:水平记|水平档|变化档|按|取|定|记|属|为|对应|落在|落(?=\\s*\\d)|计)';
/** 代码后面紧挨着的连接词：按 L2 计、对应 L2。 */
const TAIL = '(?:水平档|变化档|水平|垂直|关注档|档位|而非关注档|计)';

/** 整段都要摘掉的内部说法（不是档位代码，是判定口径本身）。 */
const PHRASE = /(?:按明细偏离幅度定档|取档位上限|落在中等偏离档|偏离幅度极小|超过\s*50%)/g;

/** 模型口径词换成读者看得懂的说法。 */
const REWRITE: [RegExp, string][] = [
  [/属关注档/g, '需要关注'],
  [/属提示档/g, '只作轻度提示'],
  [/属关注水平/g, '需要关注'],
  [/属深度偏离/g, '偏离明显'],
  [/规则状态关注/g, '需要关注'],
  [/规则状态为无不利变化/g, '无不利变化'],
  [/但(?=[，,；;])/g, ''],
];

/** 一个分句里要整段摘掉的内部口径（含前后连接词）。 */
const SPAN = new RegExp(`(?:${LEAD}\\s*)*(?:${INTERNAL})(?:\\s*${TAIL})*`, 'g');

/** 分句是否含内部口径。 */
const HAS_INTERNAL = new RegExp(`(?:${CODE}|${BAND_RANGE}|${BAND_REF}|${RATIO})`);
/** 分句是否整段都是内部口径（以连接词开头）。 */
const STARTS_WITH_CONNECTOR = new RegExp(`^\\s*(?:${LEAD})`);
/** 分句去掉标点后只剩一个「落」：模型没写完的残句。 */
const LONE_LAND = /^\s*落\s*[，,；;。！？!?]?\s*$/;

/** 按中文分句符切开，保留分隔符。 */
function splitSegments(text: string): string[] {
  return text.match(/[^，,；;。！？!?]*[，,；;。！？!?]|[^，,；;。！？!?]+/g) ?? [text];
}

/** 清一个分句：返回 '' 表示这段要整段去掉。 */
function cleanSegment(seg: string): string {
  const t = seg.trim();
  // 只剩一个「落」的残句：整段去掉
  if (LONE_LAND.test(t)) return '';
  if (!HAS_INTERNAL.test(t) && !PHRASE.test(t)) return seg;
  PHRASE.lastIndex = 0;
  // 整段都是内部口径：去掉
  if (STARTS_WITH_CONNECTOR.test(t)) return '';
  // 摘掉代码连同紧邻的连接词，保留前后的事实
  let s = seg.replace(SPAN, '');
  s = s.replace(PHRASE, '');
  // 兜底：残留的词前缀
  s = s.replace(/(?:水平档|变化档|关注档|档位)/g, '');
  s = s.replace(/[，,；;、]\s*[，,；;、]/g, '，');
  return s.trim();
}

/** 清理一段模型文案（单个 reason / 建议 / 总结）。 */
export function stripBandNotation(text: string): string {
  if (!text) return '';
  // 口径词先换成读者看得懂的说法
  let src = text;
  for (const [re, to] of REWRITE) src = src.replace(re, to);
  const parts = splitSegments(src);
  const kept: string[] = [];
  for (const seg of parts) {
    const cleaned = cleanSegment(seg);
    const empty = !cleaned.trim() || /^[，,；;。！？!?\s]+$/.test(cleaned);
    if (!empty) {
      kept.push(cleaned);
      continue;
    }
    // 丢掉的分句若带句末句号，把上一段结尾的逗号改成句号，避免整句没有结尾
    if (/[。！？!?]\s*$/.test(seg) && kept.length) {
      const last = kept[kept.length - 1];
      if (/[，,]\s*$/.test(last)) kept[kept.length - 1] = last.replace(/[，,]\s*$/, '。');
    }
  }
  let s = kept.join('');
  // 比例被摘掉后，「…但，」这类悬空的连接词也一并去掉
  s = s.replace(/但(?=[，,；;。！？!?])/g, '');
  // 比例被摘掉后可能出现「日步数，日步数下降为…」这种重复主语，去掉前一个
  s = s.replace(/([\u4e00-\u9fa5]{1,6})[，,]\s*\1/g, '$1');
  s = s.replace(/[，,]\s*[，,]/g, '，');
  s = s.replace(/[，,]\s*[；;]/g, '；');
  s = s.replace(/[，,]\s*[。]/g, '。');
  s = s.replace(/[；;]\s*[。]/g, '。');
  s = s.replace(/[；;]\s*[；;]/g, '；');
  s = s.replace(/^[，,、；;\s]+/, '');
  s = s.replace(/[，,、；;\s]+$/, '');
  s = s.replace(/\s+/g, ' ').trim();
  // 整段被清掉时保留原文，不留空白
  if (!s) return text;
  // 原来的句末标点被一起带走了，补回来
  const tail = /([。！？!?])\s*$/.exec(text);
  if (tail && !/[。！？!?]$/.test(s)) s += tail[1];
  return s;
}
