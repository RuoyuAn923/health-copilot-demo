/**
 * 数据来源标识与数据源可反馈范围。
 *
 * 来源文件均来自脱敏后的导出目录（_build/desensitized/<对象>/），
 * 这里只写「哪个指标来自哪张表」，不写任何设备品牌。
 */
import { GENERATED_SOURCES, GENERATED_UNUSED } from './watchSources.generated';

export interface FieldSource {
  /** 展示用中性名称 */
  label: string;
  /** 导出文件（脱敏后） */
  file: string;
  /** 口径补充 */
  note?: string;
}

const RECORD_TYPE: Record<string, FieldSource> = {
  rhr: { label: '静息心率表', file: 'resting_heart_rate.csv' },
  hrAvg: { label: '逐条心率序列（按日聚合）', file: 'heart_rate.csv' },
  hrMin: { label: '逐条心率序列（按日聚合）', file: 'heart_rate.csv' },
  hrMax: { label: '逐条心率序列（按日聚合）', file: 'heart_rate.csv' },
  sdnn: { label: 'SDNN 日值表', file: 'hrv_sdnn.csv', note: '该导出只有 SDNN，没有 RMSSD' },
  respRate: { label: '呼吸率序列', file: 'respiratory_rate.csv' },
  spo2Avg: { label: '血氧序列', file: 'spo2.csv' },
  spo2Min: { label: '血氧序列', file: 'spo2.csv' },
  sleepMin: { label: '睡眠分段表', file: 'sleep.csv' },
  deepMin: { label: '睡眠分段表', file: 'sleep.csv' },
  remMin: { label: '睡眠分段表', file: 'sleep.csv' },
  awakeMin: { label: '睡眠分段表', file: 'sleep.csv' },
  steps: {
    label: '步数明细表',
    file: 'steps.csv',
    note: '按来源分别求和后取最大值，避免手表与手机重复计数',
  },
  exerciseMin: { label: '活动汇总表', file: 'activity_summary.csv' },
  workoutMin: { label: '运动记录表', file: 'workouts.csv' },
};

const DB_TYPE: Record<string, FieldSource> = {
  rhr: { label: '心率统计表', file: 'DBHeartRateDataStatTable' },
  hrAvg: { label: '心率统计表', file: 'DBHeartRateDataStatTable' },
  hrMin: { label: '心率统计表', file: 'DBHeartRateDataStatTable' },
  hrMax: { label: '心率统计表', file: 'DBHeartRateDataStatTable' },
  spo2Avg: { label: '血氧统计表', file: 'DBBloodOxygenSaturationDataStat' },
  spo2Min: { label: '血氧统计表', file: 'DBBloodOxygenSaturationDataStat' },
  respRate: {
    label: '呼吸率统计表',
    file: 'DBBreathRateStat',
    note: '原始值 130–145，疑似单位放大 10 倍，确认前不采用',
  },
  sleepMin: {
    label: '睡眠日统计表',
    file: 'DBSleepDayStat',
    note: '全部记录只有 15–36 分钟，是片段而非整夜',
  },
  deepMin: { label: '睡眠日统计表', file: 'DBSleepDayStat', note: '同上，片段记录' },
  remMin: { label: '睡眠日统计表', file: 'DBSleepDayStat', note: '同上，片段记录' },
  awakeMin: { label: '睡眠日统计表', file: 'DBSleepDayStat', note: '同上，片段记录' },
  steps: {
    label: '单次运动统计表',
    file: 'DBOneTimeSportStat',
    note: '只有运动记录中的步数，不等于全天步数',
  },
  exerciseMin: { label: '单次运动统计表', file: 'DBOneTimeSportStat' },
  workoutMin: { label: '单次运动统计表', file: 'DBOneTimeSportStat' },
  stressAvg: {
    label: '压力统计表',
    file: 'DBStressDataStatTable',
    note: '表中 max_hr / min_hr / average_hr 三列实为压力分值',
  },
  stressRelaxMin: { label: '压力统计表', file: 'DBStressDataStatTable' },
  stressNormalMin: { label: '压力统计表', file: 'DBStressDataStatTable' },
  wristTempMin: {
    label: '腕温统计表',
    file: 'DBWristTemperatureStat',
    note: '只有原始区间，缺少个人基线',
  },
  wristTempMax: { label: '腕温统计表', file: 'DBWristTemperatureStat', note: '同上' },
};

const KV_TYPE: Record<string, FieldSource> = {
  rhr: { label: '睡眠与静息心率明细表', file: 'fitness_sleep_rhr.csv' },
  respRate: {
    label: '睡眠与静息心率明细表',
    file: 'fitness_sleep_rhr.csv',
    note: '取自睡眠段的平均呼吸率，不是全天呼吸率',
  },
  hrAvg: { label: '平台日聚合表', file: 'aggregated_daily.csv' },
  hrMin: { label: '平台日聚合表', file: 'aggregated_daily.csv' },
  hrMax: { label: '平台日聚合表', file: 'aggregated_daily.csv' },
  sleepMin: { label: '平台日聚合表', file: 'aggregated_daily.csv' },
  deepMin: { label: '平台日聚合表', file: 'aggregated_daily.csv' },
  remMin: { label: '平台日聚合表', file: 'aggregated_daily.csv' },
  awakeMin: { label: '平台日聚合表', file: 'aggregated_daily.csv' },
  spo2Avg: { label: '平台日聚合表', file: 'aggregated_daily.csv' },
  spo2Min: { label: '平台日聚合表', file: 'aggregated_daily.csv' },
  steps: { label: '平台日聚合表', file: 'aggregated_daily.csv' },
  exerciseMin: { label: '平台日聚合表', file: 'aggregated_daily.csv' },
  workoutMin: { label: '运动记录表', file: 'sport_record.csv' },
};

const SOURCES_BY_CODE: Record<string, Record<string, FieldSource>> = {
  A: RECORD_TYPE,
  B: RECORD_TYPE,
  C: DB_TYPE,
  D: KV_TYPE,
  // E/F/G 的导出来源各不相同，由 _build/_mksources.mjs 从数据生成
  ...GENERATED_SOURCES,
};

export function fieldSource(code: string, field: string): FieldSource | null {
  return SOURCES_BY_CODE[code]?.[field] ?? null;
}

/** 该对象导出里存在、但本版未纳入结论的文件（只作说明，不出结论）。 */
export const UNUSED_EXPORTS: Record<string, { label: string; file: string; why: string }[]> = {
  A: [
    {
      label: '最大摄氧量 VO₂max',
      file: 'vo2max.csv',
      why: '仅 4 条记录，缺少个人基线与复查周期，本版只作数据说明，不出结论',
    },
  ],
  B: [
    {
      label: '最大摄氧量 VO₂max',
      file: 'vo2max.csv',
      why: '仅 3 条记录，缺少个人基线与复查周期，本版只作数据说明，不出结论',
    },
  ],
  C: [
    {
      label: '睡眠呼吸筛查',
      file: 'DBOsaResult',
      why: '14/14 条记录 osa_level=-1 且无效血氧占比 100%，筛查结果不可用',
    },
    {
      label: '鼾声记录',
      file: 'DBSnoreResult',
      why: '全部记录鼾声次数与时长为 0，无法区分「无鼾声」与「未采集」',
    },
    {
      label: '院外心电记录',
      file: 'DBECGRecord',
      why: '1 条记录；波形与结论已在脱敏阶段清除，报告不解读心电',
    },
    {
      label: '睡眠期心率',
      file: 'DBSleepHeartRateStat',
      why: '同样来自 15–36 分钟片段，不作为夜间心率使用',
    },
  ],
  D: [
    {
      label: '个人档案',
      file: 'profile.csv',
      why: '含性别、出生日期、身高、体重；本版不用于任何结论，仅用于说明数据完整度',
    },
  ],
  ...GENERATED_UNUSED,
};

/** 数据源决定能反馈什么（会议口径）。 */
export interface ScopeTier {
  tier: string;
  items: string[];
  /** 本对象在该层的实际情况 */
  status: (code: string) => { label: string; state: '已覆盖' | '部分覆盖' | '未接入' }[];
}

/**
 * E/F/G 三位受试者的覆盖情况（按各自导出里实际有什么写）。
 *
 * A–D 的判断沿用原表，不动；这里只补新增的三位，
 * 免得把已有评审口径改掉。
 */
type CoverState = '已覆盖' | '部分覆盖' | '未接入';

const EXTRA_COVERAGE: Record<
  string,
  { respiration: CoverState; autonomic: CoverState; psych: CoverState; sleep: CoverState; activity: CoverState }
> = {
  // E：平台日聚合表（agg_*）；呼吸只从睡眠表取，HRV 无
  E: { respiration: '部分覆盖', autonomic: '未接入', psych: '未接入', sleep: '已覆盖', activity: '已覆盖' },
  // F：生理周期表 + 睡眠表 + 运动记录表；心率变异性、呼吸均有
  F: { respiration: '已覆盖', autonomic: '已覆盖', psych: '未接入', sleep: '已覆盖', activity: '已覆盖' },
  // G：逐条记录型导出；心率变异性（SDNN）与呼吸序列齐全
  G: { respiration: '已覆盖', autonomic: '已覆盖', psych: '未接入', sleep: '已覆盖', activity: '已覆盖' },
};

export const SOURCE_SCOPE_TIERS: ScopeTier[] = [
  {
    tier: '仅车端数据',
    items: ['心血管', '呼吸', '疲劳', '心理认知'],
    status: (code) => {
      const x = EXTRA_COVERAGE[code];
      return [
        { label: '心血管', state: '已覆盖' as CoverState },
        {
          label: '呼吸',
          state: x ? x.respiration : code === 'B' || code === 'D' ? '已覆盖' : '未接入',
        },
        {
          label: '疲劳 / 自主神经',
          state: x ? x.autonomic : code === 'A' || code === 'B' ? '已覆盖' : '未接入',
        },
        { label: '心理认知', state: x ? x.psych : code === 'C' ? '部分覆盖' : '未接入' },
      ];
    },
  },
  {
    tier: '叠加可穿戴',
    items: ['睡眠', '运动', '女性健康'],
    status: (code) => {
      const x = EXTRA_COVERAGE[code];
      return [
        {
          label: '睡眠',
          state: x
            ? x.sleep
            : code === 'B' || code === 'D'
              ? '已覆盖'
              : code === 'A'
                ? '部分覆盖'
                : '未接入',
        },
        {
          label: '运动',
          state: x ? x.activity : code === 'C' ? '部分覆盖' : '已覆盖',
        },
        { label: '女性健康', state: '未接入' as CoverState },
      ];
    },
  },
  {
    tier: '补充体检报告 / 血糖仪',
    items: ['内分泌', '消化', '血液'],
    status: () => [
      { label: '内分泌', state: '未接入' },
      { label: '消化', state: '未接入' },
      { label: '血液', state: '未接入' },
    ],
  },
];

/** 同一维度、不同数据源的口径对照（回答「手表能不能替代车端」）。 */
export interface CrossSourceRow {
  dim: string;
  car: string;
  watch: string;
  /** 判断该对象手表侧是否有可用数据 */
  available: (code: string) => '有' | '部分' | '无';
  verdict: string;
}

export const CROSS_SOURCE_ROWS: CrossSourceRow[] = [
  {
    dim: '心血管（心率）',
    car: '行车时段连续心率序列 + 个人静息基线带；可做冷启动剔除、冻结帧检出、负荷累积事件判断',
    watch: '静息心率 + 日均 / 最低 / 最高心率；A、B 另有全天逐条序列，但没有行程上下文',
    available: () => '有',
    verdict: '维度可替代，事件级能力不可替代',
  },
  {
    dim: '自主神经（车端 PRV / 手表 HRV）',
    car: '行车时段短窗 PRV，个人纵向对比',
    watch: 'SDNN 日值（该导出只有 SDNN，没有 RMSSD），只作个人纵向比较',
    available: (code) =>
      code === 'A' || code === 'B' || code === 'F' || code === 'G' ? '有' : '无',
    verdict: '口径不同，不能互相换算；手表缺数据时该维度整体不判定',
  },
  {
    dim: '呼吸',
    car: '独立呼吸通道，行车时段连续序列',
    watch: '呼吸率序列；D 的呼吸率取自睡眠段，不是全天',
    available: (code) => {
      if (code === 'E') return '部分';
      if (code === 'F' || code === 'G') return '有';
      return code === 'B' || code === 'D' ? '有' : code === 'A' ? '部分' : '无';
    },
    verdict: '维度可替代，但要看有效天数与口径；A 有效天数不足、C 单位存疑均不采用',
  },
];
