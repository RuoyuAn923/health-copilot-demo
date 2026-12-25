export type RfiModuleTier = 'car_oms' | 'watch_unlock' | 'medical_qa_unlock' | 'tcm_qa_only';

export interface RfiHealthModuleItem {
  id: string;
  index: number;
  name: string;
  tier: RfiModuleTier;
  tierLabel: string;
  carVisionCapability: string;
  watchFusionCapability: string;
  requiredSources: string[];
  honestBoundary: string;
}

/**
 * 严格对标《XP健康管家方案RFI.xlsx》E21–E31 / E34–E44 全部 11 大健康模块
 * 既展示核心支持能力，又坦诚标明车端视觉的物理边界，杜绝无依据硬凑
 */
export const RFI_11_HEALTH_MODULES: RfiHealthModuleItem[] = [
  {
    id: 'cardio',
    index: 1,
    name: '心血管健康',
    tier: 'car_oms',
    tierLabel: '车端直接支持',
    carVisionCapability: '心率静息基线偏移、行车心率波动与持续异常（SOC 12ms 预警）',
    watchFusionCapability: '叠加夜间静息心率、昼夜心率差与家庭袖带晨起血压，增强高血压晨峰追踪',
    requiredSources: ['车端 OMS rPPG', '可选：手表 / 血压计 / 体检'],
    honestBoundary: '不确诊房颤/早搏/瓣膜病变，异常趋势提示前往心内科行标准心电图检查',
  },
  {
    id: 'respiration',
    index: 2,
    name: '呼吸系统健康',
    tier: 'car_oms',
    tierLabel: '车端直接支持',
    carVisionCapability: '依赖独立呼吸通道监测行车呼吸频率与节律（无通道时诚实降级，不反推）',
    watchFusionCapability: '融合手表夜间最低 SpO₂ 血氧趋势，提示夜间低氧风险线索',
    requiredSources: ['独立呼吸通道', '可选：手表血氧'],
    honestBoundary: '无法评估肺功能或气道炎症；反复咳嗽、气短或持续低氧建议呼吸科就诊',
  },
  {
    id: 'fatigue',
    index: 3,
    name: '疲劳与恢复',
    tier: 'car_oms',
    tierLabel: '车端直接支持',
    carVisionCapability: '基于个人 ≥7 天基线，采用「心率降 + PRV 升」同向收敛规则判断恢复方向',
    watchFusionCapability: '联动近 14 天夜间睡眠债与运动恢复负荷，精确定位日间疲劳诱因',
    requiredSources: ['车端 OMS (HR + PRV)', '可选：手表睡眠/运动'],
    honestBoundary: '仅输出相对个人基线的恢复方向，不给无临床依据的绝对疲劳等级',
  },
  {
    id: 'psych_cognition',
    index: 4,
    name: '心理与认知健康',
    tier: 'car_oms',
    tierLabel: '车端支持（趋势）',
    carVisionCapability:
      '基于个人纵向 PRV 趋势识别交感紧张/放松方向（不宜直接对标 5 分钟 ECG 常模）',
    watchFusionCapability: '结合夜间睡眠连续性与日间压力趋势，提供呼吸引导与作息建议',
    requiredSources: ['车端 PRV 纵向趋势', '交互问诊补充'],
    honestBoundary: '不替代抑郁/焦虑或认知障碍量表诊断；情绪持续低落建议心理专科评估',
  },
  {
    id: 'sleep',
    index: 5,
    name: '睡眠健康',
    tier: 'watch_unlock',
    tierLabel: '穿戴设备解锁',
    carVisionCapability: '车端仅覆盖行车时段，不支持夜间睡眠分期；仅可提示日间疲劳线索',
    watchFusionCapability: '完整解锁夜间睡眠时长、深睡占比、昼夜心率节律与夜间最低血氧线索',
    requiredSources: ['智能手表（安卓 / iOS）'],
    honestBoundary: '睡眠呼吸暂停（OSA）确诊须经医院多导睡眠监测（PSG），穿戴仅作初筛提示',
  },
  {
    id: 'fitness',
    index: 6,
    name: '运动与心肺适能',
    tier: 'watch_unlock',
    tierLabel: '穿戴设备解锁',
    carVisionCapability: '车端仅采集静坐驾驶体征，无法直接测算步数或估算 VO₂ max',
    watchFusionCapability: '融合手表日均步数、运动负荷心率及运动后心率恢复速率，评估心肺适能',
    requiredSources: ['智能手表运动数据'],
    honestBoundary: '运动处方仅给低风险有氧建议（如每周 ≥150 分钟中等强度运动）',
  },
  {
    id: 'women_health',
    index: 7,
    name: '女性健康',
    tier: 'watch_unlock',
    tierLabel: '穿戴 + 问卷解锁',
    carVisionCapability: '车端视觉无法获取经期或生殖内分泌指标，默认不推断',
    watchFusionCapability: '结合手表晨间皮温变化趋势与用户自填周期记录，提供温和作息与舒缓提醒',
    requiredSources: ['手表皮温', '用户自填周期/问卷'],
    honestBoundary: '异常出血或严重痛经提示妇科专科就诊，不提供药物干预建议',
  },
  {
    id: 'metabolic',
    index: 8,
    name: '代谢与内分泌健康',
    tier: 'medical_qa_unlock',
    tierLabel: '体检 / 血糖仪解锁',
    carVisionCapability: '车端摄像头无法测量血糖、糖化血红蛋白或血脂，诚实标注边界不硬编',
    watchFusionCapability: '融合体检报告 OCR（甘油三酯/空腹血糖）及家用血糖仪数据，关联指南管理',
    requiredSources: ['体检报告 PDF', '家用血糖仪'],
    honestBoundary: '严禁由心率或面色推测血糖血脂异常，所有代谢结论必须有检验报告来源',
  },
  {
    id: 'digestive',
    index: 9,
    name: '消化与肝胆胰健康',
    tier: 'medical_qa_unlock',
    tierLabel: '体检 + 问诊解锁',
    carVisionCapability: '车端生理信号无法直接反映消化道症状或肝胆超声结果',
    watchFusionCapability: '通过体检报告解析（如轻度脂肪肝、肝功能指标）+ 多轮问诊关联生活方式指南',
    requiredSources: ['体检报告（超声/肝功）', '多轮症状问诊'],
    honestBoundary: '持续腹痛、黑便或转氨酶显著升高直接提示消化内科规范检查',
  },
  {
    id: 'blood_nutrition',
    index: 10,
    name: '血液与营养健康',
    tier: 'medical_qa_unlock',
    tierLabel: '体检报告解锁',
    carVisionCapability: '车端光学传感器不可用于贫血、血红蛋白或白细胞异常检测',
    watchFusionCapability:
      '导入血常规/营养体检报告后，结构化解读血红蛋白、铁蛋白等趋势并给膳食建议',
    requiredSources: ['血常规 / 营养检验报告'],
    honestBoundary: '严格遵守检验数据驱动原则，无检验报告时明确提示缺少化验依据',
  },
  {
    id: 'tcm',
    index: 11,
    name: '中医辨析（体质调养）',
    tier: 'tcm_qa_only',
    tierLabel: '可选问卷拓展',
    carVisionCapability: '暂不基于车端单帧人脸图像做临床望诊定性，避免伪科学风险',
    watchFusionCapability: '支持结合国家标准中医体质辨识问卷 + 睡眠/节律数据提供低风险节气养生参考',
    requiredSources: ['中医体质辨识问卷（可选）'],
    honestBoundary: '仅定位为轻量化生活节律与饮食调养参考，不开具中药方剂',
  },
];

export interface RfiDeviceItem {
  id: string;
  category: 'wearable' | 'checkup';
  name: string;
  status: 'connected_demo' | 'protocol_ready';
  statusLabel: string;
  protocol: string;
  signals: string;
}

/**
 * 严格对标《XP健康管家方案RFI.xlsx》E10–E18 多源设备接入清单
 */
export const RFI_DEVICE_ECOSYSTEM: RfiDeviceItem[] = [
  {
    id: 'android_watch',
    category: 'wearable',
    name: '安卓智能手表（已联调机型）',
    status: 'connected_demo',
    statusLabel: '已联调演示',
    protocol: '厂商运动健康 App 授权导出 / JSON 结构化解析',
    signals: '睡眠、SpO₂ 血氧、昼夜心率、皮温、步数、腕部血压',
  },
  {
    id: 'ios_watch',
    category: 'wearable',
    name: 'iOS 智能手表',
    status: 'protocol_ready',
    statusLabel: '系统健康数据可扩展',
    protocol: 'iOS XP 车主 APP → HealthKit 授权同步',
    signals: '静息心率、HRV、睡眠分期、血氧、VO₂ max、体温',
  },
  {
    id: 'android_band',
    category: 'wearable',
    name: '安卓手表 / 手环',
    status: 'protocol_ready',
    statusLabel: '标准协议可扩展',
    protocol: 'Android Health Connect / 厂商运动健康 App 授权接口',
    signals: '心率、睡眠时长、血氧、压力、运动步数',
  },
  {
    id: 'android_wearable_other',
    category: 'wearable',
    name: '安卓可穿戴（其他厂商）',
    status: 'protocol_ready',
    statusLabel: '标准协议可扩展',
    protocol: 'Android Health Connect / 厂商开放健康数据导出',
    signals: '心率、睡眠、血氧、步数与心肺适能',
  },
  {
    id: 'smart_ring',
    category: 'wearable',
    name: '智能戒指',
    status: 'protocol_ready',
    statusLabel: '开放 API 可扩展',
    protocol: '开放 API OAuth2 / 手机端中转加密同步至车机',
    signals: '夜间 HRV、睡眠恢复分、体温基线偏移、静息心率',
  },
  {
    id: 'bp_monitor',
    category: 'checkup',
    name: '家用上臂袖带血压计（主流机型）',
    status: 'connected_demo',
    statusLabel: '已联调演示',
    protocol: 'BLE 标准血压服务（0x1810）/ 手机端同步录入',
    signals: '早晚收缩压 / 舒张压 / 脉率（触发晨峰高风险显式透传）',
  },
  {
    id: 'glucose_meter',
    category: 'checkup',
    name: '家用血糖仪 / CGM（主流机型）',
    status: 'protocol_ready',
    statusLabel: 'BLE / 导入可扩展',
    protocol: 'BLE 血糖服务（0x1808）/ 手机 App 数据授权导入',
    signals: '空腹血糖、餐后 2h 血糖、CGM 波动曲线',
  },
  {
    id: 'checkup_pdf',
    category: 'checkup',
    name: '体检报告 PDF / 化验单拍照',
    status: 'connected_demo',
    statusLabel: '端侧 OCR 已上线',
    protocol: '本地端侧版面解析 + 医学实体结构化抽取（零上云）',
    signals: '血压、血脂、血糖、肝功、腹部超声、血常规、心电图结论',
  },
];
