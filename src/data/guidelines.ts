import type { GuidelineSnippet } from '../types/health';

export const MEDICAL_GUIDELINES: Record<string, GuidelineSnippet> = {
  htn_2024: {
    id: 'htn_2024',
    title: '《中国高血压防治指南（2024 年修订版）》',
    organization: '中国高血压防治指南修订委员会',
    year: 2024,
    category: 'hypertension',
    excerpt:
      '家庭血压监测建议每日早晚各测量 2–3 次，取平均值；连续家庭自测血压均值 ≥135/85 mmHg 或晨峰血压显著波动时，提示血压控制欠佳，建议携监测记录前往心内科或全科门诊评估，切勿自行增减降压药物剂量。',
    recommendation: '规范记录早晚家庭袖带血压并与主治医生复核当前方案。',
  },
  prv_consensus_2023: {
    id: 'prv_consensus_2023',
    title: '《非接触式光电容积脉搏波（rPPG）与脉搏率变异性（PRV）技术评估专家共识》',
    organization: 'VIP Doctor 循证医学知识库 / IEEE TBME 综述',
    year: 2023,
    category: 'prv_methodology',
    excerpt:
      '短窗（≤3 分钟）非接触 rPPG 派生的 PRV 指标（如 RMSSD）易受脉搏传导时间变异、呼吸窦性心律不齐及滑窗平滑效应影响，其绝对值不可直接套用 5 分钟静息心电图 HRV 成人常模（19–75 ms），须基于个体 ≥7 天基线进行纵向趋势比对。',
    recommendation: '仅使用个人纵向基线趋势评估自主神经恢复方向，不做跨人群绝对值诊断。',
  },
  fatigue_driving_2022: {
    id: 'fatigue_driving_2022',
    title: '《道路驾驶疲劳生理监测与安全干预指南》',
    organization: '中华预防医学会 / 智能座舱人因安全工作组',
    year: 2022,
    category: 'fatigue',
    excerpt:
      '连续驾驶超过 30–40 分钟且伴随晚高峰拥堵负荷时，若出现心率较静息基线持续升高 >10% 且 PRV 同向下降，提示交感神经张力增高与恢复不足；建议行程结束后补充水分、短暂闭目放松 10–15 分钟，避免连续夜间高负荷驾驶。',
    recommendation: '行程结束后安排 10–15 分钟静态恢复并规律补充水分。',
  },
  sleep_aasm_2023: {
    id: 'sleep_aasm_2023',
    title: '《成人健康睡眠与昼夜节律管理共识（AASM / 中国睡眠研究会）》',
    organization: '美国睡眠医学会（AASM）& 中国睡眠研究会',
    year: 2023,
    category: 'sleep',
    excerpt:
      '成年人长期每晚睡眠时长低于 6 小时与次日交感神经活性升高、晨间静息心率偏移及日间警觉度下降显著相关；若可穿戴设备提示夜间最低血氧持续偏低（如 <92%–94%）且伴日间嗜睡，建议结合多导睡眠监测（PSG）进一步排查。',
    recommendation: '优先保证每晚 7 小时以上规律睡眠，持续偏低血氧时咨询呼吸/睡眠专科。',
  },
  nafld_2024: {
    id: 'nafld_2024',
    title: '《代谢相关（非酒精性）脂肪性肝病防治指南（2024 年版）》',
    organization: '中华医学会肝病学分会',
    year: 2024,
    category: 'metabolic',
    excerpt:
      '轻度脂肪肝人群的核心干预措施为生活方式管理：减少精制碳水与含糖饮料摄入，每周累计 150 分钟以上中等强度有氧运动，避免久坐及熬夜，并按医嘱每 6–12 个月复查肝功能与腹部超声。',
    recommendation: '保持低糖低脂饮食与每周 ≥150 分钟有氧运动，定期随访肝功能。',
  },
  respiration_monitoring: {
    id: 'respiration_monitoring',
    title: '《多模态生命体征融合与呼吸通道独立性规范》',
    organization: '中国科学院杭州医学研究所智慧医疗中心临床评测组',
    year: 2025,
    category: 'respiration',
    excerpt:
      '呼吸频率须由独立毫米波雷达或视觉胸腹运动通道提取，严禁由 HRV/PRV 指标反向推导。当独立呼吸通道缺失时，系统须如实标注“当前样本未接入呼吸通道”，确保临床可解释性与数据诚实性。',
    recommendation: '保持呼吸监测通道独立性，缺失时明确降级提示。',
  },
};

export function getGuidelinesByIds(ids: string[]): GuidelineSnippet[] {
  return ids.map((id) => MEDICAL_GUIDELINES[id]).filter(Boolean);
}
