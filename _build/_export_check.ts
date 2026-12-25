/** 导出检查：生成一份受试者报告 HTML，确认里面带上了模型分析。 */
import { writeFileSync } from 'node:fs';
import { buildWatchReportHtml, watchReportFileName } from '../src/services/healthReportExport';
import { WATCH_PERSON_REPORTS } from '../src/data/watchReports';

const person = WATCH_PERSON_REPORTS.find((p) => p.code === 'G') ?? WATCH_PERSON_REPORTS[0];
const html = buildWatchReportHtml(person);
const out = `D:/桌面/HealthCopilot_V1_80a44f0/_build/export_check_${person.code}.html`;
writeFileSync(out, html, 'utf8');
console.log(`已生成 ${out}（${html.length} 字符）`);
console.log(`文件名：${watchReportFileName(person)}`);
console.log(`含「模型分析」：${html.includes('模型分析')}`);
console.log(`含模型总分：${html.includes('模型总分')}`);
console.log(`含维度结论表：${html.includes('维度结论')}`);
console.log(`含 89：${html.includes('89')}`);
