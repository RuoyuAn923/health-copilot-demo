import { buildNormAdvice, buildNormComparison } from '../src/health/popNorm';
import { WINDOWS } from '../src/health/window';

const CODES = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
let issues = 0;

for (const w of WINDOWS) {
  console.log('\n================ 窗口：' + w.label + ' ================');
  for (const code of CODES) {
    const cmp = buildNormComparison(code, w.key);
    const a = buildNormAdvice(cmp);
    const judged = cmp.rows.filter((r) => r.value != null);
    console.log('\n— ' + code + ' | ' + cmp.refLabel + (cmp.age != null ? ' | 期末 ' + cmp.age + ' 岁' : ''));
    console.log('   ' + judged.map((r) => r.label + '=' + r.value!.toFixed(r.digits) + r.unit + '[' + r.verdictLabel + ']').join(' / '));
    console.log('   结论：' + a.paragraph);

    const ok = judged.filter((r) => r.verdict === 'ok').length;
    const concern = judged.filter((r) => r.verdict === 'low' || r.verdict === 'over').length;
    const better = judged.filter((r) => r.verdict === 'better').length;
    const note = judged.filter((r) => r.verdict === 'note').length;

    // 1. 首句计数必须与判定一致
    const counts: [string, number][] = [
      ['在常模范围内', ok],
      ['需要留意', concern],
      ['优于常模', better],
      ['高于参考上限', note],
    ];    for (const [name, n] of counts) {
      if (n === 0) continue;
      if (!a.paragraph.includes(`${n} 项${name}`)) {
        console.log('   ★ 首句缺计数：' + n + ' 项' + name);
        issues++;
      }
    }
    // 2. 需要留意的每一项都要写进结论
    for (const c of judged.filter((r) => r.verdict === 'low' || r.verdict === 'over')) {
      if (!a.paragraph.includes(c.label)) {
        console.log('   ★ 需留意项没写进结论：' + c.label);
        issues++;
      }
    }
    // 3. 结论里不能出现参考区间、出处编号、批次互比字样
    for (const b of ['参考区间', '出处', '来源', '[1]', '[2]', '互比', '本批', '批次', '中位数', '百分位', '位次']) {
      if (a.paragraph.includes(b)) {
        console.log('   ★ 结论出现「' + b + '」');
        issues++;
      }
    }
    // 4. 结论必须写明对照的参考人群
    if (!a.paragraph.includes(cmp.refLabel)) {
      console.log('   ★ 结论没写参考人群');
      issues++;
    }
    // 5. 结论里不能出现任何参考区间写法（如 420–540 分钟 / 13–23 %）
    for (const r of cmp.rows) {
      if (a.paragraph.includes(r.rangeLabel)) {
        console.log('   ★ 结论里出现参考区间：' + r.rangeLabel + '（' + r.label + '）');
        issues++;
      }
    }
  }
}
console.log('\n\n### 问题数：' + issues);
if (issues > 0) process.exitCode = 1;
