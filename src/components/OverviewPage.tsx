import {
  Activity,
  AlertTriangle,
  Brain,
  CheckCircle2,
  ChevronRight,
  Clock,
  CloudSun,
  Droplets,
  HeartPulse,
  Lock,
  MoonStar,
  PauseCircle,
  ShieldAlert,
  Stethoscope,
  Volume2,
  VolumeX,
  Watch,
  Wind,
  type LucideIcon,
} from 'lucide-react';
import { CoachAttentionList } from './CoachAttentionList';
import { DrivingMinimalView } from './DrivingMinimalView';
import { MetricOverviewCard } from './MetricOverviewCard';
import { PreTripView } from './PreTripView';
import type { CoachActionSpec, CoachVerdict, VerdictLevel } from '../engine/coachVerdict';
import { COACH_ACTIONS } from '../engine/coachVerdict';
import type {
  DemoScenario,
  DrivingMode,
  DualTrackScoreBreakdown,
  FaceProfileMode,
  HealthModuleCard,
  NavTab,
  SignalPoint,
  SignalQualityReport,
  ThemeMode,
  TripStage,
  ViewportMode,
} from '../types/health';

interface OverviewPageProps {
  scenario: DemoScenario;
  score: DualTrackScoreBreakdown;
  modules: HealthModuleCard[];
  watchConnected: boolean;
  drivingMode: DrivingMode;
  faceProfile: FaceProfileMode;
  cabinTempC: number;
  viewport: ViewportMode;
  theme: ThemeMode;
  profileSwitchToast: string | null;
  onNavigate: (tab: NavTab) => void;
  // 教练范式新增
  stage: TripStage;
  drivingLocked: boolean;
  verdict: CoachVerdict;
  executedActions: string[];
  onExecuteAction: (action: CoachActionSpec) => void;
  speechSupported: boolean;
  speaking: boolean;
  autoSpoken: boolean;
  onSpeak: () => void;
  onStopSpeak: () => void;
  // 健康概览指标卡所需
  signalReport: SignalQualityReport;
  points: SignalPoint[];
  watchAvailable?: boolean;
  onToggleWatch?: () => void;
}

const MODULE_ICONS: Record<HealthModuleCard['id'], typeof HeartPulse> = {
  cardio: HeartPulse,
  fatigue: Activity,
  autonomic: Brain,
  respiration: Wind,
  sleep: MoonStar,
  chronic_special: Stethoscope,
};

/** 状态三重编码：颜色 + 图标 + 文字，最小 13px */
const STATUS_META: Record<
  HealthModuleCard['status'],
  { label: string; icon: typeof CheckCircle2; cls: string }
> = {
  optimal: {
    label: '向好',
    icon: CheckCircle2,
    cls: 'bg-emerald-500/15 text-emerald-800 dark:text-emerald-300',
  },
  normal: {
    label: '平稳',
    icon: CheckCircle2,
    cls: 'bg-hc-brand/15 text-hc-brand-ink',
  },
  attention: {
    label: '建议关注',
    icon: AlertTriangle,
    cls: 'bg-amber-500/15 text-amber-800 dark:text-amber-200',
  },
  building: {
    label: '建档 / 降级',
    icon: Clock,
    cls: 'bg-sky-500/15 text-sky-800 dark:text-sky-200',
  },
};

const LEVEL_META: Record<VerdictLevel, { label: string; chip: string }> = {
  good: { label: '平稳', chip: 'border-emerald-200 bg-emerald-50 text-emerald-700' },
  watch: { label: '建议关注', chip: 'border-amber-200 bg-amber-50 text-amber-700' },
  risk: { label: '高风险透传', chip: 'border-red-200 bg-red-50 text-red-700' },
  building: { label: '建档中', chip: 'border-sky-200 bg-sky-50 text-sky-700' },
};

/** 数值开头的指标：数字用大字号突出，后面的单位与说明降到结论字号；纯文字结论一律结论字号 */
const splitMetric = (s: string): { head: string; tail: string } | null => {
  const m = s.match(/^\s*([-+]?\d+(?:\.\d+)?)\s*(.*)$/);
  return m ? { head: m[1], tail: m[2] } : null;
};

const greetingOf = (): string => {
  const h = new Date().getHours();
  if (h < 6) return '凌晨好';
  if (h < 11) return '早上好';
  if (h < 14) return '中午好';
  if (h < 18) return '下午好';
  return '晚上好';
};

/** 取有效段（剔除冷启动区）内的非空序列 */
const pickSeries = (points: SignalPoint[], key: 'hr' | 'rr' | 'rmssd'): number[] =>
  points.filter((p) => !p.isColdStart && p[key] != null).map((p) => p[key] as number);

/** 等分桶取均值，把秒级序列压到迷你趋势可读的点数 */
const bucketSeries = (values: number[], size = 30): number[] => {
  if (values.length <= size) return values;
  const step = values.length / size;
  const out: number[] = [];
  for (let i = 0; i < size; i += 1) {
    const seg = values.slice(Math.floor(i * step), Math.floor((i + 1) * step));
    if (seg.length > 0) out.push(seg.reduce((s, v) => s + v, 0) / seg.length);
  }
  return out;
};

interface OverviewCard {
  key: string;
  icon: LucideIcon;
  color: string;
  label: string;
  value: string;
  unit?: string;
  series?: number[];
  note?: string;
  footer: string;
  nav: NavTab;
}

export function OverviewPage({
  scenario,
  score,
  modules,
  watchConnected,
  drivingMode,
  faceProfile,
  cabinTempC,
  viewport,
  theme,
  profileSwitchToast,
  onNavigate,
  stage,
  drivingLocked,
  verdict,
  executedActions,
  onExecuteAction,
  speechSupported,
  speaking,
  autoSpoken,
  onSpeak,
  onStopSpeak,
  signalReport,
  points,
  watchAvailable = true,
  onToggleWatch,
}: OverviewPageProps) {
  const isDark = theme === 'dark';
  const isMobile = viewport === 'mobile_portrait';
  const isFamilyMode = faceProfile === 'family_member';

  const cardSurface = isDark
    ? 'border-hc-d-line bg-hc-d-card text-slate-100'
    : 'border-hc-line bg-white text-hc-ink dark:text-hc-d-ink shadow-card';
  // L2 次要正文（比 muted 深一档）；真正的元数据另用 text-ink-muted
  const subText = 'text-ink-soft dark:text-hc-d-ink-soft';
  const bandColor = isDark ? '#38BDF8' : '#208EB6';

  // 上车前：不主动打扰，只给一条环境贴士
  if (stage === 'pre_trip') {
    return <PreTripView scenario={scenario} theme={theme} cabinTempC={cabinTempC} />;
  }

  // 行驶中（车机）：零 UI，只保留状态条与语音
  if (drivingLocked) {
    return <DrivingMinimalView verdict={verdict} theme={theme} autoSpoken={autoSpoken} />;
  }

  const primaryDone = executedActions.includes(verdict.primaryAction.id);

  // 健康概览：本次行程 3 项 + 穿戴最多 3 项；无数据的项如实显示「暂无」，不填推算值
  const cards: OverviewCard[] = (() => {
    const list: OverviewCard[] = [];

    const hrMean = signalReport.meanHrValid;
    list.push({
      key: 'hr',
      icon: HeartPulse,
      color: '#E11D48',
      label: '脉率',
      value: hrMean != null ? hrMean.toFixed(0) : '暂无',
      unit: hrMean != null ? 'bpm' : undefined,
      series: bucketSeries(pickSeries(points, 'hr')),
      note: '本次行程无有效心率段',
      footer: `车端 OMS · 有效 ${signalReport.hrCoveragePct.toFixed(0)}%`,
      nav: 'trip_report',
    });

    // 呼吸频率只认独立呼吸通道，绝不由 PRV / HRV 反推
    const rrMean = signalReport.meanRrValid;
    const rrOk = signalReport.hasRespiratoryChannel && rrMean != null;
    const rrValue = rrOk && rrMean != null ? rrMean.toFixed(1) : '暂无';
    list.push({
      key: 'rr',
      icon: Wind,
      color: '#14B8A6',
      label: '呼吸频率',
      value: rrValue,
      unit: rrOk ? '次/分' : undefined,
      series: rrOk ? bucketSeries(pickSeries(points, 'rr')) : undefined,
      note: rrOk ? undefined : '本次行程无独立呼吸通道，不由 PRV 反推',
      footer: rrOk
        ? `车端呼吸通道 · 有效 ${signalReport.rrCoveragePct.toFixed(0)}%`
        : '可在「趋势与多源」查看信号质控',
      nav: 'trip_report',
    });

    const prvMean = signalReport.meanRmssdValid;
    list.push({
      key: 'prv',
      icon: Activity,
      color: '#8B5CF6',
      label: 'PRV（RMSSD）',
      value: prvMean != null ? prvMean.toFixed(0) : '暂无',
      unit: prvMean != null ? 'ms' : undefined,
      series: bucketSeries(pickSeries(points, 'rmssd')),
      note: '本次行程无有效 PRV 段',
      footer: `车端 OMS · 有效 ${signalReport.rmssdCoveragePct.toFixed(0)}%`,
      nav: 'trip_report',
    });

    const wd = watchConnected ? scenario.user.watchData : undefined;
    if (wd) {
      list.push({
        key: 'spo2',
        icon: Droplets,
        color: '#208EB6',
        label: '平均血氧',
        value: wd.avgSpo2Pct.toFixed(1),
        unit: '%',
        note: `夜间最低 ${wd.minSpo2Pct}%`,
        footer: `穿戴 ${wd.syncWindowDays} 天均值`,
        nav: 'trends_sources',
      });
      list.push({
        key: 'sleep',
        icon: MoonStar,
        color: '#7B6FE8',
        label: '夜间睡眠',
        value: wd.avgSleepHours.toFixed(1),
        unit: '小时',
        note: `深睡占比 ${wd.deepSleepPct}%`,
        footer: `穿戴 ${wd.syncWindowDays} 天均值`,
        nav: 'trends_sources',
      });
      if (wd.homeBpSystolic != null && wd.homeBpDiastolic != null) {
        list.push({
          key: 'bp',
          icon: Stethoscope,
          color: '#F59E0B',
          label: '家庭血压',
          value: String(wd.homeBpSystolic),
          unit: 'mmHg',
          note: `舒张压 ${wd.homeBpDiastolic} · 晨起袖带均值`,
          footer: '穿戴同步 · 家庭袖带',
          nav: 'trends_sources',
        });
      }
    } else {
      list.push({
        key: 'spo2',
        icon: Droplets,
        color: '#208EB6',
        label: '平均血氧',
        value: '暂无',
        note: '未接入穿戴设备',
        footer: '可在「趋势与多源」接入',
        nav: 'trends_sources',
      });
      list.push({
        key: 'sleep',
        icon: MoonStar,
        color: '#7B6FE8',
        label: '夜间睡眠',
        value: '暂无',
        note: '未接入穿戴设备',
        footer: '可在「趋势与多源」接入',
        nav: 'trends_sources',
      });
    }

    return list;
  })();

  const level = LEVEL_META[verdict.level];

  return (
    <div className="space-y-3.5">
      {/* 顶部状态条：行车工况 + 覆盖度，压缩成一行胶囊 */}
      <div className="flex flex-wrap items-center gap-2 text-tag">
        {drivingMode === 'normal_cruise' && (
          <span className="inline-flex items-center gap-2 rounded-pill bg-hc-brand/12 px-2.5 py-1 font-semibold text-hc-brand-ink">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-hc-brand opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-hc-brand" />
            </span>
            OMS 静默守护中 · 行车不打扰
          </span>
        )}
        {drivingMode === 'high_load' && (
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-amber-500/15 px-2.5 py-1 font-semibold text-amber-800 dark:text-amber-200">
            <PauseCircle className="h-3.5 w-3.5" />
            高负荷驾驶工况 · 非紧急推送已暂缓
          </span>
        )}
        {drivingMode === 'extreme_hr' && (
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-red-500/15 px-2.5 py-1 font-semibold text-red-700 dark:text-red-300">
            <ShieldAlert className="h-3.5 w-3.5" />
            SOC 快路径极端心率预警触发中
          </span>
        )}
        {isFamilyMode && (
          <span className="inline-flex items-center gap-1.5 rounded-pill bg-hc-brand/10 px-2.5 py-1 font-semibold text-hc-brand dark:bg-sky-500/15 dark:text-sky-300">
            <Lock className="h-3 w-3" />
            独立 UFS 家庭成员档案 · 与主驾数据严格隔离
          </span>
        )}
        <span className="inline-flex items-center gap-1.5 rounded-pill bg-hc-brand/12 px-2.5 py-1 font-semibold text-hc-brand-ink">
          <CheckCircle2 className="h-3.5 w-3.5" />
          {watchConnected
            ? scenario.user.medicalHistory.length > 0
              ? `多源融合 + 体检病史（覆盖 ${score.coverageText}）`
              : `车端 + 穿戴融合（覆盖 ${score.coverageText}）`
            : `车端 OMS 基础监测（覆盖 ${score.coverageText}）`}
        </span>
      </div>

      {profileSwitchToast && (
        <div className="flex items-center gap-1.5 rounded-btn bg-emerald-500/10 px-3 py-1.5 text-tag font-medium text-emerald-700 dark:text-emerald-300">
          <Lock className="h-3.5 w-3.5" />
          <span>{profileSwitchToast}</span>
        </div>
      )}

      {/* 风险卡：红色左边框，不可折叠、不可被遮挡，含就医引导按钮 */}
      {score.highRiskBypassAlerts.map((alert) => (
        <div
          key={alert.title}
          className={`rounded-card border border-l-4 border-l-red-600 p-3.5 ${
            isDark
              ? 'border-hc-d-line bg-red-950/40 text-red-100'
              : 'border-red-200 bg-red-50/90 text-red-950 shadow-sm'
          }`}
        >
          <div className="flex flex-wrap items-start gap-3">
            <div className="mt-0.5 rounded-btn bg-red-600 p-2 text-white">
              <ShieldAlert className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-body font-bold text-red-700 dark:text-red-300">
                  {alert.title}
                </h3>
                <span className="rounded-pill bg-red-600/15 px-2 py-0.5 text-tag font-semibold text-red-700 dark:text-red-300">
                  显式透传 · 不受平滑算法掩盖
                </span>
              </div>
              <p className="text-note leading-relaxed text-red-900/90 dark:text-red-200">
                {alert.detail}
              </p>
              <p className="text-note font-medium text-red-700 dark:text-red-300">{alert.action}</p>
            </div>
            <button
              type="button"
              onClick={() => onExecuteAction(COACH_ACTIONS.seek_care)}
              className="inline-flex h-10 shrink-0 items-center rounded-btn bg-red-600 px-4 text-body font-semibold text-white transition hover:bg-red-700"
            >
              {COACH_ACTIONS.seek_care.label}
            </button>
          </div>
        </div>
      ))}

      {/* 问候 + 一句话结论 + 语音播报 + 动作 */}
      <section className={`rounded-card border p-4 ${cardSurface}`}>
        <div className="flex flex-wrap items-center gap-2">
          {/* ⚠️ 第五阶段：text-2xl（36px）→ text-title（32px）——
              问候语和下面的结论（text-verdict 30px）拉不开档次，
              标题比结论只大 6px，层级不清。32 : 30 仍然分不出，
              所以结论提到 text-title 档的下一级 —— 见下方。 */}
          <h2 className="text-title font-bold leading-tight">
            {greetingOf()}，{scenario.user.name}
          </h2>
          <span className={`rounded-pill border px-2 py-0.5 text-tag font-semibold ${level.chip}`}>
            {level.label}
          </span>
          <span className={`text-tag ${subText}`}>
            {scenario.user.roleLabel} ·{' '}
            {score.finalScore != null ? `${score.finalScore} 分` : score.coverageText}
          </span>
        </div>

        <div className="mt-1.5 flex items-start gap-2">
          {/* ⚠️ 第五阶段：结论提到 text-emph（26px）——
              问候语 32px / 结论 26px / 正文 20px，三档差 25%+，
              一眼能看出「今天该注意什么」。原来 32px vs 30px 几乎分不出。 */}
          <p className="text-emph font-semibold leading-snug">{verdict.headline}</p>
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
        </div>

        {verdict.evidence.length > 0 && (
          <p className={`mt-1 text-tag ${subText}`}>
            依据：{verdict.evidence.map((e) => `${e.label} ${e.value}`).join(' · ')}
          </p>
        )}

        <div className={`mt-3 flex flex-wrap gap-2 ${isMobile ? 'flex-col' : 'items-center'}`}>
          <button
            type="button"
            onClick={() => onExecuteAction(verdict.primaryAction)}
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-pill px-4 text-body font-semibold text-white transition ${
              primaryDone
                ? 'bg-emerald-600 hover:bg-emerald-700'
                : 'bg-hc-brand hover:bg-hc-brand-hover'
            } ${isMobile ? 'w-full' : ''}`}
          >
            {primaryDone && <CheckCircle2 className="h-3.5 w-3.5" />}
            {primaryDone ? `已执行 · ${verdict.primaryAction.label}` : verdict.primaryAction.label}
          </button>

          <button
            type="button"
            onClick={onToggleWatch}
            disabled={!watchAvailable || !onToggleWatch}
            className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-pill border px-4 text-body font-semibold transition disabled:opacity-50 ${
              watchConnected
                ? 'border-hc-brand-ink text-hc-brand-ink hover:bg-hc-brand/10'
                : isDark
                  ? 'border-hc-d-line text-slate-100 hover:border-hc-brand-ink'
                  : 'border-hc-line text-hc-brand hover:border-hc-brand/50 hover:bg-hc-canvas'
            } ${isMobile ? 'w-full' : ''}`}
          >
            <Watch className="h-3.5 w-3.5" />
            设备同步 · {watchConnected ? '已连接' : '未连接'}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('health_report')}
            className={`inline-flex h-10 items-center justify-center rounded-pill px-3 text-body font-semibold text-hc-brand transition hover:underline dark:text-sky-300 ${
              isMobile ? 'w-full' : ''
            }`}
          >
            查看详情
          </button>
        </div>
      </section>

      {/* 健康概览：指标卡 */}
      <section>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex flex-wrap items-baseline gap-2">
            <h3 className="text-title font-bold">健康概览</h3>
            <span className={`text-tag ${subText}`}>
              行程 {scenario.tripDurationMin} 分钟 · {scenario.tripTimeRange}
              {watchConnected && scenario.user.watchData
                ? ` · 穿戴 ${scenario.user.watchData.syncWindowDays} 天`
                : ''}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('health_report')}
            className="inline-flex items-center gap-0.5 text-tag font-semibold text-hc-brand transition hover:underline dark:text-sky-300"
          >
            全部指标
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* 卡片栅格用**容器查询**而不是媒体查询。
            原来 sm:grid-cols-3 / lg:grid-cols-5 是按浏览器窗口宽度算的，
            在 1911px 的桌面窗口里看 358px 宽的手机框时会误命中 lg:，
            5~6 张卡挤进 358px，每张只有 62px，文字与单位全被切掉。
            hc-grid-auto 按容器实际宽度决定列数。 */}
        <div className="hc-grid-wrap">
          <div className={`hc-grid-auto ${cards.length >= 6 ? 'hc-cols-6' : 'hc-cols-5'} gap-2.5`}>
            {cards.map((c) => (
              <MetricOverviewCard
                key={c.key}
                icon={c.icon}
                iconColor={c.color}
                label={c.label}
                value={c.value}
                unit={c.unit}
                series={c.series}
                trendColor={c.color}
                bandColor={bandColor}
                footer={c.footer}
                note={c.note}
                isDark={isDark}
                onClick={() => onNavigate(c.nav)}
              />
            ))}
          </div>
        </div>
        <p className={`mt-1.5 text-tag ${subText}`}>
          卡片下方为本次行程趋势，底色带是个人参考带（P25–P75），不是临床参考区间；PRV
          为短窗值，不直接对标心电图常模。
        </p>
      </section>

      {/* 需要你关注：最多 2 条，每条一个可执行动作 */}
      <CoachAttentionList
        items={verdict.attention}
        theme={theme}
        executedActions={executedActions}
        onExecuteAction={onExecuteAction}
      />

      {/* 今日贴士（环境，1 条）：高负荷驾驶时自动暂缓

          ⚠️ 橙色只做**短标签**（状态徽标），整段正文用 L1/L2 ——
          整段橙字是「上个世纪配色」的来源之一，也让人读不出重点。
          这里：卡片保持浅橙底（表示状态），文字走正常层级，橙色只留给药丸。 */}
      <div
        className={`rounded-card border p-3.5 ${
          drivingMode === 'high_load'
            ? isDark
              ? 'border-amber-800/60 bg-amber-950/20'
              : 'border-amber-200 bg-amber-50/70'
            : cardSurface
        }`}
      >
        {drivingMode === 'high_load' ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-emph font-bold text-hc-ink dark:text-hc-d-ink">
                <PauseCircle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                高负荷工况 · 贴士已暂缓
              </span>
              <span className="rounded-pill bg-amber-500/20 px-2.5 py-0.5 text-meta font-semibold text-amber-900 dark:text-amber-200">
                待低负荷释放
              </span>
            </div>
            <p className="text-body leading-relaxed text-hc-ink-soft dark:text-hc-d-ink-soft">
              识别到高速变道 /
              复杂路况等高驾驶负荷场景，非紧急环境健康贴士已暂缓推送，待驻车或低负荷巡航后释放。
            </p>
          </div>
        ) : (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              {/* ⚠️ 第六阶段：标题 text-body（20px）= 正文 text-body（20px），
                  贴士标题和贴士内容一样大；天气元数据 text-tag（22px）反而更大。
                  改：标题 text-emph（26px），正文 20px，元数据 20px 灰。 */}
              <span className="flex items-center gap-1.5 text-emph font-bold text-hc-brand dark:text-sky-300">
                <CloudSun className="h-4 w-4 text-hc-brand-ink" />
                今日贴士
              </span>
              <span className="rounded-pill bg-emerald-500/10 px-2.5 py-0.5 text-meta font-semibold text-emerald-700 dark:text-emerald-300">
                {scenario.aqiText}
              </span>
            </div>
            <p className="text-body leading-relaxed text-ink-soft">{scenario.weatherTip}</p>
            <p className={`text-meta ${subText}`}>
              {scenario.outsideWeather} · 座舱 {cabinTempC.toFixed(1)}°C
            </p>
          </div>
        )}
      </div>

      {/* 收敛后的微体检健康模块网格（压缩版） */}
      <div>
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-title font-bold">
            健康模块（{score.coverageUnlocked}/{score.coverageTotal} 已接入）
          </h3>
          <span className={`text-tag ${subText}`}>
            无病史默认聚焦高发具象模块；接入穿戴或体检后按需解锁专项
          </span>
        </div>

        {/* ⚠️ 第五阶段：原来 `lg:grid-cols-3` 是**媒体查询** ——
           它评估浏览器窗口宽度（演示 1680px）而不是设备框宽度，
           于是 3 列挤进手机框。改用容器查询。
           ⚠️ 第七阶段 G-6：hc-cols-wide —— 窄容器（<520px）**始终 1 列**。
           实测手机 386px 下 2 列时每列只有 188px，
           「建议关注」药丸占 53%，标题被挤到 37.9px（1.46 字/行）→ 竖排 7 行，
           药丸还撑到 right=387.3 > 视口 386px → 横向滚动条。 */}
        <div className="hc-grid-wrap">
          <div className="hc-grid-auto hc-cols-wide gap-2.5">
            {modules.map((mod) => {
              const Icon = MODULE_ICONS[mod.id];
              const meta = STATUS_META[mod.status];
              const StatusIcon = meta.icon;
              const metric = splitMetric(mod.primaryMetric);

              return (
                <div
                  key={mod.id}
                  className={`flex flex-col justify-between rounded-card border p-3 transition-all duration-300 ${
                    mod.unlocked
                      ? cardSurface
                      : isDark
                        ? 'border-dashed border-hc-d-line bg-hc-d-canvas/60'
                        : 'border-dashed border-[#D8D4CA] bg-hc-sunken/70'
                  }`}
                >
                  {/* ① 标题区：模块名（标题档）+ 状态药丸 */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div
                        className={`rounded-btn p-1.5 ${
                          mod.unlocked
                            ? 'bg-hc-brand/8 text-hc-brand dark:bg-sky-500/15 dark:text-sky-300'
                            : 'bg-slate-200/70 text-ink-muted dark:bg-slate-800'
                        }`}
                      >
                        {mod.unlocked ? <Icon className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                      </div>
                      <div>
                        {/* 模块名 = 标题档 32px（第五阶段从 30px 提上来）
                          原来 30px 和下面结论 30px 完全同档，看不出主次。 */}
                        <h4 className="text-title font-bold leading-tight">{mod.title}</h4>
                        {/* 来源 = 元数据档 20px / L3 —— 它是口径说明，不该跟正文抢眼 */}
                        <span className={`text-meta ${subText}`}>{mod.tierSource}</span>
                      </div>
                    </div>

                    {/* 状态标签：颜色 + 图标 + 文字三重编码 */}
                    {mod.unlocked ? (
                      <span
                        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-pill px-2 py-0.5 text-tag font-semibold ${meta.cls}`}
                      >
                        <StatusIcon className="h-3.5 w-3.5" />
                        {meta.label}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-pill border border-dashed border-[#D8D4CA] px-2 py-0.5 text-tag font-semibold text-ink-soft dark:border-hc-d-line">
                        <Lock className="h-3.5 w-3.5" />
                        未接入
                      </span>
                    )}
                  </div>

                  {/* ② 主数值区：52px 数值 + 24px 单位/变化 */}
                  <div>
                    {metric ? (
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span
                          className={`font-mono text-value font-bold ${
                            mod.unlocked ? 'text-hc-brand dark:text-white' : 'text-ink-muted'
                          }`}
                        >
                          {metric.head}
                        </span>
                        {metric.tail && (
                          <span
                            className={`text-body font-semibold ${
                              mod.unlocked ? 'text-hc-brand dark:text-white' : 'text-ink-muted'
                            }`}
                          >
                            {metric.tail}
                          </span>
                        )}
                      </div>
                    ) : (
                      /* 无拆分数值时用强调档 26px（原来 30px，和模块名同档） */
                      <div
                        className={`text-emph font-semibold ${
                          mod.unlocked ? 'text-hc-brand dark:text-white' : 'text-ink-muted'
                        }`}
                      >
                        {mod.primaryMetric}
                      </div>
                    )}
                    {/* 基线口径 = 元数据档 */}
                    {mod.secondaryMetric && (
                      <div className="mt-0.5 text-meta text-ink-soft">{mod.secondaryMetric}</div>
                    )}
                  </div>

                  {/* ③ 描述区：正文档 24px */}
                  <p className="line-clamp-2 text-body leading-relaxed text-ink-soft">
                    {mod.summary}
                  </p>

                  {/* 未接入：虚线框 + 锁图标 + 可读文字 + 明确的接入动作按钮 */}
                  {!mod.unlocked ? (
                    <div className="mt-2.5 border-t border-dashed border-[#D8D4CA] pt-2.5 dark:border-hc-d-line">
                      {mod.unlockHint && (
                        <p className="line-clamp-2 text-tag text-ink-soft">{mod.unlockHint}</p>
                      )}
                      <button
                        type="button"
                        onClick={() => onNavigate('trends_sources')}
                        className={`mt-2 inline-flex h-10 w-full items-center justify-center rounded-btn border px-3 text-body font-semibold transition ${
                          isDark
                            ? 'border-hc-d-line bg-hc-d-card text-slate-100 hover:border-hc-brand-ink'
                            : 'border-hc-line bg-white text-hc-brand hover:border-hc-brand/50 hover:bg-hc-canvas'
                        }`}
                      >
                        前往配置接入
                      </button>
                    </div>
                  ) : (
                    mod.disclaimer && (
                      <div className="mt-2.5 border-t border-hc-line pt-2 dark:border-hc-d-line">
                        <span className={`text-tag ${subText}`}>{mod.disclaimer}</span>
                      </div>
                    )
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <p className={`mt-2 text-tag ${subText}`}>
          完整评分环、维度状态与逐项依据见「健康报告」页；本页只保留结论与概览。
        </p>
      </div>
    </div>
  );
}
