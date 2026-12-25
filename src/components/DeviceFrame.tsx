import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  LayoutDashboard,
  ClipboardCheck,
  FileHeart,
  CalendarRange,
  TrendingUp,
  MessageSquareHeart,
  Lock,
  Signal,
  BatteryCharging,
  UserCheck,
  AlertOctagon,
  Wind,
  Navigation,
  Volume2,
  CheckCircle2,
  UserRound,
  Zap,
  X,
} from 'lucide-react';
import { DemoNote, useReviewMode } from '../design/ReviewMode';
import { useRealDevice } from '../design/useRealDevice';
import { PullToRefresh } from '../design/components/PullToRefresh';
import { SwipeBack } from '../design/components/SwipeBack';
import type {
  DrivingMode,
  FaceProfileMode,
  NavTab,
  ThemeMode,
  TripStage,
  ViewportMode,
} from '../types/health';

export interface SocActionRecord {
  id: 'ac_vent' | 'nav_hospital' | 'calm_voice';
  label: string;
  feedback: string;
}

interface DeviceFrameProps {
  viewport: ViewportMode;
  theme: ThemeMode;
  activeTab: NavTab;
  onChangeTab: (tab: NavTab) => void;
  userName: string;
  primaryDriverName: string;
  /** 家庭成员一侧的副标题：受试者模式传「未接入」，车端演示模式传空串（走评审模式的演示标注） */
  faceFamilyHint: string;
  faceId: string;
  faceProfile: FaceProfileMode;
  onChangeFaceProfile: (mode: FaceProfileMode) => void;
  drivingMode: DrivingMode;
  /** 行驶中锁定：车速 > 5 km/h 时禁用一切非安全级交互 */
  drivingLocked: boolean;
  stage: TripStage;
  executedSocActions: string[];
  onTriggerSocAction: (action: SocActionRecord) => void;
  onDismissExtremeHr: () => void;
  /** 下拉刷新（仅手机竖屏生效）。 */
  onRefresh?: () => Promise<void> | void;
  /** 左滑返回手势。 */
  onSwipeBack?: {
    canGoBack: boolean;
    onBack: () => void;
    backLabel?: string;
  };
  children: ReactNode;
}

/**
 * 导航项。
 *
 * reviewOnly = true 的只在评审模式出现：
 * - 行程报告：车端 rPPG 单次行程分析，PDF 只要周期报告，真实用户看周期报告
 * - RFI 专项评测：面向主机厂的对标工具，不是产品功能
 *
 * 真实模式只留 5 个：总览 / 报告 / 趋势 / 问小P / 我。
 */
const NAV_ITEMS: {
  id: NavTab;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  reviewOnly?: boolean;
}[] = [
  { id: 'overview', label: '健康总览', shortLabel: '总览', icon: LayoutDashboard },
  { id: 'health_report', label: '健康报告', shortLabel: '报告', icon: CalendarRange },
  { id: 'trends_sources', label: '趋势与多源', shortLabel: '趋势', icon: TrendingUp },
  { id: 'voice_chat', label: '健康问答', shortLabel: '问小P', icon: MessageSquareHeart },
  { id: 'me', label: '我', shortLabel: '我', icon: UserRound },
  { id: 'trip_report', label: '行程报告', shortLabel: '行程', icon: FileHeart, reviewOnly: true },
  {
    id: 'rfi_eval',
    label: 'RFI 专项评测',
    shortLabel: 'RFI',
    icon: ClipboardCheck,
    reviewOnly: true,
  },
];

const STAGE_LABEL: Record<TripStage, string> = {
  pre_trip: '上车前',
  driving: '行驶中',
  post_trip: '行程后',
  off_duty: '非行驶时间',
};

const SOC_RECOVERY_ACTIONS: (SocActionRecord & { icon: typeof Wind })[] = [
  {
    id: 'ac_vent',
    label: '调低空调至 22°C 并开启通风',
    feedback: '座舱空调已下调至 22.0°C，同步开启外循环新风模式',
    icon: Wind,
  },
  {
    id: 'nav_hospital',
    label: '导航至最近服务区或医院',
    feedback: '已规划最近安全停靠点：前方 2.4km 滨海服务区 / 3.8km 三甲医院急诊',
    icon: Navigation,
  },
  {
    id: 'calm_voice',
    label: '开启安抚语音并播报就医建议',
    feedback: '已启动座舱温和安抚语音：请保持平稳呼吸，就近安全停靠，如伴胸闷头晕请及时就医',
    icon: Volume2,
  },
];

/**
 * 屏幕框逻辑尺寸（px，固定值，不随字号档位变化）。
 * 车机横屏按小鹏 P7 中控屏：14.96 英寸 · 2400×1200（2:1）· 179 PPI，
 * 显示区约 340.6 × 170.2 mm；取物理分辨率的一半作为逻辑分辨率 1200×600，
 * 再用 transform 整体等比缩放铺满可用区域（与 GLM demo 相同的做法）。
 */
const DESKTOP_SCREEN = {
  innerW: 1200,
  innerH: 600,
  bezel: 6,
  label: '小鹏 P7 中控屏 · 14.96 英寸 · 2400×1200（2:1）· 逻辑 1200×600',
};
const MOBILE_SCREEN = {
  innerW: 386,
  innerH: 816,
  bezel: 8,
  label: '手机竖屏 · 逻辑 386×816',
};

export function DeviceFrame({
  viewport,
  theme,
  activeTab,
  onChangeTab,
  userName,
  primaryDriverName,
  faceFamilyHint,
  faceId,
  faceProfile,
  onChangeFaceProfile,
  drivingMode,
  drivingLocked,
  stage,
  executedSocActions,
  onTriggerSocAction,
  onDismissExtremeHr,
  onRefresh,
  onSwipeBack,
  children,
}: DeviceFrameProps) {
  const isDark = theme === 'dark';
  // 评审模式：行程报告与 RFI 专项评测是评审工具，真实模式不出现。
  const { review } = useReviewMode();
  const navItems = review ? NAV_ITEMS : NAV_ITEMS.filter((n) => !n.reviewOnly);
  // 真机（装到手机上）不画设备框装饰，直接铺满视口。
  const { isRealDevice, isLandscape: realIsLandscape } = useRealDevice();
  /* 第五阶段修复：isLandscape 原来按**浏览器窗口**宽高比算 ——
     演示时窗口 1680×1050（横屏）但设备框 386×816（竖屏），
     竖屏演示框被当成横屏（底部 tab 变左侧竖排、字号用横屏系数 0.9）。
     真机按实际视口算，演示按 viewport state 算。
     ⚠️ ViewportMode 只有 'car_landscape' | 'mobile_portrait' ——
        演示时手机视口一定是竖屏。 */
  const isLandscape = isRealDevice ? realIsLandscape : false;
  // 下拉刷新只在触摸设备上有意义（鼠标拖拽不是刷新语义）
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(pointer: coarse)');
    const on = () => setIsTouchDevice(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  // 屏幕框：固定逻辑尺寸 + 整体等比缩放，页面本身不滚动，内容只在屏幕框内滚动
  const stageRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const screen = viewport === 'mobile_portrait' ? MOBILE_SCREEN : DESKTOP_SCREEN;
  const outerW = screen.innerW + screen.bezel * 2;
  const outerH = screen.innerH + screen.bezel * 2;

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      // 四周留白；说明条已移出舞台，单独占一行
      const availW = Math.max(el.clientWidth - 24, 160);
      const availH = Math.max(el.clientHeight - 16, 160);
      const next = Math.min(availW / outerW, availH / outerH);
      setScale(Number.isFinite(next) && next > 0 ? next : 1);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [outerW, outerH]);

  const handleSocClick = (action: SocActionRecord) => {
    if (
      action.id === 'calm_voice' &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(
        '检测到您的心率持续偏高，请保持平稳呼吸，建议就近在安全区域停靠休息。如伴随胸闷、头晕或心悸，请及时前往医院就诊。',
      );
      utter.lang = 'zh-CN';
      utter.rate = 1.0;
      window.speechSynthesis.speak(utter);
    }
    onTriggerSocAction(action);
  };

  // SOC 极端心率异常毫秒级预警卡片本体（不经大模型推理）
  const socAlertCard = (
    <div
      className={`pointer-events-auto my-auto w-full ${
        viewport === 'mobile_portrait' ? 'max-w-[380px]' : 'max-w-lg'
      } rounded-card border-2 border-red-500/80 p-3.5 sm:p-4 shadow-2xl ${
        isDark ? 'bg-hc-d-card text-slate-100' : 'bg-white text-hc-ink dark:text-hc-d-ink'
      }`}
    >
      {/* 头部脉冲波纹与 SOC 零延迟徽标 */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="relative flex h-12 w-12 shrink-0 items-center justify-center">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500/50" />
            <span className="relative flex h-11 w-11 items-center justify-center rounded-full bg-red-600 text-white shadow-lg">
              <AlertOctagon className="h-6 w-6" />
            </span>
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-0.5 text-tag font-bold text-white">
                <Zap className="h-3 w-3" />
                SOC 快路径 · 零延迟预警（12ms）
              </span>
              <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-tag font-semibold text-red-600 dark:text-red-300">
                未经大模型推理 · 直接触发
              </span>
            </div>
            <h3 className="mt-1 text-base font-bold text-red-700 dark:text-red-300">
              检测到持续心率偏高异常
            </h3>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismissExtremeHr}
          title="解除模拟并返回静默巡航"
          className="rounded-btn p-1 text-ink-muted hover:bg-slate-100 hover:text-hc-ink-soft dark:text-hc-d-ink-soft dark:hover:bg-slate-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* 关键异常指标 */}
      <div
        className={`mt-3 grid grid-cols-2 gap-3 rounded-card border p-3 ${
          isDark ? 'border-red-900/60 bg-red-950/30' : 'border-red-100 bg-red-50/80'
        }`}
      >
        <div>
          <div className="text-meta text-red-700/80 dark:text-red-300/80">实时监测心率</div>
          <div className="mt-0.5 font-mono text-2xl font-extrabold text-red-600 dark:text-red-400">
            128 <span className="text-meta font-semibold">bpm</span>
          </div>
        </div>
        <div>
          <div className="text-meta text-red-700/80 dark:text-red-300/80">异常持续时长</div>
          <div className="mt-0.5 font-mono text-2xl font-extrabold text-red-600 dark:text-red-400">
            10:18 <span className="text-xs font-semibold">(&gt;10 分钟)</span>
          </div>
        </div>
      </div>

      <p className="mt-2.5 text-xs leading-relaxed text-hc-ink-soft dark:text-slate-300">
        为保障行车安全，SOC
        快路径已绕过云端与端侧大模型直接弹出本预警。请优先平稳降速并选择以下座舱联动恢复操作（仅作安全预警，不构成临床诊断）：
      </p>

      {/* 3 个可点击座舱联动恢复按钮 */}
      <div className="mt-3 space-y-1.5">
        {SOC_RECOVERY_ACTIONS.map((act) => {
          const Icon = act.icon;
          const done = executedSocActions.includes(act.id);
          return (
            <button
              key={act.id}
              type="button"
              onClick={() => handleSocClick(act)}
              className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-left text-xs font-semibold transition ${
                done
                  ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : isDark
                    ? 'border-hc-d-line bg-hc-d-canvas text-slate-100 hover:border-red-400'
                    : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-red-400 hover:bg-red-50/40'
              }`}
            >
              <span className="flex items-center gap-2">
                <Icon
                  className={`h-4 w-4 shrink-0 ${done ? 'text-emerald-600' : 'text-red-600'}`}
                />
                <span>{act.label}</span>
              </span>
              {done ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-tag text-white">
                  <CheckCircle2 className="h-3 w-3" />
                  已执行
                </span>
              ) : (
                <span className="text-xs font-medium text-ink-muted">点击联动</span>
              )}
            </button>
          );
        })}
      </div>

      {executedSocActions.length > 0 && (
        <div className="mt-3 rounded-btn bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          最新座舱联动反馈：
          {
            SOC_RECOVERY_ACTIONS.find(
              (a) => a.id === executedSocActions[executedSocActions.length - 1],
            )?.feedback
          }
          （已同步写入右侧「工程透视」审计日志）
        </div>
      )}

      <div className="mt-3 flex justify-end">
        <button
          type="button"
          onClick={onDismissExtremeHr}
          className="rounded-btn bg-hc-brand px-4 py-2 text-xs font-semibold text-white hover:bg-hc-brand-hover"
        >
          解除模拟 · 返回静默巡航
        </button>
      </div>
    </div>
  );

  // SOC 极端心率预警浮层：渲染在屏幕框内部。
  // 屏幕框现在是固定逻辑尺寸并整体缩放，卡片始终完整落在屏幕内，
  // 不会再因为设备框过高而被垂直居中到首屏之外。
  const socOverlay = drivingMode === 'extreme_hr' && (
    <div className="absolute inset-0 z-20 flex items-start justify-center overflow-y-auto bg-slate-950/75 p-3.5 backdrop-blur-sm sm:items-center sm:p-4">
      {socAlertCard}
    </div>
  );

  // FACE ID 乘员隔离切换胶囊（主驾 vs 家庭成员）。
  // 「演示乘员」是演示场景的占位名，真实模式不显示这个名字。
  const faceIdSwitcher = (
    <div
      className={`hc-car-topbar flex items-center gap-1 rounded-xl border p-0.5 text-note ${
        isDark ? 'border-hc-d-line bg-hc-d-canvas' : 'border-hc-line bg-hc-sunken'
      }`}
    >
      <button
        type="button"
        onClick={() => onChangeFaceProfile('primary_driver')}
        disabled={drivingLocked}
        className={`flex items-center gap-1 rounded-lg px-2 py-1 font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
          faceProfile === 'primary_driver'
            ? 'bg-hc-brand text-white shadow-sm'
            : isDark
              ? 'text-slate-300 hover:bg-slate-800'
              : 'text-hc-ink-soft dark:text-hc-d-ink-soft hover:bg-white'
        }`}
      >
        <UserCheck className="h-3 w-3" />
        <span>
          FACE ID ① 主驾
          <DemoNote as="span"> · {primaryDriverName}</DemoNote>
        </span>
      </button>
      <button
        type="button"
        onClick={() => onChangeFaceProfile('family_member')}
        disabled={drivingLocked}
        className={`flex items-center gap-1 rounded-lg px-2 py-1 font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
          faceProfile === 'family_member'
            ? 'bg-hc-brand text-white shadow-sm'
            : isDark
              ? 'text-slate-300 hover:bg-slate-800'
              : 'text-hc-ink-soft dark:text-hc-d-ink-soft hover:bg-white'
        }`}
      >
        <Lock className="h-3 w-3" />
        <span>
          FACE ID ② 家庭成员
          {faceFamilyHint ? (
            <span className="ml-1 text-tag opacity-80">{faceFamilyHint}</span>
          ) : (
            <DemoNote as="span"> · 演示乘员</DemoNote>
          )}
        </span>
      </button>
    </div>
  );

  // 屏幕框下方的尺寸说明条（位于缩放框之外，不参与缩放）
  const screenCaption = (
    <p className="hc-screen-caption shrink-0 pb-1 pt-0.5 text-center text-xs text-ink-muted">
      {screen.label} · 当前缩放 {Math.round(scale * 100)}%
    </p>
  );

  // 真机分支：铺满视口，不用设备框装饰（刘海/状态栏/圆角都是系统的事），
  // 只让出安全区。真机上系统状态栏已存在，再画一个假的会重复。
  //
  // 横屏时（isLandscape）底部 tab 改成**左侧竖排**：
  // 横屏高度只有 ~390px，底部 tab 占了 110px 太奢侈；
  // 竖排到左侧既省高度，又在拇指自然可达范围内。
  if (isRealDevice) {
    const navButtons = navItems.map((item) => {
      const Icon = item.icon;
      const active = activeTab === item.id;
      return (
        <button
          key={item.id}
          type="button"
          onClick={() => onChangeTab(item.id)}
          disabled={drivingLocked}
          className={`flex flex-col items-center gap-1 rounded-xl py-1 text-note ${
            active
              ? isDark
                ? 'text-sky-300'
                : 'text-hc-brand'
              : isDark
                ? 'text-hc-ink-mute dark:text-hc-d-ink-mute'
                : 'text-hc-ink-mute dark:text-hc-d-ink-mute'
          } disabled:cursor-not-allowed disabled:opacity-50`}
        >
          <Icon className={`h-5 w-5 ${active ? 'stroke-[2.5]' : ''}`} aria-hidden="true" />
          <span className="font-medium">{item.shortLabel}</span>
        </button>
      );
    });

    const topBar = (
      /* 真机顶栏：只让出安全区，不画系统状态栏。
         用 hc-safe-* 接管 padding，基础量写在 --hc-base-* 里。 */
      <div
        className={`hc-safe-top hc-safe-x space-y-2 border-b py-2.5 ${
          isDark ? 'border-hc-d-line bg-hc-d-card' : 'border-hc-line bg-white'
        }`}
        style={
          {
            '--hc-base-top': '10px',
            '--hc-base-x': '16px',
          } as React.CSSProperties
        }
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-bold text-hc-brand dark:text-sky-300">XP 车主 APP</span>
            <span className="rounded bg-hc-brand/10 px-1.5 py-0.5 text-xs font-semibold text-hc-brand-ink">
              HealthCopilot
            </span>
          </div>
          <span
            className={`rounded-pill px-2 py-0.5 text-tag font-semibold ${
              isDark
                ? 'bg-hc-d-sunken text-slate-300'
                : 'bg-hc-sunken text-hc-ink-soft dark:text-hc-d-ink-soft'
            }`}
          >
            端侧离线
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onChangeFaceProfile('primary_driver')}
            aria-pressed={faceProfile === 'primary_driver'}
            className={`rounded-lg px-2 py-1 text-sm font-semibold transition ${
              faceProfile === 'primary_driver'
                ? 'bg-hc-brand text-white'
                : 'bg-hc-sunken text-hc-ink-soft dark:text-hc-d-ink-soft'
            }`}
          >
            ① 主驾
          </button>
          <button
            type="button"
            onClick={() => onChangeFaceProfile('family_member')}
            aria-pressed={faceProfile === 'family_member'}
            className={`rounded-lg px-2 py-1 text-sm font-semibold transition ${
              faceProfile === 'family_member'
                ? 'bg-hc-brand text-white'
                : isDark
                  ? 'bg-hc-d-sunken text-slate-300'
                  : 'bg-hc-sunken text-hc-ink-soft dark:text-hc-d-ink-soft'
            }`}
          >
            ② 家庭成员
            {faceFamilyHint ? <span className="ml-1 text-tag opacity-80">{faceFamilyHint}</span> : null}
          </button>
        </div>
      </div>
    );

    const disclaimer = (
      <div
        className={`hc-safe-x border-t py-2 text-note ${
          isDark
            ? 'border-hc-d-line bg-hc-d-card text-slate-300'
            : 'border-hc-line bg-white text-ink-soft'
        }`}
        style={{ '--hc-base-x': '16px' } as React.CSSProperties}
      >
        本结果仅作健康趋势参考，不构成临床诊断 · 端侧离线 · 数据本地加密
      </div>
    );

    // 内容区：左滑返回手势包在下拉刷新外面 ——
    // 两个手势都要 touch 事件，但方向相反（左滑 vs 下拉），
    // 各自判定方向后只接管自己那一种，不会互相抢。
    const inner = onRefresh ? (
      <PullToRefresh
        onRefresh={onRefresh}
        enabled={isTouchDevice}
        className="hc-frame-body hc-safe-x flex-1 overflow-hidden py-3.5"
        style={{ '--hc-base-x': '14px' } as React.CSSProperties}
      >
        {children}
      </PullToRefresh>
    ) : (
      <div
        className="hc-frame-body hc-safe-x flex-1 overflow-y-auto py-3.5"
        style={{ '--hc-base-x': '14px' } as React.CSSProperties}
      >
        {children}
      </div>
    );

    const content = onSwipeBack ? (
      <SwipeBack
        canGoBack={onSwipeBack.canGoBack}
        onBack={onSwipeBack.onBack}
        backLabel={onSwipeBack.backLabel}
        className="hc-frame-body hc-safe-x flex-1 overflow-hidden py-3.5"
        style={{ '--hc-base-x': '14px' } as React.CSSProperties}
      >
        {inner}
      </SwipeBack>
    ) : (
      inner
    );

    if (isLandscape) {
      return (
        <div
          className={`hc-screen flex h-full w-full flex-row overflow-hidden ${
            isDark ? 'bg-hc-d-canvas text-slate-100' : 'bg-hc-canvas text-hc-ink dark:text-hc-d-ink'
          }`}
        >
          {/* 横屏：左侧竖排导航（省高度 + 拇指可达） */}
          <nav
            className={`hc-tab-bar hc-safe-left flex w-[76px] shrink-0 flex-col gap-1 border-r px-1.5 py-2 ${
              isDark ? 'border-hc-d-line bg-hc-d-card' : 'border-hc-line bg-white'
            }`}
            style={{ '--hc-base-left': '8px' } as React.CSSProperties}
          >
            {navButtons}
          </nav>

          {/* 右侧主区 */}
          <div className="flex min-w-0 flex-1 flex-col">
            {topBar}
            {content}
            {disclaimer}
          </div>
        </div>
      );
    }

    return (
      <div
        className={`hc-screen flex h-full w-full flex-col overflow-hidden ${
          isDark ? 'bg-hc-d-canvas text-slate-100' : 'bg-hc-canvas text-hc-ink dark:text-hc-d-ink'
        }`}
      >
        {topBar}
        {content}
        {disclaimer}

        {/* 底部 tab：Home 条之上 */}
        <nav
          className={`hc-tab-bar hc-tab-safe hc-safe-x grid border-t px-2 pt-2 ${
            isDark ? 'border-hc-d-line bg-hc-d-card' : 'border-hc-line bg-white'
          }`}
          style={
            {
              gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))`,
              '--hc-base-x': '8px',
            } as React.CSSProperties
          }
        >
          {navButtons}
        </nav>
      </div>
    );
  }

  if (viewport === 'mobile_portrait') {
    return (
      <div className="flex h-full w-full flex-col">
        <div ref={stageRef} className="hc-stage relative min-h-0 flex-1 overflow-hidden">
          <div
            style={{
              width: outerW,
              height: outerH,
              transform: `translate(-50%, -50%) scale(${scale})`,
            }}
            className="hc-device-frame absolute left-1/2 top-1/2 rounded-[44px] bg-slate-900 p-[8px] shadow-2xl ring-1 ring-slate-800"
          >
            <div
              className={`hc-screen relative flex h-full w-full flex-col overflow-hidden rounded-[36px] transition-colors ${
                isDark
                  ? 'bg-hc-d-canvas text-slate-100'
                  : 'bg-hc-canvas text-hc-ink dark:text-hc-d-ink'
              }`}
            >
              {socOverlay}

              {/* 手机顶部状态栏 */}
              <div
                className={`flex items-center justify-between px-6 pb-2 pt-3 text-xs font-medium ${
                  isDark
                    ? 'bg-hc-d-card text-slate-300'
                    : 'bg-white text-hc-ink-soft dark:text-hc-d-ink-soft'
                }`}
              >
                <span className="font-mono font-semibold">18:52</span>
                <div className="h-4 w-24 rounded-full bg-slate-900" />
                <div className="flex items-center gap-1.5">
                  <Signal className="h-3.5 w-3.5" />
                  <BatteryCharging className="h-3.5 w-3.5 text-hc-brand-ink" />
                </div>
              </div>

              {/* 手机 App 顶栏：XP 车主 APP + HealthCopilot + FACE ID 切换。
                  hc-safe-top：真机上刘海区会挡住顶栏，内容要下移。
                  演示框里画了假状态栏，所以这里不需要真机那套基础 padding。 */}
              <div
                className={`hc-safe-top space-y-2 border-b px-4 py-2.5 ${
                  isDark ? 'border-hc-d-line bg-hc-d-card' : 'border-hc-line bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  {' '}
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-hc-brand dark:text-sky-300">
                        XP 车主 APP
                      </span>
                      <span className="rounded bg-hc-brand/10 px-1.5 py-0.5 text-xs font-semibold text-hc-brand-ink">
                        HealthCopilot
                      </span>
                    </div>
                    {/* 档案说明行。「演示乘员」是演示占位名，「本地 UFS 隔离档案」
                        是演示环境实现细节 —— 两者都只在评审模式显示。 */}
                    <p className="text-note text-ink-muted">
                      <DemoNote as="span">{userName} · </DemoNote>
                      {faceId}
                      <DemoNote as="span"> · 本地 UFS 隔离档案</DemoNote>
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-emerald-500/10 px-2 py-0.5 text-tag font-medium text-emerald-700 dark:text-emerald-300">
                    <Lock className="h-2.5 w-2.5" />
                    <span>端侧离线</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1 text-note">
                  <button
                    type="button"
                    onClick={() => onChangeFaceProfile('primary_driver')}
                    disabled={drivingLocked}
                    className={`rounded-lg px-2 py-1 font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      faceProfile === 'primary_driver'
                        ? 'bg-hc-brand text-white'
                        : isDark
                          ? 'bg-hc-d-canvas text-slate-300'
                          : 'bg-hc-sunken text-hc-ink-soft dark:text-hc-d-ink-soft'
                    }`}
                  >
                    ① 主驾
                    <DemoNote as="span"> · {primaryDriverName}</DemoNote>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeFaceProfile('family_member')}
                    disabled={drivingLocked}
                    className={`rounded-lg px-2 py-1 font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      faceProfile === 'family_member'
                        ? 'bg-hc-brand text-white'
                        : isDark
                          ? 'bg-hc-d-canvas text-slate-300'
                          : 'bg-hc-sunken text-hc-ink-soft dark:text-hc-d-ink-soft'
                    }`}
                  >
                    ② 家庭成员
                    {faceFamilyHint ? (
                      <span className="ml-1 text-tag opacity-80">{faceFamilyHint}</span>
                    ) : (
                      <DemoNote as="span"> · 演示乘员</DemoNote>
                    )}
                  </button>
                </div>
              </div>

              {/* 手机内容区。
                  hc-frame-body 声明为容器查询容器 —— 布局按内容实际宽度算，
                  而不是按浏览器窗口宽度（否则桌面窗口里看手机框会误判成宽屏）。
                  有 onRefresh 时套下拉刷新（只有触摸设备 + 窄视口才真正响应）。 */}
              {onRefresh ? (
                <PullToRefresh
                  onRefresh={onRefresh}
                  enabled={isTouchDevice}
                  className="hc-frame-body flex-1 overflow-hidden px-3.5 py-3.5"
                >
                  {children}
                </PullToRefresh>
              ) : (
                <div className="hc-frame-body flex-1 overflow-y-auto px-3.5 py-3.5">{children}</div>
              )}

              {/* 手机端底部常驻免责条 + 隐私状态条 */}
              <div
                className={`border-t px-4 py-2 text-note ${
                  isDark
                    ? 'border-hc-d-line bg-hc-d-card text-slate-300'
                    : 'border-hc-line bg-white text-ink-soft'
                }`}
              >
                本结果仅作健康趋势参考，不构成临床诊断 · 端侧离线 · 数据本地加密
              </div>

              {/* 手机底部 Tab 栏。hc-tab-safe：Home 条会挡住 tab 图标。 */}
              <nav
                className={`hc-tab-bar hc-tab-safe grid border-t px-2 pt-2 ${
                  isDark ? 'border-hc-d-line bg-hc-d-card' : 'border-hc-line bg-white'
                }`}
                style={{ gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))` }}
              >
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onChangeTab(item.id)}
                      disabled={drivingLocked}
                      data-hc-icon
                      className={`flex flex-col items-center gap-1 rounded-xl py-1 text-note font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
                        active
                          ? 'text-hc-brand dark:text-sky-400'
                          : isDark
                            ? 'text-ink-muted hover:text-slate-200'
                            : 'text-ink-soft hover:text-slate-800'
                      }`}
                    >
                      <Icon className={`h-4 w-4 ${active ? 'stroke-[2.4]' : ''}`} />
                      <span>{item.shortLabel}</span>
                    </button>
                  );
                })}
              </nav>
            </div>
          </div>
        </div>

        {screenCaption}
      </div>
    );
  }

  // 默认：车机横屏（小鹏 P7 中控屏 14.96 英寸 · 2400×1200 · 2:1 的屏幕框）
  return (
    <div className="flex h-full w-full flex-col">
      <div ref={stageRef} className="hc-stage relative min-h-0 flex-1 overflow-hidden">
        <div
          style={{
            width: outerW,
            height: outerH,
            transform: `translate(-50%, -50%) scale(${scale})`,
          }}
          className="hc-device-frame absolute left-1/2 top-1/2 rounded-[24px] bg-slate-900 p-[6px] shadow-2xl ring-1 ring-slate-800"
        >
          <div
            className={`hc-screen relative flex h-full w-full flex-col overflow-hidden rounded-[18px] transition-colors ${
              isDark
                ? 'bg-hc-d-canvas text-slate-100'
                : 'bg-hc-canvas text-hc-ink dark:text-hc-d-ink'
            }`}
          >
            {socOverlay}

            {/* 车机顶栏状态条。hc-car-topbar：独立的小字号基准，
                避免 FACE ID 按钮把顶栏撑到 91px 高、挤掉下方内容。 */}
            <div
              className={`hc-car-topbar flex flex-wrap items-center justify-between gap-2 border-b px-5 py-2.5 text-xs ${
                isDark
                  ? 'border-hc-d-line bg-hc-d-card text-slate-300'
                  : 'border-hc-line bg-white text-hc-ink-soft dark:text-hc-d-ink-soft'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="flex items-center gap-2">
                  <span className="inline-flex h-6 w-6 items-center justify-center rounded-btn bg-hc-brand text-xs font-bold text-white">
                    XP
                  </span>
                  <span className="font-bold text-hc-brand dark:text-white">XP 健康 APP</span>
                  {/* 分隔符是纯装饰 —— aria-hidden 让读屏跳过。
                      视觉上也用边框色而非 slate-300（白底上只有 1.48:1）。 */}
                  <span
                    aria-hidden
                    className="text-hc-ink-mute dark:text-hc-ink-soft dark:text-hc-d-ink-soft"
                  >
                    |
                  </span>
                  <span className="rounded-btn bg-hc-brand/10 px-2 py-0.5 text-xs font-semibold text-hc-brand-ink">
                    HealthCopilot 端侧医疗引擎
                  </span>
                </div>
                {faceIdSwitcher}
              </div>

              <div className="flex items-center gap-2.5 text-tag">
                {/* 行程阶段：行车状态的核心指示，必须留在车内屏 */}
                <span className="rounded-pill bg-hc-brand/10 px-2 py-0.5 font-semibold text-hc-brand dark:bg-sky-500/15 dark:text-sky-300">
                  {STAGE_LABEL[stage]}
                </span>
                {/* 隐私状态：说明数据隔离，有意义 */}
                <span className="flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 font-medium text-emerald-700 dark:text-emerald-300">
                  <Lock className="h-3 w-3" />
                  端侧加密
                </span>
                {/* ⚠️ 座舱温度与模型档位已移到**外侧产品栏**的「显示设置」下拉。
                    车内顶栏原本一行塞了 7 组信息（Logo/引擎/FACE ID/阶段/温度/模型/锁），
                    视觉噪音大且抢注意力 —— 车内屏只留与行车直接相关的。 */}
              </div>
            </div>

            {/* 车机主体：左侧导航栏 + 中央内容区 */}
            <div className="flex flex-1 overflow-hidden">
              <aside
                className={`hc-nav-rail flex w-56 shrink-0 flex-col justify-between border-r p-3 ${
                  isDark ? 'border-hc-d-line bg-hc-d-card/85' : 'border-hc-line bg-white/95'
                }`}
              >
                <nav className="hc-tab-bar space-y-1.5">
                  {navItems.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onChangeTab(item.id)}
                        disabled={drivingLocked}
                        className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-medium transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                          active
                            ? 'bg-hc-brand text-white shadow-sm'
                            : isDark
                              ? 'text-slate-300 hover:bg-slate-800 hover:text-white'
                              : 'text-hc-ink-soft dark:text-hc-d-ink-soft hover:bg-hc-sunken hover:text-hc-brand'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </nav>

                {/* 左侧栏底部双 Logo 联合署名（暗色模式自动白底圆角保护） */}
                <div
                  className={`mt-4 rounded-xl border p-2.5 ${
                    isDark ? 'border-hc-d-line bg-hc-d-canvas/80' : 'border-hc-line bg-hc-canvas'
                  }`}
                >
                  <div className="rounded-btn bg-white/95 p-1.5 shadow-sm">
                    <img
                      src="./Logo-2.png"
                      alt="人工智能与智慧医疗中心"
                      className="mx-auto h-5 w-auto max-w-full object-contain"
                    />
                  </div>
                  <p className="mt-1.5 text-center text-meta leading-relaxed text-ink-muted">
                    行车全程无感监测
                    <br />
                    仅作健康趋势参考
                  </p>
                </div>
              </aside>

              {/* 中央核心内容区。hc-page 声明为容器查询容器。
                  flex-col + min-h-0：让子页面（如问小P）能撑满高度，
                  而不是自己算高度导致溢出要滚。 */}
              <main className="hc-page flex min-h-0 flex-1 flex-col overflow-y-auto p-5">
                {children}
              </main>
            </div>

            {/* 底部常驻免责条 + 隐私状态条（建议文档 4.3）：14px 常驻，不散落在各卡片底部 */}
            <div
              className={`flex flex-wrap items-center justify-between gap-2 border-t px-5 py-2 text-note ${
                isDark
                  ? 'border-hc-d-line bg-hc-d-card text-slate-300'
                  : 'border-hc-line bg-white text-ink-soft'
              }`}
            >
              <span>本结果仅作健康趋势参考，不构成临床诊断</span>
              <span className="flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-hc-brand-ink" />
                端侧离线 · 数据本地加密
                {drivingLocked && ' · 行车中交互已锁定'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {screenCaption}
    </div>
  );
}
