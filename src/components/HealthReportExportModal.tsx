import { useEffect, useState, type ReactNode } from 'react';
import { CheckCircle2, Download, FileText, Share2, X } from 'lucide-react';
import type { ThemeMode, ViewportMode } from '../types/health';

interface HealthReportExportModalProps {
  open: boolean;
  /** 报告标题，如「受试者 B · 健康报告」 */
  title: string;
  /** 副标题，如周期与数据源 */
  subtitle: string;
  reportNo: string;
  /** 报告正文预览 */
  children: ReactNode;
  theme: ThemeMode;
  viewport: ViewportMode;
  onClose: () => void;
  /** 内部评审用：本机导出一份自包含 HTML（不提供时按钮不显示）。
      返回值可以是完成提示文案（受试者导出走异步生成，会带回实际结果）。 */
  onLocalExport?: () => void | string | Promise<void | string>;
}

type Status = { kind: 'idle' } | { kind: 'working'; text: string } | { kind: 'done'; text: string };

/**
 * 生成健康报告文件 → 推送到用户手机。
 *
 * 正式交付通道只有两条：报告长图保存到手机、PDF 发送到车主 App；
 * 车机端不落盘、不提供本机下载入口。
 * 另附一条明确标注「内部评审用」的本机导出，方便评审时直接在电脑上看图。
 */
export function HealthReportExportModal({
  open,
  title,
  subtitle,
  reportNo,
  children,
  theme,
  viewport,
  onClose,
  onLocalExport,
}: HealthReportExportModalProps) {
  const isDark = theme === 'dark';
  const isCar = viewport !== 'mobile_portrait';
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  useEffect(() => {
    if (open) setStatus({ kind: 'idle' });
  }, [open, title, reportNo]);

  if (!open) return null;

  const surface = isDark
    ? 'border-hc-d-line bg-hc-ink text-slate-100'
    : 'border-hc-line bg-white text-hc-ink dark:text-hc-d-ink shadow-card';
  const muted = 'text-ink-soft dark:text-ink-muted';

  const deliver = async (kind: 'image' | 'pdf' | 'local') => {
    if (kind === 'local') {
      setStatus({ kind: 'working', text: '正在生成本机报告文件…' });
      try {
        const msg = await onLocalExport?.();
        setStatus({
          kind: 'done',
          text:
            typeof msg === 'string' && msg
              ? msg
              : `已在本机下载报告文件（内部评审用）· 报告编号 ${reportNo}，双击可在浏览器打开，也可打印为 PDF`,
        });
      } catch {
        setStatus({ kind: 'done', text: '报告文件生成失败，请稍后重试' });
      }
      return;
    }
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
            ? `报告长图已保存到手机（演示）· 报告编号 ${reportNo}`
            : `PDF 已发送到车主 App（演示）· 报告编号 ${reportNo}，可在 App 内查看与保存`,
      });
    }, 600);
  };

  return (
    // 屏幕框带 transform，fixed 以屏幕框为包含块：铺满整块车机屏，不随内容区滚动
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-slate-950/60 p-2.5 backdrop-blur-sm sm:p-3">
      <div
        className={`flex h-full w-full flex-col overflow-hidden rounded-card border shadow-2xl ${surface}`}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200/80 px-5 py-3 dark:border-slate-800">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-hc-brand dark:text-white">{title}</h3>
            <p className={`truncate text-xs ${muted}`}>
              报告编号 {reportNo} · {subtitle}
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

        <div className={`flex min-h-0 flex-1 gap-3 px-4 py-3 ${isCar ? 'flex-row' : 'flex-col'}`}>
          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto pr-1">
            <div
              className={`mx-auto max-w-[920px] rounded-card border p-3.5 ${
                isDark ? 'border-slate-700 bg-slate-900/40' : 'border-slate-200 bg-hc-canvas'
              }`}
            >
              {children}
            </div>
          </div>

          {isCar && (
            <aside className="flex w-[300px] shrink-0 flex-col gap-2.5 overflow-y-auto">
              <div
                className={`rounded-card border p-3 ${
                  isDark ? 'border-slate-700 bg-slate-900/40' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="text-xs font-bold text-hc-brand dark:text-sky-300">交付方式</div>
                <ul className={`mt-1.5 space-y-1 text-xs leading-relaxed ${muted}`}>
                  <li>· 图片：报告长图保存到手机</li>
                  <li>· PDF：发送到车主 App，可在 App 内查看与保存</li>
                  <li>· 车机端不落盘、不提供本机下载</li>
                  <li>· 内部评审：本机导出一份自包含 HTML，可直接打开或打印为 PDF</li>
                </ul>
              </div>
              <div
                className={`rounded-card border p-3 ${
                  isDark ? 'border-slate-700 bg-slate-900/40' : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="text-xs font-bold text-hc-brand dark:text-sky-300">报告口径</div>
                <p className={`mt-1.5 text-meta leading-relaxed ${muted}`}>
                  数据源覆盖 → 时序模型逐类出趋势与异常 →
                  健康大模型汇总成结论与建议。仅作健康趋势参考，不构成临床诊断。
                </p>
              </div>
            </aside>
          )}
        </div>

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

            {onLocalExport && (
              <button
                type="button"
                onClick={() => deliver('local')}
                disabled={status.kind === 'working'}
                className="inline-flex items-center gap-1.5 rounded-btn border border-slate-300 px-3.5 py-2 text-xs font-semibold text-hc-ink-soft dark:text-hc-d-ink-soft transition hover:bg-slate-100 disabled:opacity-50 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                <span>下载到本机（内部评审用）</span>
              </button>
            )}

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
