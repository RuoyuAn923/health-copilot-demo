/** 一位受试者的健康总览：顶部浅色玻璃主卡（问候 + 状态总结 + 总分）→ 下方「需要关注」与维度卡。 */
import {
  AlertTriangle,
  ChevronRight,
  Download,
  FileText,
  Moon,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ScoreRing } from '../../../src/components/ReportVisuals';
import { DIM_GROUPS, GRADE_META, SUB } from '../meta';
import { DimCard } from './Visuals';
import { lastNightTip } from '../lastNight';
import { reportFileName, reportHref, type PersonView } from '../model';
import { downloadReport } from '../reportDownload';
import { VERDICT_STATUS_LABEL, type StoredVerdict } from '../verdictLogic';
import { allocateWeights, weightSummary } from '../weights';
import { windowDef, type WindowKey } from '../window';

export function Overview({
  view,
  windowKey = 'whole',
  speakingId,
  onSpeak,
  onOpenReport,
  verdict,
  onToast,
  headerExtra,
}: {
  view: PersonView;
  /** 当前看的是哪个周期窗口：下载版按这个窗口渲染 */
  windowKey?: WindowKey;
  speakingId: string | null;
  onSpeak: (id: string, text: string) => void;
  onOpenReport: (anchor?: string) => void;
  /** 有模型分析时，首屏与下载版都按这份分析显示 */
  verdict?: StoredVerdict | null;
  onToast?: (msg: string) => void;
  /** 嵌进主应用时由外层注入的控件（统计窗口切换）；站点独立运行时不用传 */
  headerExtra?: React.ReactNode;
}) {
  const { person, score } = view;
  const win = windowDef(windowKey);
  const model = verdict?.verdict.overall ?? null;
  const grade = GRADE_META[model?.status ?? person.grade];
  const headline = model?.summary || person.copy.headline;
  const headlineId = `headline-${person.code}`;
  const speaking = speakingId === headlineId;

  const attention = score.dims.filter((d) => d.status === 'attention' || d.status === 'notice');
  const weightText = weightSummary(allocateWeights(score.dims));
  // 「最近一晚」提示：只在最近一晚明显短于个人基线时才出现（不主动打扰）
  const nightTip = lastNightTip(view);

  return (
    <div className="mx-auto flex max-w-[1360px] flex-col gap-3 px-4 pb-10 pt-3">
      {/* 首屏主卡：浅色玻璃，整屏的视觉重心落在这里，但不发蓝 */}
      <section className="hero-card rise p-5 sm:p-6">
        <div className="hero-orb -left-24 -top-28 h-64 w-64 bg-[#2DD4BF]/20" />
        <div className="hero-orb right-10 top-6 h-52 w-52 bg-[#7DD3FC]/20" />
        <svg
          className="hero-wave pointer-events-none absolute bottom-0 right-0 h-32 w-3/4"
          viewBox="0 0 600 160"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0 118 C 90 60, 170 150, 250 100 S 420 40, 600 108 L600 160 L0 160 Z"
            fill="#0D9488"
            fillOpacity="0.07"
          />
          <path
            d="M0 96 C 110 36, 210 140, 310 88 S 500 28, 600 78"
            fill="none"
            stroke="#0D9488"
            strokeOpacity="0.18"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        <div className="hc-ov-hero relative flex flex-col gap-6 lg:flex-row lg:items-center lg:gap-8">
          <div className="min-w-0 flex-1">
            <div className={`flex flex-wrap items-center gap-2 text-tag ${SUB}`}>
              <span>{person.formatLabel}</span>
              <span>·</span>
              <span>
                {windowKey === 'whole' ? '周期' : '窗口'} {person.period.start} ~ {person.period.end}
              </span>
              <span>·</span>
              <span>
                有效 {person.period.validDays}/{person.period.days} 天
              </span>
            </div>

            <h2 className="mt-1.5 text-[30px] font-bold leading-tight tracking-tight sm:text-[36px]">
              你好，{person.label}
            </h2>

            <div className="mt-3">
              <div className="flex items-center gap-1.5 text-tag font-semibold text-[#0D9488]">
                {model && <Sparkles className="h-3.5 w-3.5" />}
                状态总结
              </div>
              <div className="mt-1 flex items-start gap-2">
                <p
                  className={`${
                    headline.length > 60 ? 'text-body' : 'text-verdict'
                  } font-bold leading-relaxed text-ink`}
                >
                  {headline}
                </p>
                <button
                  type="button"
                  onClick={() => onSpeak(headlineId, headline)}
                  className={`icon-btn mt-0.5 shrink-0 ${speaking ? 'is-speaking' : ''}`}
                  aria-label={speaking ? '停止播报' : '播报结论'}
                  title={speaking ? '停止播报' : '播报结论'}
                >
                  {speaking ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </button>
              </div>
              <p className="mt-1.5 text-tag leading-relaxed text-ink-soft">{score.totalReason}</p>
              <p className="mt-1 text-[11px] leading-snug text-ink-muted">{weightText}</p>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button type="button" onClick={() => onOpenReport()} className="capsule-primary">
                <FileText className="h-4 w-4" />
                查看周期健康报告
              </button>
              <a
                href={reportHref(view)}
                download={reportFileName(view, windowKey)}
                onClick={(e) => {
                  e.preventDefault();
                  void downloadReport(view, verdict ?? null, windowKey).then((r) =>
                    onToast?.(
                      r === 'merged'
                        ? `已下载${win.label}的报告`
                        : r === 'plain'
                          ? '已下载规则版报告'
                          : '没能生成这份报告，请稍后重试',
                    ),
                  );
                }}
                className="capsule-secondary"
              >
                <Download className="h-4 w-4" />
                下载报告
              </a>
            </div>
            <p className="mt-1.5 text-[11px] leading-normal text-ink-muted">
              {windowKey === 'whole' && !verdict
                ? '还没有生成分析：现在下载的是规则版报告。'
                : `下载的是${win.label}的报告${verdict ? '，按这份分析显示' : ''}。`}
            </p>
          </div>

          <div className="hc-ov-ring flex shrink-0 flex-col items-center lg:w-[260px]">
            {/* 统计窗口切换：宽屏时贴到首屏主卡的右上角（总分环正上方），
                窄屏时回到流里，居中排在总分环上方。见 health.css 的 .hc-ov-tabs。 */}
            {headerExtra && <div className="hc-ov-tabs">{headerExtra}</div>}
            <div className="rounded-full bg-white/75 p-3 shadow-sm backdrop-blur">
              <ScoreRing
                value={score.total}
                size={148}
                stroke={12}
                color={grade.ring}
                trackColor="rgba(230,227,220,0.9)"
                centerLabel={score.total != null ? String(score.total) : '—'}
                centerSub={score.total != null ? '总分' : '不给总分'}
              />
            </div>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              <span className={`rounded-pill border px-2 py-0.5 text-tag font-semibold ${grade.chip}`}>
                {model ? VERDICT_STATUS_LABEL[model.status] : grade.label}
              </span>
              <span className="rounded-pill border border-[#D3E0EB] bg-white/80 px-2 py-0.5 text-tag text-ink-soft">
                可判定 {score.countedDims}/{score.dimCount} 维度
              </span>
              <span className="rounded-pill border border-[#D3E0EB] bg-white/80 px-2 py-0.5 text-tag text-ink-soft">
                覆盖 {score.coveragePct}%
              </span>
            </div>
            <p className={`mt-1.5 max-w-[240px] text-center text-tag ${SUB}`}>
              {score.total != null ? '0–100 · 可判定维度加权' : '本周期不给总分，只给覆盖度'}
            </p>
          </div>
        </div>
      </section>

      <div className="hc-ov-grid grid gap-3 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)]">
        {/* 左栏：最近一晚提示 + 需要关注 */}
        <div className="flex flex-col gap-3">
        {nightTip && (
          <section className="panel rise rise-1 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-1.5 text-body font-bold">
                <Moon className="h-4 w-4 text-[#0D9488]" />
                最近一晚
              </h2>
              <span className={`text-tag ${SUB}`}>{nightTip.date}</span>
            </div>
            <p className="mt-2 text-[13px] leading-relaxed text-ink-soft">{nightTip.text}</p>
            <p className={`mt-2 px-0.5 text-[11px] leading-snug ${SUB}`}>
              只与个人基线比较，不作横向比较；本结果仅作健康趋势参考，不构成临床诊断。
            </p>
          </section>
        )}
        <section className="panel rise rise-1 p-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="flex items-center gap-1.5 text-body font-bold">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              需要关注
            </h2>
            {attention.length > 0 && (
              <span className={`text-tag ${SUB}`}>{attention.length} 个维度</span>
            )}
          </div>

          {attention.length > 0 ? (
            <ul className="mt-2.5 space-y-1.5">
              {attention.map((d) => {
                const src = person.dims.find((x) => x.key === d.key);
                const key = src?.rows.find((r) => r.value != null && r.note);
                const modelDim = verdict?.verdict.dims.find((x) => x.key === d.key);
                const text =
                  modelDim?.reason ||
                  (key ? `${key.label}：${key.note}` : (src?.reason ?? d.skipReason ?? ''));
                return (
                  <li key={d.key}>
                    <button
                      type="button"
                      onClick={() => onOpenReport(`dim-${d.key}`)}
                      className="block w-full rounded-btn border border-[#D3E0EB] bg-white/80 px-3 py-2 text-left transition duration-300 hover:-translate-y-0.5 hover:border-[#0D9488]/35 hover:bg-white hover:shadow-sm"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1 text-tag font-bold">
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                          {d.title}
                          <ChevronRight className="h-3.5 w-3.5 text-[#0D9488]" />
                        </span>
                        <span
                          className="font-mono text-body font-bold tabular-nums"
                          style={{ color: GRADE_META.attention.ring }}
                        >
                          {d.counted ? d.score : '—'}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-ink-soft">
                        {text}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-2 text-tag text-ink-soft">没有需要留意的维度。</p>
          )}

          <p className={`mt-3 px-0.5 text-[11px] leading-snug ${SUB}`}>
            逐日趋势、数据完整度与完整依据见「周期健康报告」。分数只反映偏离幅度。
          </p>
        </section>
        </div>

        {/* 右栏：三段式维度分 */}
        <div className="flex flex-col gap-3">
          {DIM_GROUPS.map((g, gi) => {
            const dims = g.dims.map((k) => score.dims.find((d) => d.key === k)).filter(Boolean);
            return (
              <section key={g.key} className={`rise rise-${gi + 2}`}>
                <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2 px-0.5">
                  <h2 className="flex items-center gap-2 text-body font-bold">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#0D9488]" />
                    {g.title}
                  </h2>
                  <span className={`text-tag ${SUB}`}>{g.desc}</span>
                </div>
                <div className="hc-ov-dims grid auto-rows-fr gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                  {dims.map((d) => (
                    <DimCard key={d!.key} view={view} dimKey={d!.key} compact />
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
