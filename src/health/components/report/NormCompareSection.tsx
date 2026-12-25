/**
 * 报告章节：相比同龄人（**一段话**总结）。
 *
 * 这一节取代上一版的「7 位受试者互比」，同时也去掉了逐项对照表与常模来源清单：
 *   - 参照人群是公开人群（成人总体，或登记了出生日期时的对应年龄段）；
 *   - 页面里只给一段话结论，不列参考区间、出处与参考文献；
 *   - 口径与免责统一写在报告说明末尾。
 */
import { useMemo } from 'react';
import { buildNormAdvice, buildNormComparison } from '../../popNorm';
import type { PersonView } from '../../model';
import type { WindowKey } from '../../window';
import { Section } from './Sections';

export function NormCompareSection({
  view,
  windowKey = 'whole',
  no,
}: {
  view: PersonView;
  /** 当前统计窗口：整周期 / 近 14 天 / 近 7 天，决定用哪一段数据与常模对照 */
  windowKey?: WindowKey;
  no?: string;
}) {
  const cmp = useMemo(
    () => buildNormComparison(view.person.code, windowKey),
    [view.person.code, windowKey],
  );
  const advice = useMemo(() => buildNormAdvice(cmp), [cmp]);

  return (
    <Section id="sec-norm" title="相比同龄人" no={no}>
      <div className="rounded-btn border border-[#D3E0EB] bg-[#F2F7FC]/60 p-3">
        {cmp.compared === 0 ? (
          <p className="text-tag leading-relaxed text-ink-muted">
            本窗口没有可对照的指标，暂不给出同龄对比结论。
          </p>
        ) : (
          <p className="text-tag leading-relaxed text-ink-soft">{advice.paragraph}</p>
        )}
      </div>
    </Section>
  );
}
