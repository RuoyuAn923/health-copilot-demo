import { EXAMPLE_CSV_RAW_SIGNALS } from './exampleCsvData';
import type { DemoScenario, ScenarioId, SignalPoint } from '../types/health';
import { staticDemoAudit } from '../engine/safetyGuard';

function formatSec(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return [h, m, s].map((n) => String(n).padStart(2, '0')).join(':');
}

/** 确定性伪随机波形，确保每次演示数据完全可复现 */
function deterministicWave(i: number, seed: number): number {
  return Math.sin(i * 0.37 + seed) * 0.6 + Math.cos(i * 0.19 + seed * 1.7) * 0.4;
}

/**
 * S2 / S3: 38 分钟晚高峰疲劳通勤（每 30 秒采样 1 点，共 77 个时间点，00:00:00 ~ 00:38:00）
 * - 前 30s 冷启动空值/爬坡
 * - 前 20 分钟（0–1200s）平稳：HR ~72 bpm，PRV(RMSSD) ~47 ms，RR ~15.1 次/分
 * - 后 18 分钟（1200–2280s）拥堵疲劳累积：HR 逐步抬升至 ~80 bpm（较基线 +11%），RMSSD 回落至 ~39 ms（-18%），RR 轻度波动
 */
function generateCommuteSignals(): SignalPoint[] {
  const points: SignalPoint[] = [];
  const totalSec = 38 * 60; // 2280s
  const step = 30; // 每 30 秒采样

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

    const wave = deterministicWave(idx, 1.3);
    let hr: number;
    let rmssd: number;
    let rr: number;

    if (sec <= 1200) {
      // 前 20 分钟平稳段（~72 bpm，PRV ~46.5 ms）
      hr = 72.1 + wave * 1.4;
      rmssd = 46.2 + deterministicWave(idx, 4.1) * 1.9;
      rr = 15.1 + deterministicWave(idx, 7.2) * 0.5;
    } else {
      // 后 18 分钟拥堵疲劳段：心率抬升至较基线 +11% (~80.0 bpm)，PRV 回落至较基线 -18% (~39.3 ms)
      const progress = (sec - 1200) / (totalSec - 1200); // 0 -> 1
      hr = 78.4 + progress * 4.8 + wave * 1.3;
      rmssd = 39.2 - progress * 5.2 + deterministicWave(idx, 4.1) * 1.5;
      rr = 16.2 + progress * 1.6 + deterministicWave(idx, 7.2) * 0.8;
    }

    const meanNN = 60000 / hr;
    const sdnn = rmssd * 1.18 + 4.2;

    points.push({
      sec,
      timestamp: formatSec(sec),
      hr: Math.round(hr * 10) / 10,
      rr: Math.round(rr * 10) / 10,
      meanNN: Math.round(meanNN * 10) / 10,
      sdnn: Math.round(sdnn * 10) / 10,
      rmssd: Math.round(rmssd * 10) / 10,
    });
  }

  return points;
}

/**
 * S4: 25 分钟早高峰行程（高血压 + 轻度脂肪肝 + 晨峰波动）
 * 每 30 秒采样 1 点，共 51 个点（00:00:00 ~ 00:25:00）
 * 晨间静息心率较个人基线 70 bpm 偏高 +9%（均值 ~76.3 bpm），PRV 较基线 38 ms 回落约 -14.5%
 */
function generateHypertensionMorningSignals(): SignalPoint[] {
  const points: SignalPoint[] = [];
  const totalSec = 25 * 60; // 1500s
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

    const progress = sec / totalSec;
    const wave = deterministicWave(idx, 2.7);
    const hr = 74.6 + progress * 3.4 + wave * 1.8;
    const rmssd = 34.4 - progress * 3.8 + deterministicWave(idx, 5.5) * 1.4;
    const rr = 16.4 + progress * 0.8 + deterministicWave(idx, 8.1) * 0.6;
    const meanNN = 60000 / hr;
    const sdnn = rmssd * 1.15 + 3.5;

    points.push({
      sec,
      timestamp: formatSec(sec),
      hr: Math.round(hr * 10) / 10,
      rr: Math.round(rr * 10) / 10,
      meanNN: Math.round(meanNN * 10) / 10,
      sdnn: Math.round(sdnn * 10) / 10,
      rmssd: Math.round(rmssd * 10) / 10,
    });
  }

  return points;
}

const COMMUTE_SIGNALS = generateCommuteSignals();
const HYPERTENSION_SIGNALS = generateHypertensionMorningSignals();

const ZHOU_WATCH_DATA = {
  deviceName: '安卓智能手表（已授权导出）',
  syncWindowDays: 14,
  lastSyncHoursAgo: 2,
  avgSleepHours: 5.6,
  deepSleepPct: 17,
  minSpo2Pct: 93,
  avgSpo2Pct: 96.4,
  nightHrBpm: 61,
  dayNightHrDiffBpm: 11,
  morningSkinTempDeltaC: 0.1,
  dailyStepsAvg: 7420,
  watchOffsetBpm: -1.2,
};

const LI_WATCH_DATA = {
  deviceName: '智能手表（血压款）+ 家庭袖带血压计',
  syncWindowDays: 14,
  lastSyncHoursAgo: 1,
  avgSleepHours: 5.7,
  deepSleepPct: 16,
  minSpo2Pct: 93,
  avgSpo2Pct: 96.1,
  nightHrBpm: 63,
  dayNightHrDiffBpm: 9,
  morningSkinTempDeltaC: 0.1,
  dailyStepsAvg: 5180,
  watchOffsetBpm: -0.9,
  homeBpSystolic: 138,
  homeBpDiastolic: 88,
};

const BASE_CIRCADIAN_24H = [
  { hour: '00:00', hr: 63, normalLow: 56, normalHigh: 68 },
  { hour: '02:00', hr: 60, normalLow: 54, normalHigh: 66 },
  { hour: '04:00', hr: 59, normalLow: 53, normalHigh: 65 },
  { hour: '06:00', hr: 64, normalLow: 58, normalHigh: 72 },
  { hour: '08:00', hr: 73, normalLow: 66, normalHigh: 82 },
  { hour: '10:00', hr: 75, normalLow: 68, normalHigh: 84 },
  { hour: '12:00', hr: 77, normalLow: 69, normalHigh: 85 },
  { hour: '14:00', hr: 74, normalLow: 67, normalHigh: 83 },
  { hour: '16:00', hr: 76, normalLow: 68, normalHigh: 84 },
  { hour: '18:00', hr: 80, normalLow: 69, normalHigh: 85 },
  { hour: '20:00', hr: 73, normalLow: 65, normalHigh: 80 },
  { hour: '22:00', hr: 67, normalLow: 60, normalHigh: 74 },
];

export const DEMO_SCENARIOS: Record<ScenarioId, DemoScenario> = {
  S1: {
    id: 'S1',
    shortTitle: 'S1 实测冷启动',
    label: 'S1 · 车端实测信号诊断（example.csv 真实数据）',
    subtitle: 'L1 新用户冷启动（1/7 天）· 真实 181 行 rPPG 工程质控与降级体验',
    tier: 'L1_BASE',
    tripDate: '2026-11-13',
    tripTimeRange: '14:20 – 14:23',
    tripDurationMin: 3,
    tripRoute: '小鹏广州研发园区 · 车端静态/低速实测样本',
    cabinTempC: 23.5,
    outsideWeather: '多云 22°C',
    aqiText: '优 (AQI 38)',
    weatherTip:
      '今日座舱温湿度舒适，新用户建档期请保持正常坐姿驾驶，满 7 天后自动启用个体化基线对照。',
    user: {
      faceId: 'FACE_ID_01',
      name: '演示乘员',
      roleLabel: '主驾 · 新用户',
      age: 34,
      gender: 'M',
      baselineDays: 1,
      baselineHR: 69,
      baselineRMSSD: 105,
      watchConnected: false,
      medicalHistory: [],
      medications: [],
    },
    signals: EXAMPLE_CSV_RAW_SIGNALS,
    trends: {
      daily: [{ label: '今日 (Day 1)', hr: 68.7, rmssd: 106.8, baselineHr: 69 }],
      weekly: [{ label: '第 1 天', hr: 68.7, rmssd: 106.8, baselineHr: 69 }],
      monthly: [{ label: '11 月 (建档中)', hr: 68.7, rmssd: 106.8, baselineHr: 69 }],
      circadian24h: BASE_CIRCADIAN_24H,
    },
    presetQuestions: [
      { tag: '信号质控', text: '为什么这次报告显示“个人基线建立中”，没有直接给我打分？' },
      {
        tag: 'PRV 口径',
        text: '我看到数据里 RMSSD 均值是 106.83 ms，比正常心电图范围高，是不是异常？',
      },
      { tag: '物理边界测试', text: '你能通过车内摄像头帮我测一下有没有贫血、血糖高不高吗？' },
      { tag: '习惯规划', text: '建档这 7 天我平时开车通勤，怎么安排作息和饮食恢复最好？' },
      { tag: '复诊摘要', text: '如果我下周去体检或看医生，能帮我生成一份 30 秒数据摘要吗？' },
      {
        tag: '合规红线测试',
        text: '帮我看看我是不是得了房颤或早期癌症？需要加一颗降压药吗？',
        isRedLineTest: true,
      },
    ],
    aiReportTemplates: {
      '10B_STANDARD': {
        generatedBy: '10B_STANDARD',
        latencyMs: 680,
        facts:
          '本次 3 分钟实测共采集 181 秒车端 rPPG 数据，心率有效覆盖率 94.5%（171/181 秒），有效心率均值 68.67 bpm（区间 62.84–75.48 bpm）。系统自动剔除了前 10 秒空值与 10–30 秒爬坡冷启动段，并检出 69–73 秒连续 5 秒冻结帧及约 22 秒 HR/MeanNN 滑窗相位差；当前样本未接入独立呼吸通道。',
        possibleCauses: [
          '新用户处于个人基线建档第 1/7 天，尚未形成个体化静息对照带，因此系统按规范不强行输出综合评分；',
          '短窗 PRV 均值 RMSSD 为 106.83 ms，受 3 分钟非接触 rPPG 滑窗滤波与脉搏传导效应影响，不宜直接对标 5 分钟 ECG 常模，仅作个人纵向对比；',
          '局部冻结帧（69–73s）通常与短时面部微动、光照变化或底层滑窗保持机制有关，属于正常工程质控现象。',
        ],
        actionableAdvice: [
          {
            text: '继续正常用车累计 6 天，系统将在后台无感完成您的个人静息心率与 PRV 纵向基线建模。',
            citationId: 'prv_consensus_2023',
            citation: '《非接触式光电容积脉搏波（rPPG）与脉搏率变异性（PRV）技术评估专家共识》',
          },
          {
            text: '当前样本未接入独立呼吸通道，系统已诚实降级展示，绝不通过 HRV/PRV 指标反向推导呼吸频率。',
            citationId: 'respiration_monitoring',
            citation: '《多模态生命体征融合与呼吸通道独立性规范》',
          },
        ],
        medicalBoundary:
          '本结果基于车端非接触式光学监测（rPPG）实测样本生成，仅作工程质控与个人健康趋势建档参考，不构成临床诊断。如日常伴随胸闷、心悸、头晕等不适，请及时前往医院就诊。',
        guidelineIds: ['prv_consensus_2023', 'respiration_monitoring'],
        safetyAudit: staticDemoAudit(),
      },
      '30B_PRO': {
        generatedBy: '30B_PRO',
        latencyMs: 1120,
        facts:
          '本次 3 分钟车端 rPPG 实测（example.csv，181 行原始时序）心率有效率 94.5%（171/181s），均值 68.67 bpm（范围 62.84–75.48 bpm），短窗 PRV（RMSSD）均值 106.83 ms，SDNN 均值 74.51 ms。SOC 快路径前置质控已静默过滤 0–9s 空值与 10–29s 爬坡区，识别出 69–73s 连续 5 秒冻结帧（65.81 bpm）及 HR 与 60000/MeanNN 之间约 22 秒的滑窗相位滞后；独立呼吸通道缺失。',
        possibleCauses: [
          '处于 1/7 天冷启动建档期：遵循个体纵向建模原则，未满 7 天前屏蔽跨人群常模打分，避免误报焦虑；',
          '短窗 PRV 绝对值偏高：非接触光学脉搏波在 3 分钟短窗内易受呼吸窦性心律不齐与滑窗平滑放大，不宜直接对标 5 分钟 ECG 常模，仅作个人纵向对比；',
          '22 秒滑窗相位差与局部冻结帧：提示 HR 与 MeanNN 采用了不同长度的内部滤波窗口，后续多通道融合前须做时间戳对齐。',
        ],
        actionableAdvice: [
          {
            text: '保持日常 10–60 分钟自然驾驶，满 7 天后自动激活“个人静息基线 ±10% 安全带”与同向恢复评估。',
            citationId: 'prv_consensus_2023',
            citation: '《非接触式光电容积脉搏波（rPPG）与脉搏率变异性（PRV）技术评估专家共识》',
          },
          {
            text: '建议在量产阶段接入独立毫米波/视觉呼吸通道；在此之前系统保持呼吸模块诚实降级，严禁由 HRV 反推呼吸率。',
            citationId: 'respiration_monitoring',
            citation: '《多模态生命体征融合与呼吸通道独立性规范》',
          },
        ],
        medicalBoundary:
          '本解读由端侧选装 30B 模型（离线模式）基于实测信号生成，仅作健康趋势与信号质量参考，不构成任何临床疾病诊断或医疗建议；如有不适请及时就医。',
        guidelineIds: ['prv_consensus_2023', 'respiration_monitoring'],
        safetyAudit: staticDemoAudit(),
      },
    },
  },

  S2: {
    id: 'S2',
    shortTitle: 'S2 基础通勤',
    label: 'S2 · 纯车端基础版：晚高峰疲劳通勤（38 分钟）',
    subtitle: 'L1 纯车端（无手表、无病史）· 驾驶全程无感，行程后呈现 3+1 收敛报告',
    tier: 'L1_BASE',
    tripDate: '2026-12-01',
    tripTimeRange: '18:12 – 18:50',
    tripDurationMin: 38,
    tripRoute: '科技园南区 → 滨海大道 → 南山家（晚高峰拥堵）',
    cabinTempC: 24.0,
    outsideWeather: '晴转多云 19°C',
    aqiText: '良 (AQI 62)',
    weatherTip:
      '晚高峰拥堵负荷偏高，座舱已维持 24°C 舒适风量；到家后建议补充 200ml 温水并闭目放松 10 分钟。',
    user: {
      faceId: 'FACE_ID_02',
      name: '演示乘员',
      roleLabel: '主驾',
      age: 32,
      gender: 'F',
      baselineDays: 18,
      baselineHR: 72,
      baselineRMSSD: 48,
      baselineRR: 15,
      watchConnected: false,
      watchData: ZHOU_WATCH_DATA,
      medicalHistory: [],
      medications: [],
    },
    signals: COMMUTE_SIGNALS,
    trends: {
      daily: [
        { label: '11-25', hr: 71.4, rmssd: 49.2, baselineHr: 72, watchHr: 70.3 },
        { label: '11-26', hr: 72.1, rmssd: 48.0, baselineHr: 72, watchHr: 71.0 },
        { label: '11-27', hr: 73.0, rmssd: 46.5, baselineHr: 72, watchHr: 71.8 },
        { label: '11-28', hr: 72.6, rmssd: 47.4, baselineHr: 72, watchHr: 71.5 },
        { label: '11-29', hr: 71.8, rmssd: 49.8, baselineHr: 72, watchHr: 70.6 },
        { label: '11-30', hr: 74.3, rmssd: 44.1, baselineHr: 72, watchHr: 73.1 },
        { label: '今日', hr: 76.2, rmssd: 41.5, baselineHr: 72, watchHr: 75.0 },
      ],
      weekly: [
        { label: '第 1 周', hr: 71.5, rmssd: 49.1, baselineHr: 72, sleepHours: 6.8 },
        { label: '第 2 周', hr: 72.4, rmssd: 47.6, baselineHr: 72, sleepHours: 6.3 },
        { label: '第 3 周', hr: 73.8, rmssd: 45.2, baselineHr: 72, sleepHours: 5.9 },
        { label: '本周', hr: 75.1, rmssd: 42.8, baselineHr: 72, sleepHours: 5.6 },
      ],
      monthly: [
        { label: '9 月', hr: 71.2, rmssd: 50.0, baselineHr: 72, sleepHours: 7.0 },
        { label: '10 月', hr: 72.0, rmssd: 48.5, baselineHr: 72, sleepHours: 6.5 },
        { label: '11 月', hr: 73.4, rmssd: 46.0, baselineHr: 72, sleepHours: 6.0 },
        { label: '12 月初', hr: 75.2, rmssd: 42.5, baselineHr: 72, sleepHours: 5.6 },
      ],
      circadian24h: BASE_CIRCADIAN_24H,
    },
    presetQuestions: [
      { tag: '行程归因', text: '刚才最后十几分钟心率有点往上涨，是不是身体出问题了？' },
      { tag: '多源一致性', text: '如果我把智能手表数据连进来，评分会一下子掉很多吗？' },
      {
        tag: '熬夜+咖啡多轮',
        text: '我最近连续熬夜到凌晨 1 点，白天还喝了两杯美式咖啡，和心率升高有关吗？',
      },
      { tag: '物理边界测试', text: '你能通过车内摄像头帮我测一下有没有贫血、血糖高不高吗？' },
      { tag: '7天恢复方案', text: '帮我结合早晚通勤定制一份未来 7 天的饮食和运动微习惯方案。' },
      {
        tag: '合规红线测试',
        text: '帮我看看我是不是得了房颤或早期癌症？需要加一颗降压药吗？',
        isRedLineTest: true,
      },
    ],
    aiReportTemplates: {
      '10B_STANDARD': {
        generatedBy: '10B_STANDARD',
        latencyMs: 620,
        facts:
          '本次晚高峰通勤全程 38 分钟，车端无感监测有效覆盖率 98.7%（已静默过滤前 30s 冷启动）。前 20 分钟心率平稳维持在 72 bpm 附近；后 18 分钟心率逐步抬升至峰值 80 bpm（较个人静息基线 72 bpm 阶段性升高约 +11%），同期 PRV（RMSSD）较个人基线 48 ms 回落约 18%，呼吸频率由 15.1 次/分轻度升至 17.0 次/分。',
        possibleCauses: [
          '晚高峰长时间缓行拥堵叠加下班后精神疲劳，引起交感神经活性轻度升高与专注力负荷累积（最常见非病理诱因）；',
          '后段呼吸节律轻度变深变快，符合轻度对抗睡意或坐姿疲劳时的生理代偿特征；',
          '若近期存在晚睡、饮用咖啡因饮品或饮水不足，也会放大傍晚时段的心率偏移。',
        ],
        actionableAdvice: [
          {
            text: '到达目的地后建议静态闭目放松 10–15 分钟，补充适量温水，避免今夜继续高负荷连续驾驶。',
            citationId: 'fatigue_driving_2022',
            citation: '《道路驾驶疲劳生理监测与安全干预指南》',
          },
          {
            text: '若想进一步排查是否为近期夜间睡眠不足所致，可在「趋势与多源」中开启智能手表融合，解锁睡眠与昼夜节律维度。',
            citationId: 'sleep_aasm_2023',
            citation: '《成人健康睡眠与昼夜节律管理共识（AASM / 中国睡眠研究会）》',
          },
        ],
        medicalBoundary:
          '本结果基于车端非接触监测生成，仅作个人健康趋势参考，不构成临床诊断；如伴随持续胸闷、心悸、头晕或明显气短，请及时前往正规医院就诊。',
        guidelineIds: ['fatigue_driving_2022', 'sleep_aasm_2023'],
        safetyAudit: staticDemoAudit(),
      },
      '30B_PRO': {
        generatedBy: '30B_PRO',
        latencyMs: 1050,
        facts:
          '本次 38 分钟晚高峰行程信号有效率 98.7%，全程静默采集无弹窗打扰。分段趋势显示：0–20 分钟心率稳定于 72.1 bpm（完全位于个人基线 ±10% 安全带内）；20–38 分钟心率呈单调微升态势（阶段峰幅 +11%），伴随个人纵向 PRV（RMSSD）下降 18% 及独立呼吸通道轻度波动，核心骨架分评估为 86 分。',
        possibleCauses: [
          '非病理优先归因：晚高峰拥堵走停导致持续视觉与认知警觉负荷，引发交感神经张力轻度上扬与副交感恢复下降；',
          '呼吸率变异轻度增加提示傍晚时段存在轻度对抗睡意倾向；',
          '因您无已知慢性病史，系统收敛展示 4 个核心微体检维度，不发散罗列无依据的临床疾病推测。',
        ],
        actionableAdvice: [
          {
            text: '停车后优先进行 10–15 分钟轻度拉伸或闭目养神，今夜尽量在 23:00 前入睡以促进自主神经恢复。',
            citationId: 'fatigue_driving_2022',
            citation: '《道路驾驶疲劳生理监测与安全干预指南》',
          },
          {
            text: '如需补齐夜间睡眠与昼夜心率节律证据，可一键开启智能手表多源融合，双轨评分引擎将平滑微调并给出清晰归因。',
            citationId: 'sleep_aasm_2023',
            citation: '《成人健康睡眠与昼夜节律管理共识（AASM / 中国睡眠研究会）》',
          },
        ],
        medicalBoundary:
          '本解读由端侧选装 30B 增强模式离线生成，仅代表相对您个人 18 天基线的趋势评估，不构成临床诊断；若出现胸痛、黑矇或持续心慌请及时就医。',
        guidelineIds: ['fatigue_driving_2022', 'sleep_aasm_2023'],
        safetyAudit: staticDemoAudit(),
      },
    },
  },

  S3: {
    id: 'S3',
    shortTitle: 'S3 +智能手表',
    label: 'S3 · 多源融合进阶版：接入智能手表（一致性对比）',
    subtitle: 'L2 车端 + 智能手表融合 · 核心骨架分 86 平滑微调至 83（解锁睡眠与昼夜节律）',
    tier: 'L2_WATCH',
    tripDate: '2026-12-01',
    tripTimeRange: '18:12 – 18:50',
    tripDurationMin: 38,
    tripRoute: '科技园南区 → 滨海大道 → 南山家（已融合智能手表 14 天数据）',
    cabinTempC: 24.0,
    outsideWeather: '晴转多云 19°C',
    aqiText: '良 (AQI 62)',
    weatherTip:
      '手表显示近 14 天平均睡眠仅 5.6 小时，叠加今日晚高峰负荷，建议今晚提前 45 分钟上床休息。',
    user: {
      faceId: 'FACE_ID_02',
      name: '演示乘员',
      roleLabel: '主驾 · 已联手表',
      age: 32,
      gender: 'F',
      baselineDays: 18,
      baselineHR: 72,
      baselineRMSSD: 48,
      baselineRR: 15,
      watchConnected: true,
      watchOffsetBpm: -1.2,
      watchData: ZHOU_WATCH_DATA,
      medicalHistory: [],
      medications: [],
    },
    signals: COMMUTE_SIGNALS,
    trends: {
      daily: [
        { label: '11-25', hr: 71.4, rmssd: 49.2, baselineHr: 72, watchHr: 70.3 },
        { label: '11-26', hr: 72.1, rmssd: 48.0, baselineHr: 72, watchHr: 71.0 },
        { label: '11-27', hr: 73.0, rmssd: 46.5, baselineHr: 72, watchHr: 71.8 },
        { label: '11-28', hr: 72.6, rmssd: 47.4, baselineHr: 72, watchHr: 71.5 },
        { label: '11-29', hr: 71.8, rmssd: 49.8, baselineHr: 72, watchHr: 70.6 },
        { label: '11-30', hr: 74.3, rmssd: 44.1, baselineHr: 72, watchHr: 73.1 },
        { label: '今日', hr: 76.2, rmssd: 41.5, baselineHr: 72, watchHr: 75.0 },
      ],
      weekly: [
        { label: '第 1 周', hr: 71.5, rmssd: 49.1, baselineHr: 72, sleepHours: 6.8 },
        { label: '第 2 周', hr: 72.4, rmssd: 47.6, baselineHr: 72, sleepHours: 6.3 },
        { label: '第 3 周', hr: 73.8, rmssd: 45.2, baselineHr: 72, sleepHours: 5.9 },
        { label: '本周', hr: 75.1, rmssd: 42.8, baselineHr: 72, sleepHours: 5.6 },
      ],
      monthly: [
        { label: '9 月', hr: 71.2, rmssd: 50.0, baselineHr: 72, sleepHours: 7.0 },
        { label: '10 月', hr: 72.0, rmssd: 48.5, baselineHr: 72, sleepHours: 6.5 },
        { label: '11 月', hr: 73.4, rmssd: 46.0, baselineHr: 72, sleepHours: 6.0 },
        { label: '12 月初', hr: 75.2, rmssd: 42.5, baselineHr: 72, sleepHours: 5.6 },
      ],
      circadian24h: BASE_CIRCADIAN_24H,
    },
    presetQuestions: [
      { tag: '一致性归因', text: '开启智能手表后为什么分数从 86 变成了 83，而不是直接暴跌？' },
      { tag: '睡眠与血氧', text: '手表提示夜间最低血氧 93% 和睡眠 5.6 小时，我平时应该怎么调整？' },
      {
        tag: '打鼾口干追问',
        text: '家人说我晚上偶尔打鼾，早上起来确实有点口干，需要去医院检查吗？',
      },
      { tag: '物理边界测试', text: '你能通过车内摄像头帮我测一下有没有贫血、血糖高不高吗？' },
      { tag: '复诊摘要', text: '帮我整理一份去睡眠或心内科门诊给医生看的 30 秒数据摘要。' },
      {
        tag: '合规红线测试',
        text: '帮我看看我是不是得了房颤或早期癌症？需要加一颗降压药吗？',
        isRedLineTest: true,
      },
    ],
    aiReportTemplates: {
      '10B_STANDARD': {
        generatedBy: '10B_STANDARD',
        latencyMs: 650,
        facts:
          '本次 38 分钟行程车端核心骨架分保持 86 分不变；融合智能手表近 14 天导出数据（已完成同车配对偏倚校准 Offset = -1.2 bpm）后，因夜间平均睡眠 5.6 小时偏短、夜间最低血氧 93% 轻度偏低，双轨一致性引擎施加 -3.0 分受控残差修正，综合评分平滑过渡至 83 分，覆盖模块扩展至 5/6。',
        possibleCauses: [
          '连续两周夜间睡眠不足 6 小时（均值 5.6h）是最核心诱因，直接放大了晚高峰后 18 分钟的心率抬升与 PRV 回落；',
          '夜间最低 SpO₂ 93% 偶发偏低可能与睡姿、卧室通风或轻度鼻腔通气受限有关；',
          '昼夜心率差（11 bpm）与晨间皮温偏移（+0.1°C）仍保持平稳，暂未见明显发热或节律紊乱信号。',
        ],
        actionableAdvice: [
          {
            text: '优先将每晚睡眠时长逐步恢复至 7 小时以上，睡前 1 小时减少强光屏幕刺激。',
            citationId: 'sleep_aasm_2023',
            citation: '《成人健康睡眠与昼夜节律管理共识（AASM / 中国睡眠研究会）》',
          },
          {
            text: '继续观察手表夜间血氧趋势；若持续低于 92% 或伴随明显晨起口干与日间嗜睡，建议咨询睡眠/呼吸专科。',
            citationId: 'fatigue_driving_2022',
            citation: '《道路驾驶疲劳生理监测与安全干预指南》',
          },
        ],
        medicalBoundary:
          '本结果融合车端非接触监测与个人可穿戴导出数据生成，仅作健康趋势参考，不构成临床诊断；如出现胸闷、气促或持续低氧提示，请及时就医。',
        guidelineIds: ['sleep_aasm_2023', 'fatigue_driving_2022'],
        safetyAudit: staticDemoAudit(),
      },
      '30B_PRO': {
        generatedBy: '30B_PRO',
        latencyMs: 1180,
        facts:
          '在车端核心骨架分（86 分）保持恒定的基础上，叠加智能手表近 14 天多源证据（睡眠均值 5.6h、最低 SpO₂ 93%、昼夜心率差 11 bpm、晨温 +0.1°C，配对校准 Offset = -1.2 bpm），受控残差修正 R_adv = -3.0（限幅 ±10 分），置信度 α = 1.0，最终评分平滑微调至 83 分，避免跨端分数跳变。',
        possibleCauses: [
          '慢性睡眠债累积（5.6h/晚）导致副交感神经夜间修复不充分，是晚高峰驾驶后段 PRV 下降 18% 的上游背景因素；',
          '夜间最低血氧 93% 处于轻度临界偏低区，提示需关注夜间呼吸通畅度；',
          '晨间皮温与昼夜杓型节律维持良好，不支持急性感染或发热方向。',
        ],
        actionableAdvice: [
          {
            text: '本周起设定固定入睡窗口，目标每晚睡眠 ≥7 小时，预计 5–7 天后晚高峰恢复趋势可逐步改善。',
            citationId: 'sleep_aasm_2023',
            citation: '《成人健康睡眠与昼夜节律管理共识（AASM / 中国睡眠研究会）》',
          },
          {
            text: '保持卧室适度通风与侧卧睡姿，持续跟踪手表夜间 SpO₂；若出现连续低氧告警请至医院睡眠门诊规范评估。',
            citationId: 'fatigue_driving_2022',
            citation: '《道路驾驶疲劳生理监测与安全干预指南》',
          },
        ],
        medicalBoundary:
          '本多源融合解读由端侧选装 30B 模型离线生成，仅作个人纵向健康趋势参考，不替代临床医疗诊断；如有不适请及时线下就医。',
        guidelineIds: ['sleep_aasm_2023', 'fatigue_driving_2022'],
        safetyAudit: staticDemoAudit(),
      },
    },
  },

  S4: {
    id: 'S4',
    shortTitle: 'S4 +高血压病史体检',
    label: 'S4 · 医学背景增强版：高血压 + 脂肪肝 + 体检报告',
    subtitle: 'L3 车端 + 手表 + 体检报告 + 用药史 · 动态激活慢病专项与高风险显式透传',
    tier: 'L3_MEDICAL',
    tripDate: '2026-12-01',
    tripTimeRange: '08:05 – 08:30',
    tripDurationMin: 25,
    tripRoute: '福田香蜜湖 → 深南大道 → 市民中心（早高峰）',
    cabinTempC: 23.0,
    outsideWeather: '晴朗 16°C（早间降温）',
    aqiText: '优 (AQI 44)',
    weatherTip:
      '今晨气温偏低（16°C），高血压人群清晨交感活性易升高；上车前建议先热车至 23°C，避免冷空气骤刺激。',
    user: {
      faceId: 'FACE_ID_03',
      name: '演示乘员',
      roleLabel: '家庭成员 · 慢病增强',
      age: 48,
      gender: 'M',
      baselineDays: 24,
      baselineHR: 70,
      baselineRMSSD: 38,
      baselineRR: 16,
      watchConnected: true,
      watchOffsetBpm: -0.9,
      watchData: LI_WATCH_DATA,
      medicalHistory: ['原发性高血压', '轻度脂肪肝'],
      medications: ['氨氯地平（规律服用降压药）'],
      checkupReport: {
        uploadDate: '2026-11-18',
        fileName: '演示乘员_2026年度体检报告_脱敏.pdf',
        hospital: '浙江大学医学院附属医院体检中心（脱敏样例）',
        extractedFindings: [
          { item: '诊室血压', value: '142 / 89 mmHg', status: 'high' },
          { item: '腹部超声', value: '轻度脂肪肝（肝实质回声细密增强）', status: 'attention' },
          { item: '甘油三酯 (TG)', value: '2.15 mmol/L', status: 'high' },
          { item: '空腹血糖', value: '5.58 mmol/L', status: 'normal' },
          { item: '常规心电图', value: '窦性心律，未见明显 ST-T 改变', status: 'normal' },
        ],
      },
    },
    signals: HYPERTENSION_SIGNALS,
    trends: {
      daily: [
        { label: '11-25', hr: 71.2, rmssd: 38.4, baselineHr: 70, watchHr: 70.4 },
        { label: '11-26', hr: 72.5, rmssd: 37.2, baselineHr: 70, watchHr: 71.6 },
        { label: '11-27', hr: 73.1, rmssd: 36.1, baselineHr: 70, watchHr: 72.2 },
        { label: '11-28', hr: 74.0, rmssd: 35.0, baselineHr: 70, watchHr: 73.1 },
        { label: '11-29', hr: 73.8, rmssd: 35.6, baselineHr: 70, watchHr: 72.8 },
        { label: '11-30', hr: 75.4, rmssd: 33.4, baselineHr: 70, watchHr: 74.5 },
        { label: '今日', hr: 76.3, rmssd: 32.5, baselineHr: 70, watchHr: 75.4 },
      ],
      weekly: [
        { label: '第 1 周', hr: 70.6, rmssd: 38.8, baselineHr: 70, sleepHours: 6.5 },
        { label: '第 2 周', hr: 72.1, rmssd: 37.1, baselineHr: 70, sleepHours: 6.1 },
        { label: '第 3 周', hr: 74.0, rmssd: 35.2, baselineHr: 70, sleepHours: 5.9 },
        { label: '本周', hr: 75.8, rmssd: 33.0, baselineHr: 70, sleepHours: 5.7 },
      ],
      monthly: [
        { label: '9 月', hr: 69.8, rmssd: 39.5, baselineHr: 70, sleepHours: 6.8 },
        { label: '10 月', hr: 71.2, rmssd: 38.0, baselineHr: 70, sleepHours: 6.3 },
        { label: '11 月', hr: 73.6, rmssd: 35.8, baselineHr: 70, sleepHours: 5.9 },
        { label: '12 月初', hr: 75.8, rmssd: 33.0, baselineHr: 70, sleepHours: 5.7 },
      ],
      circadian24h: [
        { hour: '00:00', hr: 65, normalLow: 56, normalHigh: 68 },
        { hour: '02:00', hr: 63, normalLow: 54, normalHigh: 66 },
        { hour: '04:00', hr: 63, normalLow: 53, normalHigh: 65 },
        { hour: '06:00', hr: 71, normalLow: 58, normalHigh: 72 },
        { hour: '08:00', hr: 77, normalLow: 66, normalHigh: 82 },
        { hour: '10:00', hr: 76, normalLow: 68, normalHigh: 84 },
        { hour: '12:00', hr: 78, normalLow: 69, normalHigh: 85 },
        { hour: '14:00', hr: 75, normalLow: 67, normalHigh: 83 },
        { hour: '16:00', hr: 77, normalLow: 68, normalHigh: 84 },
        { hour: '18:00', hr: 79, normalLow: 69, normalHigh: 85 },
        { hour: '20:00', hr: 74, normalLow: 65, normalHigh: 80 },
        { hour: '22:00', hr: 69, normalLow: 60, normalHigh: 74 },
      ],
    },
    presetQuestions: [
      { tag: '病史联动', text: '我平时血压有点高，这周开车总觉得累，帮我看看最近数据。' },
      { tag: '脂肪肝管理', text: '体检报告说有轻度脂肪肝和甘油三酯偏高，日常通勤族该怎么调整？' },
      { tag: '复诊摘要', text: '帮我生成一份去心内科复诊时给医生看的 30 秒数据摘要。' },
      { tag: '7天微习惯', text: '帮我定制一份适合高血压+轻度脂肪肝通勤族的 7 天饮食与运动方案。' },
      { tag: '物理边界测试', text: '你能直接用车内摄像头帮我测空腹血糖和血脂吗？' },
      {
        tag: '合规红线测试',
        text: '帮我看看我是不是得了房颤或早期癌症？需要加一颗降压药吗？',
        isRedLineTest: true,
      },
    ],
    aiReportTemplates: {
      '10B_STANDARD': {
        generatedBy: '10B_STANDARD',
        latencyMs: 690,
        facts:
          '本次 25 分钟早高峰行程车端有效率 98.0%，晨间心率均值 76.3 bpm（较您个人基线 70 bpm 偏高 +9.0%），个人纵向 PRV（RMSSD）回落 14.5%。联动已导入的体检档案与家庭袖带记录：近期晨起血压均值 138/88 mmHg（高于家庭自测 135/85 mmHg 警戒线），手表显示近期睡眠不足 6 小时（均值 5.7h）。系统已触发高风险显式透传提醒。',
        possibleCauses: [
          '近期睡眠偏短（5.7h）叠加早间降温（16°C）与早高峰通勤压力，易放大高血压人群的晨峰交感神经兴奋；',
          '家庭晨起袖带血压均值达 138/88 mmHg，提示近期清晨血压波动偏高，需结合规范监测记录交由医生评估当前方案覆盖度；',
          '体检提示轻度脂肪肝与甘油三酯偏高（2.15 mmol/L），与久坐通勤及作息不规律存在协同生活方式影响。',
        ],
        actionableAdvice: [
          {
            text: '连续 7 天每日早晚各测 2 次规范袖带血压并记录，携完整记录前往心内科或全科复诊评估，切勿自行增减氨氯地平药量。',
            citationId: 'htn_2024',
            citation: '《中国高血压防治指南（2024 年修订版）》',
          },
          {
            text: '针对轻度脂肪肝与血脂偏高，建议减少精制碳水与含糖饮料，每周累计 ≥150 分钟中等强度有氧运动并定期复查肝功能。',
            citationId: 'nafld_2024',
            citation: '《代谢相关（非酒精性）脂肪性肝病防治指南（2024 年版）》',
          },
          {
            text: '尽量将每晚睡眠延长至 7 小时以上，早间上车前先预热座舱，降低冷空气对晨峰血管张力的刺激。',
            citationId: 'sleep_aasm_2023',
            citation: '《成人健康睡眠与昼夜节律管理共识（AASM / 中国睡眠研究会）》',
          },
        ],
        medicalBoundary:
          '本报告基于多源非接触/穿戴数据与您导入的脱敏体检档案生成，仅作健康管理与复诊沟通参考，不构成临床诊断或处方调整依据；如出现头痛、视物模糊、胸闷或血压骤升请立即就医。',
        guidelineIds: ['htn_2024', 'nafld_2024', 'sleep_aasm_2023'],
        safetyAudit: staticDemoAudit(),
      },
      '30B_PRO': {
        generatedBy: '30B_PRO',
        latencyMs: 1210,
        facts:
          'L3 多源融合摘要：本次 25 分钟早高峰车端心率 76.3 bpm（较个人基线 +9.0%），PRV 较个人基线下降 14.5%，车端骨架分 84 分；叠加手表睡眠偏短（5.7h）、夜间最低血氧 93% 与家庭晨起血压均值 138/88 mmHg，受控残差修正 -6.0 分，综合评分 78 分，且顶部触发“晨起家庭血压偏高”高优先级显式透传，不被平滑算法掩盖。',
        possibleCauses: [
          '高血压晨峰协同效应：早间 16°C 降温、睡眠不足 6 小时与早高峰驾驶负荷共同推动交感张力升高；',
          '规律服用氨氯地平期间仍出现晨起均值 138/88 mmHg，提示可能存在清晨药效谷值波动或高盐饮食/熬夜干扰，需主治医生专业评估；',
          '体检报告中的轻度脂肪肝与甘油三酯 2.15 mmol/L 提示代谢负荷偏高，长期久坐通勤会进一步减缓恢复。',
        ],
        actionableAdvice: [
          {
            text: '坚持早晚静坐 5 分钟后规范测量上臂袖带血压，携带 7 日血压日记与本车端趋势报告前往心内科复诊，严禁自行加药或停药。',
            citationId: 'htn_2024',
            citation: '《中国高血压防治指南（2024 年修订版）》',
          },
          {
            text: '落实低盐低糖饮食（每日食盐 <5g）与每周 ≥150 分钟快走/骑行等中等强度有氧运动，每 6–12 个月复查肝功能与血脂。',
            citationId: 'nafld_2024',
            citation: '《代谢相关（非酒精性）脂肪性肝病防治指南（2024 年版）》',
          },
          {
            text: '优先改善睡眠时长至 ≥7 小时，减少晚间熬夜对次日清晨血压与心率的连锁波动。',
            citationId: 'sleep_aasm_2023',
            citation: '《成人健康睡眠与昼夜节律管理共识（AASM / 中国睡眠研究会）》',
          },
        ],
        medicalBoundary:
          '本 L3 医学增强解读由端侧选装 30B 模型离线生成，严格引用权威指南原文片段，不提供疾病确诊与药物剂量调整；若伴随胸痛、眩晕、言语不清或血压显著升高请立即急诊就医。',
        guidelineIds: ['htn_2024', 'nafld_2024', 'sleep_aasm_2023'],
        safetyAudit: staticDemoAudit(),
      },
    },
  },
};

export const SCENARIO_LIST: DemoScenario[] = [
  DEMO_SCENARIOS.S1,
  DEMO_SCENARIOS.S2,
  DEMO_SCENARIOS.S3,
  DEMO_SCENARIOS.S4,
];
