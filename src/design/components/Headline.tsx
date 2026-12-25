import type { HeadlineProps } from '../types';

/**
 * 一句话总评。
 *
 * 规则（由组件强制，不靠调用方自觉）：
 * - emphasis 里的片段会被高亮成品牌色，其余用正文色。
 * - level 决定整体色：ok 正常 / notice 需关注 / risk 需就医。
 * - 文案约束在调用方（≤40 字、必须含具体数值或明确说「暂不判断」），
 *   本组件只负责排版与高亮。
 * - size 决定字号。'hero' 用于报告页首屏，'lead' 用于卡片内（更紧凑）。
 */
export function Headline({ text, emphasis = [], level = 'ok', size = 'hero' }: HeadlineProps) {
  const color =
    level === 'risk' ? 'text-hc-risk' : level === 'notice' ? 'text-hc-notice' : 'text-ink';
  /* 字号阶梯（第四阶段）：
     hero = 结论档（34px）—— 报告页首屏的一句话结论
     lead = 结论档（28px）—— 卡片内的一句话结论
     ⚠️ 原来 lead = text-base（24px），跟正文同档 —— 结论和正文一样大，
        就「看不出重点」。现在结论必须比正文大一档。 */
  const sizeClass = size === 'hero' ? 'text-title leading-[1.35]' : 'text-verdict leading-[1.45]';

  // 按 emphasis 切分文本：命中的片段高亮，其余保持正文色。
  const parts: { text: string; hot: boolean }[] = [];
  const rest = text;
  const hits = emphasis
    .filter((e) => e.length > 0 && rest.includes(e))
    .sort((a, b) => b.length - a.length);

  let cursor = 0;
  for (const hit of hits) {
    const at = rest.indexOf(hit, cursor);
    if (at === -1) continue;
    if (at > cursor) parts.push({ text: rest.slice(cursor, at), hot: false });
    parts.push({ text: hit, hot: true });
    cursor = at + hit.length;
  }
  if (cursor < rest.length) parts.push({ text: rest.slice(cursor), hot: false });

  return (
    <p className={`font-semibold tracking-[0.005em] ${sizeClass} ${color}`}>
      {parts.map((p, i) => (
        <span key={i} className={p.hot ? 'text-hc-brand' : undefined}>
          {p.text}
        </span>
      ))}
    </p>
  );
}
