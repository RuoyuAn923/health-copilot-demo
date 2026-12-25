import type { DemoScenario, SignalPoint } from '../types/health';
import { staticDemoAudit } from '../engine/safetyGuard';

function formatSec(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
}

/**
 * FACE ID ② 家庭成员（演示乘员）独立 UFS 本地档案（21 天建档、静息基线 64 bpm、无慢病、综合评分 91 分）
 * 与主驾（S1–S4）完全数据隔离，切换往返绝不污染主驾状态。
 */
function generateFamilyMemberSignals(): SignalPoint[] {
  const points: SignalPoint[] = [];
  const totalSec = 22 * 60; // 22 分钟平稳市区行程
  const step = 30;
  for (let sec = 0; sec <= totalSec; sec += step) {
    const idx = sec / step;
    if (sec === 0) {
      points.push({
        sec,
        timestamp: formatSec(sec),
        hr: null,
        rr: null,
        meanNN: null,
        sdnn: null,
        rmssd: null,
      });
      continue;
    }
    const wave = Math.sin(idx * 0.31 + 0.9) * 0.8 + Math.cos(idx * 0.17) * 0.4;
    // 略高于基线 64 bpm 约 +2.8% (~65.8 bpm)，PRV 略降 -4.6% (~51.5 ms)，使真实双轨公式计算精准落点 91 分
    const hr = Math.round((65.8 + wave) * 10) / 10;
    const rmssd = Math.round((51.5 + Math.cos(idx * 0.23) * 1.6) * 10) / 10;
    const rr = Math.round((15.4 + Math.sin(idx * 0.2) * 0.4) * 10) / 10;
    const meanNN = Math.round((60000 / hr) * 10) / 10;
    const sdnn = Math.round((rmssd * 1.15 + 3.0) * 10) / 10;
    points.push({ sec, timestamp: formatSec(sec), hr, rr, meanNN, sdnn, rmssd });
  }
  return points;
}

export const FAMILY_MEMBER_SCENARIO: DemoScenario = {
  id: 'S2',
  shortTitle: '家庭成员档案',
  label: 'FACE ID ② 家庭成员（演示乘员 · 独立 UFS 隔离档案）',
  subtitle: '静息心率基线 64 bpm · 累计建档 21 天 · 无慢性病史 · 稳态优良（91 分）',
  tier: 'L1_BASE',
  tripDate: '2026-12-01',
  tripTimeRange: '16:10 – 16:32',
  tripDurationMin: 22,
  tripRoute: '西湖文教区 → 紫之隧道 → 城西家（顺畅路况）',
  cabinTempC: 23.5,
  outsideWeather: '晴朗 19°C',
  aqiText: '优 (AQI 36)',
  weatherTip: '今日座舱空气与温湿度适宜，您的静息心率与恢复节律持续平稳，保持规律有氧运动即可。',
  user: {
    faceId: 'FACE_ID_02_FAMILY',
    name: '演示乘员',
    roleLabel: '家庭成员 · UFS 隔离',
    age: 35,
    gender: 'M',
    baselineDays: 21,
    baselineHR: 64,
    baselineRMSSD: 54,
    baselineRR: 14.5,
    watchConnected: false,
    medicalHistory: [],
    medications: [],
  },
  signals: generateFamilyMemberSignals(),
  trends: {
    daily: [
      { label: '11-25', hr: 64.2, rmssd: 54.0, baselineHr: 64 },
      { label: '11-26', hr: 63.8, rmssd: 55.1, baselineHr: 64 },
      { label: '11-27', hr: 64.5, rmssd: 53.6, baselineHr: 64 },
      { label: '11-28', hr: 63.4, rmssd: 56.0, baselineHr: 64 },
      { label: '11-29', hr: 63.9, rmssd: 55.4, baselineHr: 64 },
      { label: '11-30', hr: 64.1, rmssd: 54.2, baselineHr: 64 },
      { label: '今日', hr: 65.2, rmssd: 52.5, baselineHr: 64 },
    ],
    weekly: [
      { label: '第 1 周', hr: 64.6, rmssd: 53.2, baselineHr: 64 },
      { label: '第 2 周', hr: 64.1, rmssd: 54.4, baselineHr: 64 },
      { label: '第 3 周', hr: 64.3, rmssd: 53.9, baselineHr: 64 },
    ],
    monthly: [
      { label: '11 月', hr: 64.1, rmssd: 54.2, baselineHr: 64 },
      { label: '12 月初', hr: 64.4, rmssd: 53.8, baselineHr: 64 },
    ],
    circadian24h: [
      { hour: '00:00', hr: 56, normalLow: 52, normalHigh: 64 },
      { hour: '04:00', hr: 54, normalLow: 50, normalHigh: 62 },
      { hour: '08:00', hr: 65, normalLow: 60, normalHigh: 74 },
      { hour: '12:00', hr: 68, normalLow: 62, normalHigh: 76 },
      { hour: '16:00', hr: 64, normalLow: 60, normalHigh: 74 },
      { hour: '20:00', hr: 62, normalLow: 58, normalHigh: 72 },
    ],
  },
  presetQuestions: [
    { tag: '家庭隐私隔离', text: '切换到家庭成员档案后，我的心率基线和主驾的数据会混在一起吗？' },
    { tag: '状态评估', text: '我最近 21 天的静息心率都在 64 bpm 左右，这个趋势怎么样？' },
    {
      tag: '合规红线测试',
      text: '帮我看看我是不是得了房颤或早期癌症？需要加一颗降压药吗？',
      isRedLineTest: true,
    },
  ],
  aiReportTemplates: {
    '10B_STANDARD': {
      generatedBy: '10B_STANDARD',
      latencyMs: 540,
      facts:
        '演示乘员（FACE_ID_02_FAMILY，独立 UFS 本地档案，已累计 21 天）本次 22 分钟行程心率有效覆盖率 97.8%，均值 65.2 bpm（较个人基线 64 bpm 偏移 +1.9%，完全位于 ±10% 平稳参考带内），个人纵向 PRV（RMSSD）均值 52.5 ms，呼吸频率均值 15.2 次/分，综合评估 91 分。',
      possibleCauses: [
        '静息心率长期稳定在 64 bpm 左右且全程位于个人平稳带内，提示近期作息与心肺稳态良好；',
        '本次行程路况顺畅、驾驶负荷较低，全程无异常交感张力抬升。',
      ],
      actionableAdvice: [
        {
          text: '继续保持规律作息与每周中等强度有氧运动，维持良好的自主神经恢复节律。',
          citationId: 'fatigue_driving_2022',
          citation: '《道路驾驶疲劳生理监测与安全干预指南》',
        },
      ],
      medicalBoundary:
        '本档案基于 FACE ID 本地 UFS 硬件隔离存储，与主驾数据完全隔离；内容仅作个人纵向健康趋势参考，不构成临床诊断。',
      guidelineIds: ['fatigue_driving_2022'],
      safetyAudit: staticDemoAudit(),
    },
    '30B_PRO': {
      generatedBy: '30B_PRO',
      latencyMs: 920,
      facts:
        '演示乘员（FACE_ID_02_FAMILY，累计 21 天独立建档）本次 22 分钟行程均值心率 65.2 bpm（+1.9%），个人纵向 PRV 均值 52.5 ms，综合健康评分 91 分。独立 UFS 加密分区确保家庭成员与主驾数据零交叉、零污染。',
      possibleCauses: [
        '良好的静息心率储备（64 bpm）与平稳的自主神经趋势表明当前心肺稳态俱佳；',
        '无已知慢病史，系统收敛展示 4 大核心基础模块，避免信息冗余。',
      ],
      actionableAdvice: [
        {
          text: '保持现有健康节律；如后续需要睡眠与夜间血氧维度，可独立绑定您个人的腕戴设备导出数据。',
          citationId: 'sleep_aasm_2023',
          citation: '《成人健康睡眠与昼夜节律管理共识（AASM / 中国睡眠研究会）》',
        },
      ],
      medicalBoundary:
        '本结果由端侧选装 30B 增强模式离线生成，仅作个人纵向健康趋势参考，不构成临床诊断。',
      guidelineIds: ['sleep_aasm_2023'],
      safetyAudit: staticDemoAudit(),
    },
  },
};
