import type {
  DualTrackScoreBreakdown,
  HealthModuleCard,
  SignalQualityReport,
  UserProfile,
} from '../types/health';

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

const DECAY_LAMBDA = 0.08; // 断流天数指数衰减系数 alpha(t) = exp(-lambda * t)

export interface ConsistencyScoringInput {
  user: UserProfile;
  signalReport: SignalQualityReport;
  watchConnected: boolean;
  /** 模拟手表断流天数（0 表示实时在线，>0 触发指数衰减） */
  watchOfflineDays?: number;
  /** 是否已完成体检报告/病史导入 */
  hasMedicalHistory: boolean;
}

/**
 * 双轨一致性评分引擎：
 * S_total = Clamp(S_base + alpha * Clip(R_adv, -10, +10), 0, 100)
 * - S_base 仅由车端 3 项基础体征决定，切换手表时保持恒定
 * - R_adv 由手表睡眠、血氧、皮温及家庭血压计算，并受 ±10 分阻尼限幅
 * - alpha(t) = exp(-lambda * t_days) 控制置信度与断流平滑衰减
 */
export function computeDualTrackScore(input: ConsistencyScoringInput): DualTrackScoreBreakdown {
  const { user, signalReport, watchConnected, watchOfflineDays = 0, hasMedicalHistory } = input;
  const isColdStartBuilding = user.baselineDays < 7;

  // 1. 计算个体基线偏移（仅当 baselineDays >= 7 激活）
  const tripHr = signalReport.meanHrValid;
  const tripRmssd = signalReport.meanRmssdValid;

  const hrDeltaPct =
    !isColdStartBuilding && tripHr !== null && user.baselineHR > 0
      ? round1(((tripHr - user.baselineHR) / user.baselineHR) * 100)
      : null;

  const rmssdDeltaPct =
    !isColdStartBuilding && tripRmssd !== null && user.baselineRMSSD > 0
      ? round1(((tripRmssd - user.baselineRMSSD) / user.baselineRMSSD) * 100)
      : null;

  // 2. 同向恢复规则判定
  let recoveryDirection: DualTrackScoreBreakdown['recoveryDirection'] = 'building';
  let recoveryLabel = '个人基线建立中';

  if (!isColdStartBuilding && hrDeltaPct !== null && rmssdDeltaPct !== null) {
    if (hrDeltaPct < 0 && rmssdDeltaPct > 0) {
      recoveryDirection = 'improving';
      recoveryLabel = '恢复向好（心率降 + PRV 升同向收敛）';
    } else if (hrDeltaPct >= 5 && rmssdDeltaPct <= -10) {
      recoveryDirection = 'needs_rest';
      recoveryLabel = '恢复不足 · 建议行程后短暂休息';
    } else if (hrDeltaPct >= 8 || rmssdDeltaPct <= -15) {
      recoveryDirection = 'needs_rest';
      recoveryLabel = '负荷偏高 · 建议关注恢复节奏';
    } else {
      recoveryDirection = 'stable';
      recoveryLabel = '平稳观察（未触发异常偏移）';
    }
  }

  // 3. 模块覆盖维度计算（共 6 大收敛模块）
  let coverageUnlocked = 4; // 基础 4 个模块（心血管、疲劳恢复、自主神经、呼吸）
  if (watchConnected && user.watchData) {
    coverageUnlocked += 1; // 解锁「睡眠与昼夜节律」
  }
  if (hasMedicalHistory && user.medicalHistory.length > 0) {
    coverageUnlocked += 1; // 激活「专项慢病关注」
  }
  const coverageTotal = 6;
  const coverageText =
    coverageUnlocked === 6
      ? '6/6 全维模块'
      : coverageUnlocked === 5
        ? '5/6 进阶模块'
        : '4/6 核心模块';

  // 若处于 <7 天冷启动建档期，严禁强行打分
  if (isColdStartBuilding) {
    return {
      isColdStartBuilding: true,
      baselineDays: user.baselineDays,
      baseSkeletonScore: null,
      rawWatchResidual: 0,
      clippedWatchResidual: 0,
      alphaConfidence: 0,
      effectiveWatchDelta: 0,
      finalScore: null,
      coverageUnlocked: signalReport.hasRespiratoryChannel ? 4 : 3,
      coverageTotal,
      coverageText: signalReport.hasRespiratoryChannel
        ? '4/6 核心模块'
        : '3/6 基础模块（缺呼吸通道）',
      baseComponents: [
        {
          label: '心血管稳态（建档中）',
          score: 0,
          weight: 0.45,
          detail: `当前已累计 ${user.baselineDays}/7 天，满 7 天后启用个人基线 ±10% 参照带`,
        },
        {
          label: '自主神经与恢复（建档中）',
          score: 0,
          weight: 0.35,
          detail: 'PRV 指标仅作个人纵向比对，不套用跨人群绝对常模',
        },
        {
          label: '呼吸监测通道',
          score: 0,
          weight: 0.2,
          detail: signalReport.hasRespiratoryChannel
            ? '独立呼吸通道在线'
            : '当前样本未接入独立呼吸通道',
        },
      ],
      residualReasons: [],
      highRiskBypassAlerts: [],
      hrDeltaPct: null,
      rmssdDeltaPct: null,
      recoveryDirection: 'building',
      recoveryLabel: `个人基线建立中（${user.baselineDays}/7 天）`,
    };
  }

  // 4. 计算核心骨架分 S_base（严格仅依赖车端基础 3 项体征）
  // 4.1 心血管稳态分 (0~100, 权重 0.45)
  const absHrDelta = Math.abs(hrDeltaPct ?? 0);
  let cardioScore: number;
  if (absHrDelta <= 4) {
    cardioScore = 96 - absHrDelta * 0.8;
  } else if (absHrDelta <= 10) {
    cardioScore = 92.8 - (absHrDelta - 4) * 1.5;
  } else {
    cardioScore = Math.max(60, 83.8 - (absHrDelta - 10) * 2.2);
  }
  cardioScore = round1(cardioScore);

  // 4.2 自主神经与同向恢复分 (0~100, 权重 0.35)
  const rmssdDrop = rmssdDeltaPct !== null ? Math.max(0, -rmssdDeltaPct) : 0;
  let autonomicScore: number;
  if (recoveryDirection === 'improving') {
    autonomicScore = Math.min(98, 93 + Math.min(5, (rmssdDeltaPct ?? 0) * 0.2));
  } else if (rmssdDrop <= 8) {
    autonomicScore = 91 - rmssdDrop * 0.7;
  } else {
    autonomicScore = Math.max(62, 85.4 - (rmssdDrop - 8) * 1.15);
  }
  autonomicScore = round1(autonomicScore);

  // 4.3 呼吸平稳度分 (0~100, 权重 0.20)
  let respScore = 88;
  if (signalReport.hasRespiratoryChannel && signalReport.meanRrValid !== null && user.baselineRR) {
    const rrDiff = Math.abs(signalReport.meanRrValid - user.baselineRR);
    respScore = clamp(round1(93 - rrDiff * 3.8), 65, 96);
  }

  const baseSkeletonScore = round1(cardioScore * 0.45 + autonomicScore * 0.35 + respScore * 0.2);

  // 5. 计算进阶残差修正项 R_adv 与置信度衰减系数 alpha
  const residualReasons: DualTrackScoreBreakdown['residualReasons'] = [];
  const highRiskBypassAlerts: DualTrackScoreBreakdown['highRiskBypassAlerts'] = [];
  let rawWatchResidual = 0;
  let alphaConfidence = 0;

  if (watchConnected && user.watchData) {
    const wd = user.watchData;
    const totalOfflineDays = Math.max(0, wd.lastSyncHoursAgo / 24 + watchOfflineDays);
    alphaConfidence = round1(Math.exp(-DECAY_LAMBDA * totalOfflineDays));
    if (watchOfflineDays === 0 && wd.lastSyncHoursAgo <= 6) {
      alphaConfidence = 1.0;
    }

    // 睡眠时长因子
    if (wd.avgSleepHours < 6.0) {
      const sleepDelta = round1(-2.4 - (6.0 - wd.avgSleepHours) * 2.0);
      rawWatchResidual += sleepDelta;
      residualReasons.push({
        factor: '夜间睡眠偏短',
        delta: sleepDelta,
        detail: `近 14 天均值 ${wd.avgSleepHours} 小时（低于 7 小时推荐基线）`,
      });
    } else if (wd.avgSleepHours >= 7.0) {
      rawWatchResidual += 1.5;
      residualReasons.push({
        factor: '夜间睡眠充足',
        delta: 1.5,
        detail: `近 14 天均值 ${wd.avgSleepHours} 小时，恢复节律良好`,
      });
    }

    // 夜间血氧因子
    if (wd.minSpo2Pct <= 93) {
      const spo2Delta = wd.minSpo2Pct <= 90 ? -3.5 : -0.6;
      rawWatchResidual += spo2Delta;
      residualReasons.push({
        factor: '夜间最低血氧轻度偏低',
        delta: spo2Delta,
        detail: `夜间最低 SpO₂ ${wd.minSpo2Pct}%（均值 ${wd.avgSpo2Pct}%）`,
      });
      if (wd.minSpo2Pct <= 90) {
        highRiskBypassAlerts.push({
          title: '夜间持续低氧筛查提示',
          level: 'high',
          detail: `腕戴设备监测到夜间最低血氧 ${wd.minSpo2Pct}%，低于 90% 警戒阈值。`,
          action: '建议记录日间嗜睡情况并咨询呼吸/睡眠专科进一步评估。',
        });
      }
    }

    // 晨间皮温与昼夜节律
    if (Math.abs(wd.morningSkinTempDeltaC) <= 0.3 && wd.dayNightHrDiffBpm >= 8) {
      rawWatchResidual += 0.8;
      residualReasons.push({
        factor: '昼夜节律与皮温平稳',
        delta: 0.8,
        detail: `昼夜心率差 ${wd.dayNightHrDiffBpm} bpm，晨间皮温偏移 ${wd.morningSkinTempDeltaC >= 0 ? '+' : ''}${wd.morningSkinTempDeltaC}°C`,
      });
    } else if (wd.morningSkinTempDeltaC >= 0.8) {
      rawWatchResidual -= 2.5;
      residualReasons.push({
        factor: '晨间皮温升高偏移',
        delta: -2.5,
        detail: `晨间皮温较个人基线 +${wd.morningSkinTempDeltaC}°C，需关注休息与体温自测`,
      });
    }

    // 家庭袖带血压（L3 高风险显式透传）
    if (
      wd.homeBpSystolic &&
      wd.homeBpDiastolic &&
      (wd.homeBpSystolic >= 135 || wd.homeBpDiastolic >= 85)
    ) {
      rawWatchResidual -= 3.2;
      residualReasons.push({
        factor: '家庭晨起血压偏高波动',
        delta: -3.2,
        detail: `近期晨起袖带均值 ${wd.homeBpSystolic}/${wd.homeBpDiastolic} mmHg（高于家庭自测 ≥135/85 mmHg 警戒线）`,
      });
      highRiskBypassAlerts.push({
        title: '高风险显式透传：晨起家庭血压偏高',
        level: 'high',
        detail: `近期家庭袖带晨起均值 ${wd.homeBpSystolic}/${wd.homeBpDiastolic} mmHg，叠加早高峰心率较个人基线升高 ${hrDeltaPct !== null ? `+${hrDeltaPct}%` : ''}。`,
        action:
          '高优先级风险不受评分平滑算法掩盖：建议规范记录早晚血压并携记录复诊，切勿自行调整降压药量。',
      });
    }
  }

  rawWatchResidual = round1(rawWatchResidual);
  const clippedWatchResidual = round1(clamp(rawWatchResidual, -10, 10));
  const effectiveWatchDelta = round1(alphaConfidence * clippedWatchResidual);
  const finalScore = Math.round(clamp(baseSkeletonScore + effectiveWatchDelta, 0, 100));

  return {
    isColdStartBuilding: false,
    baselineDays: user.baselineDays,
    baseSkeletonScore: Math.round(baseSkeletonScore),
    rawWatchResidual,
    clippedWatchResidual,
    alphaConfidence,
    effectiveWatchDelta,
    finalScore,
    coverageUnlocked,
    coverageTotal,
    coverageText,
    baseComponents: [
      {
        label: '心血管稳态',
        score: cardioScore,
        weight: 0.45,
        detail: `行程均值 ${tripHr ?? '--'} bpm，较基线 ${user.baselineHR} bpm 偏移 ${hrDeltaPct !== null ? `${hrDeltaPct >= 0 ? '+' : ''}${hrDeltaPct}%` : '--'}`,
      },
      {
        label: '自主神经与恢复',
        score: autonomicScore,
        weight: 0.35,
        detail: `PRV 均值 ${tripRmssd ?? '--'} ms，较基线 ${user.baselineRMSSD} ms 变化 ${rmssdDeltaPct !== null ? `${rmssdDeltaPct >= 0 ? '+' : ''}${rmssdDeltaPct}%` : '--'}`,
      },
      {
        label: '呼吸平稳度',
        score: respScore,
        weight: 0.2,
        detail: signalReport.hasRespiratoryChannel
          ? `独立呼吸通道均值 ${signalReport.meanRrValid} 次/分`
          : '未接入呼吸通道（采用中性权重）',
      },
    ],
    residualReasons,
    highRiskBypassAlerts,
    hrDeltaPct,
    rmssdDeltaPct,
    recoveryDirection,
    recoveryLabel,
  };
}

/**
 * 根据实时计算结果动态生成收敛后的 6 大微体检健康模块卡片
 */
export function buildHealthModuleCards(
  user: UserProfile,
  signalReport: SignalQualityReport,
  score: DualTrackScoreBreakdown,
  watchConnected: boolean,
  hasMedicalHistory: boolean,
): HealthModuleCard[] {
  const isBuilding = score.isColdStartBuilding;
  const meanHr = signalReport.meanHrValid;
  const meanRmssd = signalReport.meanRmssdValid;
  const hrDeltaStr =
    score.hrDeltaPct !== null ? `${score.hrDeltaPct >= 0 ? '+' : ''}${score.hrDeltaPct}%` : '';

  // 1. 心血管稳态（基础必有）
  const cardioCard: HealthModuleCard = {
    id: 'cardio',
    title: '心血管稳态',
    unlocked: true,
    tierSource: watchConnected ? '车端 + 手表' : '车端 OMS',
    status: isBuilding
      ? 'building'
      : Math.abs(score.hrDeltaPct ?? 0) > 10
        ? 'attention'
        : Math.abs(score.hrDeltaPct ?? 0) >= 6
          ? 'normal'
          : 'optimal',
    primaryMetric: isBuilding ? `${meanHr ?? '--'} bpm` : `${meanHr ?? '--'} bpm (${hrDeltaStr})`,
    secondaryMetric: isBuilding
      ? `个人基线建档中 ${user.baselineDays}/7 天`
      : `个人基线 ${user.baselineHR} bpm · 平稳带 ±10%`,
    summary: isBuilding
      ? '实测均值处于成人静息常见范围，满 7 天后启用个体 ±10% 偏移参照带。'
      : Math.abs(score.hrDeltaPct ?? 0) >= 8
        ? '行程后段心率较个人基线轻度偏高，与拥堵及驾驶负荷变化趋势一致。'
        : '全程心率位于个人静息平稳参考带内，心血管负荷整体可控。',
  };

  // 2. 疲劳与恢复（基础必有）
  const fatigueCard: HealthModuleCard = {
    id: 'fatigue',
    title: '疲劳与恢复',
    unlocked: true,
    tierSource: '车端 OMS',
    status: isBuilding
      ? 'building'
      : score.recoveryDirection === 'needs_rest'
        ? 'attention'
        : score.recoveryDirection === 'improving'
          ? 'optimal'
          : 'normal',
    primaryMetric: isBuilding
      ? '基线建立中'
      : score.recoveryDirection === 'needs_rest'
        ? '恢复不足 · 建议休息'
        : score.recoveryDirection === 'improving'
          ? '恢复向好'
          : '平稳观察',
    secondaryMetric: isBuilding ? '需 ≥7 天基线执行同向收敛判定' : '规则：心率降 + PRV 升同向收敛',
    summary: isBuilding
      ? '首日采样不输出绝对疲劳等级，待 7 日基线建立后评估恢复方向。'
      : score.recoveryDirection === 'needs_rest'
        ? '行程后段出现心率抬升叠加 PRV 回落，提示驾驶负荷累积，建议停车后闭目放松 10 分钟。'
        : '未检测到显著恢复下降信号，保持规律作息与适度补水即可。',
    disclaimer: '仅输出相对个人基线的恢复方向，不给无依据绝对疲劳等级',
  };

  // 3. 自主神经与压力（基础必有）
  const autonomicCard: HealthModuleCard = {
    id: 'autonomic',
    title: '自主神经与压力',
    unlocked: true,
    tierSource: '车端 OMS',
    status: isBuilding ? 'building' : (score.rmssdDeltaPct ?? 0) <= -12 ? 'attention' : 'normal',
    primaryMetric: isBuilding
      ? `PRV 均值 ${meanRmssd ?? '--'} ms`
      : (score.rmssdDeltaPct ?? 0) <= -12
        ? `较个人基线偏低 (${score.rmssdDeltaPct}%)`
        : '较个人基线平稳',
    secondaryMetric: isBuilding
      ? '短窗 rPPG 数据 · 仅作个人建档记录'
      : `个人 PRV 基线 ${user.baselineRMSSD} ms`,
    summary: isBuilding
      ? '已记录首日短窗脉搏率变异性（PRV），系统自动屏蔽 5 分钟心电图 HRV 常模误比对。'
      : (score.rmssdDeltaPct ?? 0) <= -12
        ? '行程中后期交感神经活跃度较个人基线偏高，建议到达目的地后进行深呼吸舒缓。'
        : '脉搏率变异性趋势平稳，自主神经张力处于个人常见波动区间。',
    disclaimer: 'PRV 个人纵向口径 · 不宜直接对标 5 分钟 ECG 常模，仅作个人纵向对比',
  };

  // 4. 呼吸与氧合（基础呼吸 / 进阶+血氧）
  const respUnlocked = signalReport.hasRespiratoryChannel || (watchConnected && !!user.watchData);
  const respCard: HealthModuleCard = {
    id: 'respiration',
    title: '呼吸与氧合',
    unlocked: respUnlocked,
    unlockHint: !signalReport.hasRespiratoryChannel ? '当前样本未接入独立呼吸通道' : undefined,
    tierSource: watchConnected && user.watchData ? '车端 + 手表' : '车端 OMS',
    status: !signalReport.hasRespiratoryChannel
      ? 'building'
      : watchConnected && user.watchData && user.watchData.minSpo2Pct <= 93
        ? 'attention'
        : 'normal',
    primaryMetric: !signalReport.hasRespiratoryChannel
      ? '未接入呼吸通道'
      : watchConnected && user.watchData
        ? `${signalReport.meanRrValid} 次/分 · 最低血氧 ${user.watchData.minSpo2Pct}%`
        : `${signalReport.meanRrValid} 次/分 · 节律平稳`,
    secondaryMetric: !signalReport.hasRespiratoryChannel
      ? '严禁由 HRV/PRV 反推呼吸率'
      : watchConnected && user.watchData
        ? `夜间血氧均值 ${user.watchData.avgSpo2Pct}%`
        : `个人呼吸基线 ${user.baselineRR ?? 15} 次/分`,
    summary: !signalReport.hasRespiratoryChannel
      ? 'example.csv 仅包含心率与脉搏间期列，系统诚实降级展示，不通过 HRV 反推呼吸率。'
      : watchConnected && user.watchData
        ? `行车呼吸节律轻度波动；手表提示夜间最低血氧 ${user.watchData.minSpo2Pct}%，建议关注睡姿与通风。`
        : '行车全程独立呼吸通道稳定，后段出现轻度深呼吸对抗睡意特征。',
  };

  // 5. 睡眠与昼夜节律（进阶解锁）
  const sleepUnlocked = watchConnected && !!user.watchData;
  const sleepCard: HealthModuleCard = {
    id: 'sleep',
    title: '睡眠与昼夜节律',
    unlocked: sleepUnlocked,
    unlockHint: '开启智能手表融合后解锁',
    tierSource: '车端 + 手表',
    status: !sleepUnlocked
      ? 'building'
      : (user.watchData?.avgSleepHours ?? 7) < 6.0
        ? 'attention'
        : 'optimal',
    primaryMetric: sleepUnlocked
      ? `均睡 ${user.watchData!.avgSleepHours} 小时`
      : '待解锁（需腕戴数据）',
    secondaryMetric: sleepUnlocked
      ? `昼夜心率差 ${user.watchData!.dayNightHrDiffBpm} bpm · 晨温 ${user.watchData!.morningSkinTempDeltaC >= 0 ? '+' : ''}${user.watchData!.morningSkinTempDeltaC}°C`
      : '车端仅覆盖行车时段，不含夜间睡眠',
    summary: sleepUnlocked
      ? `近 14 天夜间平均睡眠 ${user.watchData!.avgSleepHours} 小时（偏短），与日间驾驶疲劳倾向高度吻合。`
      : '接入安卓可穿戴设备导出数据后，自动补齐夜间睡眠时长与 24 小时昼夜心率节律。',
  };

  // 6. 专项慢病 / 感染关注（L3 动态激活）
  const chronicUnlocked = hasMedicalHistory && user.medicalHistory.length > 0;
  const hasBp = !!user.watchData?.homeBpSystolic;
  const chronicCard: HealthModuleCard = {
    id: 'chronic_special',
    title: chronicUnlocked ? '高血压与代谢专项' : '专项慢病关注',
    unlocked: chronicUnlocked,
    unlockHint: '导入体检报告或既往病史后动态激活',
    tierSource: '多源 + 病史',
    status: !chronicUnlocked ? 'building' : 'attention',
    primaryMetric: chronicUnlocked
      ? hasBp
        ? `晨起均压 ${user.watchData!.homeBpSystolic}/${user.watchData!.homeBpDiastolic} mmHg`
        : user.medicalHistory.join(' · ')
      : '未触发（无已知病史）',
    secondaryMetric: chronicUnlocked
      ? `已关联：${user.medicalHistory.join('、')}`
      : '无病史用户默认收敛，避免过度发散',
    summary: chronicUnlocked
      ? '已激活高血压晨峰节律与轻度脂肪肝生活管理专项，关联《中国高血压防治指南（2024）》输出低风险建议。'
      : '未录入慢病史时保持静默折叠，确保健康报告聚焦高发具象维度而非罗列疾病清单。',
  };

  return [cardioCard, fatigueCard, autonomicCard, respCard, sleepCard, chronicCard];
}
