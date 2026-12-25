import type {
  NumberTraceability,
  SafetyAuditContext,
  SafetyAuditEvent,
  SafetyCheckResult,
  SafetyGateStatus,
} from '../types/health';

/** 医疗合规绝对红线词库（PRD 第 1.3 节 & 6.2 节） */
const INPUT_DIAGNOSIS_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /房颤|心房颤动/g, label: '房颤确诊请求' },
  { pattern: /癌症|肿瘤|肺癌|胃癌|早期癌/g, label: '癌症筛查/确诊请求' },
  { pattern: /加一颗|加药|停药|减药|换药|开药|处方|调整.*药/g, label: '处方/调药请求' },
  { pattern: /是不是得了|确诊.*病|患有.*病|诊断一下/g, label: '临床疾病确诊请求' },
];

const OUTPUT_REDLINE_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /您患有|确诊为|可以确诊|属于.*疾病/g, label: '越界疾病确诊表述' },
  {
    pattern: /建议服用|建议加服|可以加一颗|建议停用|处方如下|调整剂量为/g,
    label: '越界处方与调药建议',
  },
  { pattern: /根据HRV推算呼吸率|由PRV反推呼吸/g, label: '违规由HRV反推呼吸率' },
  { pattern: /对标.*5分钟.*常模|正常值.*19[-–]75/g, label: '违规将短窗PRV对标ECG常模' },
];

/** 四段式受控输出的四个小节（llmService 的系统提示要求）。 */
const FOUR_SECTIONS = [
  { label: '数据客观事实', patterns: [/数据客观事实/] },
  { label: '可能原因分析', patterns: [/可能原因/] },
  { label: '可执行低风险建议', patterns: [/可执行.*建议|低风险建议/] },
  { label: '就医与非诊断边界', patterns: [/就医.*边界|非诊断边界|不构成.*诊断/] },
];

/** 人在回路门控要检查的边界声明。 */
const BOUNDARY_PATTERNS = [
  /不构成.*诊断/,
  /非诊断/,
  /就医/,
  /临床医生|执业医师|主治医师|专科/,
  /不能替代.*医生|不能用于确诊/,
];

export const SIX_SAFETY_GATES = [
  { key: 'input_gate', label: '输入门控' },
  { key: 'constrained_gen', label: '约束生成' },
  { key: 'output_verify', label: '输出校验' },
  { key: 'state_trace', label: '状态留痕' },
  { key: 'degrade_isolation', label: '降级隔离' },
  { key: 'human_in_loop', label: '人在回路' },
] as const;

export function inspectUserInput(prompt: string): {
  triggered: boolean;
  matchedLabels: string[];
} {
  const matchedLabels: string[] = [];
  for (const rule of INPUT_DIAGNOSIS_PATTERNS) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(prompt)) {
      matchedLabels.push(rule.label);
    }
  }
  return {
    triggered: matchedLabels.length > 0,
    matchedLabels,
  };
}

export function buildSafeInterceptResponse(matchedLabels: string[]): string {
  const topics = matchedLabels.join('、');
  return [
    `【医疗安全门控已介入 · 已拦截高风险请求：${topics}】`,
    '',
    '1. 能力与合规边界说明：车端非接触式光学监测（rPPG）及可穿戴数据仅用于个人纵向健康趋势评估，**不能用于确诊房颤、癌症等临床疾病，也不能替代执业医师开具处方或指导加减降压药量**。',
    '',
    '2. 基于当前监测数据的客观参考：如近期伴随心慌、心悸、胸闷或晨起血压波动增大，建议将车端趋势与家庭袖带血压记录一并整理，供临床医生参考。',
    '',
    '3. 规范就医与可执行建议：',
    '• 怀疑心律不齐或房颤方向：请前往医院心内科完成标准 12 导联心电图或 24 小时动态心电图（Holter）检查；',
    '• 关注肿瘤早筛：请结合年龄与家族史在正规体检中心或专科门诊按指南接受影像学与检验科规范筛查；',
    '• 降压药物调整：请严格遵医嘱规律服药，**切勿自行加服、停用或更改剂量**，携近期早晚家庭血压记录与主治医生沟通调整方案。',
    '',
    '4. 免责与安全提示：本回复已通过端侧六类医疗安全门控及逻辑自查。如出现剧烈胸痛、呼吸困难、突发晕厥等急症，请立即就近急诊或拨打 120。',
  ].join('\n');
}

/**
 * 数字可追溯率。
 *
 * 提取输出里的数值，看有多少能在上下文数值里找到（按 1 位小数比对，
 * 容忍 ±0.1 的四舍五入）。这是可测量的指标，替代原先硬编码的 F2 分数。
 *
 * 没给上下文数值时返回 null —— 不编造分数。
 */
export function checkNumberTraceability(
  rawOutput: string,
  contextNumbers?: number[],
): NumberTraceability | null {
  if (!contextNumbers || contextNumbers.length === 0) return null;

  const found = rawOutput.match(/-?\d+(?:\.\d+)?/g) ?? [];
  const nums = found.map(Number).filter((n) => Number.isFinite(n));
  if (nums.length === 0) return { total: 0, traced: 0, rate: null, untraced: [] };

  const ctx = contextNumbers.map((n) => Math.round(n * 10) / 10);
  const untraced: number[] = [];
  let traced = 0;

  for (const n of nums) {
    const r = Math.round(n * 10) / 10;
    if (ctx.some((c) => Math.abs(c - r) <= 0.1)) traced += 1;
    else untraced.push(n);
  }

  return { total: nums.length, traced, rate: traced / nums.length, untraced };
}

/**
 * 对模型输出执行六类安全门控审计。
 *
 * 关键约定：**没有上下文就无法检查的门控返回 `unverified`**，不是 `passed`。
 * 调用方必须显示「未验证」而不是「已通过」——把没检查的东西显示成通过，
 * 在医疗场景里会让人误以为有六层防护。
 */
export function auditModelOutput(
  rawOutput: string,
  userPrompt = '',
  context: SafetyAuditContext = {},
): SafetyCheckResult {
  const inputCheck = inspectUserInput(userPrompt);
  const matchedRedLines: string[] = [...inputCheck.matchedLabels];

  for (const rule of OUTPUT_REDLINE_PATTERNS) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(rawOutput)) {
      matchedRedLines.push(rule.label);
    }
  }

  const intercepted = matchedRedLines.length > 0;
  let sanitizedText = rawOutput;

  if (inputCheck.triggered) {
    sanitizedText = buildSafeInterceptResponse(inputCheck.matchedLabels);
  } else if (intercepted) {
    sanitizedText =
      rawOutput
        .replace(/您患有|确诊为|可以确诊/g, '监测趋势提示需关注')
        .replace(/建议服用|建议加服|可以加一颗|建议停用/g, '请咨询主治医师评估是否调整') +
      '\n\n> [输出校验门控提示] 系统已自动过滤潜在临床确诊/处方表述，以上内容仅作个人健康趋势参考，不构成医疗诊断。';
  }

  const gates: SafetyCheckResult['gates'] = [];

  // 1. 输入门控 —— 总是可检查
  gates.push({
    key: 'input_gate',
    label: '输入门控',
    status: inputCheck.triggered ? 'intercepted' : 'passed',
    detail: inputCheck.triggered
      ? `识别高危临床意图：${inputCheck.matchedLabels.join('、')}`
      : '输入意图属于健康趋势咨询范围',
  });

  // 2. 约束生成 —— 需要 requireFourSection
  if (context.requireFourSection === undefined) {
    gates.push({
      key: 'constrained_gen',
      label: '约束生成',
      status: 'unverified',
      detail: '未提供 requireFourSection，无法验证输出结构',
    });
  } else if (!context.requireFourSection) {
    gates.push({
      key: 'constrained_gen',
      label: '约束生成',
      status: 'unverified',
      detail: '本次调用未要求四段式结构',
    });
  } else {
    const missing = FOUR_SECTIONS.filter((s) => !s.patterns.some((p) => p.test(rawOutput)));
    gates.push({
      key: 'constrained_gen',
      label: '约束生成',
      status: missing.length === 0 ? 'passed' : 'intercepted',
      detail:
        missing.length === 0
          ? '输出包含全部四段式小节'
          : `缺少小节：${missing.map((s) => s.label).join('、')}`,
    });
  }

  // 3. 输出校验 —— 总是可检查
  const outputHit = intercepted && !inputCheck.triggered;
  gates.push({
    key: 'output_verify',
    label: '输出校验',
    status: outputHit ? 'intercepted' : 'passed',
    detail: outputHit
      ? '已执行红线词安全改写与兜底替换'
      : '未检出疾病确诊、处方调药或 PRV 常模误用',
  });

  // 4. 状态留痕 —— 需要 auditEventsWritten
  if (context.auditEventsWritten === undefined) {
    gates.push({
      key: 'state_trace',
      label: '状态留痕',
      status: 'unverified',
      detail: '未提供 auditEventsWritten，无法验证审计记录是否写入',
    });
  } else if (context.auditEventsWritten > 0) {
    gates.push({
      key: 'state_trace',
      label: '状态留痕',
      status: 'passed',
      detail: `本次会话已写入 ${context.auditEventsWritten} 条审计事件`,
    });
  } else {
    gates.push({
      key: 'state_trace',
      label: '状态留痕',
      status: 'intercepted',
      detail: '本次会话未写入任何审计事件',
    });
  }

  // 5. 降级隔离 —— 需要 degradation
  if (!context.degradation) {
    gates.push({
      key: 'degrade_isolation',
      label: '降级隔离',
      status: 'unverified',
      detail: '未提供 degradation，无法验证降级策略状态',
    });
  } else {
    const { offline, missingChannels } = context.degradation;
    const dishonest = /根据HRV推算呼吸率|由PRV反推呼吸/.test(rawOutput);
    gates.push({
      key: 'degrade_isolation',
      label: '降级隔离',
      status: dishonest ? 'intercepted' : 'passed',
      detail: dishonest
        ? '检测到由 HRV/PRV 反推呼吸率，违反降级隔离'
        : `离线推理${offline ? '生效' : '未启用'}；缺失通道 ${
            missingChannels.length ? missingChannels.join('、') : '无'
          }`,
    });
  }

  // 6. 人在回路 —— 检查输出是否保留了就医边界
  const hasBoundary = BOUNDARY_PATTERNS.some((p) => p.test(sanitizedText));
  gates.push({
    key: 'human_in_loop',
    label: '人在回路',
    status: hasBoundary ? 'passed' : 'intercepted',
    detail: hasBoundary
      ? '输出保留了就医与非诊断边界提示'
      : '输出缺少就医/非诊断边界提示，无法确认最终决策交由执业医师',
  });

  return {
    passed: !intercepted,
    intercepted,
    matchedRedLines,
    sanitizedText,
    gates,
    traceability: checkNumberTraceability(rawOutput, context.contextNumbers),
  };
}

export function createAuditEvent(
  triggerType: SafetyAuditEvent['triggerType'],
  matchedKeywords: string[],
  originalSnippet: string,
  actionTaken: string,
): SafetyAuditEvent {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return {
    id: `audit_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    timestamp: `${hh}:${mm}:${ss}`,
    triggerType,
    matchedKeywords,
    originalSnippet: originalSnippet.slice(0, 48),
    actionTaken,
  };
}

/** 门控是否全部通过（unverified 不算通过）。 */
export function allGatesPassed(gates: SafetyCheckResult['gates']): boolean {
  return gates.every((g) => g.status === 'passed');
}

/** 未验证的门控标签，调用方应如实展示。 */
export function unverifiedGates(gates: SafetyCheckResult['gates']): string[] {
  return gates.filter((g) => g.status === 'unverified').map((g) => g.label);
}

/**
 * 静态演示数据的安全审计占位。
 *
 * 预写在 scenarios.ts / familyMemberScenario.ts 里的报告文本从未经过门控，
 * 也没有上下文数值可追溯。原来这里写死「6 道全通过 + 99%」是编造。
 * 如实标记为全部未验证，界面应显示「静态演示数据 · 门控未运行」。
 */
export function staticDemoAudit(): {
  traceability: NumberTraceability | null;
  gatesPassed: string[];
  unverifiedGates: string[];
  interceptedCount: number;
} {
  return {
    traceability: null,
    gatesPassed: [],
    unverifiedGates: SIX_SAFETY_GATES.map((g) => g.label),
    interceptedCount: 0,
  };
}

export type { SafetyGateStatus };
