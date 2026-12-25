/** 报告正文各节：页面内报告与可下载的单文件报告共用同一套组件，保证两者内容一致。 */
import { Info, Sparkles } from 'lucide-react';
import {
  CompletenessGrid,
  DIM_STATUS_COLOR,
  ScoreRing,
  SleepStructureBar,
} from '../../../../src/components/ReportVisuals';
import { AreaSpark, BarSpark, ScoreBar } from '../../charts';
import {
  HcBodyPortrait,
  REGION_LABELS,
  computeRegions,
  regionFill,
  statusText,
} from '../../../design/components/HcBodyPortrait';
import { KNOWN_RANGES, type IndicatorScore } from '../../indicatorScore';
import { CARD, CARD_SPECS, COMPLETENESS_ROWS, DIM_GROUPS, GRADE_META, SUB } from '../../meta';
import { pickTiles, RangeBar } from '../Visuals';
import { dimSkipText, dimStatusLabel } from '../../dimLabel';
import { metricColor } from '../../metricColor';
import { VERDICT_STATUS_LABEL, type StoredVerdict } from '../../verdictLogic';
import { allocateWeights, dimWeightLabel, weightSummary } from '../../weights';
import type { PersonView } from '../../model';
import type { DailyPoint } from '../../types';

const fmt = (v: number | null | undefined, digits = 1): string =>
  v == null ? '—' : v.toFixed(digits);

export function Section({
  id,
  title,
  no,
  hint,
  children,
}: {
  id: string;
  title: string;
  /** 章节序号（中文数字）。页面内报告分层展示时不传，下载版才按实际存在的章节连续编号 */
  no?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className={`${CARD} anchor-offset p-4 sm:p-5 print-avoid`}>
      <h2 className="text-title font-bold">
        {no ? (
          <>
            <span className="mr-1 font-mono text-[#0D9488]">{no}、</span>
            {title}
          </>
        ) : (
          title
        )}
      </h2>
      {hint && <p className={`mt-1 text-tag leading-relaxed ${SUB}`}>{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

/* ---------- 一、状态总结 ---------- */

/** 报告最前面的一段话：有模型分析用模型写的整体结论，没有就用规则结论。 */
export function AiSummarySection({
  view,
  verdict,
  no,
}: {
  view: PersonView;
  verdict?: StoredVerdict | null;
  no?: string;
}) {
  const { person } = view;
  const model = verdict?.verdict.overall ?? null;
  const meta = GRADE_META[model?.status ?? person.grade];
  const text = model?.summary || person.copy.headline;
  return (
    <Section
      id="sec-summary"
      title="状态总结"
      no={no}
      hint="这份数据的一句话总结。"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded-pill border px-2.5 py-1 text-tag font-semibold ${meta.chip}`}>
          {model ? VERDICT_STATUS_LABEL[model.status] : meta.label}
        </span>
      </div>
      <p className="mt-2.5 text-[17px] font-semibold leading-relaxed text-ink">{text}</p>
    </Section>
  );
}

/* ---------- 二、健康概览 ---------- */

/** 总分 + 8 个维度卡：一眼看完，不堆文字。 */
export function OverviewSection({
  view,
  verdict,
  no,
  onOpenDim,
}: {
  view: PersonView;
  verdict?: StoredVerdict | null;
  no?: string;
  /** 页面内报告可点开看指标详情；下载版不传 */
  onOpenDim?: (key: string) => void;
}) {
  const { person, score } = view;
  const grade = GRADE_META[verdict?.verdict.overall.status ?? person.grade];
  const weightText = weightSummary(allocateWeights(score.dims));
  // 健康形象：按身体分区显示各系统状态（数据驱动，不是照片）
  const portraitRegions = computeRegions(score.dims);
  const portraitShown = portraitRegions.filter((r) => r.dims.length > 0);
  return (
    <Section id="sec-overview" title="健康概览" no={no} hint="总分与各维度得分。">
      <div className="flex flex-wrap items-center gap-4">
        <ScoreRing
          value={score.total}
          size={92}
          stroke={10}
          color={grade.ring}
          trackColor="#E2E8F0"
          centerLabel={score.total != null ? String(score.total) : '—'}
          centerSub={score.total != null ? '总分' : '不给总分'}
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-pill border px-2 py-0.5 text-tag font-semibold ${grade.chip}`}>
              {grade.label}
            </span>
            <span className={`text-tag ${SUB}`}>{score.totalReason}</span>
          </div>
          <p className={`mt-1.5 text-tag ${SUB}`}>
            参与加权 {score.countedDims}/{score.dimCount} 个维度 · 原始权重覆盖 {score.coveragePct}%
          </p>
          <p className={`mt-1 text-tag leading-relaxed ${SUB}`}>{weightText}</p>
        </div>
      </div>

      {/* 健康形象：身体分区画像。
          ⚠️ 不是照片也不是装饰插画 —— 7 位受试者的导出包里都没有头像数据，
          这里画的是**已判定的维度**落在哪个身体分区；颜色 = 该分区最严重的维度状态，
          图例每行都带状态文字与维度名，颜色不单独承载信息。 */}
      {portraitShown.length > 0 && (
        <div className="mt-4 rounded-btn border border-[#D3E0EB] p-3">
          <div className="flex flex-wrap items-start gap-4">
            <HcBodyPortrait regions={portraitRegions} size={104} />
            <ul className="flex min-w-[260px] flex-1 flex-wrap gap-x-6 gap-y-2">
              {portraitShown.map((r) => (
                <li key={r.region} className="flex min-w-[280px] flex-1 items-start gap-2">
                  <span
                    aria-hidden
                    className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: regionFill(r.status) }}
                  />
                  <span className="min-w-0">
                    <span className="block text-tag font-semibold text-ink">{REGION_LABELS[r.region]}</span>
                    <span className="block text-tag leading-relaxed text-ink-muted">
                      {statusText(r.status)}
                      {r.dims.length > 1 ? ` · ${r.dims.join('、')}` : ''}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-2 text-tag leading-relaxed text-ink-muted">
            同一分区按其中最需要关注的维度着色，没有数据的部位不着色。
          </p>
        </div>
      )}

      <div className="mt-4">
        <DimTiles view={view} verdict={verdict} onOpen={onOpenDim} />
      </div>
    </Section>
  );
}

/* ---------- 四、指标明细 ---------- */

function IndicatorBlock({
  ind,
  id,
  series,
  dates,
  collapsible = false,
}: {
  ind: IndicatorScore;
  id: string;
  /** 该指标的逐日序列；有就画一条迷你趋势 */
  series?: (number | null)[];
  /** 与序列对应的日期，用来在图上点出具体取值 */
  dates?: string[];
  /** true = 依据默认收起（页面内报告用），false = 依据常开（下载的单文件报告用） */
  collapsible?: boolean;
}) {
  const color = ind.judged ? '#0D9488' : '#94A3B8';
  const known = KNOWN_RANGES[ind.field];
  const spec = CARD_SPECS.find((s) => s.field === ind.field);
  const hasSeries = !!series && series.filter((v) => v != null).length >= 2;
  const sparkInfo = dates
    ? { dates, label: spec?.label ?? ind.label, unit: spec?.unit, digits: spec?.digits ?? 1 }
    : undefined;
  const basis = (
    <ul className={`mt-1.5 space-y-0.5 text-tag leading-relaxed ${SUB}`}>
      {ind.basis.map((b) => (
        <li key={b}>· {b}</li>
      ))}
    </ul>
  );
  return (
    <div id={id} className="anchor-offset rounded-btn border border-[#D3E0EB] px-2.5 py-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-body font-semibold">{ind.label}</span>
        <span className="font-mono text-body font-bold">
          {fmt(ind.value)}
          {ind.days != null && (
            <span className={`ml-1.5 font-sans text-tag font-normal ${SUB}`}>有效 {ind.days} 天</span>
          )}
        </span>
      </div>
      <div className="mt-1.5">
        <ScoreBar value={ind.score} color={color} />
      </div>
      {known && ind.value != null && (
        <div className="mt-2">
          <RangeBar value={ind.value} lo={known.lo} hi={known.hi} color={color} />
        </div>
      )}
      {hasSeries && (
        <div className="mt-2 h-10 w-full">
          {spec?.chart === 'bar' ? (
            <BarSpark points={series as (number | null)[]} color={spec.color} info={sparkInfo} />
          ) : (
            <AreaSpark
              points={series as (number | null)[]}
              color={spec?.color ?? color}
              info={sparkInfo}
            />
          )}
        </div>
      )}
      {collapsible ? (
        <details className="mt-1.5">
          <summary className="cursor-pointer text-tag font-semibold text-[#0F766E]">查看依据</summary>
          {basis}
        </details>
      ) : (
        basis
      )}
    </div>
  );
}

export function IndicatorSection({
  view,
  no,
  collapsible = false,
}: {
  view: PersonView;
  no?: string;
  /** true = 每项指标的依据默认收起（下载版用） */
  collapsible?: boolean;
}) {
  const { person, score, indicators } = view;
  const weightLines = allocateWeights(score.dims);
  const dates = person.daily.map((d) => d.date);
  return (
    <Section
      id="sec-indicators"
      title="指标明细与指标分"
      no={no}
      hint="每项指标给出这份数据的数值与指标分；依据默认收起，点开可看。"
    >
      <div className="doc-cols">
        {score.dims.map((d) => {
          const list = indicators.filter((i) => i.dimKey === d.key);
          if (list.length === 0 && d.counted) return null;
          const color = DIM_STATUS_COLOR[d.status];
          const missing = d.status === 'missing';
          return (
            <div key={d.key} className="doc-col-item">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-body font-bold">{d.title}</h3>
                <span
                  className="rounded-pill px-2 py-0.5 text-tag font-semibold"
                  style={{ backgroundColor: `${color}1F`, color }}
                >
                  {dimStatusLabel(
                    d.status,
                    list.map((i) => i.field),
                  )}
                </span>
                <span className={`text-tag ${SUB}`}>
                  {d.counted
                    ? `维度分 ${d.score} · ${dimWeightLabel(
                        d,
                        weightLines.find((l) => l.key === d.key),
                        score.total != null,
                      )}`
                    : dimSkipText(d.status, d.skipReason)}
                </span>
              </div>
              {d.counted ? (
                <div className="mt-2 space-y-2.5">
                  {list.map((ind) => (
                    <IndicatorBlock
                      key={`${d.key}-${ind.field}`}
                      id={`ind-${person.code}-${ind.field}`}
                      ind={ind}
                      series={seriesOf(person, ind.field)}
                      dates={dates}
                      collapsible={collapsible}
                    />
                  ))}
                </div>
              ) : missing ? (
                <p className="mt-2 rounded-btn border border-dashed border-[#C2D5E6] bg-[#F2F7FC]/60 px-3 py-2 text-tag text-ink-muted">
                  无数据
                </p>
              ) : (
                <p className="mt-2 rounded-btn border border-dashed border-[#C2D5E6] bg-[#F2F7FC]/60 px-3 py-2 text-tag leading-relaxed text-ink-soft">
                  这个维度下的 {list.length} 项指标（{list.map((i) => i.label).join('、')}）不判定、不计分。
                </p>
              )}
            </div>
          );
        })}
      </div>
    </Section>
  );
}

/* ---------- 五、逐日趋势与数据完整度 ---------- */

export function TrendSection({ view, no }: { view: PersonView; no?: string }) {
  const { person } = view;
  const dates = person.daily.map((d) => d.date);
  const tiles = pickTiles(view, 6);
  const sleepDim = person.dims.find((d) => d.key === 'sleep');
  const rowVal = (f: string) => sleepDim?.rows.find((r) => r.field === f)?.value ?? null;
  const sleepTotal = rowVal('sleepMin');
  const sleepDeep = rowVal('deepMin');
  const sleepRem = rowVal('remMin');
  const sleepAwake = rowVal('awakeMin');
  const hasStructure = sleepTotal != null && sleepDeep != null && sleepRem != null && sleepAwake != null;

  const long = person.longDaily;
  const longDates = long.map((p: DailyPoint) => p.date);
  const longFields: { field: string; label: string; color: string; unit: string }[] = [
    { field: 'rhr', label: '静息心率', color: '#E11D48', unit: 'bpm' },
    { field: 'sleepMin', label: '睡眠时长', color: '#6366F1', unit: '分钟' },
    { field: 'hrvMs', label: '心率变异性', color: '#8B5CF6', unit: 'ms' },
    { field: 'recovery', label: '平台恢复分', color: '#0EA5E9', unit: '分' },
  ];

  return (
    <Section
      id="sec-trends"
      title="逐日趋势与数据完整度"
      no={no}
      hint="柱状图从 0 起画，折线按这份数据的最小值到最大值铺满；折线的虚线段与浅灰柱表示当天没有数据，不代表这几天的真实数值。"
    >
      <div className="hc-rp-2 grid gap-3 xl:grid-cols-2">
        {tiles.map((t) => {
          const vals = t.series.filter((v): v is number => v != null);
          const mean = vals.reduce((s, v) => s + v, 0) / (vals.length || 1);
          return (
            <div key={t.spec.field} className="rounded-btn border border-[#D3E0EB] p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-body font-semibold">{t.spec.label}</span>
                <span className={`text-tag ${SUB}`}>
                  均值 {mean.toFixed(t.spec.digits)} {t.spec.unit} · 最低 {Math.min(...vals).toFixed(t.spec.digits)} ·
                  最高 {Math.max(...vals).toFixed(t.spec.digits)} · {vals.length} 天
                </span>
              </div>
              <div className="mt-2 h-28 w-full">
                {t.spec.chart === 'bar' ? (
                  <BarSpark
                    points={t.series}
                    color={t.spec.color}
                    info={{ dates, label: t.spec.label, unit: t.spec.unit, digits: t.spec.digits }}
                  />
                ) : (
                  <AreaSpark
                    points={t.series}
                    color={t.spec.color}
                    info={{ dates, label: t.spec.label, unit: t.spec.unit, digits: t.spec.digits }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>

      {hasStructure && (
        <div className="mt-4">
          <div className="text-tag font-semibold text-ink-soft">睡眠结构（周期均值）</div>
          <div className="mt-1.5">
            <SleepStructureBar
              total={sleepTotal as number}
              deep={sleepDeep as number}
              rem={sleepRem as number}
              awake={sleepAwake as number}
            />
          </div>
        </div>
      )}

      <div className="mt-4">
        <div className="text-tag font-semibold text-ink-soft">逐日数据完整度</div>
        <div className="mt-1.5">
          <CompletenessGrid
            daily={person.daily as unknown as Parameters<typeof CompletenessGrid>[0]['daily']}
            rows={COMPLETENESS_ROWS as unknown as Parameters<typeof CompletenessGrid>[0]['rows']}
          />
        </div>
      </div>

      {long.length > 0 && person.span && (
        <div className="mt-4">
          <div className="text-tag font-semibold text-ink-soft">
            长期趋势（导出全跨度 {person.span.start} ~ {person.span.end}，共 {person.span.days} 个周期）
          </div>
          <p className={`mt-0.5 text-tag ${SUB}`}>
            报告周期只取最近 30 个完整周期；下面用全跨度序列给出更长的走向，仅作个人纵向参考。
          </p>
          <div className="hc-rp-2 mt-2 grid gap-3 xl:grid-cols-2">
            {longFields.map((f) => {
              const series = long.map((p: DailyPoint) => {
                const v = p[f.field];
                return typeof v === 'number' ? v : null;
              });
              const vals = series.filter((v): v is number => v != null);
              if (vals.length < 2) return null;
              return (
                <div key={f.field} className="rounded-btn border border-[#D3E0EB] p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-body font-semibold">{f.label}</span>
                    <span className={`text-tag ${SUB}`}>
                      均值 {(vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(1)} {f.unit} · {vals.length} 天
                    </span>
                  </div>
                  <div className="mt-2 h-20 w-full">
                    <AreaSpark
                      points={series}
                      color={f.color}
                      info={{ dates: longDates, label: f.label, unit: f.unit, digits: 1 }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </Section>
  );
}

/* ---------- 六、平台专有指标 ---------- */

export function ExtraSection({ view, no }: { view: PersonView; no?: string }) {
  const { person } = view;
  if (person.extras.length === 0) return null;
  return (
    <Section
      id="sec-extras"
      title="平台专有指标"
      no={no}
      hint="这些指标由导出平台自行定义，没有通用参考区间，只作说明与个人纵向比较，不参与任何评分。"
    >
      <div className="hc-rp-3 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {person.extras.map((x) => (
          <div key={x.label} className="rounded-btn border border-[#D3E0EB] p-3">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#0D9488]" />
              <span className="text-tag font-semibold">{x.label}</span>
            </div>
            {x.value != null ? (
              <div className="mt-1 flex items-baseline gap-1">
                <span className="font-mono text-[22px] font-bold leading-none">
                  {typeof x.value === 'number' ? x.value.toFixed(Number.isInteger(x.value) ? 0 : 1) : x.value}
                </span>
                {x.unit && <span className={`text-tag ${SUB}`}>{x.unit}</span>}
              </div>
            ) : null}
            {x.days != null && <p className={`mt-0.5 text-tag ${SUB}`}>{x.days} 天有记录</p>}
            {x.note && <p className={`mt-1 text-tag leading-relaxed ${SUB}`}>{x.note}</p>}
            {x.source && <p className={`mt-0.5 text-tag ${SUB}`}>来源：{x.source}</p>}
          </div>
        ))}
      </div>
    </Section>
  );
}

/* ---------- 七、口径与数据质量 ---------- */

export function CriteriaSection({ view, no }: { view: PersonView; no?: string }) {
  const { person, score, unused, sources } = view;
  const quality = score.quality;
  // 引擎里「未参与计算 / 本次未接入」的措辞容易误读成「有数据但没判定」，这里统一改成直白说法
  const gapItems = quality
    .filter((q) => q.kind === 'gap')
    .map((q) => ({
      key: q.key,
      label: q.label.replace('未参与计算', '无数据'),
      detail: /未接入|没有这项指标/.test(q.detail) ? '无数据' : q.detail,
    }));
  const groups: { key: string; title: string; items: { key: string; label: string; detail: string }[] }[] = [
    { key: 'anomaly', title: '数值异常与片段记录', items: quality.filter((q) => q.kind === 'anomaly') },
    { key: 'excluded', title: '未采用的数据', items: quality.filter((q) => q.kind === 'excluded') },
    { key: 'gap', title: '无数据的维度', items: gapItems },
    { key: 'note', title: '口径说明', items: quality.filter((q) => q.kind === 'note') },
  ].filter((g) => g.items.length > 0);

  return (
    <Section
      id="sec-criteria"
      title="口径与数据质量"
      no={no}
      hint="数值异常与口径说明单独列在这里，不影响上面的结论。"
    >
      <div className="hc-rp-3 grid gap-3 xl:grid-cols-3">
        <div className="rounded-btn bg-[#F2F7FC] p-3">
          <div className="flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 text-[#0F766E]" />
            <span className="text-tag font-semibold">总分口径</span>
          </div>
          <p className={`mt-1 text-tag leading-relaxed ${SUB}`}>
            总分 = 有数据的维度得分按「本次权重」加权。没有数据或不判定的维度不参与，它原本的权重先在同一个分组内按原始权重等比分给剩下的维度，
            整组都没有数据时再分给另一组；每个人、每个窗口的本次权重都写在「健康概览」里。基础健康分析的三类指标（心血管与心率、心率变异性、呼吸）只要有一项有数据就一定给总分；
            只有这三类指标全都没有数据、且有数据的维度原始权重合计不足 40% 时才不给总分。
            维度分 = 100 − 状态扣分 − 趋势扣分；趋势变化达到 10% 且方向不利才计入，单个维度内趋势扣分封顶。
          </p>
          <p className={`mt-1 text-tag leading-relaxed ${SUB}`}>
            八项原始权重是经验设定（心血管 24%、睡眠 20%、活动与运动 16%、心率变异性 14%、血氧 10%、呼吸 8%、压力 5%、体温 3%），不是临床指南；
            基础健康分析与进阶健康分析两组的原始比重是 46% : 54%。
          </p>
        </div>
        <div className="rounded-btn bg-[#F2F7FC] p-3">
          <div className="text-tag font-semibold">指标分口径</div>
          <p className={`mt-1 text-tag leading-relaxed ${SUB}`}>
            指标分 = 100 − 区间项 − 趋势项。区间项只对已声明常见区间的 {Object.keys(KNOWN_RANGES).length}{' '}
            项指标生效，区间外按所属维度状态档位扣分（提示 10 分、关注 22 分），与维度状态扣分一致；
            其余指标没有通用区间，区间项不扣分。
          </p>
        </div>
        <div className="rounded-btn bg-[#F2F7FC] p-3">
          <div className="text-tag font-semibold">数据来源</div>
          <p className={`mt-1 text-tag leading-relaxed ${SUB}`}>{person.copy.sourceNote}</p>
          <p className={`mt-1 text-tag ${SUB}`}>
            有效 {person.period.validDays}/{person.period.days} 天 · 导出格式：{person.formatLabel}
          </p>
        </div>
      </div>

      <div className="hc-rp-2 mt-3 grid items-start gap-3 xl:grid-cols-2">
        {groups.map((g) => (
          <div key={g.key}>
            <div className="text-tag font-semibold text-ink-soft">{g.title}</div>
            <ul className="mt-1 space-y-1">
              {g.items.map((q) => (
                <li key={q.key} className="rounded-btn border border-[#D3E0EB] px-2.5 py-1.5">
                  <span className="text-tag font-semibold">{q.label}</span>
                  <span className={`block text-tag leading-relaxed ${SUB}`}>{q.detail}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}

        {unused.length > 0 && (
          <div>
            <div className="text-tag font-semibold text-ink-soft">导出中未纳入结论的文件</div>
            <ul className="mt-1 space-y-1">
              {unused.map((u) => (
                <li key={`${u.label}-${u.file}`} className="rounded-btn border border-[#D3E0EB] px-2.5 py-1.5">
                  <span className="text-tag font-semibold">{u.label}</span>
                  <span className={`ml-1.5 text-tag ${SUB}`}>{u.file}</span>
                  <span className={`block text-tag leading-relaxed ${SUB}`}>{u.why}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="hc-rp-span-2 xl:col-span-2">
          <div className="text-tag font-semibold text-ink-soft">指标来源表</div>
          <ul className="hc-rp-3 mt-1 grid gap-1 sm:grid-cols-2 xl:grid-cols-3">
            {Object.entries(sources).map(([field, s]) => (
              <li key={field} className={`rounded-btn bg-[#F2F7FC] px-2.5 py-1.5 text-tag ${SUB}`}>
                <span className="font-semibold text-ink-soft">{s.label}</span>
                <span className="ml-1.5">{s.file}</span>
                {s.note && <span className="block">{s.note}</span>}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
}

/* ---------- 三、健康洞察 ---------- */

/**
 * 洞察：有模型分析时用模型写的亮点 / 关注点 / 周期内趋势；
 * 没有模型分析时退回规则侧「需要关注」与逐条说明（纯「无数据」那条不展示）。
 */
export function InsightSection({
  view,
  verdict,
  no,
}: {
  view: PersonView;
  verdict?: StoredVerdict | null;
  no?: string;
}) {
  const { person } = view;
  const a = verdict?.verdict.analysis;
  const hasModel = !!a && (a.highlights.length > 0 || a.concerns.length > 0 || !!a.trend);
  const bullets = person.copy.summary.filter((s) => !/没有数据|无数据/.test(s));
  return (
    <Section
      id="sec-insight"
      title="健康洞察"
      no={no}
      hint={hasModel ? '这份数据的解读。' : '需要留意的维度与逐条说明。'}
    >
      {hasModel ? (
        <div className="hc-rp-2 grid gap-2 sm:grid-cols-2">
          {a!.highlights.length > 0 && (
            <div className="rounded-btn border border-[#D3E0EB] bg-white px-3 py-2.5">
              <div className="text-tag font-semibold text-teal-700">表现平稳或改善</div>
              <ul className="mt-1 space-y-1 text-note leading-relaxed text-ink-soft">
                {a!.highlights.map((h) => (
                  <li key={h}>· {h}</li>
                ))}
              </ul>
            </div>
          )}
          {a!.concerns.length > 0 && (
            <div className="rounded-btn border border-[#D3E0EB] bg-white px-3 py-2.5">
              <div className="text-tag font-semibold text-amber-700">需要留意</div>
              <ul className="mt-1 space-y-1 text-note leading-relaxed text-ink-soft">
                {a!.concerns.map((c) => (
                  <li key={c}>· {c}</li>
                ))}
              </ul>
            </div>
          )}
          {a!.trend && (
            /* hc-rp-span-2：单列布局（A4 打印、手机）时复位成 auto。
               只写 sm:col-span-2 会在单列网格里凭空撑出一条隐式窄列，
               把左边那个框挤成竖排字。 */
            <p className="hc-rp-span-2 rounded-btn border border-[#D3E0EB] bg-white px-3 py-2.5 text-note leading-relaxed text-ink-soft sm:col-span-2">
              <span className="font-semibold text-ink">周期内趋势：</span>
              {a!.trend}
            </p>
          )}
        </div>
      ) : (
        <>
          <AttentionSection view={view} />
          {bullets.length > 0 && (
            <details className="mt-3">
              <summary className="cursor-pointer text-tag font-semibold text-[#0F766E]">
                展开逐条说明（{bullets.length} 条）
              </summary>
              <ul className="mt-2 space-y-1.5">
                {bullets.map((s) => (
                  <li key={s} className="rounded-btn bg-[#F2F7FC] px-3 py-2 text-note leading-relaxed text-ink-soft">
                    {s}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </Section>
  );
}

/* ---------- 四、健康建议 ---------- */

export function AdviceSection({
  view,
  verdict,
  no,
}: {
  view: PersonView;
  verdict?: StoredVerdict | null;
  no?: string;
}) {
  const { person } = view;
  const modelAdvice = verdict?.verdict.advice ?? [];
  const items =
    modelAdvice.length > 0
      ? modelAdvice.map((a) => ({ title: a.title, text: a.text, basis: a.basis, actionLabel: '' }))
      : person.copy.advice;
  if (items.length === 0) return null;
  return (
    <Section
      id="sec-advice"
      title="健康建议"
      no={no}
      hint="每条建议都给出报告里的依据；只针对可执行、低风险的动作。"
    >
      <div className="hc-rp-2 grid gap-2.5 xl:grid-cols-2">
        {items.map((a) => (
          <div key={a.title} className="rounded-btn border border-[#D3E0EB] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-body font-semibold">{a.title}</div>
              {a.actionLabel && (
                <span className="rounded-pill bg-[#E8F0F8] px-2 py-0.5 text-tag text-ink-soft">
                  {a.actionLabel}
                </span>
              )}
            </div>
            <p className="mt-1 text-note leading-relaxed text-ink-soft">{a.text}</p>
            {a.basis && <p className={`mt-1 text-tag ${SUB}`}>依据：{a.basis}</p>}
          </div>
        ))}
      </div>
    </Section>
  );
}

/* ---------- 九、边界 ---------- */

/**
 * 最后一部分：只陈述这份报告的数据口径，不写「这份报告不能说明什么」这类说法；
 * 末尾给一行小结，再给一行小字注（数据来源与适用范围）。
 */
const BOILERPLATE_BOUNDARY = [
  '本报告由穿戴设备导出的周期数据生成，仅作健康趋势参考，不构成临床诊断。',
  '各受试者数据周期不同，不可横向比较。',
];

export function BoundarySection({ view, no }: { view: PersonView; no?: string }) {
  const { person } = view;
  const items = person.copy.boundary.filter((b) => !BOILERPLATE_BOUNDARY.includes(b));
  return (
    <Section id="sec-boundary" title="报告说明" no={no} hint="这份报告的数据口径与适用范围。">
      {items.length > 0 && (
        <ul className="space-y-1.5">
          {items.map((b) => (
            <li key={b} className="rounded-btn bg-[#F2F7FC] px-3 py-2 text-note leading-relaxed text-ink-soft">
              {b}
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-note leading-relaxed text-ink-soft">
        小结：以上是这份报告的数据口径，各章节的结论都按这些口径给出。
      </p>
      <p className="mt-2 text-tag leading-relaxed text-ink-muted">
        注：本报告由穿戴设备导出的周期数据生成，仅作健康趋势参考，不构成临床诊断；各受试者数据周期不同，只作个人周期内比较。
      </p>
      <p className="mt-1 text-tag leading-relaxed text-ink-muted">
        同龄对比参照公开人群常模（公开指南与已发表研究给出的参考区间）计算，只说明各指标与该区间的高低关系。
      </p>
    </Section>
  );
}

/* ---------- 分层报告页专用：维度一览 / 指标详情 / 需要关注 ---------- */

function seriesOf(person: PersonView['person'], field: string): (number | null)[] {
  return person.daily.map((p) => {
    const v = p[field];
    return typeof v === 'number' ? v : null;
  });
}

/** 概览层：8 个维度一屏看完，点哪块看哪块的指标详情。卡片等高，缺数据的维度用占位块补齐。 */
export function DimTiles({
  view,
  onOpen,
  verdict,
}: {
  view: PersonView;
  /** 页面内报告可点开看指标详情；下载版不传，卡片就是静态块 */
  onOpen?: (key: string) => void;
  verdict?: StoredVerdict | null;
}) {
  const { person, score } = view;
  const weightLines = allocateWeights(score.dims);
  return (
    <div className="hc-rp-4 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
      {score.dims.map((d) => {
        const src = person.dims.find((x) => x.key === d.key);
        const rows = src?.rows ?? [];
        const primary = rows.find((r) => r.value != null);
        const series = primary ? seriesOf(person, primary.field) : [];
        const hasSeries = series.filter((v) => v != null).length >= 2;
        const primarySpec = CARD_SPECS.find((s) => s.field === primary?.field);
        const sparkInfo = primary
          ? {
              dates: person.daily.map((p) => p.date),
              label: primarySpec?.label ?? primary.label,
              unit: primarySpec?.unit,
              digits: primarySpec?.digits ?? 1,
            }
          : undefined;
        const color = DIM_STATUS_COLOR[d.status];
        // 趋势图用指标本身的颜色（心率红、睡眠靛蓝……），状态色只管徽标与分数
        const lineColor = metricColor(primary?.field, color);
        const model = verdict?.verdict.dims.find((x) => x.key === d.key) ?? null;
        const note = model?.reason || (d.status === 'missing' ? dimSkipText('missing') : src?.reason);
        const body = (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-tag font-bold">{d.title}</div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span
                    className="rounded-pill border border-[#D3E0EB] px-1.5 py-0.5 text-[11px] font-semibold"
                    style={{ color }}
                  >
                    {dimStatusLabel(
                      d.status,
                      rows.map((r) => r.field),
                    )}
                  </span>
                  <span className="text-[11px] text-ink-muted">
                    {dimWeightLabel(
                      d,
                      weightLines.find((l) => l.key === d.key),
                      score.total != null,
                    )}
                  </span>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="font-mono text-[22px] font-bold leading-none" style={{ color }}>
                  {d.counted ? d.score : '—'}
                </div>
                <div className="mt-0.5 text-[11px] text-ink-muted">{d.counted ? '维度分' : '不计分'}</div>
              </div>
            </div>

            <div className="mt-2 h-9 w-full">
              {hasSeries ? (
                <AreaSpark points={series} color={lineColor} info={sparkInfo} />
              ) : (
                <div className="flex h-full items-center justify-center rounded-btn border border-dashed border-[#D3E0EB] bg-[#F2F7FC]/60 text-[11px] text-ink-muted">
                  {d.status === 'missing' ? '无数据' : '无逐日序列'}
                </div>
              )}
            </div>

            {note && (
              <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-ink-soft">{note}</p>
            )}
            {onOpen && (
              <span className="mt-auto block pt-1.5 text-[11px] font-semibold text-[#0F766E]">
                查看指标详情 →
              </span>
            )}
          </>
        );
        const cls = 'card flex h-full flex-col p-3 text-left';
        return onOpen ? (
          <button key={d.key} type="button" onClick={() => onOpen(d.key)} className={`${cls} hover:border-[#0D9488]`}>
            {body}
          </button>
        ) : (
          <div key={d.key} className={cls}>
            {body}
          </div>
        );
      })}
    </div>
  );
}

/** 指标详情层：每个维度一块，块内是各项指标的数值、指标分、区间位置与迷你趋势。 */
export function DimDetail({ view }: { view: PersonView }) {
  const { person, score, indicators } = view;
  const weightLines = allocateWeights(score.dims);
  return (
    <div className="space-y-5">
      {DIM_GROUPS.map((g) => {
        const dims = g.dims.map((k) => score.dims.find((d) => d.key === k)).filter(Boolean);
        return (
          <section key={g.key}>
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-body font-bold">{g.title}</h3>
              <span className={`text-tag ${SUB}`}>{g.desc}</span>
            </div>
            <div className="space-y-3">
              {dims.map((d) => {
                const dim = d!;
                const src = person.dims.find((x) => x.key === dim.key);
                const rows = src?.rows ?? [];
                const list = indicators.filter((i) => i.dimKey === dim.key);
                const color = DIM_STATUS_COLOR[dim.status];
                const note = dim.status === 'missing' ? dimSkipText('missing') : src?.reason;
                return (
                  <div
                    key={dim.key}
                    id={`dim-${dim.key}`}
                    className="anchor-offset card p-3.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-body font-bold">{dim.title}</h4>
                          <span
                            className="rounded-pill border border-[#D3E0EB] px-2 py-0.5 text-[11px] font-semibold"
                            style={{ color }}
                          >
                            {dimStatusLabel(
                              dim.status,
                              rows.map((r) => r.field),
                            )}
                          </span>
                          <span className="text-[11px] text-ink-muted">
                            {dimWeightLabel(
                              dim,
                              weightLines.find((l) => l.key === dim.key),
                              score.total != null,
                            )}
                          </span>
                        </div>
                        {note && <p className="mt-1 text-tag leading-relaxed text-ink-soft">{note}</p>}
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-mono text-[22px] font-bold leading-none" style={{ color }}>
                          {dim.counted ? dim.score : '—'}
                        </div>
                        <div className="mt-0.5 text-[11px] text-ink-muted">
                          {dim.counted ? '维度分' : '不计分'}
                        </div>
                      </div>
                    </div>

                    {list.length > 0 && dim.status !== 'missing' ? (
                      <div className="hc-rp-2 mt-3 grid gap-2.5 xl:grid-cols-2">
                        {list.map((ind) => (
                          <IndicatorBlock
                            key={ind.field}
                            id={`ind-${person.code}-${ind.field}`}
                            ind={ind}
                            series={seriesOf(person, ind.field)}
                            collapsible
                          />
                        ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-tag text-ink-muted">
                        {dimSkipText(dim.status, dim.skipReason)}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}

/** 需要关注层：只列偏离常见参考或出现不利变化的维度，以及扣分 / 观察因子。 */
export function AttentionSection({ view }: { view: PersonView }) {
  const { person, score } = view;
  const dims = score.dims.filter((d) => d.status === 'attention' || d.status === 'notice');
  if (dims.length === 0) {
    return (
      <p className="rounded-btn bg-[#F2F7FC] px-3 py-2 text-tag text-ink-soft">
        没有需要留意的维度。
      </p>
    );
  }
  return (
    <div className="space-y-3">
      {dims.map((d) => {
        const src = person.dims.find((x) => x.key === d.key);
        const color = DIM_STATUS_COLOR[d.status];
        return (
          <div key={d.key} className="card p-3.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-body font-bold">{d.title}</h4>
                  <span
                    className="rounded-pill border border-[#D3E0EB] px-2 py-0.5 text-[11px] font-semibold"
                    style={{ color }}
                  >
                    {dimStatusLabel(
                      d.status,
                      (src?.rows ?? []).map((r) => r.field),
                    )}
                  </span>
                </div>
                {src?.reason && (
                  <p className="mt-1 text-tag leading-relaxed text-ink-soft">{src.reason}</p>
                )}
              </div>
              <div className="shrink-0 text-right">
                <div className="font-mono text-[22px] font-bold leading-none" style={{ color }}>
                  {d.counted ? d.score : '—'}
                </div>
                <div className="mt-0.5 text-[11px] text-ink-muted">维度分</div>
              </div>
            </div>

            {d.factors.length > 0 && (
              <ul className="mt-2.5 space-y-1.5">
                {d.factors.map((f) => (
                  <li key={f.key} className="rounded-btn bg-[#F2F7FC] px-2.5 py-1.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-tag font-semibold">{f.label}</span>
                      <span
                        className={`shrink-0 text-tag font-semibold ${
                          f.impact > 0 ? 'text-amber-700' : 'text-ink-muted'
                        }`}
                      >
                        {f.impact > 0 ? `−${f.impact} 分` : '观察项'}
                      </span>
                    </div>
                    <p className={`mt-0.5 text-tag ${SUB}`}>依据：{f.basis}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}
