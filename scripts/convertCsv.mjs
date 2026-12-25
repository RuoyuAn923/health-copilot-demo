import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const csvPath = path.resolve(__dirname, '../../example.csv');
const outPath = path.resolve(__dirname, '../src/data/exampleCsvData.ts');

const rawText = fs.readFileSync(csvPath, 'utf-8').replace(/^\uFEFF/, '');
const lines = rawText
  .split(/\r?\n/)
  .map((line) => line.trim())
  .filter((line) => line.length > 0);

const header = lines[0];
const dataLines = lines.slice(1);

function parseCell(cell) {
  const cleaned = cell.replace(/^"|"$/g, '').trim();
  if (cleaned === '') return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

const rows = dataLines.map((line, index) => {
  const cols = line.split(',');
  const timestamp = (cols[0] || '').replace(/^"|"$/g, '').trim();
  const meanNN = parseCell(cols[1] || '');
  const sdnn = parseCell(cols[2] || '');
  const rmssd = parseCell(cols[3] || '');
  const hr = parseCell(cols[4] || '');

  return {
    sec: index,
    timestamp,
    hr,
    rr: null, // example.csv 不包含独立呼吸率通道，严禁由 HRV 反推呼吸率
    meanNN,
    sdnn,
    rmssd,
  };
});

fs.mkdirSync(path.dirname(outPath), { recursive: true });

const output = `// 本文件由 scripts/convertCsv.mjs 自动从根目录 example.csv 解析生成
// 原始表头: ${header}
// 原始数据行数: ${rows.length} 行（00:00:00 至 ${rows[rows.length - 1]?.timestamp ?? ''}）

import type { SignalPoint } from '../types/health';

export const EXAMPLE_CSV_META = {
  fileName: 'example.csv',
  totalRows: ${rows.length},
  hasRespiratoryChannel: false,
  note: '小鹏汽车实测 3 分钟车端 rPPG 原始生理数据，不含独立呼吸率通道',
} as const;

export const EXAMPLE_CSV_RAW_SIGNALS: SignalPoint[] = ${JSON.stringify(rows, null, 2)};
`;

fs.writeFileSync(outPath, output, 'utf-8');
console.log(`Generated ${outPath} with ${rows.length} rows from ${csvPath}`);
