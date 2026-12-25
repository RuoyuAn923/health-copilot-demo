/** 页面共用的常量：等级配色、指标卡规格、卡片样式。 */
import {
  Activity,
  Droplets,
  Footprints,
  HeartPulse,
  MoonStar,
  Sparkles,
  Sun,
  Timer,
  Wind,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { WatchGrade } from '../../src/types/watchReport';

export const GRADE_META: Record<WatchGrade, { label: string; chip: string; ring: string; ringDark: string; soft: string }> = {
  ok: {
    label: '平稳',
    chip: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    ring: '#0D9488',
    ringDark: '#2DD4BF',
    soft: '#CCFBF1',
  },
  notice: {
    label: '提示',
    chip: 'border-sky-200 bg-sky-50 text-sky-700',
    ring: '#0284C7',
    ringDark: '#38BDF8',
    soft: '#E0F2FE',
  },
  attention: {
    label: '关注',
    chip: 'border-amber-200 bg-amber-50 text-amber-700',
    ring: '#D97706',
    ringDark: '#FBBF24',
    soft: '#FEF3C7',
  },
  insufficient: {
    label: '数据不足',
    chip: 'border-[#D3E0EB] bg-[#E8F0F8] text-ink-soft',
    ring: '#94A3B8',
    ringDark: '#CBD5E1',
    soft: '#E2E8F0',
  },
};

export interface CardSpec {
  field: string;
  label: string;
  unit: string;
  digits: number;
  icon: LucideIcon;
  color: string;
  /** 面积折线 / 柱状（柱状一律从 0 起画） */
  chart: 'area' | 'bar';
  /** 数值旁的换算说明 */
  alt?: (v: number) => string;
  /** 平台专有指标：不参与任何评分，只作说明与纵向比较 */
  platform?: boolean;
}

/** 指标卡优先级：按此顺序取前 6 个有逐日数据的指标。 */
export const CARD_SPECS: CardSpec[] = [
  { field: 'rhr', label: '静息心率', unit: '次/分', digits: 1, icon: HeartPulse, color: '#E11D48', chart: 'area' },
  {
    field: 'sleepMin',
    label: '睡眠时长',
    unit: '分钟',
    digits: 0,
    icon: MoonStar,
    color: '#6366F1',
    chart: 'bar',
    alt: (v) => `≈ ${(v / 60).toFixed(1)} 小时`,
  },
  { field: 'steps', label: '日步数', unit: '步', digits: 0, icon: Footprints, color: '#0D9488', chart: 'bar' },
  { field: 'spo2Avg', label: '平均血氧', unit: '%', digits: 1, icon: Droplets, color: '#0EA5E9', chart: 'bar' },
  { field: 'respRate', label: '呼吸率', unit: '次/分', digits: 1, icon: Wind, color: '#14B8A6', chart: 'area' },
  { field: 'sdnn', label: 'SDNN', unit: 'ms', digits: 1, icon: Activity, color: '#8B5CF6', chart: 'area' },
  { field: 'hrAvg', label: '日均心率', unit: '次/分', digits: 1, icon: HeartPulse, color: '#F43F5E', chart: 'area' },
  { field: 'exerciseMin', label: '锻炼时长', unit: '分钟', digits: 0, icon: Timer, color: '#F59E0B', chart: 'bar' },
  { field: 'spo2Min', label: '最低血氧', unit: '%', digits: 1, icon: Droplets, color: '#0284C7', chart: 'bar' },
  // 以下为平台专有指标：只在该平台导出里有数据时才出现
  { field: 'recovery', label: '平台恢复分', unit: '分', digits: 1, icon: Sparkles, color: '#0EA5E9', chart: 'area', platform: true },
  { field: 'strain', label: '平台日负荷', unit: '分', digits: 1, icon: Zap, color: '#F59E0B', chart: 'bar', platform: true },
  { field: 'hrvMs', label: '心率变异性', unit: 'ms', digits: 1, icon: Activity, color: '#8B5CF6', chart: 'area', platform: true },
  { field: 'vitality', label: '平台活力值', unit: '分', digits: 1, icon: Sparkles, color: '#14B8A6', chart: 'area', platform: true },
  { field: 'daylightMin', label: '日照时长', unit: '分钟', digits: 0, icon: Sun, color: '#F59E0B', chart: 'bar', platform: true },
];

export const COMPLETENESS_ROWS: { field: string; label: string }[] = [
  { field: 'rhr', label: '静息心率' },
  { field: 'hrAvg', label: '日均心率' },
  { field: 'steps', label: '步数' },
  { field: 'sleepMin', label: '睡眠时长' },
  { field: 'spo2Avg', label: '平均血氧' },
  { field: 'respRate', label: '呼吸率' },
  { field: 'sdnn', label: 'SDNN' },
  { field: 'exerciseMin', label: '锻炼时长' },
];

export const CARD = 'card text-ink';
export const SUB = 'text-ink-muted';

/**
 * 三段式分组：车端可直接采集的基础三类指标 / 需要多源数据接入的进阶指标 /
 * 既不属于前两类但导出里确实有的数据（平台专有指标等）。
 */
export const DIM_GROUPS: {
  key: string;
  title: string;
  desc: string;
  dims: string[];
}[] = [
  {
    key: 'basic',
    title: '基础健康分析',
    desc: '心率、心率变异性、呼吸三类指标，车端可直接采集',
    dims: ['cardio', 'hrv', 'respiration'],
  },
  {
    key: 'advanced',
    title: '进阶健康分析',
    desc: '睡眠、血氧、活动与运动、体温、压力，需要多源数据接入后综合分析',
    dims: ['sleep', 'spo2', 'activity', 'temp', 'stress'],
  },
];

/** 维度顺序（与评分权重表一致）。 */
export const DIM_ORDER = [
  'cardio',
  'sleep',
  'spo2',
  'activity',
  'hrv',
  'respiration',
  'temp',
  'stress',
];
