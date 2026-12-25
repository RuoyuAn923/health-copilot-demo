/**
 * 品牌中性化工具：把源码里出现的**具体厂商品牌名**改成「品类 + 标准协议」的中性表述。
 *
 * 为什么要有这个脚本：
 *   健康分析交付物里出现「某某健康」「某某手表」这类具体品牌名，会让读者误以为
 *   结论来自那个产品、或我们沿用了那家的报告。口径上只取行业通用报告范式的模块骨架，
 *   判定口径与文案由本项目自定，所以品牌名要中性化。
 *
 * 为什么映射表不入库：
 *   映射表必须包含待替换的原词才能工作，一旦入库，仓库里就又出现品牌名了。
 *   所以映射表放在本地 `_build/brand_rules.local.json`（.gitignore 已挡住），
 *   脚本本身入库但不含任何品牌词。
 *
 * 用法：
 *   1. 复制一份规则模板到本地：_build/brand_rules.local.json
 *   2. 按下面的格式填规则
 *   3. node _build/neutralize_brands.mjs          # 改写
 *      node _build/neutralize_brands.mjs --check  # 只报告，不改写
 *
 * 规则文件格式：
 *   {
 *     "exact": { "src/相对路径": [["原词", "中性词"], ...] },
 *     "generic": [["品牌词", "品类词"], ...]
 *   }
 *   exact  —— 按文件精确替换（每条应只命中一次）
 *   generic —— 全仓替换（按长度倒序，避免短词先命中吃掉长词）
 *
 * 验收：node _build/_brand_scan.mjs   —— 目标是 0 命中
 */
import { readFileSync, readdirSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..');
const RULES_FILE = resolve(HERE, 'brand_rules.local.json');
const CHECK_ONLY = process.argv.includes('--check');

if (!existsSync(RULES_FILE)) {
  console.log(`未找到本地规则文件：${RULES_FILE}`);
  console.log('（该文件按数据口径不入库。复制一份规则模板到本地后再运行。）');
  process.exit(0);
}

let rules;
try {
  rules = JSON.parse(readFileSync(RULES_FILE, 'utf8'));
} catch (e) {
  console.error(`规则文件解析失败：${e.message}`);
  process.exit(1);
}

const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', '.vite', 'coverage', 'backup']);
const TEXT_EXT = /\.(ts|tsx|js|jsx|mjs|cjs|css|md|json|html)$/;

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (!SKIP_DIRS.has(name)) walk(p, acc);
    } else if (TEXT_EXT.test(name)) {
      acc.push(p);
    }
  }
  return acc;
}

const generic = (rules.generic || []).slice().sort((a, b) => b[0].length - a[0].length);
let changed = 0;
let hits = 0;

for (const abs of walk(join(ROOT, 'src'))) {
  const rel = relative(ROOT, abs).split(sep).join('/');
  let text = readFileSync(abs, 'utf8');
  const before = text;

  for (const [from, to] of rules.exact?.[rel] || []) {
    if (!text.includes(from)) continue;
    hits++;
    text = text.split(from).join(to);
  }
  for (const [from, to] of generic) {
    if (!text.includes(from)) continue;
    hits++;
    text = text.split(from).join(to);
  }

  if (text !== before) {
    changed++;
    console.log(`${CHECK_ONLY ? '会改' : '已改'}：${rel}`);
    if (!CHECK_ONLY) writeFileSync(abs, text, 'utf8');
  }
}

console.log(`\n命中 ${hits} 处，涉及 ${changed} 个文件。`);
console.log(
  CHECK_ONLY
    ? '（--check 模式，未写入。去掉 --check 才会改文件。）'
    : '改完跑 node _build/_brand_scan.mjs 验收，目标是 0 命中。',
);
