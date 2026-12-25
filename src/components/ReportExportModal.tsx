import { useEffect, useState } from 'react';
import { CheckCircle2, Download, FileText, Share2, X } from 'lucide-react';
import type { TripReportData } from '../engine/tripReportBuilder';
import { rfiExtraRows, rfiStatusLabel, type ReportChartImages } from '../services/reportExport';
import { buildMultiPeriodChart, buildTripOverviewChart } from '../services/reportCharts';
import type { DemoScenario, SignalPoint, ThemeMode, ViewportMode } from '../types/health';

interface ReportExportModalProps {
  open: boolean;
  data: TripReportData;
  scenario: DemoScenario;
  points: SignalPoint[];
  theme: ThemeMode;
  viewport: ViewportMode;
  onClose: () => void;
}

type Status = { kind: 'idle' } | { kind: 'working'; text: string } | { kind: 'done'; text: string };

/**
 * 生成健康报告 → 推送到用户手机。
 *
 * 车机端不落盘、不导出文件：报告在端侧打包后直接推送到用户手机，
 * 用户在车主 App 内查看图片长图或 PDF。因此这里没有「下载到本机」的入口。
 *
 * 版式：整屏铺满屏幕框（1200×600 逻辑分辨率），预览区在框内滚动，
 * 动作区常驻底部，不使用 vh/vw 这类按浏览器视口计算的尺寸。
 */
export function ReportExportModal({
  open,
  data,
  scenario,
  points,
  theme,
  viewport,
  onClose,
}: ReportExportModalProps) {
  const isDark = theme === 'dark';
  const isCar = viewport !== 'mobile_portrait';
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [charts, setCharts] = useState<ReportChartImages | null>(null);

  // 打开时离屏渲染总览趋势图
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setCharts(null);
    setStatus({ kind: 'idle' });
    const timer = window.setTimeout(() => {
      try {
        const next: ReportChartImages = {
          tripOverview: buildTripOverviewChart(scenario, points),
          multiPeriod: buildMultiPeriodChart(scenario),
        };
        if (!cancelled) setCharts(next);
      } catch {
        if (!cancelled) setCharts({});
      }
    }, 60);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, scenario, points]);

  if (!open) return null;

  const surface = isDark
    ? 'border-hc-d-line bg-hc-ink text-slate-100'
    : 'border-hc-line bg-white text-hc-ink dark:text-hc-d-ink shadow-card';
  const subSurface = isDark ? 'bg-slate-900/60' : 'bg-slate-50';
  const muted = 'text-ink-soft dark:text-ink-muted';

  /** 端侧打包后推送到手机（演示）：车机不导出文件，只给出送达反馈 */
  const deliver = (kind: 'image' | 'pdf') => {
    setStatus({
      kind: 'working',
      text:
        kind === 'image'
          ? '正在端侧生成报告长图并推送至手机…'
          : '正在端侧生成 PDF 并推送至车主 App…',
    });
    window.setTimeout(() => {
      setStatus({
        kind: 'done',
        text:
          kind === 'image'
            ? `报告长图已保存到 ${data.user.name} 的手机（演示）· 报告编号 ${data.reportNo}`
            : `PDF 已发送到 ${data.user.name} 的车主 App（演示）· 报告编号 ${data.reportNo}，可在 App 内查看与保存`,
      });
    }, 600);
  };

  return (
    // 屏幕框带 transform，fixed 以屏幕框为包含块：铺满整块车机屏，不随内容区滚动
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-slate-950/60 p-2.5 backdrop-blur-sm sm:p-3">
      <div
        className={`flex h-full w-full flex-col overflow-hidden rounded-card border shadow-2xl ${surface}`}
      >
        {/* 头部 */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-3 dark:border-slate-800">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-hc-brand dark:text-white">
              本地生成健康报告并发送到手机
            </h3>
            <p className={`truncate text-xs ${muted}`}>
              报告编号 {data.reportNo} · {data.user.name} · {data.trip.date} {data.trip.timeRange}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="shrink-0 rounded-btn p-1 text-ink-muted hover:bg-slate-100 hover:text-hc-ink-soft dark:text-hc-d-ink-soft dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 主体：预览（可滚动） + 车机宽屏下的说明侧栏 */}
        <div className={`flex min-h-0 flex-1 gap-3 px-4 py-3 ${isCar ? 'flex-row' : 'flex-col'}`}>
          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto pr-1">
            <div
              className={`mx-auto max-w-[680px] rounded-card border p-3.5 ${
                isDark ? 'border-slate-700 bg-slate-900/40' : 'border-slate-200 bg-hc-canvas'
              }`}
            >
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-hc-brand dark:text-sky-300">
                  车载健康管家 · 行程健康报告
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-tag font-semibold ${
                    data.undecidable
                      ? 'bg-slate-200/70 text-ink-soft dark:bg-slate-700 dark:text-ink-muted'
                      : data.grade === '需就医'
                        ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                        : data.grade === '关注'
                          ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {data.undecidable ? '无法判定' : data.grade}
                </span>
              </div>

              {/* 最开头：各指标趋势总览 */}
              <div className="mb-3">
                <div className="mb-1 text-xs font-bold text-hc-brand dark:text-sky-300">
                  总览趋势（各指标）
                </div>
                {charts?.tripOverview || charts?.multiPeriod ? (
                  <div className="space-y-2">
                    {charts.tripOverview && (
                      <figure className="overflow-hidden rounded-btn border border-slate-200 bg-white p-1.5 dark:border-slate-700">
                        <img
                          src={charts.tripOverview}
                          alt="本次行程多通道趋势"
                          className="block h-auto w-full"
                        />
                        <figcaption className="mt-1 text-xs text-ink-muted">
                          图 1　本次行程多通道趋势（心率 / PRV / 呼吸）
                        </figcaption>
                      </figure>
                    )}
                    {charts.multiPeriod && (
                      <figure className="overflow-hidden rounded-btn border border-slate-200 bg-white p-1.5 dark:border-slate-700">
                        <img
                          src={charts.multiPeriod}
                          alt="近 7 日心率与 PRV 趋势"
                          className="block h-auto w-full"
                        />
                        <figcaption className="mt-1 text-xs text-ink-muted">
                          图 2　近 7 日心率与 PRV 趋势（个人纵向）
                        </figcaption>
                      </figure>
                    )}
                  </div>
                ) : (
                  <div
                    className={`rounded-xl px-3 py-4 text-center text-xs ${subSurface} ${muted}`}
                  >
                    正在渲染趋势总览图…
                  </div>
                )}
              </div>

              <p className="text-sm font-semibold leading-relaxed">{data.headline}</p>

              {/* ⚠️ 第五阶段：`sm:grid-cols-3` 是**媒体查询** ——
                 它评估浏览器窗口宽度（演示 1680px）而不是设备框宽度，
                 弹窗渲染在屏幕框内。改用容器查询。 */}
              <div className="hc-grid-wrap mt-3">
                <div className="hc-grid-auto hc-cols-3 gap-2">
                  {data.keyStats.map((s) => (
                    <div key={s.label} className={`rounded-xl px-3 py-2 ${subSurface}`}>
                      <div className="font-mono text-sm font-bold text-hc-brand dark:text-white">
                        {s.value}
                      </div>
                      <div className="text-xs text-ink-muted">{s.label}</div>
                    </div>
                  ))}
                </div>
              </div>

              {data.directions.length > 0 && (
                <div className="mt-3">
                  <div className="mb-1 text-xs font-bold text-hc-brand dark:text-sky-300">
                    命中方向
                  </div>
                  <ul className={`space-y-0.5 text-xs ${muted}`}>
                    {data.directions.map((d) => (
                      <li key={d}>· {d}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* RFI 11 大健康模块分节 */}
              <div className="mt-3">
                <div className="mb-1 text-xs font-bold text-hc-brand dark:text-sky-300">
                  RFI 11 大健康模块分节
                </div>
                <div className="space-y-1.5">
                  {data.rfiSections.map((s) => (
                    <div
                      key={s.id}
                      className={`rounded-xl border px-2.5 py-2 ${
                        isDark ? 'border-slate-700 bg-slate-900/50' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded bg-hc-brand px-1.5 py-0.5 font-mono text-meta font-semibold text-white">
                          {String(s.index).padStart(2, '0')}
                        </span>
                        <span className="text-xs font-bold">{s.name}</span>
                        <span className="text-xs text-ink-muted">{s.tierLabel}</span>
                        <span
                          className={`ml-auto rounded-full px-2 py-0.5 text-tag font-semibold ${
                            s.status === 'covered'
                              ? 'bg-teal-500/15 text-teal-700 dark:text-teal-300'
                              : s.status === 'na'
                                ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                                : 'bg-slate-200/70 text-ink-soft dark:bg-slate-700 dark:text-ink-muted'
                          }`}
                        >
                          {rfiStatusLabel(s.status)}
                        </span>
                      </div>

                      <p className={`mt-1 text-xs ${muted}`}>{s.statusText}</p>

                      {s.findings.length > 0 && (
                        <dl className="mt-1 space-y-0.5">
                          {s.findings.map((f) => (
                            <div key={f.label} className="flex flex-wrap gap-x-2 text-xs">
                              <dt className="text-ink-muted">{f.label}</dt>
                              <dd className="font-medium">{f.value}</dd>
                            </div>
                          ))}
                        </dl>
                      )}

                      <dl className="mt-1 space-y-0.5">
                        {rfiExtraRows(s).map((f) => (
                          <div key={f.label} className="flex flex-wrap gap-x-2 text-xs">
                            <dt className="text-ink-muted">{f.label}</dt>
                            <dd className={muted}>{f.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-3">
                <div className="mb-1 text-xs font-bold text-hc-brand dark:text-sky-300">
                  需就医三条条件
                </div>
                <div className="space-y-1">
                  {data.conditions.map((c) => (
                    <div
                      key={c.name}
                      className="flex flex-wrap items-baseline justify-between gap-2 text-xs"
                    >
                      <span className={muted}>{c.name}</span>
                      <span
                        className={`font-semibold ${
                          c.state === 'hit'
                            ? 'text-red-600 dark:text-red-400'
                            : c.state === 'na'
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {c.state === 'hit' ? '命中' : c.state === 'na' ? '无法判定' : '未命中'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-3">
                <div className="mb-1 text-xs font-bold text-hc-brand dark:text-sky-300">
                  三层建议
                </div>
                <div className="space-y-1.5">
                  {data.advice.map((a, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs">
                      <span
                        className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold text-white ${
                          a.level === '就医级'
                            ? 'bg-red-600'
                            : a.level === '自测级'
                              ? 'bg-hc-brand'
                              : 'bg-hc-brand'
                        }`}
                      >
                        {a.level}
                      </span>
                      <span className={muted}>
                        {a.text}
                        {a.source && (
                          <em className="block not-italic text-xs text-ink-muted">{a.source}</em>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <p className="mt-3 border-t border-slate-200/70 pt-2 text-xs text-ink-muted dark:border-slate-700">
                {data.disclaimer}
              </p>
            </div>
          </div>

          {/* 车机宽屏：交付方式与报告结构说明 */}
          {isCar && (
            <aside className="flex w-[320px] shrink-0 flex-col gap-2.5 overflow-y-auto">
              <div
                className={`rounded-card border p-3 ${isDark ? 'border-slate-700 bg-slate-900/40' : 'border-slate-200 bg-slate-50'}`}
              >
                <div className="text-xs font-bold text-hc-brand dark:text-sky-300">交付方式</div>
                <ul className={`mt-1.5 space-y-1 text-xs leading-relaxed ${muted}`}>
                  <li>· 图片：报告长图保存到用户手机</li>
                  <li>· PDF：发送到车主 App，可在 App 内查看与保存</li>
                  <li>· 车机端不落盘、不导出文件，逐拍数据不出端</li>
                </ul>
              </div>

              <div
                className={`rounded-card border p-3 ${isDark ? 'border-slate-700 bg-slate-900/40' : 'border-slate-200 bg-slate-50'}`}
              >
                <div className="text-xs font-bold text-hc-brand dark:text-sky-300">报告结构</div>
                <p className={`mt-1.5 text-xs leading-relaxed ${muted}`}>
                  总览趋势图 → RFI 11 大健康模块分节 → 需就医条件 → 三层建议 → 数据与边界。
                </p>
              </div>
            </aside>
          )}
        </div>

        {/* 动作区：常驻底部，不随预览滚动 */}
        <div className="shrink-0 border-t border-slate-200/80 px-5 py-3 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => deliver('image')}
              disabled={status.kind === 'working'}
              className="inline-flex items-center gap-1.5 rounded-btn bg-hc-brand px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-hc-brand-hover disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>保存图片到手机</span>
            </button>

            <button
              type="button"
              onClick={() => deliver('pdf')}
              disabled={status.kind === 'working'}
              className="inline-flex items-center gap-1.5 rounded-btn border border-hc-brand-ink bg-hc-brand/10 px-3.5 py-2 text-xs font-semibold text-hc-brand-ink transition hover:bg-hc-brand/20 disabled:opacity-50"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>发送 PDF 到车主 App</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="ml-auto rounded-btn px-3 py-2 text-xs font-medium text-ink-muted hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              关闭
            </button>
          </div>

          {status.kind !== 'idle' && (
            <div
              className={`mt-2 flex items-start gap-2 rounded-xl px-3 py-2 text-xs ${
                status.kind === 'done'
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-100 text-ink-soft dark:bg-slate-800 dark:text-ink-muted'
              }`}
            >
              {status.kind === 'done' ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              ) : (
                <Share2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              )}
              <span>{status.text}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
