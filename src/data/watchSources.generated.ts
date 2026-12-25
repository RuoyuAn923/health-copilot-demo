// 本文件由 _build/_mksources.mjs 自动生成，请勿手改。
// 数据源：src/data/people.json（E/F/G 三位受试者的导出来源与未采用说明）。
import type { FieldSource } from './watchSources';

export const GENERATED_SOURCES: Record<string, Record<string, FieldSource>> = {
  "E": {
   "hrAvg": {
    "label": "平台心率日聚合表",
    "file": "agg_heart_rate.csv"
   },
   "hrMin": {
    "label": "平台心率日聚合表",
    "file": "agg_heart_rate.csv"
   },
   "hrMax": {
    "label": "平台心率日聚合表",
    "file": "agg_heart_rate.csv"
   },
   "rhr": {
    "label": "静息心率表",
    "file": "resting_heart_rate.csv",
    "note": "缺失日以心率日聚合表的 avg_rhr 补齐（25 天）"
   },
   "steps": {
    "label": "平台步数日聚合表",
    "file": "agg_steps.csv",
    "note": "平台日聚合已按设备去重；明细表按设备分别求和会重复计数，故不采用"
   },
   "activeKcal": {
    "label": "平台热量日聚合表",
    "file": "agg_calories.csv"
   },
   "standHours": {
    "label": "平台有效站立日聚合表",
    "file": "agg_valid_stand.csv",
    "note": "单位为「次/小时数」，非分钟"
   },
   "spo2Avg": {
    "label": "平台血氧日聚合表",
    "file": "agg_spo2.csv"
   },
   "spo2Min": {
    "label": "平台血氧日聚合表",
    "file": "agg_spo2.csv"
   },
   "sleepMin": {
    "label": "平台睡眠日聚合表",
    "file": "agg_sleep.csv",
    "note": "取当日最长一段（≥120 分钟）为主睡，其余记为小睡"
   },
   "deepMin": {
    "label": "平台睡眠日聚合表",
    "file": "agg_sleep.csv"
   },
   "remMin": {
    "label": "平台睡眠日聚合表",
    "file": "agg_sleep.csv"
   },
   "lightMin": {
    "label": "平台睡眠日聚合表",
    "file": "agg_sleep.csv"
   },
   "awakeMin": {
    "label": "平台睡眠日聚合表",
    "file": "agg_sleep.csv"
   },
   "respRate": {
    "label": "睡眠明细表",
    "file": "sleep.csv",
    "note": "取自睡眠段的平均呼吸率，不是全天呼吸率"
   },
   "exerciseMin": {
    "label": "平台中高强度时长日聚合表",
    "file": "agg_intensity.csv"
   },
   "stressAvg": {
    "label": "平台压力日聚合表",
    "file": "agg_stress.csv",
    "note": "只采用压力均值；各档时长单位未标明"
   }
  },
  "F": {
   "rhr": {
    "label": "每日生理周期表",
    "file": "physiological_cycles.csv"
   },
   "hrvMs": {
    "label": "每日生理周期表",
    "file": "physiological_cycles.csv",
    "note": "平台未标明算法（常见为 RMSSD），与本报告其他受试者统一使用的 SDNN 口径不可直接换算"
   },
   "spo2Avg": {
    "label": "每日生理周期表",
    "file": "physiological_cycles.csv",
    "note": "取自睡眠期血氧"
   },
   "respRate": {
    "label": "每日生理周期表",
    "file": "physiological_cycles.csv",
    "note": "取自睡眠期呼吸率"
   },
   "hrAvg": {
    "label": "每日生理周期表",
    "file": "physiological_cycles.csv",
    "note": "周期内平均心率（含夜间）"
   },
   "hrMax": {
    "label": "每日生理周期表",
    "file": "physiological_cycles.csv",
    "note": "周期内最高心率"
   },
   "sleepMin": {
    "label": "每日生理周期表 / 睡眠记录表",
    "file": "physiological_cycles.csv / sleeps.csv"
   },
   "deepMin": {
    "label": "每日生理周期表 / 睡眠记录表",
    "file": "physiological_cycles.csv / sleeps.csv"
   },
   "remMin": {
    "label": "每日生理周期表 / 睡眠记录表",
    "file": "physiological_cycles.csv / sleeps.csv"
   },
   "lightMin": {
    "label": "每日生理周期表 / 睡眠记录表",
    "file": "physiological_cycles.csv / sleeps.csv"
   },
   "awakeMin": {
    "label": "每日生理周期表 / 睡眠记录表",
    "file": "physiological_cycles.csv / sleeps.csv"
   },
   "activeKcal": {
    "label": "每日生理周期表",
    "file": "physiological_cycles.csv"
   },
   "skinTemp": {
    "label": "每日生理周期表",
    "file": "physiological_cycles.csv",
    "note": "只有单点皮温"
   },
   "workoutMin": {
    "label": "运动记录表",
    "file": "workouts.csv"
   },
   "workoutCount": {
    "label": "运动记录表",
    "file": "workouts.csv"
   }
  },
  "G": {
   "rhr": {
    "label": "静息心率表",
    "file": "resting_heart_rate.csv"
   },
   "hrAvg": {
    "label": "逐条心率序列（按日聚合）",
    "file": "heart_rate.csv"
   },
   "hrMin": {
    "label": "逐条心率序列（按日聚合）",
    "file": "heart_rate.csv"
   },
   "hrMax": {
    "label": "逐条心率序列（按日聚合）",
    "file": "heart_rate.csv"
   },
   "steps": {
    "label": "步数明细表",
    "file": "steps.csv",
    "note": "按来源分别求和后取最大值，避免手表与手机重复计数"
   },
   "sleepMin": {
    "label": "睡眠分段表",
    "file": "sleep.csv"
   },
   "deepMin": {
    "label": "睡眠分段表",
    "file": "sleep.csv"
   },
   "remMin": {
    "label": "睡眠分段表",
    "file": "sleep.csv"
   },
   "lightMin": {
    "label": "睡眠分段表",
    "file": "sleep.csv"
   },
   "awakeMin": {
    "label": "睡眠分段表",
    "file": "sleep.csv"
   },
   "spo2Avg": {
    "label": "血氧序列",
    "file": "spo2.csv"
   },
   "spo2Min": {
    "label": "血氧序列",
    "file": "spo2.csv"
   },
   "respRate": {
    "label": "呼吸率序列",
    "file": "respiratory_rate.csv"
   },
   "sdnn": {
    "label": "SDNN 日值表",
    "file": "hrv_sdnn.csv",
    "note": "该导出只有 SDNN，没有 RMSSD"
   },
   "workoutMin": {
    "label": "运动记录表",
    "file": "workouts.csv"
   },
   "workoutCount": {
    "label": "运动记录表",
    "file": "workouts.csv"
   },
   "exerciseMin": {
    "label": "活动汇总表",
    "file": "activity_summary.csv"
   },
   "activeKcal": {
    "label": "活动汇总表",
    "file": "activity_summary.csv"
   },
   "standHours": {
    "label": "活动汇总表",
    "file": "activity_summary.csv"
   },
   "wristTemp": {
    "label": "睡眠腕温表",
    "file": "applesleepingwristtemperature.csv",
    "note": "只有单点值"
   },
   "daylightMin": {
    "label": "日照时长表",
    "file": "time_in_daylight.csv"
   }
  }
 };

export const GENERATED_UNUSED: Record<string, { label: string; file: string; why: string }[]> = {
  "E": [
   {
    "label": "设备与账号信息",
    "file": "data_source.csv / member_profile.csv / device_setting.csv",
    "why": "含设备型号、名称与账号标识，不进入报告"
   },
   {
    "label": "耳机使用记录",
    "file": "headset.csv",
    "why": "与健康指标无关"
   },
   {
    "label": "单次心率与单次压力",
    "file": "single_heart_rate.csv / single_stress.csv",
    "why": "零星手动测量（合计 9 条），不参与日粒度统计"
   },
   {
    "label": "各指标明细表",
    "file": "heart_rate / spo2 / steps / stress / calories / valid_stand / intensity.csv",
    "why": "与日聚合表重复；明细按设备分别求和会重复计数，故只用于口径核对"
   },
   {
    "label": "导出概览表",
    "file": "summary.csv",
    "why": "仅记录各表行数与时间范围，用于核对"
   }
  ],
  "F": [
   {
    "label": "导出概览表",
    "file": "summary.csv",
    "why": "仅记录各表行数与时间范围，用于核对"
   }
  ],
  "G": [
   {
    "label": "最大摄氧量 VO₂max",
    "file": "vo2max.csv",
    "why": "仅 4 条记录，不足以形成个人对照与复查周期，本版只作数据说明，不出结论"
   },
   {
    "label": "心率恢复（1 分钟）",
    "file": "hr_recovery_1min.csv",
    "why": "仅 1 条记录，不足以出结论"
   },
   {
    "label": "六分钟步行距离",
    "file": "six_min_walk.csv",
    "why": "仅 5 条记录，且来自手机，不作为周期指标"
   },
   {
    "label": "运动强度评分",
    "file": "estimatedworkouteffortscore.csv",
    "why": "仅 2 条记录，不作为周期指标"
   },
   {
    "label": "跑步与骑行明细",
    "file": "running_*.csv / distance_cycling.csv",
    "why": "样本量小且口径与日粒度指标不通用，本版不出结论"
   }
  ]
 };
