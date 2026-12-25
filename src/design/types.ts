/**
 * 健康管家设计系统 · 组件契约
 *
 * 这些类型是「数据无关」的边界：UI 只依赖这些 props，
 * 数据文档到位后按契约填充即可，不需要改组件。
 */

/**
 * 统一状态。优先级：error > loading > empty > not-judged > partial > missing > normal
 *
 * 为什么需要 7 个而不是 2 个（有无数据）：
 * 7 位受试者的数据类型从 5 种到 41 种不等，
 * 「无数据」是常态；而「无数据」和「数据不足」和「这条不判定」是三件不同的事——
 * 混成一个「暂无」会丢掉最重要的信息。
 */
export type HcStatus =
  'normal' | 'partial' | 'empty' | 'not-judged' | 'missing' | 'loading' | 'error';

export const HC_STATUS_PRIORITY: Record<HcStatus, number> = {
  error: 7,
  loading: 6,
  empty: 5,
  'not-judged': 4,
  partial: 3,
  missing: 2,
  normal: 1,
};

/** 取优先级最高的状态用于渲染。 */
export function dominantStatus(statuses: HcStatus[]): HcStatus {
  if (statuses.length === 0) return 'normal';
  return statuses.reduce((a, b) => (HC_STATUS_PRIORITY[a] >= HC_STATUS_PRIORITY[b] ? a : b));
}

/** 语义等级：决定颜色。默认中性，只有真正需要行动时才升级。 */
export type HcLevel = 'ok' | 'notice' | 'risk' | 'neutral';

/** 总分环。 */
export interface ScoreRingProps {
  /** 分数。null = 不给分（数据不足），此时改画覆盖率说明。 */
  value: number | null;
  /** 置信区间 [下界, 上界]。null = 未计算，不显示区间。 */
  ci?: [number, number] | null;
  /** 0–100 满量程。 */
  max?: number;
  level?: HcLevel;
  /** 固定口径声明。不可省略 —— 防止分数被误读为健康评级。 */
  caption: string;
  /** value 为 null 时的说明。 */
  reason?: string;
  /** 无障碍播报文本。 */
  ariaLabel?: string;
  /** sm = 窄容器（手机竖屏），md = 宽容器（车机）。 */
  size?: 'xs' | 'sm' | 'md';
}

/** 覆盖率。 */
export interface CoverageBarProps {
  /**
   * 主口径覆盖率（0–100）。
   * ⚠️ 必须是**维度权重覆盖率**，不是天数覆盖率 ——
   * 两者数值不同，同屏出现两个「覆盖率」会让用户困惑。
   */
  pct: number;
  /** 天数覆盖，作为次要说明。 */
  covered?: number;
  total?: number;
  /** 分项明细。每项独立状态。 */
  items?: {
    label: string;
    covered: number;
    total: number;
    status: HcStatus;
  }[];
  note?: string;
  /** 补充数据入口。 */
  actions?: { label: string; onClick: () => void }[];
  /** 分项默认展开。false 时只显示摘要 + 展开按钮。 */
  expanded?: boolean;
  onToggle?: () => void;
  /**
   * 紧凑模式（车机首屏用）：压成一行，省约 150px 垂直空间。
   * 展开态原来占 210px，把下面的结论卡挤出可视区（实测只显示 62%）。
   */
  compact?: boolean;
}

/** 一句话总评。 */
export interface HeadlineProps {
  text: string;
  /** 需要高亮的关键片段（如具体数值）。 */
  emphasis?: string[];
  level?: HcLevel;
  /** hero = 报告首屏；lead = 卡片内，更紧凑。 */
  size?: 'hero' | 'lead';
}

/** 异常摘要卡。 */
export interface AlertCardProps {
  name: string;
  value: string;
  /** 与基线的差。 */
  delta?: string;
  status: 'notice' | 'risk' | 'not-judged';
  /** 解释「为什么」。 */
  why: string;
  /** 「不能归因什么」。必填 —— 每条异常都要说清边界。 */
  limit: string;
  action?: { label: string; onClick: () => void };
}

/** 证据面板：来源 / 口径 / 覆盖率 / 文献。 */
export interface EvidencePanelProps {
  /** 数据来源，如「可穿戴设备健康」。 */
  source?: string;
  /** 具体来源表，如「resting_heart_rate.csv · 同日多条取中位数」。 */
  method?: string;
  coverage?: { covered: number; total: number };
  /** 文献引用，带链接。 */
  refs?: { title: string; url?: string }[];
  /** 口径版本号，用于复现。 */
  revision?: string;
  /** 状态。 */
  status?: HcStatus;
  /** 无数据时的说明。 */
  emptyText?: string;
}

/** 行车态卡片。 */
export type DriverState = 'recording' | 'silent' | 'lost' | 'stopped' | 'ended' | 'blocked';

export const DRIVER_STATE_TEXT: Record<DriverState, string> = {
  recording: '记录中',
  silent: '复杂路况 · 静默记录中',
  lost: '信号受限 · 暂无有效读数',
  stopped: '采集已停止',
  ended: '行程已结束',
  blocked: '本次未采集',
};

export interface DriverCardProps {
  state: DriverState;
  metrics?: { label: string; value: number | null; unit: string }[];
  /** 停止 / 恢复采集。 */
  onStop?: () => void;
  onResume?: () => void;
  /** 有乘客：卡片默认收起，避免暴露健康信息。 */
  passengerPresent?: boolean;
}

/** 健康模块。 */
export interface ModuleGridProps {
  modules: {
    key: string;
    title: string;
    status: HcStatus;
    summary?: string;
    /** 空状态时说明「需要什么」。 */
    needs?: string[];
    /** 补充数据入口。 */
    action?: { label: string; onClick: () => void };
  }[];
}

/** 趋势图。 */
export interface TrendChartProps {
  series: {
    label: string;
    points: (number | null)[];
    /** solid = 本周；dashed = 上周。灰度相邻差不足时靠线型区分。 */
    style: 'solid' | 'dashed';
  }[];
  /** 个人基线带 P25–P75。 */
  band?: {
    low: (number | null)[];
    high: (number | null)[];
    label: string;
  };
  labels: string[];
  selectedIndex?: number;
  onSelect?: (index: number) => void;
  unit: string;
  height?: number;
  emptyText?: string;
}

/** 分维得分条。 */
export interface DimBarProps {
  label: string;
  /** null = 不判定。 */
  score: number | null;
  max?: number;
  /** 不判定的原因。 */
  reason?: string;
  onClick?: () => void;
}

/** 扣分因子行。 */
export interface FactorRowProps {
  /** 正数表示扣了多少分。 */
  penalty: number;
  title: string;
  /** 为什么扣。 */
  basis: string;
  /** 数据怎么处理来的（来源表 + 规则）。 */
  method?: string;
}

/** 统计表。 */
export interface StatTableProps {
  columns: {
    key: string;
    label: string;
    align?: 'left' | 'right';
    /** null 显示 —，不显示 0。 */
    format?: 'number' | 'time' | 'text';
  }[];
  rows: Record<string, string | number | null>[];
  footnote?: string;
}

/** 建议与行动。 */
export interface ActionBarProps {
  text: string;
  /** 主动作：复测 / 贴士 / 问诊。 */
  actions?: { key: string; label: string; onClick: () => void }[];
  /** 次动作：关注这项 / 问小P。 */
  secondary?: { key: string; label: string; onClick: () => void }[];
}
