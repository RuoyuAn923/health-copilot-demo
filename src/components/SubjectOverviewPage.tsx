import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ChevronRight,
  Droplets,
  FileDown,
  Footprints,
  HeartPulse,
  MoonStar,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
  Wind,
  type LucideIcon,
} from 'lucide-react';
import { CompletenessGrid, type CompletenessRow } from './ReportVisuals';
import { AnalysisPanel } from './AnalysisPanel';
import { MetricOverviewCard } from './MetricOverviewCard';
import { CoverageBar, Headline, ScoreRing } from '../design';
import { Collapsible, InfoTip } from '../design';
import { DemoNote } from '../design/ReviewMode';
import type { HcStatus } from '../design';
import { fieldSource } from '../data/watchSources';
import { DIM_WEIGHTS, buildPersonScore } from '../engine/watchScore';
import type { WatchGrade, WatchPersonReport } from '../types/watchReport';
import type { ThemeMode, ViewportMode } from '../types/health';

/**
 * 从总评文案里挑出值得高亮的片段。
 *
 * 规则：含具体数值的片段优先 —— 「较基线下降 11 次/分」比「整体平稳」信息量大。
 * 最多取 2 个，避免整句变花。
 */
function highlightSpans(text: string): string[] {
  const out: string[] = [];
  // 含数字的短片段（含单位）
  const numeric = /[0-9][^\s，,。；;]{0,10}/g;
  const hits = text.match(numeric);
  if (hits) {
    // 取最长且长度合理的
    const sorted = hits.filter((h) => h.length >= 3).sort((a, b) => b.length - a.length);
    out.push(...sorted.slice(0, 2));
  }
  return out;
}

interface SubjectOverviewPageProps {
  person: WatchPersonReport;
  viewport: ViewportMode;
  theme: ThemeMode;
  onOpenReport: () => void;
  onOpenExport: () => void;
  speechSupported?: boolean;
  speaking?: boolean;
  onSpeak?: () => void;
  onStopSpeak?: () => void;
}

const GRADE_META: Record<WatchGrade, { label: string; chip: string }> = {
  ok: { label: '平稳', chip: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  notice: { label: '提示', chip: 'bg-sky-50 text-sky-700 border-sky-200' },
  attention: { label: '关注', chip: 'bg-amber-50 text-amber-700 border-amber-200' },
  insufficient: {
    label: '数据不足',
    chip: 'bg-slate-100 text-hc-ink-soft dark:text-hc-d-ink-soft border-slate-200',
  },
};

interface CardSpec {
  field: keyof WatchPersonReport['daily'][number];
  dimKey: string;
  label: string;
  unit: string;
  digits: number;
  icon: LucideIcon;
  color: string;
  /** 展示换算：睡眠按小时 */
  scale?: number;
}

/** 概览卡优先级：按此顺序取前 5 个有逐日数据的指标。 */
const CARD_SPECS: CardSpec[] = [
  {
    field: 'rhr',
    dimKey: 'cardio',
    label: '静息心率',
    unit: 'bpm',
    digits: 0,
    icon: HeartPulse,
    color: '#E11D48',
  },
  {
    field: 'sleepMin',
    dimKey: 'sleep',
    label: '睡眠时长',
    unit: '小时',
    digits: 1,
    icon: MoonStar,
    color: '#7B6FE8',
    scale: 1 / 60,
  },
  {
    field: 'steps',
    dimKey: 'activity',
    label: '日步数',
    unit: '步',
    digits: 0,
    icon: Footprints,
    color: '#208EB6',
  },
  {
    field: 'spo2Avg',
    dimKey: 'spo2',
    label: '平均血氧',
    unit: '%',
    digits: 1,
    icon: Droplets,
    color: '#208EB6',
  },
  {
    field: 'sdnn',
    dimKey: 'hrv',
    label: 'SDNN',
    unit: 'ms',
    digits: 1,
    icon: Activity,
    color: '#8B5CF6',
  },
  {
    field: 'respRate',
    dimKey: 'respiration',
    label: '呼吸率',
    unit: '次/分',
    digits: 1,
    icon: Wind,
    color: '#14B8A6',
  },
  {
    field: 'hrAvg',
    dimKey: 'cardio',
    label: '日均心率',
    unit: 'bpm',
    digits: 0,
    icon: HeartPulse,
    color: '#F43F5E',
  },
  {
    field: 'exerciseMin',
    dimKey: 'activity',
    label: '锻炼时长',
    unit: '分钟',
    digits: 0,
    icon: Timer,
    color: '#F59E0B',
  },
  {
    field: 'spo2Min',
    dimKey: 'spo2',
    label: '最低血氧',
    unit: '%',
    digits: 1,
    icon: Droplets,
    color: '#1A6089',
  },
];

const COMPLETENESS_ROWS: CompletenessRow[] = [
  { field: 'rhr', label: '静息心率' },
  { field: 'hrAvg', label: '日均心率' },
  { field: 'steps', label: '步数' },
  { field: 'sleepMin', label: '睡眠时长' },
  { field: 'spo2Avg', label: '平均血氧' },
  { field: 'spo2Min', label: '最低血氧' },
  { field: 'respRate', label: '呼吸率' },
  { field: 'sdnn', label: 'SDNN' },
  { field: 'exerciseMin', label: '锻炼时长' },
];

const greetingOf = (): string => {
  const h = new Date().getHours();
  if (h < 6) return '凌晨好';
  if (h < 11) return '早上好';
  if (h < 14) return '中午好';
  if (h < 18) return '下午好';
  return '晚上好';
};

export function SubjectOverviewPage({
  person,
  viewport,
  theme,
  onOpenReport,
  onOpenExport,
  speechSupported = false,
  speaking = false,
  onSpeak,
  onStopSpeak,
}: SubjectOverviewPageProps) {
  const isDark = theme === 'dark';
  const isMobile = viewport === 'mobile_portrait';
  const [showDetail, setShowDetail] = useState(false);
  /** 完整度明细默认收起：明细有 8 行，展开会把焦点卡挤到折叠线以下。 */
  const [showCompleteness, setShowCompleteness] = useState(false);

  const score = useMemo(() => buildPersonScore(person), [person]);
  const grade = GRADE_META[person.grade];

  /** 屏序 0 的分项完整度：每个维度一条，各自独立状态。 */
  const completenessItems = useMemo(() => {
    return score.dims.map(
      (d): { label: string; covered: number; total: number; status: HcStatus } => {
        // 指标行数与有值的行数来自报告本体（WatchDim.rows）；
        // 是否参与计算来自评分结果（DimScore.counted）。
        const src = person.dims.find((w) => w.key === d.key);
        const rows = src?.rows ?? [];
        const covered = rows.filter((r) => r.value != null).length;
        const total = rows.length;

        let status: HcStatus = 'normal';
        if (!d.counted) {
          // 不参与计算：区分「无数据」与「不判定」——两件事不能混
          status = d.status === 'missing' ? 'empty' : 'not-judged';
        } else if (covered < total) {
          status = 'partial';
        }
        return { label: d.title, covered, total, status };
      },
    );
  }, [score.dims, person.dims]);

  const card = isDark
    ? 'border-hc-d-line bg-hc-d-card text-slate-100'
    : 'border-hc-line bg-white text-hc-ink dark:text-hc-d-ink shadow-card';
  // L2 次要正文（比 muted 深一档）；真正的元数据另用 text-ink-muted
  const subText = 'text-ink-soft dark:text-hc-d-ink-soft';
  // ⚠️ 第六阶段：新增 —— 元数据（依据/口径/版本号）用最弱一档灰，
  // 与 L2 正文拉开一档，层级才立得住。
  const metaText = 'text-ink-muted dark:text-hc-d-ink-mute';
  const bandColor = isDark ? '#38BDF8' : '#208EB6';

  // 健康概览：按优先级取前 5 个有逐日数据的指标
  const cards = useMemo(() => {
    return CARD_SPECS.map((spec) => {
      const values = person.daily
        .map((p) => p[spec.field] as number | null)
        .filter((v): v is number => v != null);
      if (values.length < 2) return null;
      const dim = person.dims.find((d) => d.key === spec.dimKey);
      const counted = !!dim && ['ok', 'notice', 'attention'].includes(dim.status);
      const mean = values.reduce((s, v) => s + v, 0) / values.length;
      const shown = spec.scale ? mean * spec.scale : mean;
      const src = fieldSource(person.code, spec.field as string);
      return {
        key: spec.field as string,
        spec,
        values,
        valueText: shown.toFixed(spec.digits),
        footer: `${src ? src.label : '可穿戴导出'} · ${values.length} 天${counted ? '' : ' · 不判定'}`,
      };
    })
      .filter((c): c is NonNullable<typeof c> => c != null)
      .slice(0, 5);
  }, [person]);

  const topFactors = score.factors.slice(0, 3);

  return (
    <div className="space-y-3.5">
      {/* 状态条：数据源 / 周期 / 覆盖
          ⚠️ 三个胶囊必须排在一行 —— 字号提到 22px 后第三个会掉到第二行，
          首屏就少了一屏信息。做法是**缩短文案**，不是缩字号：
            「可判定 6/8 维度 · 覆盖 92%」→「6/8 维度 · 覆盖 92%」
          （「可判定」这个词在下方维度状态区已经出现过，这里是冗余的） */}
      <div className="flex flex-wrap items-center gap-2 text-tag">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-pill bg-hc-brand/12 px-2.5 py-1 font-semibold text-hc-brand-ink">
          <span className="h-2 w-2 rounded-full bg-hc-brand" />
          可穿戴 · {person.formatLabel}
          <DemoNote as="span"> · 非车端实测</DemoNote>
        </span>
        <span
          className={`whitespace-nowrap rounded-pill border px-2.5 py-1 ${
            isDark ? 'border-hc-d-line' : 'border-hc-line'
          }`}
        >
          周期 {person.period.start} ~ {person.period.end}
        </span>
        <span
          className={`whitespace-nowrap rounded-pill border px-2.5 py-1 ${
            isDark ? 'border-hc-d-line' : 'border-hc-line'
          }`}
        >
          {score.countedDims}/{score.dimCount} 维度 · 覆盖 {score.coveragePct}%
        </span>
      </div>

      {/* 屏序 0 · 数据完整度体检
          先说「你的数据够不够」，比先给一个误导性的低分更有用。
          7 位受试者的数据类型差别很大 —— 这个前置说明能避免「低分就是身体差」的误导。
          明细默认收起，避免把焦点卡挤到折叠线以下。
          compact：压成一行 —— 展开态原来占 210px，把下面的结论卡挤出可视区。 */}
      <section className={`rounded-card border p-4 ${card}`}>
        <CoverageBar
          compact
          pct={score.coveragePct}
          covered={person.period.validDays}
          total={person.period.days}
          items={completenessItems}
          note={score.totalReason}
          expanded={showCompleteness}
          onToggle={() => setShowCompleteness((v) => !v)}
        />
      </section>

      {/* 问候 + 一句话结论 + 两个动作 */}
      <section className={`rounded-card border p-4 ${card}`}>
        {/* 评分环独立成列（不再和文字抢宽度）。
            144px 的环在 1200×600 的屏上才抓得住视线 ——
            104px 时实测 92 分的环在首屏几乎看不见。

            ⚠️ 第五阶段：手机上改成**上下堆叠**（环在文字下方）——
            原来左右两列（文字 min-w-[240px] + 环 96px + 间距 16px = 352px）
            在 386px 宽的手机框里只剩 ~120px 给正文，
            结论被挤成「低于常…」直接截断。
            上下堆叠后正文有整行宽度。 */}
        <div className={`flex items-start gap-4 ${isMobile ? 'flex-col' : ''}`}>
          <div className={`min-w-0 flex-1 ${isMobile ? '' : 'min-w-[240px]'}`}>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-title font-bold leading-tight">
                {greetingOf()}，{person.label}
              </h2>
              <span
                className={`rounded-pill border px-2 py-0.5 text-tag font-semibold ${grade.chip}`}
              >
                {grade.label}
              </span>
            </div>

            {/* 一句话总评：设计系统 Headline。emphasis 高亮关键变化。
                口径说明由屏序 0 的完整度块承担，这里不再重复。 */}
            <div className="mt-2 flex items-start gap-2">
              <Headline
                text={person.copy.headline}
                emphasis={highlightSpans(person.copy.headline)}
                level={score.total == null ? 'notice' : 'ok'}
                size="lead"
              />
              {onSpeak && (
                <button
                  type="button"
                  onClick={speaking ? onStopSpeak : onSpeak}
                  disabled={!speechSupported}
                  aria-label={speaking ? '停止播报' : '语音播报结论'}
                  data-hc-icon
                  className="mt-0.5 shrink-0 rounded-btn p-1 text-ink-muted transition hover:bg-slate-100 disabled:opacity-40 dark:hover:bg-slate-800"
                >
                  {speaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
              )}
            </div>
            {/* 动作按钮放在**左列**（结论文本下方），不是整个卡片的下方 ——
                环变成 144px 之后，卡片高度由环决定；
                按钮如果另起一行，会被推出首屏（实测按钮被底部裁掉）。 */}
            <div className={`mt-3 flex flex-wrap gap-2 ${isMobile ? 'flex-col' : 'items-center'}`}>
              <button
                type="button"
                onClick={onOpenReport}
                className={`inline-flex h-10 items-center justify-center rounded-pill bg-hc-brand px-4 text-body font-semibold text-white transition hover:bg-hc-brand-hover ${
                  isMobile ? 'w-full' : ''
                }`}
              >
                查看健康报告
              </button>
              <button
                type="button"
                onClick={onOpenExport}
                className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-pill border border-hc-brand-ink px-4 text-body font-semibold text-hc-brand-ink transition hover:bg-hc-brand/10 ${
                  isMobile ? 'w-full' : ''
                }`}
              >
                <FileDown className="h-3.5 w-3.5" />
                生成健康报告文件
              </button>
            </div>
          </div>

          {/* 总分环：设计系统 ScoreRing。value=null 时不画环，改画「不给总分」说明。
              ⚠️ 第五阶段：手机上（上下堆叠）环居中。 */}
          <div className={isMobile ? 'w-full shrink-0' : 'shrink-0'}>
            <ScoreRing
              value={score.total}
              level={score.total == null ? 'neutral' : 'ok'}
              caption="个人纵向相对分 · 非健康评级"
              reason={score.totalReason}
              size={isMobile ? 'sm' : 'xs'}
              ariaLabel={
                score.total != null
                  ? `本周总分 ${score.total}，个人纵向相对分，非健康评级`
                  : `本期不给总分，${score.totalReason}`
              }
            />
          </div>
        </div>
      </section>

      {/* 健康概览：5 张指标卡 */}
      <section>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-2">
            <h3 className="text-title font-bold">健康概览</h3>
            <span className={`text-tag ${subText}`}>
              周期均值 · 有效 {person.period.validDays}/{person.period.days} 天
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenReport}
            className="inline-flex items-center gap-0.5 text-tag font-semibold text-hc-brand transition hover:underline dark:text-sky-300"
          >
            全部指标
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* 容器查询栅格：按内容实际宽度决定列数，而不是浏览器窗口宽度。 */}
        <div className="hc-grid-wrap">
          <div className="hc-grid-auto hc-cols-5 gap-2.5">
            {cards.map((c) => (
              <MetricOverviewCard
                key={c.key}
                icon={c.spec.icon}
                iconColor={c.spec.color}
                label={c.spec.label}
                value={c.valueText}
                unit={c.spec.unit}
                series={c.values}
                trendColor={c.spec.color}
                bandColor={bandColor}
                footer={c.footer}
                isDark={isDark}
                onClick={onOpenReport}
              />
            ))}
          </div>
        </div>
        {/* 口径说明收进 tooltip —— 这段话占一整行，但只在用户想深究时才有意义。 */}
        <div className="mt-1.5 flex items-center gap-1.5">
          <InfoTip text="卡片下方为逐日趋势，底色带是个人周期参考带（P25–P75），不是临床参考区间；标「不判定」的指标本周期不参与结论。" />
          <span className={`text-tag ${subText}`}>卡片下为逐日趋势，参考带非临床区间</span>
        </div>
      </section>

      {/* 模型分析：随站点固化的分析结论（7 位受试者 × 3 个统计窗口）。
          放在概览之后、规则结论之前 —— 概览是「看到了什么」，
          这一段是「模型怎么看」，规则扣分因子退到后面做补充。 */}
      <AnalysisPanel code={person.code} viewport={viewport} theme={theme} />

      {/* 需要关注：默认收起，只显示计数。
          渐进披露的核心 —— 每屏一个焦点，默认只让 L1 结论露脸。 */}
      {topFactors.length > 0 && (
        <section className={`rounded-card border p-3.5 ${card}`}>
          <Collapsible
            title={
              <span className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 text-hc-notice" aria-hidden="true" />
                需要你关注
              </span>
            }
            hint={`${score.factors.length} 项`}
          >
            <div className="mt-2 space-y-2">
              {topFactors.map((f) => (
                <div
                  key={f.key}
                  className="flex items-start justify-between gap-3 rounded-[12px] border border-hc-line px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="text-body font-semibold">{f.label}</div>
                    {/* 依据允许换行：这是结论的理由，截断等于把理由藏起来
                        （实测 463px 内容挤在 259px 里被切掉）。 */}
                    <div className={`hc-reason mt-0.5 text-tag ${subText}`}>依据：{f.basis}</div>
                  </div>
                  <span
                    className={`shrink-0 rounded-pill border px-2 py-0.5 text-tag font-semibold ${
                      f.kind === 'watch'
                        ? 'border-slate-300 bg-slate-100 text-hc-ink-soft dark:text-hc-d-ink-soft'
                        : 'border-amber-300 bg-amber-50 text-amber-700'
                    }`}
                  >
                    {f.kind === 'watch' ? '观察' : `−${f.impact} 分`}
                  </span>
                </div>
              ))}
            </div>
          </Collapsible>
        </section>
      )}

      {/* 今日贴士：1 条 */}
      {person.copy.advice.length > 0 && (
        <section className={`rounded-card border p-3.5 ${card}`}>
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-600" />
            {/* ⚠️ 第六阶段：标题 text-body（20px）与贴士标题 text-body（20px）
                完全一样大，看不出哪个是分区名。
                改：分区名 text-verdict（30px），贴士标题 text-emph（26px），
                正文/依据 20px。 */}
            <h3 className="text-verdict font-bold">今日贴士</h3>
          </div>
          <p className="mt-1.5 text-emph font-semibold">{person.copy.advice[0].title}</p>
          <p className={`mt-0.5 text-body leading-relaxed ${subText}`}>
            {person.copy.advice[0].text}
          </p>
          <p className={`mt-1 text-meta ${metaText}`}>依据：{person.copy.advice[0].basis}</p>
        </section>
      )}

      {/* 数据边界与口径：默认收起 */}
      <section className={`rounded-card border p-3.5 ${card}`}>
        <button
          type="button"
          onClick={() => setShowDetail((v) => !v)}
          className="flex w-full items-center justify-between gap-2 text-left"
        >
          <span className="text-verdict font-bold">
            数据边界与口径
            <span className={`ml-2 text-meta font-normal ${subText}`}>
              未接入 {person.excluded.length} 项 · 口径说明 {person.notes.length} 条
            </span>
          </span>
          <ChevronRight
            className={`h-4 w-4 shrink-0 text-ink-muted transition-transform ${showDetail ? 'rotate-90' : ''}`}
          />
        </button>

        {showDetail && (
          <div className="mt-3 space-y-3">
            <div>
              <div className="text-body font-semibold">逐日数据完整度</div>
              <p className={`mt-0.5 text-tag ${subText}`}>一格一天；整行浅灰表示该指标本次未接入</p>
              <div className="mt-2">
                <CompletenessGrid daily={person.daily} rows={COMPLETENESS_ROWS} isDark={isDark} />
              </div>
            </div>

            <ul className={`space-y-1 text-tag leading-relaxed ${subText}`}>
              {person.copy.boundary.map((b) => (
                <li key={b}>· {b}</li>
              ))}
            </ul>

            {person.excluded.length > 0 && (
              <div>
                <div className="text-body font-semibold">未接入项</div>
                <ul className={`mt-1 space-y-1 text-tag leading-relaxed ${subText}`}>
                  {person.excluded.map((e) => (
                    <li key={e.field}>
                      · {e.field}：{e.reason}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {person.notes.length > 0 && (
              <div>
                <div className="text-body font-semibold">口径说明</div>
                <ul className={`mt-1 space-y-1 text-tag leading-relaxed ${subText}`}>
                  {person.notes.map((n) => (
                    <li key={n}>· {n}</li>
                  ))}
                </ul>
              </div>
            )}

            <p className={`text-tag ${subText}`}>
              维度权重：
              {Object.entries(DIM_WEIGHTS)
                .map(
                  ([k, w]) =>
                    `${person.dims.find((d) => d.key === k)?.title ?? k} ${Math.round(w * 100)}%`,
                )
                .join(' · ')}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
