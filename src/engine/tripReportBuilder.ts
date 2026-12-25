import {
  TRIP_HISTORY_BY_FACE,
  buildCurrentTrip,
  judgeTrip,
  type TripBaseline,
  type TripCondition,
} from '../data/tripHistory';
import { RFI_11_HEALTH_MODULES } from '../data/rfiMatrix';
import type {
  DemoScenario,
  ModelTier,
  SignalQualityReport,
  StructuredAIReport,
} from '../types/health';

/**
 * 单次行程健康报告的数据模型（移植自上一版 demo 的报告七模块 + 链路 + 底线结构）。
 *
 * 口径纪律：
 * 1. 每条方向都带命中特征与来源；找不到依据的方向不出现，数据不足标「无法判定」而不是「正常」。
 * 2. 只作风险参考，不作疾病诊断与用药建议；需就医档只描述生理情形、不点名疾病。
 * 3. 全部计算在车端/本地完成，逐拍数据不出端。
 */

export type ReportGrade = '正常' | '关注' | '需就医';

export interface ReportRow {
  label: string;
  value: string;
}

export interface ReportModule {
  id: string;
  index: string;
  title: string;
  grade?: ReportGrade | '本次不出方向';
  rows: ReportRow[];
  notes?: string[];
}

export interface ReportAdvice {
  level: '行为级' | '自测级' | '就医级';
  text: string;
  source?: string;
}

export interface ReportRule {
  rule: string;
  result: '命中' | '未命中' | '无法判定';
  detail: string;
}

export interface ReportPipelineStep {
  step: string;
  title: string;
  detail: string;
  hit?: boolean;
}

/** 生成报告按 RFI 11 大健康模块分节：分源解锁，无依据的模块不硬编 */
export interface RfiReportSection {
  index: number;
  id: string;
  name: string;
  tierLabel: string;
  status: 'covered' | 'locked' | 'na';
  statusText: string;
  findings: ReportRow[];
  carCapability: string;
  watchCapability: string;
  requiredSources: string[];
  boundary: string;
}

export interface TripReportData {
  reportNo: string;
  generatedAt: string;
  user: {
    name: string;
    faceId: string;
    baselineDays: number;
    baselineHR: number;
    baselineRMSSD: number;
    baselineRR: number | null;
  };
  trip: {
    date: string;
    timeRange: string;
    durationMin: number;
    route: string;
    cabinTempC: number;
    weather: string;
  };
  grade: ReportGrade;
  undecidable: boolean;
  headline: string;
  directions: string[];
  keyStats: ReportRow[];
  modules: ReportModule[];
  rfiSections: RfiReportSection[];
  conditions: TripCondition[];
  advice: ReportAdvice[];
  dataBoundary: ReportRow[];
  pipeline: ReportPipelineStep[];
  rules: ReportRule[];
  bottomLines: { title: string; text: string }[];
  disclaimer: string;
  modelLabel: string;
}

const fmt = (v: number | null | undefined, digits = 1): string =>
  v == null || Number.isNaN(v) ? '—' : v.toFixed(digits);

function pct(a: number | null | undefined, b: number | null | undefined): string {
  if (a == null || b == null || b === 0) return '—';
  const d = ((a - b) / b) * 100;
  return `${d >= 0 ? '+' : ''}${d.toFixed(1)}%`;
}

function avgOf(vals: (number | null)[]): number | null {
  const nums = vals.filter((v): v is number => v != null);
  if (!nums.length) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

/** 按 RFI 11 大健康模块分节：车端能给的给结论，需解锁的写清解锁条件与边界 */
function buildRfiSections(
  scenario: DemoScenario,
  signalReport: SignalQualityReport,
  j: { hrMean: number | null; conditions: TripCondition[] },
  hasWatch: boolean,
  baseline: TripBaseline,
  respSynthNote?: string,
): RfiReportSection[] {
  const u = scenario.user;
  const lo = u.baselineHR * 0.9;
  const hi = u.baselineHR * 1.1;
  const hasCheckup = !!u.checkupReport || u.medicalHistory.length > 0;
  const findings = u.checkupReport?.extractedFindings ?? [];
  const pick = (keys: string[]) => findings.filter((f) => keys.some((k) => f.item.includes(k)));

  const hrDelta =
    signalReport.meanHrValid != null && u.baselineHR
      ? ((signalReport.meanHrValid - u.baselineHR) / u.baselineHR) * 100
      : null;
  const rmssdDelta =
    signalReport.meanRmssdValid != null && u.baselineRMSSD
      ? ((signalReport.meanRmssdValid - u.baselineRMSSD) / u.baselineRMSSD) * 100
      : null;

  const recoveryText = baseline.building
    ? '个人基线建档中（<7 天），暂不给恢复方向'
    : hrDelta != null && rmssdDelta != null
      ? hrDelta <= 0 && rmssdDelta >= 0
        ? '心率降 + PRV 升同向收敛 → 恢复方向向好'
        : hrDelta > 0 && rmssdDelta < 0
          ? '心率升 + PRV 降 → 恢复不足，建议休息'
          : '两项未同向收敛，暂不给恢复结论'
      : '数据不足，暂不给恢复方向';

  const half = Math.floor(scenario.signals.length / 2);
  const prvFirst = avgOf(scenario.signals.slice(0, half).map((p) => p.rmssd));
  const prvSecond = avgOf(scenario.signals.slice(half).map((p) => p.rmssd));
  const prvDirection =
    prvFirst != null && prvSecond != null
      ? prvSecond < prvFirst
        ? `行程后段 PRV 较前段下降（${prvFirst.toFixed(0)} → ${prvSecond.toFixed(0)} ms）`
        : `行程后段 PRV 较前段上升（${prvFirst.toFixed(0)} → ${prvSecond.toFixed(0)} ms）`
      : '数据不足';

  const byId: Record<
    string,
    { status: RfiReportSection['status']; statusText: string; rows: ReportRow[] }
  > = {
    cardio: {
      status: 'covered',
      statusText: '本次车端已覆盖',
      rows: [
        {
          label: '个人基线区间',
          value: baseline.building ? '建档中（<7 天）' : `${lo.toFixed(0)}–${hi.toFixed(0)} bpm`,
        },
        {
          label: '本次心率均值',
          value: `${fmt(signalReport.meanHrValid)} bpm（${j.hrMean != null && (j.hrMean < lo || j.hrMean > hi) ? '区间外' : '区间内'}）`,
        },
        { label: '较基线偏离', value: pct(signalReport.meanHrValid, u.baselineHR) },
        { label: '不规则事件', value: '0 次（演示剧本未接入事件检测）' },
        {
          label: '冻结帧',
          value:
            signalReport.frozenFrameCount > 0 ? `${signalReport.frozenFrameCount} 秒` : '未检出',
        },
        {
          label: 'HR / MeanNN 相位差',
          value: signalReport.phaseLagSec != null ? `${signalReport.phaseLagSec}s` : '—',
        },
        ...(u.watchData?.homeBpSystolic != null
          ? [
              {
                label: '家庭袖带晨起血压',
                value: `${u.watchData.homeBpSystolic}/${u.watchData.homeBpDiastolic} mmHg`,
              },
            ]
          : []),
        ...pick(['血压']).map((f) => ({ label: f.item, value: f.value })),
      ],
    },
    respiration: {
      status: signalReport.hasRespiratoryChannel ? 'covered' : 'na',
      statusText: signalReport.hasRespiratoryChannel
        ? respSynthNote
          ? '合成通道已注入（非实测）'
          : '本次车端已覆盖'
        : '本次无独立呼吸通道，诚实降级（不由 HRV 反推）',
      rows: signalReport.hasRespiratoryChannel
        ? [
            { label: '呼吸频率均值', value: `${fmt(signalReport.meanRrValid)} 次/分` },
            {
              label: '个人呼吸基线',
              value: u.baselineRR != null ? `${u.baselineRR} 次/分` : '未建立',
            },
            { label: '与心率同向共现', value: j.conditions[2].why },
          ]
        : [],
    },
    fatigue: {
      status: baseline.building ? 'na' : 'covered',
      statusText: baseline.building ? '基线建档中，暂不给恢复方向' : '本次车端已覆盖',
      rows: [
        { label: '心率较基线', value: pct(signalReport.meanHrValid, u.baselineHR) },
        { label: 'PRV 较基线', value: pct(signalReport.meanRmssdValid, u.baselineRMSSD) },
        { label: '恢复方向', value: recoveryText },
      ],
    },
    psych_cognition: {
      status: 'covered',
      statusText: '本次仅给趋势方向',
      rows: [
        { label: 'PRV 行程内方向', value: prvDirection },
        { label: '判定边界', value: '只给相对个人基线的方向，不做情绪与压力判定' },
      ],
    },
    sleep: {
      status: hasWatch ? 'covered' : 'locked',
      statusText: hasWatch ? '已接入穿戴数据' : '本次未激活 · 需穿戴解锁',
      rows: hasWatch
        ? [
            { label: '近 14 天均睡', value: `${u.watchData!.avgSleepHours} 小时` },
            { label: '深睡占比', value: `${u.watchData!.deepSleepPct}%` },
            { label: '夜间最低血氧', value: `${u.watchData!.minSpo2Pct}%` },
            { label: '昼夜心率差', value: `${u.watchData!.dayNightHrDiffBpm} bpm` },
          ]
        : [],
    },
    fitness: {
      status: hasWatch ? 'covered' : 'locked',
      statusText: hasWatch ? '已接入穿戴数据' : '本次未激活 · 需穿戴解锁',
      rows: hasWatch ? [{ label: '日均步数', value: `${u.watchData!.dailyStepsAvg} 步` }] : [],
    },
    women_health: {
      status: 'locked',
      statusText: '本次未激活 · 需手表皮温 + 用户自填周期/问卷',
      rows: [],
    },
    metabolic: {
      status: hasCheckup ? 'covered' : 'locked',
      statusText: hasCheckup ? '已导入体检报告' : '本次未激活 · 需体检报告或家用血糖仪',
      rows: pick(['血糖', '甘油三酯', '血脂', '糖化']).map((f) => ({
        label: f.item,
        value: f.value,
      })),
    },
    digestive: {
      status: hasCheckup ? 'covered' : 'locked',
      statusText: hasCheckup ? '已导入体检报告' : '本次未激活 · 需体检报告 + 问诊',
      rows: pick(['超声', '肝', '转氨酶']).map((f) => ({ label: f.item, value: f.value })),
    },
    blood_nutrition: {
      status: 'locked',
      statusText: hasCheckup
        ? '本次体检未含血常规 / 营养检验'
        : '本次未激活 · 需血常规 / 营养检验报告',
      rows: pick(['血红蛋白', '铁蛋白', '血常规']).map((f) => ({ label: f.item, value: f.value })),
    },
    tcm: {
      status: 'locked',
      statusText: '可选问卷拓展 · 本次未填写',
      rows: [],
    },
  };

  return RFI_11_HEALTH_MODULES.map((m) => {
    const f = byId[m.id];
    return {
      index: m.index,
      id: m.id,
      name: m.name,
      tierLabel: m.tierLabel,
      status: f?.status ?? 'locked',
      statusText: f?.statusText ?? '本次未激活',
      findings: f?.rows ?? [],
      carCapability: m.carVisionCapability,
      watchCapability: m.watchFusionCapability,
      requiredSources: m.requiredSources,
      boundary: m.honestBoundary,
    };
  });
}

export function buildTripReport(
  scenario: DemoScenario,
  signalReport: SignalQualityReport,
  activeReport: StructuredAIReport,
  modelTier: ModelTier,
  watchConnected: boolean = scenario.user.watchConnected,
  respSynthNote?: string,
): TripReportData {
  const u = scenario.user;
  const hasWatch = watchConnected && !!u.watchData;
  const baseline: TripBaseline = {
    hr: u.baselineHR,
    rmssd: u.baselineRMSSD,
    rr: u.baselineRR ?? null,
    days: u.baselineDays,
    building: u.baselineDays < 7,
    respiratoryHistory: u.medicalHistory.some((h) => /慢阻肺|哮喘/.test(h)),
  };

  const currentTrip = buildCurrentTrip(scenario);
  // 未接入穿戴时不得引用夜间睡眠数据（口径一致）
  if (!hasWatch) currentTrip.sleepHours = undefined;
  const j = judgeTrip(currentTrip, baseline);

  // 本人行程样本中的分位（跨行程只做位置参考，不拼接样本）
  const history = TRIP_HISTORY_BY_FACE[u.faceId] ?? [];
  const hrSamples = [...history, currentTrip]
    .map((t) => judgeTrip(t, baseline).hrMean)
    .filter((v): v is number => v != null)
    .sort((a, b) => a - b);
  const hrPct =
    hrSamples.length >= 3 && j.hrMean != null
      ? Math.round(
          (hrSamples.filter((v) => v < (j.hrMean as number)).length / (hrSamples.length - 1)) * 100,
        )
      : null;

  const lo = u.baselineHR * 0.9;
  const hi = u.baselineHR * 1.1;

  const headline = j.undecidable
    ? '本次数据时长或通道不足，暂不出具档位结论；请以完整行程数据复查。'
    : j.grade === '需就医'
      ? `本次行程出现需尽快由医疗机构确认的情况：${j.directions.join('、') || '触发就医级条件'}。建议尽快做心电图确认；如伴心悸、胸闷、黑矇，请及时就医。`
      : j.grade === '关注'
        ? `本次行程出现需要留意的情况：${j.directions.join('、') || '部分指标偏离个人基线'}。建议按自测级建议连续观察，若持续存在或症状加重请及时就医。`
        : '本次行程各指标未见异常偏离，给出保持性建议与继续建立个人基线的提示。';

  const keyStats: ReportRow[] = [
    { label: '心率均值', value: `${fmt(signalReport.meanHrValid)} bpm` },
    { label: '心率较基线', value: pct(signalReport.meanHrValid, u.baselineHR) },
    { label: 'PRV (RMSSD) 均值', value: `${fmt(signalReport.meanRmssdValid, 0)} ms` },
    { label: 'PRV 较基线', value: pct(signalReport.meanRmssdValid, u.baselineRMSSD) },
    {
      label: '呼吸频率',
      value: signalReport.hasRespiratoryChannel
        ? `${fmt(signalReport.meanRrValid)} 次/分`
        : '无通道',
    },
    { label: '命中方向', value: `${j.directions.length} 个` },
  ];

  const modules: ReportModule[] = [
    {
      id: 'basic',
      index: '01',
      title: '基础健康检测（数据页）',
      rows: [
        { label: '逐拍记录', value: `${signalReport.totalPoints} 点（每 30 秒采样）` },
        {
          label: '心率有效覆盖率',
          value: `${signalReport.hrCoveragePct}%（${signalReport.validHrCount}/${signalReport.totalPoints}）`,
        },
        {
          label: 'PRV 有效覆盖率',
          value: `${signalReport.rmssdCoveragePct}%（${signalReport.validRmssdCount}/${signalReport.totalPoints}）`,
        },
        {
          label: '有效心率区间',
          value: `${fmt(signalReport.minHrValid)}–${fmt(signalReport.maxHrValid)} bpm`,
        },
        { label: 'SDNN 均值', value: `${fmt(signalReport.meanSdnnValid, 0)} ms` },
        { label: '信号质量 SQI', value: `${Math.round(signalReport.avgSqi * 100)}%` },
        { label: '冷启动过滤', value: `前 ${signalReport.coldStartFilterSec}s 不计入统计` },
        {
          label: '在本人行程样本中的位置',
          value:
            hrPct != null
              ? `P${hrPct}（近 ${hrSamples.length} 段）`
              : `样本 ${hrSamples.length} 段，需 ≥3 段才给分位`,
        },
      ],
      notes: signalReport.rmssdExceedsEcgNorm
        ? [
            `本样本短窗 PRV 均值 RMSSD = ${signalReport.meanRmssdValid} ms，受非接触 rPPG 短窗与滑窗滤波特性影响，不宜直接对标 5 分钟 ECG 常模，仅作个人纵向对比。`,
          ]
        : undefined,
    },
    {
      id: 'cardio',
      index: '02',
      title: '心血管与心律',
      grade: j.directions.includes('驾驶负荷与紧张') ? '关注' : '正常',
      rows: [
        {
          label: '个人基线区间',
          value: baseline.building
            ? '建档中（<7 天），不做纵向判定'
            : `${lo.toFixed(0)}–${hi.toFixed(0)} bpm（基线 ${u.baselineHR} ±10%）`,
        },
        {
          label: '本次心率均值',
          value: `${fmt(signalReport.meanHrValid)} bpm（${j.outOfBaseline ? '区间外' : '区间内'}）`,
        },
        {
          label: '不规则事件',
          value: `${currentTrip.eventCount} 次（演示剧本未接入事件检测，按 0 次计）`,
        },
        {
          label: '冻结帧',
          value:
            signalReport.frozenFrameCount > 0
              ? `${signalReport.frozenFrameCount} 秒（${signalReport.frozenFramePct}%）`
              : '未检出',
        },
        {
          label: 'HR / MeanNN 相位差',
          value:
            signalReport.phaseLagSec != null
              ? `${signalReport.phaseLagSec}s（相关 ${fmt(signalReport.phaseLagCorrelation, 2)}）`
              : '—',
        },
      ],
      notes: j.directions.includes('驾驶负荷与紧张')
        ? ['行程后段心率较前段抬升，提示驾驶负荷累积；属常见非病理诱因，先按行为级建议处理。']
        : undefined,
    },
    {
      id: 'respiration',
      index: '03',
      title: '呼吸健康检测',
      grade: signalReport.hasRespiratoryChannel
        ? j.conditions[2].state === 'hit'
          ? '关注'
          : '正常'
        : '本次不出方向',
      rows: [
        {
          label: '独立呼吸通道',
          value: signalReport.hasRespiratoryChannel
            ? `已接入（覆盖率 ${signalReport.rrCoveragePct}%）`
            : '未接入（严禁由 HRV 反推呼吸频率）',
        },
        {
          label: '呼吸频率均值',
          value: signalReport.hasRespiratoryChannel
            ? `${fmt(signalReport.meanRrValid)} 次/分`
            : '—',
        },
        { label: '个人呼吸基线', value: u.baselineRR != null ? `${u.baselineRR} 次/分` : '未建立' },
        { label: '与心率同向共现', value: j.conditions[2].why },
      ],
    },
    {
      id: 'autonomic',
      index: '04',
      title: '自主神经与内分泌',
      grade: j.directions.some((d) => d.startsWith('睡眠不足')) ? '关注' : '正常',
      rows: [
        {
          label: 'PRV (RMSSD) 均值',
          value: `${fmt(signalReport.meanRmssdValid, 0)} ms（个人基线 ${u.baselineRMSSD} ms）`,
        },
        { label: '较基线偏离', value: pct(signalReport.meanRmssdValid, u.baselineRMSSD) },
        {
          label: '睡眠时长',
          value: hasWatch ? `${u.watchData!.avgSleepHours} 小时（穿戴来源）` : '未接入夜间数据',
        },
        { label: '夜间最低血氧', value: hasWatch ? `${u.watchData!.minSpo2Pct}%` : '—' },
      ],
      notes: ['车端仅覆盖行车时段，不含夜间睡眠；PRV 只作个人纵向比较，不做情绪与压力判定。'],
    },
    {
      id: 'grading',
      index: '05',
      title: '分级结论',
      grade: j.undecidable ? undefined : j.grade,
      rows: [
        { label: '报告级档位', value: j.undecidable ? '无法判定（三条条件均不可判定）' : j.grade },
        { label: '命中方向', value: j.directions.length ? j.directions.join('、') : '无' },
        {
          label: '需就医条件',
          value: `命中 ${j.conditions.filter((c) => c.state === 'hit').length} 条 · 无法判定 ${j.conditions.filter((c) => c.state === 'na').length} 条（明细见下表）`,
        },
      ],
      notes: [
        '报告级档位取各模块最高档；三条需就医条件逐条给出状态，数据不足时标「无法判定」而非「未命中」。',
        '呼吸与心率同向共现条件命中时，仅在已知呼吸系统慢病史下升为需就医，否则按关注级处理。',
      ],
    },
  ];

  const advice: ReportAdvice[] = [
    ...activeReport.actionableAdvice.map((a) => ({
      level: '行为级' as const,
      text: a.text,
      source: a.citation,
    })),
    {
      level: '自测级',
      text:
        j.grade === '正常'
          ? '连续三日记录晨起心率与行程内低负荷片段心率，尽快把个人基线建满 7 天。'
          : '连续三日记录晨起心率、行程内低负荷片段心率与行程后恢复时间，观察是否反复出现。',
    },
    {
      level: '就医级',
      text: activeReport.medicalBoundary,
    },
  ];

  const dataBoundary: ReportRow[] = [
    { label: '采集方式', value: `车端非接触 rPPG，${signalReport.totalPoints} 点逐拍记录` },
    {
      label: '基线累计天数',
      value: `${u.baselineDays} 天${baseline.building ? '（建档中，<7 天不强行打分）' : ''}`,
    },
    {
      label: '误差说明',
      value:
        '车端为脉搏率变异性，与心电图心率变异不等效，只作个人纵向比较；无静息锚点时以低负荷片段心率替代静息心率',
    },
    {
      label: '数据源参与范围',
      value:
        '车端 OMS' +
        (hasWatch ? ' ＋ 穿戴 14 天导出' : '') +
        (u.medicalHistory.length > 0 ? ' ＋ 体检报告 / 病史（知情输入）' : ''),
    },
    ...(respSynthNote
      ? [
          {
            label: '呼吸通道来源',
            value: `${respSynthNote}；仅用于演示呼吸模块与就医条件逻辑，不代表真实个体`,
          },
        ]
      : []),
    {
      label: '未接入项',
      value:
        (signalReport.hasRespiratoryChannel ? '呼吸频率通道（已接入）' : '呼吸频率通道') +
        '、' +
        (hasWatch ? '夜间睡眠（已接入）' : '夜间睡眠') +
        '、血氧 / 体温 / 血压（阶段二）',
    },
  ];

  const rules: ReportRule[] = [
    {
      rule: `行程时长 ≥ 600 秒（条件可判定前提）`,
      result: scenario.tripDurationMin * 60 >= 600 ? '未命中' : '无法判定',
      detail: `本次 ${scenario.tripDurationMin * 60} 秒`,
    },
    {
      rule: '心率持续 > 120 或 < 40 超过 600 秒',
      result:
        j.conditions[0].state === 'hit'
          ? '命中'
          : j.conditions[0].state === 'na'
            ? '无法判定'
            : '未命中',
      detail: j.conditions[0].why,
    },
    {
      rule: '心率绝对不规则反复出现 ≥ 3 次且持续偏离基线',
      result:
        j.conditions[1].state === 'hit'
          ? '命中'
          : j.conditions[1].state === 'na'
            ? '无法判定'
            : '未命中',
      detail: j.conditions[1].why,
    },
    {
      rule: '呼吸频率持续高于起始段 10% 且与心率同向共现 ≥ 300 秒',
      result:
        j.conditions[2].state === 'hit'
          ? '命中'
          : j.conditions[2].state === 'na'
            ? '无法判定'
            : '未命中',
      detail: j.conditions[2].why,
    },
    {
      rule: '睡眠不足（< 6 小时，知情输入 / 穿戴来源）',
      result:
        currentTrip.sleepHours == null
          ? '无法判定'
          : currentTrip.sleepHours < 6
            ? '命中'
            : '未命中',
      detail:
        currentTrip.sleepHours != null ? `睡眠 ${currentTrip.sleepHours} 小时` : '未接入夜间数据',
    },
    {
      rule: '个人基线建档 ≥ 7 天（纵向对比前提）',
      result: baseline.building ? '无法判定' : '未命中',
      detail: `已累计 ${u.baselineDays} 天`,
    },
  ];

  const pipeline: ReportPipelineStep[] = [
    { step: 'STEP 1', title: '逐拍数据', detail: `${signalReport.totalPoints} 点，缺失值不插补` },
    {
      step: 'STEP 2',
      title: '信号质控',
      detail: `冷启动过滤 ${signalReport.coldStartFilterSec}s · 冻结帧 ${signalReport.frozenFrameCount}s · SQI ${Math.round(signalReport.avgSqi * 100)}%`,
    },
    {
      step: 'STEP 3',
      title: '统计量与方向判定',
      detail: `心率 / PRV / 呼吸统计量，命中 ${j.directions.length} 条方向`,
      hit: j.directions.length > 0,
    },
    {
      step: 'STEP 4',
      title: '分级与建议',
      detail: `取各模块最高档 → ${j.undecidable ? '无法判定' : j.grade}；出三层建议`,
      hit: j.grade !== '正常',
    },
    {
      step: 'STEP 5',
      title: '受控大模型措辞',
      detail: '只把既定结论转成可读文案，不参与数值计算与方向判定',
    },
  ];

  const bottomLines = [
    {
      title: '不编造',
      text: '每条方向都带命中特征、证据与来源；找不到依据的方向不出现，数据不足标「无法判定」而不是「正常」。',
    },
    {
      title: '不越权',
      text: '只作风险参考，不作疾病诊断与用药建议；需就医档只描述生理情形、不点名疾病；模型只在措辞层，判定权在规则。',
    },
    {
      title: '守数据',
      text: '全部计算在车端 / 本地完成，逐拍数据不出端；报告可下载归档，不上传云端。',
    },
  ];

  const dateCompact = scenario.tripDate.replace(/-/g, '');

  return {
    reportNo: `HC-${dateCompact}-${u.faceId.replace(/[^A-Z0-9]/gi, '').slice(-4) || '0001'}`,
    generatedAt:
      `${scenario.tripDate} ${scenario.tripTimeRange.split('–')[1]?.trim() ?? ''}`.trim(),
    user: {
      name: u.name,
      faceId: u.faceId,
      baselineDays: u.baselineDays,
      baselineHR: u.baselineHR,
      baselineRMSSD: u.baselineRMSSD,
      baselineRR: u.baselineRR ?? null,
    },
    trip: {
      date: scenario.tripDate,
      timeRange: scenario.tripTimeRange,
      durationMin: scenario.tripDurationMin,
      route: scenario.tripRoute,
      cabinTempC: scenario.cabinTempC,
      weather: scenario.outsideWeather,
    },
    grade: j.grade,
    undecidable: j.undecidable,
    headline,
    directions: j.directions,
    keyStats,
    modules,
    rfiSections: buildRfiSections(scenario, signalReport, j, hasWatch, baseline, respSynthNote),
    conditions: j.conditions,
    advice,
    dataBoundary,
    pipeline,
    rules,
    bottomLines,
    disclaimer:
      '本报告全部结论只作风险参考，不作疾病诊断与用药建议；测量结果来自演示数据，不代表任何真实个体。',
    modelLabel: modelTier === '10B_STANDARD' ? '基础 7B 蒸馏版' : '选装 30B 增强版',
  };
}
