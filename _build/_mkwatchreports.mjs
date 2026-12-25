/**
 * 生成 src/data/watchReports.ts —— 7 位真实受试者的周期报告。
 *
 * 数据源：src/data/people.json（脱敏后的周期聚合结果，与已发布站点同一份数据）。
 * 本脚本由工程内维护，请勿手改产物；改数据请改 people.json 后重跑本脚本。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');

const people = JSON.parse(readFileSync(join(root, 'src/data/people.json'), 'utf8'));

/** 逐日点必须有的字段（demo 的 WatchDailyPoint 类型要求）。 */
const DAILY_FIELDS = [
  'rhr',
  'hrAvg',
  'steps',
  'sleepMin',
  'spo2Avg',
  'spo2Min',
  'respRate',
  'sdnn',
  'exerciseMin',
  'hrMin',
  'hrMax',
];

const out = people.map((p) => {
  const daily = p.daily.map((d) => {
    const row = { date: d.date };
    for (const f of DAILY_FIELDS) row[f] = typeof d[f] === 'number' ? d[f] : null;
    // 其余字段（深睡、REM、在床、压力、平台指标等）原样带上，页面上按需取用
    for (const [k, v] of Object.entries(d)) {
      if (k !== 'date' && !(k in row)) row[k] = v;
    }
    return row;
  });

  return {
    code: p.code,
    label: p.label,
    formatLabel: p.formatLabel,
    grade: p.grade,
    period: p.period,
    dims: p.dims,
    anomalies: p.anomalies ?? [],
    excluded: p.excluded ?? [],
    notes: p.notes ?? [],
    daily,
    copy: p.copy,
    // 平台专有指标：只作说明与纵向比较，不参与任何评分
    extras: p.extras ?? [],
  };
});

const body = JSON.stringify(out, null, 1)
  .split('\n')
  .map((l, i) => (i === 0 ? l : ' ' + l))
  .join('\n');

const file = `// 本文件由 _build/_mkwatchreports.mjs 自动生成，请勿手改。
// 数据源：src/data/people.json（脱敏后的周期聚合结果，与已发布站点同一份数据）。
// 文案为离线生成并固化，数字均来自规则层输出。
import type { WatchPersonReport } from '../types/watchReport';

export const WATCH_PERSON_REPORTS: WatchPersonReport[] = ${body};
`;

writeFileSync(join(root, 'src/data/watchReports.ts'), file, 'utf8');
console.log(`已生成 src/data/watchReports.ts：${out.length} 位受试者`);
for (const p of out) {
  console.log(
    `  ${p.code} ${p.label.padEnd(12)} ${p.period.start}~${p.period.end}  dims=${p.dims.length} daily=${p.daily.length} extras=${p.extras.length}`,
  );
}
