/**
 * 受试者的「健康总览」与「健康报告」两页 —— 用「周期健康评分」站点那套页面。
 *
 * 为什么不是 demo 原有的 SubjectOverviewPage / HealthReportPage：
 * 站点那套页面已经把「模型分析 + 可视化」长在一起 —— 首屏主卡给出状态总结与总分环，
 * 维度卡带逐日趋势小图，报告页分四层（概览 / 指标详情 / 洞察与建议 / 趋势），
 * 每一层都有图表。两套结论并排会出现口径混乱（规则总分 vs 模型总分），
 * 所以受试者视角直接换成站点那套，demo 的车机外壳与顶栏保留。
 *
 * 统计窗口（整周期 / 近 14 天 / 近 7 天）由外层 App 持有：
 * 总览页切窗口 → 报告页跟着切；报告页切窗口 → 总览页也一致。
 */
import { useCallback, useMemo, useState } from 'react';
import { Overview } from '../health/components/Overview';
import { ReportView } from '../health/components/ReportView';
import { Assistant } from '../health/components/Assistant';
import { SettingsModal } from '../health/components/SettingsModal';
import { withVerdict } from '../health/effectiveScore';
import { PRESETS, viewOf } from '../health/model';
import { resolveVerdict } from '../health/verdictLogic';
import { WINDOWS, type WindowKey } from '../health/window';
import { isSpeechSupported, speak, stopSpeaking } from '../services/speech';

/** 统计窗口切换：整周期 / 近 14 天 / 近 7 天。样式跟站点一致（青绿主色）。 */
export function WindowTabs({
  value,
  onChange,
}: {
  value: WindowKey;
  onChange: (key: WindowKey) => void;
}) {
  return (
    <div
      /* 白色底座：稍微留足内边距并压一层半透明白 + 轻投影，
         贴在首屏主卡的渐变上才不突兀（原来是一条贴边的细白条）。 */
      className="flex shrink-0 items-center gap-1 rounded-pill border border-[#D3E0EB] bg-white/85 p-1 shadow-sm backdrop-blur"
      role="tablist"
      aria-label="统计窗口"
    >
      {WINDOWS.map((w) => (
        <button
          key={w.key}
          type="button"
          role="tab"
          aria-selected={value === w.key}
          onClick={() => onChange(w.key)}
          className={`h-8 rounded-pill px-3 text-tag font-semibold transition ${
            value === w.key ? 'bg-[#0D9488] text-white' : 'text-ink-soft hover:text-[#0F766E]'
          }`}
        >
          {w.label}
        </button>
      ))}
    </div>
  );
}

interface CommonProps {
  /** 受试者代号（A–G） */
  code: string;
  /** 当前统计窗口 */
  windowKey: WindowKey;
  onWindowChange: (key: WindowKey) => void;
  onToast: (msg: string) => void;
}

/**
 * 健康总览：站点那套首屏主卡 + 需要关注 + 三段式维度卡。
 */
export function SubjectHealthOverview({
  code,
  windowKey,
  onWindowChange,
  onToast,
  onOpenReport,
}: CommonProps & {
  /** 点「查看周期健康报告」：带锚点（点某个维度时直接跳到该维度详情） */
  onOpenReport: (anchor?: string) => void;
}) {
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  // 页面采用的分析：本机生成的优先，其次是随站点固化的那 21 份
  const verdict = useMemo(() => resolveVerdict(code, windowKey), [code, windowKey]);
  const view = useMemo(() => withVerdict(viewOf(code, windowKey), verdict), [code, windowKey, verdict]);

  const onSpeak = useCallback(
    (id: string, text: string) => {
      if (speakingId === id) {
        stopSpeaking();
        setSpeakingId(null);
        return;
      }
      if (!isSpeechSupported()) {
        onToast('当前浏览器不支持语音播报');
        return;
      }
      const ok = speak(text, {
        onStart: () => setSpeakingId(id),
        onEnd: () => setSpeakingId(null),
      });
      if (!ok) onToast('没有可播报的内容');
    },
    [speakingId, onToast],
  );

  return (
    <div className="hc-site">
      <Overview
        view={view}
        windowKey={windowKey}
        speakingId={speakingId}
        onSpeak={onSpeak}
        onOpenReport={(anchor) => onOpenReport(anchor)}
        verdict={verdict}
        onToast={onToast}
        headerExtra={<WindowTabs value={windowKey} onChange={onWindowChange} />}
      />
    </div>
  );
}

/**
 * 健康报告：站点那套四层报告（概览 / 指标详情 / 洞察与建议 / 趋势）。
 */
export function SubjectHealthReport({
  code,
  windowKey,
  onWindowChange,
  onToast,
  onBack,
  onOpenAssistant,
  anchor,
  onChangeSubject,
}: CommonProps & {
  onBack: () => void;
  /** 打开「健康问答」 */
  onOpenAssistant: () => void;
  /** 总览页点某个维度带过来的锚点 */
  anchor?: string | null;
  /** 换受试者（报告页的「数据源」层用） */
  onChangeSubject?: (code: string) => void;
}) {
  const verdict = useMemo(() => resolveVerdict(code, windowKey), [code, windowKey]);
  const view = useMemo(() => withVerdict(viewOf(code, windowKey), verdict), [code, windowKey, verdict]);

  return (
    <div className="hc-site">
      <ReportView
        view={view}
        windowKey={windowKey}
        anchor={anchor ?? null}
        onBack={onBack}
        onOpenAssistant={onOpenAssistant}
        presets={PRESETS}
        configVersion={0}
        onToast={onToast}
        verdict={verdict}
        onVerdictChanged={() => onToast('分析已更新')}
        headerExtra={<WindowTabs value={windowKey} onChange={onWindowChange} />}
        onChangeSubject={onChangeSubject}
      />
    </div>
  );
}

/**
 * 健康问答：站点那套健康助手。
 *
 * 为什么不是 demo 原有的 VoiceChatPage：
 * 那个组件绑定的是**车端演示剧本**（合成行程数据、S1–S4 剧本），
 * 回答里会出现「22 分钟行程均值心率 65.2 bpm」这类与当前受试者无关的数字；
 * 受试者视角的问答必须按**这位受试者当前统计窗口的真实分析**回答，
 * 否则页面显示 89 分、助手却在讲别的剧本。
 *
 * 站点助手自带：输入门控（临床确诊/用药类问题拦下）、输出审计、
 * 依据标注、报告原文兜底、语音输入与播报、模型设置。
 */
export function SubjectAssistant({
  code,
  windowKey,
  onToast,
  pendingQuestion,
  onPendingHandled,
}: {
  code: string;
  windowKey: WindowKey;
  onToast: (msg: string) => void;
  /** 外侧「问答案例」选中的一句 */
  pendingQuestion?: string | null;
  onPendingHandled?: () => void;
}) {
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [configVersion, setConfigVersion] = useState(0);

  const verdict = useMemo(() => resolveVerdict(code, windowKey), [code, windowKey]);
  const view = useMemo(() => withVerdict(viewOf(code, windowKey), verdict), [code, windowKey, verdict]);

  const onSpeak = useCallback(
    (id: string, text: string) => {
      if (speakingId === id) {
        stopSpeaking();
        setSpeakingId(null);
        return;
      }
      if (!isSpeechSupported()) {
        onToast('当前浏览器不支持语音播报');
        return;
      }
      const ok = speak(text, {
        onStart: () => setSpeakingId(id),
        onEnd: () => setSpeakingId(null),
      });
      if (!ok) onToast('没有可播报的内容');
    },
    [speakingId, onToast],
  );

  return (
    <div className="hc-site flex h-full min-h-0 flex-col">
      <Assistant
        view={view}
        verdict={verdict}
        windowKey={windowKey}
        open
        inline
        presets={PRESETS}
        speakingId={speakingId}
        onSpeak={onSpeak}
        onClose={() => {}}
        onOpenSettings={() => setSettingsOpen(true)}
        onToast={onToast}
        configVersion={configVersion}
        pendingQuestion={pendingQuestion}
        onPendingHandled={onPendingHandled}
      />
      <SettingsModal
        open={settingsOpen}
        presets={PRESETS}
        onClose={() => setSettingsOpen(false)}
        onSaved={() => {
          setConfigVersion((v) => v + 1);
          setSettingsOpen(false);
          onToast('模型设置已保存');
        }}
        onToast={onToast}
      />
    </div>
  );
}
