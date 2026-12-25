/**
 * 页面内的健康报告：三层信息架构（概览 → 指标详情 → 需要关注 → 趋势），一次只看一层，
 * 顶部固定操作条里可以直接切层、返回总览、下载与打开助手。
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowLeft, Bot, ChevronLeft, ChevronRight, Download, Printer } from 'lucide-react';
import { GRADE_META, SUB } from '../meta';
import { reportFileName, reportHref, type PersonView } from '../model';
import {
  AdviceSection,
  AiSummarySection,
  BoundarySection,
  CriteriaSection,
  DimDetail,
  ExtraSection,
  InsightSection,
  OverviewSection,
  TrendSection,
} from './report/Sections';
import { NormCompareSection } from './report/NormCompareSection';
import { VerdictPanel } from './VerdictPanel';
import { SourceScope } from './SourceScope';
import type { ChatPreset } from '../chatTypes';
import { downloadReport } from '../reportDownload';
import { printHealthReport } from '../printReport';
import type { StoredVerdict } from '../verdictLogic';
import { windowDef, type WindowKey } from '../window';

const LAYERS = [
  { key: 'overview', label: '概览', desc: '状态总结与各维度得分' },
  { key: 'detail', label: '指标详情', desc: '每个维度下每一项指标' },
  { key: 'insight', label: '洞察与建议', desc: '健康洞察、健康建议与报告说明' },
  { key: 'trend', label: '趋势', desc: '逐日趋势、数据完整度与其他数据' },
  // 附加层：主应用（车机 demo）独有的多源数据说明 —— 站点独立运行时不会出现
  { key: 'sources', label: '数据源', desc: '数据源覆盖范围与未采用的文件' },
] as const;

type LayerKey = (typeof LAYERS)[number]['key'];

/** 找真正在滚的那一层容器（嵌进主应用时是 .hc-page，不是 window）。 */
function findScrollParent(el: HTMLElement | null): HTMLElement | null {
  let node = el?.parentElement ?? null;
  while (node) {
    const style = getComputedStyle(node);
    if (/(auto|scroll|overlay)/.test(style.overflowY)) return node;
    node = node.parentElement;
  }
  return null;
}

/** 总览页带过来的锚点 → 落到哪一层、滚到哪个元素。 */
function layerOf(anchor?: string | null): { layer: LayerKey; id: string | null } {
  if (!anchor) return { layer: 'overview', id: null };
  if (anchor.startsWith('dim-') || anchor.startsWith('ind-')) return { layer: 'detail', id: anchor };
  if (anchor === 'sec-insight' || anchor === 'sec-advice' || anchor === 'sec-boundary' || anchor === 'sec-criteria') {
    return { layer: 'insight', id: anchor };
  }
  if (anchor === 'sec-trends' || anchor === 'sec-extras') return { layer: 'trend', id: anchor };
  // 「我」页「数据来源与授权」跳来的落点：demo 独有的数据源层
  if (anchor === 'sec-sources' || anchor === 'sec-cross-source') return { layer: 'sources', id: anchor };
  return { layer: 'overview', id: anchor };
}

export function ReportView({
  view,
  windowKey,
  anchor,
  onBack,
  onOpenAssistant,
  presets,
  configVersion,
  onToast,
  verdict,
  onVerdictChanged,
  headerExtra,
  onChangeSubject,
}: {
  view: PersonView;
  /** 当前看的是哪个周期窗口：模型分析按窗口生成，下载版也按这个窗口渲染 */
  windowKey: WindowKey;
  anchor?: string | null;
  onBack: () => void;
  onOpenAssistant: () => void;
  presets: ChatPreset[];
  /** 配置变化后递增，用于刷新模型分析面板 */
  configVersion: number;
  onToast: (msg: string) => void;
  /** 页面采用的分析（本机生成的优先，其次是站点内置的；有就融进结论与维度卡，下载时也会写进文件） */
  verdict: StoredVerdict | null;
  onVerdictChanged: () => void;
  /** 嵌进主应用时由外层注入的控件（统计窗口切换）；站点独立运行时不用传 */
  headerExtra?: React.ReactNode;
  /** 换受试者：报告页内的「数据源」层用它就地切换 7 位受试者 */
  onChangeSubject?: (code: string) => void;
}) {
  const { person } = view;
  const win = windowDef(windowKey);
  const grade = GRADE_META[person.grade];
  const barRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [layer, setLayer] = useState<LayerKey>(() => layerOf(anchor).layer);
  const [pendingId, setPendingId] = useState<string | null>(() => layerOf(anchor).id);

  // 把操作条实测高度写进 --report-bar-h：锚点偏移据此下移
  useLayoutEffect(() => {
    const el = barRef.current;
    const root = document.documentElement;
    if (!el) return;
    const apply = () => root.style.setProperty('--report-bar-h', `${el.offsetHeight}px`);
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.setProperty('--report-bar-h', '0px');
    };
  }, []);

  // 总览点「查看该维度」等带锚点进来：切到对应层
  useEffect(() => {
    const t = layerOf(anchor);
    setLayer(t.layer);
    setPendingId(t.id);
  }, [anchor, person.code]);

  // 换层、换人或换窗口：先回到报告顶部
  // （滚的是真正在滚的容器 —— 嵌进主应用后是 .hc-page，window.scrollTo 管不到）
  useEffect(() => {
    const scroller = findScrollParent(rootRef.current);
    if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' });
    else window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [layer, person.code, windowKey]);

  // 再滚到具体目标（若这一层里有）
  useEffect(() => {
    if (!pendingId) return;
    const el = document.getElementById(pendingId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setPendingId(null);
  }, [pendingId, layer, person.code, windowKey]);

  const index = LAYERS.findIndex((l) => l.key === layer);
  const current = LAYERS[index];
  const prev = index > 0 ? LAYERS[index - 1] : null;
  const next = index < LAYERS.length - 1 ? LAYERS[index + 1] : null;

  const goLayer = (key: LayerKey, id: string | null = null) => {
    setLayer(key);
    setPendingId(id);
  };

  return (
    <div ref={rootRef} className="mx-auto max-w-[1360px] px-4 pb-16 pt-4">
      {/* 顶部固定操作条：返回总览与切层始终可见 */}
      <div
        ref={barRef}
        className="no-print glass-bar sticky sticky-under-header z-20 -mx-4 mb-3 px-4 py-2"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button type="button" onClick={onBack} className="capsule-primary h-9 px-3 text-tag">
            <ArrowLeft className="h-4 w-4" />
            返回总览
          </button>

          {/* 嵌进主应用时由外层注入的控件（统计窗口切换） */}
          {headerExtra}

          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="报告分层">
            {LAYERS.map((l, i) => (
              <button
                key={l.key}
                type="button"
                role="tab"
                aria-selected={layer === l.key}
                onClick={() => goLayer(l.key)}
                className={`flex h-9 items-center gap-1.5 rounded-pill border px-3 text-tag font-semibold transition ${
                  layer === l.key
                    ? 'border-[#0D9488] bg-[#0D9488] text-white'
                    : 'border-[#D3E0EB] bg-white text-ink-soft hover:border-[#0D9488]'
                }`}
              >
                <span className="font-mono text-[11px] opacity-75">{i + 1}</span>
                {l.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <a
              href={reportHref(view)}
              download={reportFileName(view, windowKey)}
              onClick={(e) => {
                e.preventDefault();
                void downloadReport(view, verdict, windowKey).then((r) =>
                  onToast(
                    r === 'merged'
                      ? `已下载${win.label}的报告`
                      : r === 'plain'
                        ? '已下载规则版报告'
                        : '没能生成这份报告，请稍后重试',
                  ),
                );
              }}
              className="capsule-secondary h-9 px-3 text-tag"
              title={
                windowKey === 'whole' && !verdict
                  ? '还没有生成分析，下载的是规则版报告'
                  : `下载${win.label}的报告`
              }
            >
              <Download className="h-4 w-4" />
              下载报告
            </a>
            <button
              type="button"
              onClick={() => {
                // 打印的是「报告本身」：单独渲染一份报告文档再打印，
                // 不打当前页（车机外壳、导航、深色卡片都会进纸面）。
                void printHealthReport(view, verdict, windowKey, {
                  onReady: () => onToast('正在打开打印框，可另存为 PDF'),
                }).then((r) =>
                  onToast(r === 'printed' ? '已调起打印，可另存为 PDF' : '没能准备这份报告，请稍后重试'),
                );
              }}
              className="icon-btn h-9 w-9 border border-[#D3E0EB] bg-white"
              aria-label="打印"
              title="打印 / 另存为 PDF"
            >
              <Printer className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onOpenAssistant}
              className="icon-btn h-9 w-9 border border-[#D3E0EB] bg-white"
              aria-label="打开健康助手"
              title="健康助手"
            >
              <Bot className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* 报告头 */}
      <header className="card p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-pill bg-[#0D9488] px-2.5 py-1 text-tag font-semibold text-white">
            {person.label}
          </span>
          <span className={`rounded-pill border px-2 py-0.5 text-tag font-semibold ${grade.chip}`}>
            {grade.label}
          </span>
          {windowKey !== 'whole' && (
            <span className="rounded-pill border border-[#0D9488]/30 bg-[#0D9488]/5 px-2 py-0.5 text-tag font-semibold text-[#0F766E]">
              统计窗口：{win.label}
            </span>
          )}
          <span className={`text-tag ${SUB}`}>{person.formatLabel}</span>
          <span className={`text-tag ${SUB}`}>
            {windowKey === 'whole' ? '周期' : '窗口'} {person.period.start} ~ {person.period.end} ·{' '}
            {person.period.days} 天 · 有效 {person.period.validDays} 天
          </span>
        </div>
        <div className="mt-2 flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="text-[20px] font-bold leading-snug">周期健康报告 · {current.label}</h1>
          <span className={`text-tag ${SUB}`}>{current.desc}</span>
        </div>
      </header>

      {/* 当前层 */}
      <div className="mt-4 space-y-4">
        {layer === 'overview' && (
          <>
            <AiSummarySection view={view} verdict={verdict} />
            <OverviewSection
              view={view}
              verdict={verdict}
              onOpenDim={(key) => goLayer('detail', `dim-${key}`)}
            />
            <VerdictPanel
              view={view}
              windowKey={windowKey}
              presets={presets}
              configVersion={configVersion}
              onToast={onToast}
              onChanged={onVerdictChanged}
            />
          </>
        )}

        {layer === 'detail' && <DimDetail view={view} />}

        {layer === 'insight' && (
          <>
            <InsightSection view={view} verdict={verdict} />
            <AdviceSection view={view} verdict={verdict} />
            <NormCompareSection view={view} windowKey={windowKey} />
            <BoundarySection view={view} />
            <details className="card p-4 sm:p-5">
              <summary className="cursor-pointer text-title font-bold">口径与数据质量</summary>
              <p className={`mt-1 text-tag ${SUB}`}>评分口径、数据来源、无数据的维度与未采用的文件，默认收起。</p>
              <div className="mt-3">
                <CriteriaSection view={view} />
              </div>
            </details>
          </>
        )}

        {layer === 'trend' && (
          <>
            <TrendSection view={view} />
            <ExtraSection view={view} />
          </>
        )}

        {layer === 'sources' && (
          <SourceScope code={person.code} windowKey={windowKey} onChangeSubject={onChangeSubject} />
        )}
      </div>

      {/* 上一层 / 下一层 */}
      <div className="no-print mt-6 flex flex-wrap items-center justify-between gap-2">
        {prev ? (
          <button
            type="button"
            onClick={() => goLayer(prev.key)}
            className="capsule-secondary h-10 px-4 text-tag"
          >
            <ChevronLeft className="h-4 w-4" />
            上一层：{prev.label}
          </button>
        ) : (
          <span />
        )}
        {next ? (
          <button
            type="button"
            onClick={() => goLayer(next.key)}
            className="capsule-primary h-10 px-4 text-tag"
          >
            下一层：{next.label}
            <ChevronRight className="h-4 w-4" />
          </button>
        ) : (
          <button type="button" onClick={onBack} className="capsule-secondary h-10 px-4 text-tag">
            <ArrowLeft className="h-4 w-4" />
            回到总览
          </button>
        )}
      </div>
    </div>
  );
}
