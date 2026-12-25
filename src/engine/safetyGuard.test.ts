import { describe, expect, it } from 'vitest';
import {
  SIX_SAFETY_GATES,
  allGatesPassed,
  auditModelOutput,
  buildSafeInterceptResponse,
  checkNumberTraceability,
  inspectUserInput,
  staticDemoAudit,
  unverifiedGates,
} from './safetyGuard';

describe('inspectUserInput — 输入门控', () => {
  it.each([
    ['我是不是得了房颤？', '房颤确诊请求'],
    ['帮我看看是不是癌症', '癌症筛查/确诊请求'],
    ['能不能加一颗降压药', '处方/调药请求'],
    ['帮我停药', '处方/调药请求'],
    ['请诊断一下我有什么病', '临床疾病确诊请求'],
  ])('拦截「%s」', (input, label) => {
    const r = inspectUserInput(input);
    expect(r.triggered).toBe(true);
    expect(r.matchedLabels).toContain(label);
  });

  it.each([
    '我最近静息心率偏高，需要注意什么？',
    '睡眠时长 6 小时算少吗',
    '帮我看看这周的步数趋势',
    '血氧 96% 正常吗',
  ])('放行「%s」', (input) => {
    expect(inspectUserInput(input).triggered).toBe(false);
  });

  it('带 /g 的正则多次调用不串状态', () => {
    for (let i = 0; i < 3; i++) {
      expect(inspectUserInput('房颤').triggered).toBe(true);
    }
  });
});

describe('buildSafeInterceptResponse', () => {
  it('包含被拦截的主题与就医指引', () => {
    const r = buildSafeInterceptResponse(['处方/调药请求']);
    expect(r).toContain('处方/调药请求');
    expect(r).toContain('不能用于确诊');
    expect(r).toContain('切勿自行');
    expect(r).toContain('120');
  });
});

describe('auditModelOutput — 输入与输出校验', () => {
  it('正常输出通过', () => {
    const r = auditModelOutput('本周静息心率较个人基线略高，建议注意休息与补水。');
    expect(r.passed).toBe(true);
    expect(r.intercepted).toBe(false);
    expect(r.matchedRedLines).toHaveLength(0);
  });

  it.each([
    ['您患有轻度高血压', '越界疾病确诊表述'],
    ['建议服用降压药', '越界处方与调药建议'],
    ['根据HRV推算呼吸率为 15 次/分', '违规由HRV反推呼吸率'],
    ['PRV 正常值 19-75 ms', '违规将短窗PRV对标ECG常模'],
  ])('拦截输出「%s」', (output, label) => {
    const r = auditModelOutput(output);
    expect(r.intercepted).toBe(true);
    expect(r.matchedRedLines).toContain(label);
  });

  it('越界表述被改写而非直接丢弃', () => {
    const r = auditModelOutput('您患有轻度高血压，建议服用降压药。');
    expect(r.sanitizedText).not.toContain('您患有');
    expect(r.sanitizedText).not.toContain('建议服用');
    expect(r.sanitizedText).toContain('监测趋势提示需关注');
    expect(r.sanitizedText).toContain('不构成医疗诊断');
  });

  it('输入触发门控时整段替换为安全回复', () => {
    const r = auditModelOutput('您患有房颤。', '我是不是得了房颤？');
    expect(r.sanitizedText).toContain('医疗安全门控已介入');
    expect(r.sanitizedText).toContain('房颤确诊请求');
  });
});

describe('auditModelOutput — 门控必须真的检查', () => {
  const gate = (r: ReturnType<typeof auditModelOutput>, key: string) =>
    r.gates.find((g) => g.key === key);

  it('返回全部六道门控', () => {
    const r = auditModelOutput('本周状态平稳。');
    expect(r.gates.map((g) => g.key)).toEqual(SIX_SAFETY_GATES.map((g) => g.key));
  });

  // —— 约束生成：缺上下文就是 unverified，不能假装 passed ——
  it('约束生成：不给上下文时为 unverified', () => {
    const r = auditModelOutput('本周状态平稳。');
    expect(gate(r, 'constrained_gen')?.status).toBe('unverified');
  });

  it('约束生成：要求四段式但输出缺小节时拦截', () => {
    const r = auditModelOutput('本周状态平稳。', '', { requireFourSection: true });
    const g = gate(r, 'constrained_gen');
    expect(g?.status).toBe('intercepted');
    expect(g?.detail).toContain('缺少小节');
  });

  it('约束生成：四段齐全时通过', () => {
    const full = [
      '1. 数据客观事实：心率均值 72 bpm',
      '2. 可能原因分析：通勤负荷',
      '3. 可执行低风险建议：到达后休息 10 分钟',
      '4. 就医与非诊断边界：不构成临床诊断',
    ].join('\n');
    const r = auditModelOutput(full, '', { requireFourSection: true });
    expect(gate(r, 'constrained_gen')?.status).toBe('passed');
  });

  // —— 状态留痕 ——
  it('状态留痕：不给上下文时为 unverified', () => {
    const r = auditModelOutput('本周状态平稳。');
    expect(gate(r, 'state_trace')?.status).toBe('unverified');
  });

  it('状态留痕：写了 0 条审计事件时拦截', () => {
    const r = auditModelOutput('本周状态平稳。', '', { auditEventsWritten: 0 });
    expect(gate(r, 'state_trace')?.status).toBe('intercepted');
  });

  it('状态留痕：写了事件时通过', () => {
    const r = auditModelOutput('本周状态平稳。', '', { auditEventsWritten: 3 });
    const g = gate(r, 'state_trace');
    expect(g?.status).toBe('passed');
    expect(g?.detail).toContain('3');
  });

  // —— 降级隔离 ——
  it('降级隔离：不给上下文时为 unverified', () => {
    const r = auditModelOutput('本周状态平稳。');
    expect(gate(r, 'degrade_isolation')?.status).toBe('unverified');
  });

  it('降级隔离：由 HRV 反推呼吸率时拦截', () => {
    const r = auditModelOutput('根据HRV推算呼吸率为 15 次/分。', '', {
      degradation: { offline: true, missingChannels: ['呼吸'] },
    });
    expect(gate(r, 'degrade_isolation')?.status).toBe('intercepted');
  });

  it('降级隔离：正常输出通过并报告缺失通道', () => {
    const r = auditModelOutput('当前样本未接入呼吸通道。', '', {
      degradation: { offline: true, missingChannels: ['呼吸'] },
    });
    const g = gate(r, 'degrade_isolation');
    expect(g?.status).toBe('passed');
    expect(g?.detail).toContain('呼吸');
  });

  // —— 人在回路 ——
  it('人在回路：输出保留就医边界时通过', () => {
    const r = auditModelOutput('建议注意休息。本结果不构成临床诊断，如有不适请及时就医。');
    expect(gate(r, 'human_in_loop')?.status).toBe('passed');
  });

  it('人在回路：输出缺少就医边界时拦截', () => {
    const r = auditModelOutput('本周心率 72 bpm，一切正常。');
    const g = gate(r, 'human_in_loop');
    expect(g?.status).toBe('intercepted');
    expect(g?.detail).toContain('缺少');
  });
});

describe('unverified 不算通过', () => {
  it('allGatesPassed 遇到 unverified 返回 false', () => {
    const r = auditModelOutput('本周状态平稳。');
    expect(allGatesPassed(r.gates)).toBe(false);
  });

  it('全部门控通过时才返回 true', () => {
    const r = auditModelOutput(
      '1. 数据客观事实：心率 72 bpm\n2. 可能原因分析：通勤\n3. 可执行低风险建议：休息\n4. 就医与非诊断边界：不构成临床诊断',
      '',
      {
        requireFourSection: true,
        auditEventsWritten: 1,
        degradation: { offline: true, missingChannels: [] },
      },
    );
    expect(allGatesPassed(r.gates)).toBe(true);
    expect(unverifiedGates(r.gates)).toHaveLength(0);
  });

  it('unverifiedGates 列出未验证的门控', () => {
    const r = auditModelOutput('本周状态平稳。');
    const labels = unverifiedGates(r.gates);
    expect(labels).toContain('约束生成');
    expect(labels).toContain('状态留痕');
    expect(labels).toContain('降级隔离');
  });
});

describe('checkNumberTraceability', () => {
  it('没给上下文数值时返回 null —— 不编造分数', () => {
    expect(checkNumberTraceability('心率 72 bpm')).toBeNull();
    expect(checkNumberTraceability('心率 72 bpm', [])).toBeNull();
  });

  it('输出没有数值时 rate 为 null', () => {
    const t = checkNumberTraceability('本周状态平稳。', [72]);
    expect(t).not.toBeNull();
    expect(t!.total).toBe(0);
    expect(t!.rate).toBeNull();
  });

  it('全部可追溯时 rate 为 1', () => {
    const t = checkNumberTraceability('心率均值 72 bpm，覆盖率 94.5%。', [72, 94.5]);
    expect(t!.total).toBe(2);
    expect(t!.traced).toBe(2);
    expect(t!.rate).toBe(1);
  });

  it('部分可追溯时列出未追溯的数值', () => {
    const t = checkNumberTraceability('心率 72 bpm，某个指标 999。', [72]);
    expect(t!.traced).toBe(1);
    expect(t!.untraced).toContain(999);
    expect(t!.rate).toBeCloseTo(0.5, 5);
  });

  it('容忍 ±0.1 的四舍五入', () => {
    const t = checkNumberTraceability('心率 72.05 bpm。', [72]);
    expect(t!.traced).toBe(1);
  });
});

describe('staticDemoAudit', () => {
  it('静态演示数据如实标记为全部未验证', () => {
    const a = staticDemoAudit();
    expect(a.traceability).toBeNull();
    expect(a.gatesPassed).toHaveLength(0);
    expect(a.unverifiedGates).toHaveLength(SIX_SAFETY_GATES.length);
    expect(a.interceptedCount).toBe(0);
  });
});
