/**
 * 健康形象 —— 数据驱动的身体分区画像。
 *
 * ⚠️ 为什么不是头像：
 *   7 个人的导出包里**都没有头像数据**（Icon 字段全空），
 *   硬塞一张照片/插画头像等于编造用户形象。
 *   所以这里做的是**数据驱动的身体画像**：一张优雅的人体剪影，
 *   把**已判定的维度**画到对应的身体分区上 —— 哪个系统需要留意，一眼能看出来。
 *
 * ⚠️ 颜色 = 该分区里**最严重**的维度状态，不是装饰色：
 *   状态色直接复用全站唯一的 `DIM_STATUS_COLOR`
 *   （src/components/ReportVisuals.tsx，与分数环、维度状态条同一套口径），
 *   颜色色板不在这里另起一套。
 *
 * ⚠️ 颜色**不能是唯一信息载体**：
 *   - 形状本身是一个连续剪影，不是彩色方块拼贴；
 *   - 分区用「渐变浓度 + 柔和过渡」表达严重度（越重越浓、边缘越硬）；
 *   - `HcPortraitLegend` 给每个分区配**文字状态**（在常见区间 / 需留意 / 需关注 / 无数据）；
 *   - 需关注分区额外有一圈柔光，灰度下也能分辨。
 *
 * ⚠️ 不用「生物年龄」之类概念，也不做任何诊断暗示：
 *   这里只把**已判定的维度**画在对应位置，措辞一律是「区间 / 需留意 / 需关注 / 无数据」。
 */
import { useId } from 'react';
import type { WatchDimStatus } from '../../types/watchReport';
import { DIM_STATUS_COLOR } from '../../components/ReportVisuals';

/* ══════════════════════════════════════════════════════════════
   一、分区映射
   ══════════════════════════════════════════════════════════════ */

export type BodyRegion = 'head' | 'chest' | 'belly' | 'arm' | 'leg';

/** 维度 key → 身体分区。手臂没有对应维度，保持不着色。 */
export const DIM_REGION: Record<string, BodyRegion> = {
  sleep: 'head',
  temp: 'head',
  cardio: 'chest',
  respiration: 'chest',
  spo2: 'chest',
  hrv: 'chest',
  stress: 'belly',
  activity: 'leg',
};

/** 分区 → 该分区涉及的维度（图例里写清楚，避免被当成装饰插画）。 */
export const REGION_LABELS: Record<BodyRegion, string> = {
  head: '睡眠 / 体温',
  chest: '心率 / 呼吸 / 血氧 / 自主神经',
  belly: '压力',
  arm: '手臂',
  leg: '活动与运动',
};

/** 图例用的状态措辞（与全站状态语义一致，不做诊断暗示）。 */
export const PORTRAIT_STATUS_LABEL: Record<WatchDimStatus, string> = {
  ok: '在常见区间',
  notice: '需留意',
  attention: '需关注',
  missing: '无数据',
  not_judged: '不判定',
  insufficient: '数据不足',
};

export interface RegionStatus {
  region: BodyRegion;
  /** 该分区里最严重的维度状态 */
  status: WatchDimStatus;
  /** 该分区涉及的维度标题（图例/tooltip 用） */
  dims: string[];
}

/** 严重度排序：同一个分区取最严重的那个来着色，口径与报告页一致。 */
const STATUS_RANK: Record<string, number> = {
  attention: 4,
  notice: 3,
  ok: 2,
  insufficient: 1,
  not_judged: 1,
  missing: 0,
};

/** 分区在图例里的展示顺序（从上到下）。 */
const REGION_ORDER: BodyRegion[] = ['head', 'chest', 'belly', 'arm', 'leg'];

/**
 * 从维度列表算出各分区的状态。
 *
 * ⚠️ 一个分区可能有多个维度（胸部分心血管/呼吸/血氧/自主神经）——
 *    取**最严重**的那个着色，同一分区不会给出矛盾的整体印象。
 */
export function computeRegions(
  dims: Array<{ key: string; title: string; status: WatchDimStatus }>,
): RegionStatus[] {
  const map = new Map<BodyRegion, RegionStatus>();
  for (const r of REGION_ORDER) map.set(r, { region: r, status: 'missing', dims: [] });
  for (const d of dims) {
    const region = DIM_REGION[d.key];
    if (!region) continue;
    const cur = map.get(region)!;
    cur.dims.push(d.title);
    if (STATUS_RANK[d.status] > STATUS_RANK[cur.status]) cur.status = d.status;
  }
  return REGION_ORDER.map((r) => map.get(r)!);
}

/** 分区状态色（复用全站唯一的状态色表，主题切换自动跟随）。 */
export function regionFill(status: WatchDimStatus): string {
  return DIM_STATUS_COLOR[status] ?? DIM_STATUS_COLOR.missing;
}

/** 状态文案。 */
export function statusText(status: WatchDimStatus): string {
  return PORTRAIT_STATUS_LABEL[status] ?? PORTRAIT_STATUS_LABEL.missing;
}

/* ══════════════════════════════════════════════════════════════
   二、几何（viewBox 0 0 120 260）
   ──────────────────────────────────────────────────────────────
   比例按 ~7.5 头身设计：头 8→42，颈 38→52，肩 62，
   胸 62→104，腰 111，髋 130，膝 180，踝 233，脚 246。
   全轮廓用三次贝塞尔曲线，没有一处直角/矩形条。
   ══════════════════════════════════════════════════════════════ */

/**
 * 头 + 颈：一条闭合轮廓（不是"圆脑袋 + 矩形脖子"两个形状叠上去）。
 * 下颌角在 y=41，颈根在 y=52 → 可见颈长 ≈ 8~11 单位，与头高（34）成比例。
 */
const HEAD_D =
  'M 51.2 53 ' +
  'C 51.4 48 50.2 44.4 48.9 41 ' +
  'C 46.6 37.9 45.4 33.4 45.4 27.6 ' +
  'C 45.4 16.2 51.9 7.2 60 7.2 ' +
  'C 68.1 7.2 74.6 16.2 74.6 27.6 ' +
  'C 74.6 33.4 73.4 37.9 71.1 41 ' +
  'C 69.8 44.4 68.6 48 68.8 53 ' +
  'C 66.6 56.4 63.4 57.2 60 57.2 ' +
  'C 56.6 57.2 53.4 56.4 51.2 53 Z';

/** 头部轮廓：闭合一圈（含下颌底弧 —— 下颌有拐角，不再是"鸡蛋头"）。 */
const HEAD_STROKE_D =
  'M 48.9 41 ' +
  'C 46.6 37.9 45.4 33.4 45.4 27.6 ' +
  'C 45.4 16.2 51.9 7.2 60 7.2 ' +
  'C 68.1 7.2 74.6 16.2 74.6 27.6 ' +
  'C 74.6 33.4 73.4 37.9 71.1 41 ' +
  'C 68.6 43.2 64.4 45.6 60 45.6 ' +
  'C 55.6 45.6 51.4 43.2 48.9 41 Z';

/** 颈部两侧：下颌角 → 颈根（两段独立子路径）。 */
const NECK_STROKE_D =
  'M 48.9 41 C 49.8 44.4 50.6 48.4 51.2 53 ' +
  'M 71.1 41 C 70.2 44.4 69.4 48.4 68.8 53';

/** 躯干：颈 → 斜方肌 → 肩 → 胸 → 腰 → 髋。底边与大腿顶边重叠，不留缝。 */
const TORSO_D =
  'M 51.1 52 ' +
  'C 51.3 55 50.9 57.4 49.8 59.4 ' +
  'C 44.6 60.8 38.6 60.6 34.9 63.6 ' +
  'C 32.4 66.2 32.4 71.4 33.1 77.8 ' +
  'C 34.3 90.2 36.2 101.2 38.2 111.2 ' +
  'C 39.4 118 40.2 124.2 40.6 130.2 ' +
  'C 41 135.2 41.2 138.4 41.6 142 ' +
  'C 48 144.8 72 144.8 78.4 142 ' +
  'C 78.8 138.4 79 135.2 79.4 130.2 ' +
  'C 79.8 124.2 80.6 118 81.8 111.2 ' +
  'C 83.8 101.2 85.7 90.2 86.9 77.8 ' +
  'C 87.6 71.4 87.6 66.2 85.1 63.6 ' +
  'C 81.4 60.6 75.4 60.8 70.2 59.4 ' +
  'C 69.1 57.4 68.7 55 68.9 52 ' +
  'C 66.9 51 53.1 51 51.1 52 Z';

/** 躯干的**可见**描边：髋 → 侧线 → 颈根 → 侧线 → 髋（不画髋部横线）。 */
const TORSO_STROKE_D =
  'M 41.6 142 ' +
  'C 41.2 138.4 41 135.2 40.6 130.2 ' +
  'C 40.2 124.2 39.4 118 38.2 111.2 ' +
  'C 36.2 101.2 34.3 90.2 33.1 77.8 ' +
  'C 32.4 71.4 32.4 66.2 34.9 63.6 ' +
  'C 38.6 60.6 44.6 60.8 49.8 59.4 ' +
  'C 50.9 57.4 51.3 55 51.1 52 ' +
  'C 53.1 51 66.9 51 68.9 52 ' +
  'C 68.7 55 69.1 57.4 70.2 59.4 ' +
  'C 75.4 60.8 81.4 60.6 85.1 63.6 ' +
  'C 87.6 66.2 87.6 71.4 86.9 77.8 ' +
  'C 85.7 90.2 83.8 101.2 81.8 111.2 ' +
  'C 80.6 118 79.8 124.2 79.4 130.2 ' +
  'C 79 135.2 78.8 138.4 78.4 142';

/** 右腿（含脚）。左腿用镜像 transform，保证严格对称。 */
const LEG_R_D =
  'M 60.8 140 ' +
  'C 60.5 154 60.4 168 60.6 182 ' +
  'C 60.8 196 61 210 61.3 223 ' +
  'C 61.4 229 61.5 233 61.7 236 ' +
  'C 62 239.2 63 242 64.4 244 ' +
  'C 65.8 246 67.6 246.6 69 246 ' +
  'C 70.4 245.4 71 243.6 71.2 241 ' +
  'C 71.4 237.6 71.4 233 71.5 228 ' +
  'C 71.9 212 72.5 196 73.2 180 ' +
  'C 74 162 75.2 148 78.4 140 ' +
  'C 73 142.6 66 142.6 60.8 140 Z';

/** 右腿的**可见**描边：外上 → 外缘 → 脚 → 内缘 → 内上（不画大腿顶边）。 */
const LEG_R_STROKE_D =
  'M 78.4 140 ' +
  'C 75.2 148 74 162 73.2 180 ' +
  'C 72.5 196 71.9 212 71.5 228 ' +
  'C 71.4 233 71.4 237.6 71.2 241 ' +
  'C 71 243.6 70.4 245.4 69 246 ' +
  'C 67.6 246.6 65.8 246 64.4 244 ' +
  'C 63 242 62 239.2 61.7 236 ' +
  'C 61.5 233 61.4 229 61.3 223 ' +
  'C 61 210 60.8 196 60.6 182 ' +
  'C 60.4 168 60.5 154 60.8 140';

/**
 * 右臂：肩头 → 上臂 → 肘 → 前臂 → 手。
 * ⚠️ 关键：**内缘贴着躯干走**，腋下与躯干重叠、手臂从身后伸出，
 *    只留 1~4 单位的细缝做分界 —— 早先留了 13 单位的缝，
 *    手臂就成了两根悬空的"面条"，这是第一版最难看的地方。
 *    上臂宽 ≈ 13 单位（肩宽 52 的 1/4），肘/腕逐级收细。
 */
const ARM_R_D =
  'M 78.6 61.5 ' +
  'C 82.6 58.6 87.4 59.4 90.4 63.6 ' +
  'C 93.4 68.6 95 74 95.5 84 ' +
  'C 96.2 98 95.4 112 93.8 126 ' +
  'C 93 134 92 142 91 148 ' +
  'C 90.4 152 89.4 155 87.8 155.6 ' +
  'C 86.2 156.2 84.8 154.8 84.2 152.4 ' +
  'C 83.4 149 83 145 82.8 140 ' +
  'C 82.4 128 82.6 114 83 100 ' +
  'C 83.3 90 82.8 78 79.8 70.4 ' +
  'C 78.4 66 78.4 63 78.6 61.5 Z';

/* 分区着色区域（会被裁剪到身体轮廓内，所以画得宽松一点没关系） */

/** 头区（下巴处收口，脖子不参与头部着色）。 */
const REGION_HEAD_D =
  'M 48.9 41 ' +
  'C 46.6 37.9 45.4 33.4 45.4 27.6 ' +
  'C 45.4 16.2 51.9 7.2 60 7.2 ' +
  'C 68.1 7.2 74.6 16.2 74.6 27.6 ' +
  'C 74.6 33.4 73.4 37.9 71.1 41 ' +
  'C 68.6 43.2 64.4 45.6 60 45.6 ' +
  'C 55.6 45.6 51.4 43.2 48.9 41 Z';

/** 胸区：心率 / 呼吸 / 血氧 / 自主神经（上缘压在领口之下，不爬到脖子上）。 */
const REGION_CHEST_D =
  'M 37 54 ' +
  'C 44 50 76 50 83 54 ' +
  'C 86 66.5 85.5 88 82 104 ' +
  'C 66 108 54 108 38 104 ' +
  'C 34.5 88 34 66.5 37 54 Z';

/** 腹区：压力。 */
const REGION_BELLY_D =
  'M 38 100 ' +
  'C 54 106 66 106 82 100 ' +
  'C 83.5 116 82.5 132 80.5 144 ' +
  'C 66 148 54 148 39.5 144 ' +
  'C 37.5 132 36.5 116 38 100 Z';

/** 腿区：活动与运动。 */
const REGION_LEG_D = 'M 39 138 C 52 145 68 145 81 138 L 81 250 L 39 250 Z';

/**
 * 分区渐变（userSpaceOnUse，纵向柔化过渡）。
 * 每一档是 [相对位置, 相对浓度]：两端留出过渡区，
 * 让相邻分区自然衔接，而不是一条硬边分界。
 */
const REGION_GRADIENT: Record<
  'head' | 'chest' | 'belly' | 'leg',
  { span: [number, number]; stops: Array<[number, number]> }
> = {
  head: { span: [6, 44], stops: [[0, 0.85], [0.55, 1], [1, 0.06]] },
  chest: { span: [46, 112], stops: [[0, 0.06], [0.2, 1], [0.8, 1], [1, 0.08]] },
  belly: { span: [98, 152], stops: [[0, 0.06], [0.22, 1], [0.82, 1], [1, 0.1]] },
  leg: { span: [136, 252], stops: [[0, 0.06], [0.16, 1], [0.94, 1], [1, 0.5]] },
};

/**
 * 状态的着色浓度：越严重越浓。
 * ⚠️ ok 与 notice 都是青色系（站点的状态色就是这样定的），
 *    所以靠**浓度差**把它们分开：ok 淡、notice 浓、attention 最浓 + 柔光。
 */
const STATUS_PEAK: Record<string, number> = {
  ok: 0.52,
  notice: 0.92,
  attention: 1,
  missing: 0.5,
  not_judged: 0.42,
  insufficient: 0.42,
};

/* ══════════════════════════════════════════════════════════════
   三、组件
   ══════════════════════════════════════════════════════════════ */

export interface HcBodyPortraitProps {
  /** 分区状态（用 computeRegions 从维度算） */
  regions: RegionStatus[];
  /** 深色底 */
  isDark?: boolean;
  /** 宽度（高度按 viewBox 比例自动换算） */
  size?: number;
  className?: string;
  /** 无障碍播报文本；不传则按分区状态自动生成 */
  ariaLabel?: string;
}

/**
 * 健康形象 —— 人体剪影 + 分区着色。
 *
 * 画法：一条**连续的贝塞尔剪影**（头颈 / 躯干 / 双臂 / 双腿），
 * 分区颜色用**纵向渐变 + 柔化边缘**画在剪影内部，
 * 再叠一层统一的高光/暗部做出体积感 —— 不是彩色方块拼贴。
 */
export function HcBodyPortrait({
  regions,
  isDark = false,
  size = 120,
  className,
  ariaLabel,
}: HcBodyPortraitProps) {
  const raw = useId();
  const uid = `p${raw.replace(/[^a-zA-Z0-9]/g, '')}`;

  const statusOf = (r: BodyRegion): WatchDimStatus =>
    regions.find((x) => x.region === r)?.status ?? 'missing';

  const headC = regionFill(statusOf('head'));
  const chestC = regionFill(statusOf('chest'));
  const bellyC = regionFill(statusOf('belly'));
  const legC = regionFill(statusOf('leg'));

  const base = isDark ? 'var(--hc-card)' : 'var(--hc-line)';
  const outline = 'var(--hc-ink)';
  const outlineOpacity = isDark ? 0.32 : 0.4;
  const seamOpacity = isDark ? 0.16 : 0.13;

  const height = Math.round((size * 260) / 120);

  const described = regions
    .filter((r) => r.dims.length > 0)
    .map((r) => `${REGION_LABELS[r.region]} ${statusText(r.status)}`)
    .join('；');
  const label = ariaLabel ?? `健康形象：按身体分区显示各系统状态。${described}`;

  /* 需要关注的分区额外给一圈柔光 —— 灰度下也能分辨严重度 */
  const halos: Array<{ d: string; color: string; key: string }> = [];
  if (statusOf('head') === 'attention')
    halos.push({ key: 'head', d: REGION_HEAD_D, color: headC });
  if (statusOf('chest') === 'attention')
    halos.push({ key: 'chest', d: REGION_CHEST_D, color: chestC });
  if (statusOf('belly') === 'attention')
    halos.push({ key: 'belly', d: REGION_BELLY_D, color: bellyC });

  const grad = (
    id: string,
    color: string,
    peak: number,
    cfg: { span: [number, number]; stops: Array<[number, number]> },
  ) => (
    <linearGradient
      id={`${uid}-${id}`}
      x1="0"
      y1={cfg.span[0]}
      x2="0"
      y2={cfg.span[1]}
      gradientUnits="userSpaceOnUse"
    >
      {cfg.stops.map(([offset, a]) => (
        <stop key={offset} offset={offset} stopColor={color} stopOpacity={peak * a} />
      ))}
    </linearGradient>
  );

  const peakOf = (c: string) => STATUS_PEAK[c] ?? 0.6;

  return (
    <svg
      width={size}
      height={height}
      viewBox="0 0 120 260"
      role="img"
      aria-label={label}
      className={className ?? 'shrink-0'}
    >
      <defs>
        {/* 身体（含手臂）—— 底色与高光的裁剪区 */}
        <clipPath id={`${uid}-body`}>
          <path d={TORSO_D} />
          <path d={HEAD_D} />
          <path d={LEG_R_D} />
          <path d={LEG_R_D} transform="translate(120,0) scale(-1,1)" />
          <path d={ARM_R_D} />
          <path d={ARM_R_D} transform="translate(120,0) scale(-1,1)" />
        </clipPath>
        {/* 躯干+头+腿（不含手臂）—— 区域着色的裁剪区，手臂不参与着色 */}
        <clipPath id={`${uid}-core`}>
          <path d={TORSO_D} />
          <path d={HEAD_D} />
          <path d={LEG_R_D} />
          <path d={LEG_R_D} transform="translate(120,0) scale(-1,1)" />
        </clipPath>
        {/* 去掉躯干 —— 让头/腿/臂的描边在躯干底下收口，不画出多余接缝 */}
        <mask id={`${uid}-cut`}>
          <rect x="0" y="0" width="120" height="260" fill="#fff" />
          <path d={TORSO_D} fill="#000" />
        </mask>

        {grad('head', headC, peakOf(headC), REGION_GRADIENT.head)}
        {grad('chest', chestC, peakOf(chestC), REGION_GRADIENT.chest)}
        {grad('belly', bellyC, peakOf(bellyC), REGION_GRADIENT.belly)}
        {grad('leg', legC, peakOf(legC), REGION_GRADIENT.leg)}

        {/* 统一高光：左上受光、右下压暗，给剪影体积感 */}
        <linearGradient id={`${uid}-sheen`} x1="0.1" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity={isDark ? 0.12 : 0.3} />
          <stop offset="0.42" stopColor="#fff" stopOpacity={isDark ? 0.03 : 0.07} />
          <stop offset="0.72" stopColor="#000" stopOpacity={isDark ? 0.14 : 0.04} />
          <stop offset="1" stopColor="#000" stopOpacity={isDark ? 0.3 : 0.1} />
        </linearGradient>

        <filter id={`${uid}-soft`} x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <filter id={`${uid}-ground`} x="-60%" y="-160%" width="220%" height="420%">
          <feGaussianBlur stdDeviation="3.4" />
        </filter>
      </defs>

      {/* 落地投影：让人像不是"贴"在底色上 */}
      <ellipse
        cx="60"
        cy="250"
        rx="30"
        ry="4.5"
        fill={outline}
        opacity={isDark ? 0.22 : 0.16}
        filter={`url(#${uid}-ground)`}
      />

      {/* 需关注分区的柔光（在身体之外，透出一点边缘） */}
      {halos.map((h) => (
        <path
          key={h.key}
          d={h.d}
          fill={h.color}
          opacity="0.18"
          filter={`url(#${uid}-soft)`}
        />
      ))}

      {/* 身体底色 */}
      <g clipPath={`url(#${uid}-body)`}>
        <rect x="0" y="0" width="120" height="260" fill={base} />
      </g>

      {/* 分区着色（裁剪在躯干+头+腿内，手臂保持底色） */}
      <g clipPath={`url(#${uid}-core)`}>
        <path d={REGION_HEAD_D} fill={`url(#${uid}-head)`} />
        <path d={REGION_CHEST_D} fill={`url(#${uid}-chest)`} />
        <path d={REGION_BELLY_D} fill={`url(#${uid}-belly)`} />
        <path d={REGION_LEG_D} fill={`url(#${uid}-leg)`} />
      </g>

      {/* 统一高光 + 体积 */}
      <g clipPath={`url(#${uid}-body)`}>
        <rect x="0" y="0" width="120" height="260" fill={`url(#${uid}-sheen)`} />
      </g>

      {/* 分区之间的极淡分隔线（解剖感，不是硬边框） */}
      <g clipPath={`url(#${uid}-core)`} fill="none" stroke={outline} strokeOpacity={seamOpacity} strokeWidth="1">
        <path d="M 36 104 C 50 108 70 108 84 104" />
        <path d="M 40 146 C 52 150 68 150 80 146" />
      </g>

      {/* 描边：先画会被躯干遮住的部分（头/腿/臂），再画躯干轮廓 */}
      <g
        mask={`url(#${uid}-cut)`}
        fill="none"
        stroke={outline}
        strokeOpacity={outlineOpacity}
        strokeWidth="1.15"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={ARM_R_D} />
        <path d={ARM_R_D} transform="translate(120,0) scale(-1,1)" />
        <path d={HEAD_STROKE_D} />
        <path d={NECK_STROKE_D} />
        <path d={LEG_R_STROKE_D} />
        <path d={LEG_R_STROKE_D} transform="translate(120,0) scale(-1,1)" />
      </g>
      <path
        d={TORSO_STROKE_D}
        fill="none"
        stroke={outline}
        strokeOpacity={outlineOpacity}
        strokeWidth="1.15"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ══════════════════════════════════════════════════════════════
   四、图例（颜色之外必须有可读文字）
   ══════════════════════════════════════════════════════════════ */

export interface HcPortraitLegendProps {
  regions: RegionStatus[];
  /** 额外说明（例如未接入的维度数量） */
  footnote?: string;
}

/**
 * 分区图例。
 *
 * ⚠️ 颜色不是唯一信息载体：每一行都带**状态文字**和**维度名**，
 *    灰度打印、色觉差异下都读得懂。
 */
export function HcPortraitLegend({ regions, footnote }: HcPortraitLegendProps) {
  const shown = regions.filter((r) => r.dims.length > 0);
  return (
    <ul className="min-w-0 flex-1 space-y-1.5">
      {shown.map((r) => (
        <li key={r.region} className="flex items-start gap-2">
          <span
            aria-hidden
            className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: regionFill(r.status) }}
          />
          <span className="min-w-0">
            <span className="block text-meta font-semibold text-hc-ink">
              {REGION_LABELS[r.region]}
            </span>
            <span className="block text-fine text-hc-ink-mute">
              {statusText(r.status)}
              {r.dims.length > 1 ? ` · ${r.dims.join('、')}` : ''}
            </span>
          </span>
        </li>
      ))}
      {footnote && <li className="pt-1 text-fine leading-snug text-hc-ink-mute">{footnote}</li>}
    </ul>
  );
}

export interface HcBodyPortraitCardProps {
  regions: RegionStatus[];
  isDark?: boolean;
  size?: number;
  title?: string;
  footnote?: string;
}

/** 健康形象卡：剪影 + 图例（图例自带文字，颜色只是辅助）。 */
export function HcBodyPortraitCard({
  regions,
  isDark = false,
  size = 96,
  title = '健康形象',
  footnote,
}: HcBodyPortraitCardProps) {
  return (
    <div
      className={`rounded-[14px] border px-3 py-2.5 ${
        isDark ? 'border-hc-d-line bg-hc-d-sunken/40' : 'border-hc-line bg-hc-sunken/40'
      }`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-meta font-bold text-hc-ink">{title}</span>
        <span className="shrink-0 text-fine text-hc-ink-mute">按系统着色</span>
      </div>
      <div className="mt-2 flex items-start gap-3">
        <HcBodyPortrait regions={regions} isDark={isDark} size={size} />
        <HcPortraitLegend regions={regions} footnote={footnote} />
      </div>
    </div>
  );
}
