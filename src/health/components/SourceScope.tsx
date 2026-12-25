/**
 * 多源数据附加段：站点那套报告里没有、但 demo 独有的两块内容 ——
 * 「数据源与可反馈范围」（接了哪一路数据就能反馈哪类维度 + 导出里有哪些文件没用上）
 * 与「同一维度，不同数据源」（车端 OMS 口径 vs 手表导出口径）。
 *
 * 站点报告分层里加一层「数据源」承载它 —— 站点原本四层（概览 / 指标详情 / 洞察与建议 / 趋势），
 * 这里多一层，口径与图表仍是站点那套。
 *
 * 样式跟着站点页面的浅色作用域走（.hc-site）：白底、暖灰描边、青绿强调。
 */
import { CROSS_SOURCE_ROWS, SOURCE_SCOPE_TIERS, UNUSED_EXPORTS } from '../../data/watchSources';
import { SubjectPicker } from './SubjectPicker';
import type { WindowKey } from '../window';

const chipCls = (state: string): string => {
  if (state === '已覆盖') return 'border-emerald-200 bg-emerald-50 text-emerald-700';
  if (state === '部分覆盖') return 'border-amber-200 bg-amber-50 text-amber-700';
  return 'border-[#D3E0EB] bg-[#F2F7FC] text-ink-muted';
};

export function SourceScope({
  code,
  windowKey,
  onChangeSubject,
}: {
  /** 当前受试者代号 */
  code: string;
  /** 当前统计窗口（下拉框里的总分跟着窗口走） */
  windowKey: WindowKey;
  /** 换受试者；不传就不显示下拉框 */
  onChangeSubject?: (code: string) => void;
}) {
  const unused = UNUSED_EXPORTS[code] ?? [];

  return (
    <div className="space-y-3">
      {/* 数据源与可反馈范围 */}
      <section id="sec-sources" className="card anchor-offset p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-title font-bold">数据源与可反馈范围</h2>
          {/* 7 位受试者用下拉框切换：一次铺开 7 份会挤成一团 */}
          {onChangeSubject && (
            <SubjectPicker code={code} windowKey={windowKey} onChange={onChangeSubject} />
          )}
        </div>
        <p className="mt-1 text-tag text-ink-muted">
          接了哪一路数据，就能反馈哪一类健康维度；下面按当前受试者的导出实际情况列出。
        </p>

        <div className="mt-3 space-y-2">
          {SOURCE_SCOPE_TIERS.map((tier) => (
            <div key={tier.tier} className="rounded-btn border border-[#D3E0EB] bg-white p-3">
              <div className="text-emph font-semibold">{tier.tier}</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {tier.status(code).map((it) => (
                  <span
                    key={it.label}
                    className={`rounded-full border px-2 py-0.5 text-meta ${chipCls(it.state)}`}
                  >
                    {it.label} · {it.state}
                  </span>
                ))}
              </div>
              <p className="mt-2 text-tag text-ink-soft">该层可反馈：{tier.items.join('、')}</p>
            </div>
          ))}
        </div>

        {unused.length > 0 && (
          <div className="mt-3">
            <div className="text-emph font-semibold">导出中存在但本版未纳入结论的数据</div>
            <div className="mt-2 space-y-1.5">
              {unused.map((u) => (
                <div key={u.file} className="rounded-btn border border-[#D3E0EB] bg-[#F2F7FC] px-3 py-2">
                  <span className="text-emph font-semibold">{u.label}</span>
                  <span className="ml-2 text-meta text-ink-muted">{u.file}</span>
                  <div className="mt-0.5 text-meta text-ink-muted">{u.why}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 同一维度、不同数据源 */}
      <section id="sec-cross-source" className="card anchor-offset p-4 sm:p-5">
        <h2 className="text-title font-bold">同一维度，不同数据源</h2>
        <p className="mt-1 text-tag text-ink-muted">手表能覆盖车端基础三项到什么程度。</p>
        <div className="mt-3 space-y-2">
          {CROSS_SOURCE_ROWS.map((row) => {
            const avail = row.available(code);
            return (
              <div key={row.dim} className="rounded-btn border border-[#D3E0EB] bg-white p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-emph font-semibold">{row.dim}</span>
                  <span
                    className={`shrink-0 whitespace-nowrap rounded-full border px-2 py-0.5 text-meta ${
                      avail === '有'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                        : avail === '部分'
                          ? 'border-amber-200 bg-amber-50 text-amber-700'
                          : 'border-[#D3E0EB] bg-[#F2F7FC] text-ink-muted'
                    }`}
                  >
                    本对象手表侧：{avail}
                  </span>
                </div>
                <div className="hc-rp-2 mt-2 grid gap-2">
                  <div>
                    <div className="text-meta font-semibold text-ink-soft">车端 OMS 口径</div>
                    <div className="mt-0.5 leading-relaxed">{row.car}</div>
                  </div>
                  <div>
                    <div className="text-meta font-semibold text-ink-soft">手表导出口径</div>
                    <div className="mt-0.5 leading-relaxed">{row.watch}</div>
                  </div>
                </div>
                <div className="mt-2 text-ink-soft">结论：{row.verdict}</div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
