import type {
  CoachActionId,
  DualTrackScoreBreakdown,
  HealthModuleCard,
  NavTab,
} from '../types/health';

/**
 * 教练式结论生成（建议文档 三、5.1、5.2）
 * 原则：结论优先、数据折叠；第一句话永远是结论，不是数字。
 */

export type VerdictLevel = 'good' | 'watch' | 'risk' | 'building';

export interface CoachActionSpec {
  id: CoachActionId;
  label: string;
  /** 执行后的座舱 / 手机反馈文案 */
  detail: string;
  channel: 'cabin' | 'phone' | 'nav';
  /** 主动作若为「看详情」而非车控动作，则给出跳转目标 */
  navTo?: NavTab;
}

export interface CoachEvidence {
  label: string;
  value: string;
}

export interface CoachAttentionItem {
  id: string;
  title: string;
  detail: string;
  action: CoachActionSpec;
}

export interface CoachVerdict {
  level: VerdictLevel;
  /** 一句话结论，≤25 字，语音播报首句 */
  headline: string;
  /** 依据，最多 2 项 */
  evidence: CoachEvidence[];
  /** 主动作：每屏仅一个主色按钮 */
  primaryAction: CoachActionSpec;
  /** 需要你关注，最多 2 条 */
  attention: CoachAttentionItem[];
}

/** 一键执行动作表：把「建议」变成「车能替你做的事」（建议文档 5.3） */
export const COACH_ACTIONS: Record<CoachActionId, CoachActionSpec> = {
  rest_seat: {
    id: 'rest_seat',
    label: '到家后一键休息模式',
    detail: '到达后座椅自动放倒、氛围灯调暗、播报呼吸引导语，并在 10 分钟后定时提醒',
    channel: 'cabin',
  },
  cabin_vent: {
    id: 'cabin_vent',
    label: '一键切换空调外循环',
    detail: '座舱已切换外循环新风，空调维持 24°C 舒适风量',
    channel: 'cabin',
  },
  nav_service: {
    id: 'nav_service',
    label: '导航到最近服务区',
    detail: '已规划最近安全停靠点：前方 2.4 km 服务区，可补充水分与短暂活动',
    channel: 'nav',
  },
  phone_bedtime: {
    id: 'phone_bedtime',
    label: '手机端 21:30 推送早睡提醒',
    detail: '已排程：今晚 21:30 在车主 APP 推送早睡提醒，可随时取消',
    channel: 'phone',
  },
  breath_guide: {
    id: 'breath_guide',
    label: '播报呼吸放松引导',
    detail: '已开启 4-7-8 呼吸放松语音引导，全程约 2 分钟，无需看屏',
    channel: 'cabin',
  },
  seek_care: {
    id: 'seek_care',
    label: '查看就医指引',
    detail: '已展开就医指引：出现胸痛、持续心悸、呼吸困难等症状，请及时前往正规医疗机构就诊',
    channel: 'nav',
  },
  acknowledge: {
    id: 'acknowledge',
    label: '知道了，保持当前节奏',
    detail: '已记录本次结论，行程后不再重复推送',
    channel: 'cabin',
  },
  view_progress: {
    id: 'view_progress',
    label: '查看建档进度',
    detail: '已打开趋势与多源页，可查看基线累计天数与信号质控',
    channel: 'nav',
    navTo: 'trends_sources',
  },
};

const MODULE_ACTION: Record<HealthModuleCard['id'], CoachActionId> = {
  cardio: 'cabin_vent',
  fatigue: 'rest_seat',
  autonomic: 'breath_guide',
  respiration: 'seek_care',
  sleep: 'phone_bedtime',
  chronic_special: 'seek_care',
};

const ATTENTION_ORDER: HealthModuleCard['id'][] = [
  'cardio',
  'fatigue',
  'autonomic',
  'respiration',
  'sleep',
  'chronic_special',
];

export function buildCoachVerdict(
  score: DualTrackScoreBreakdown,
  modules: HealthModuleCard[],
): CoachVerdict {
  const cardio = modules.find((m) => m.id === 'cardio');
  const autonomic = modules.find((m) => m.id === 'autonomic');

  const evidence: CoachEvidence[] = [];
  if (cardio?.unlocked) evidence.push({ label: '心率', value: cardio.primaryMetric });
  if (autonomic?.unlocked) evidence.push({ label: 'PRV', value: autonomic.primaryMetric });

  const attention: CoachAttentionItem[] = ATTENTION_ORDER.map((id) =>
    modules.find((m) => m.id === id),
  )
    .filter((m): m is HealthModuleCard => !!m && m.unlocked && m.status === 'attention')
    .slice(0, 2)
    .map((m) => ({
      id: m.id,
      title: m.title,
      detail: m.summary,
      action: COACH_ACTIONS[MODULE_ACTION[m.id]],
    }));

  // 高风险显式透传优先，且不被评分平滑掩盖
  const alert = score.highRiskBypassAlerts[0];
  if (alert) {
    const shortTitle = alert.title.includes('：')
      ? (alert.title.split('：').pop() ?? alert.title)
      : alert.title;
    return {
      level: 'risk',
      headline: `${shortTitle}，建议今日复测`,
      evidence,
      primaryAction: COACH_ACTIONS.seek_care,
      attention,
    };
  }

  if (score.isColdStartBuilding) {
    return {
      level: 'building',
      headline: `基线建立中（${score.baselineDays}/7 天），暂不打分`,
      evidence,
      primaryAction: COACH_ACTIONS.view_progress,
      attention,
    };
  }

  if (score.recoveryDirection === 'needs_rest') {
    return {
      level: 'watch',
      headline: '今天恢复不足，建议到家后休息十分钟',
      evidence,
      primaryAction: COACH_ACTIONS.rest_seat,
      attention,
    };
  }

  if (score.recoveryDirection === 'improving') {
    return {
      level: 'good',
      headline: '今天恢复向好，保持当前节奏',
      evidence,
      primaryAction: COACH_ACTIONS.acknowledge,
      attention,
    };
  }

  return {
    level: 'good',
    headline: '今天状态平稳，无需特别处理',
    evidence,
    primaryAction: COACH_ACTIONS.acknowledge,
    attention,
  };
}
