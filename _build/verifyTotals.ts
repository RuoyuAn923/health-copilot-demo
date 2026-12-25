/**
 * 核验：demo 里受试者页面用的总分，是否与已发布站点逐位一致。
 *
 * 口径：站点页面（Overview / ReportView）的总分 = 模型给的维度分按权重加权
 * （withVerdict + weightedTotal）。这里直接调用同一套代码，把 7 位受试者 ×
 * 3 个统计窗口 = 21 个视图的总分算出来，与站点发布值对照。
 */
import { viewOf } from '../src/health/model';
import { withVerdict } from '../src/health/effectiveScore';
import { defaultVerdict } from '../src/health/verdictLogic';
import type { WindowKey } from '../src/health/window';

const CODES = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const KEYS: WindowKey[] = ['whole', 'd14', 'd7'];

/** 站点发布值（与 https://raj1jbxzi95w1.space.mcode.cn/ 线上逐位一致） */
const EXPECTED: Record<string, number> = {
  'A@whole': 79, 'B@whole': 89, 'C@whole': 90, 'D@whole': 88, 'E@whole': 90, 'F@whole': 83, 'G@whole': 89,
  'A@d14': 77, 'B@d14': 88, 'C@d14': 86, 'D@d14': 84, 'E@d14': 90, 'F@d14': 85, 'G@d14': 83,
  'A@d7': 83, 'B@d7': 84, 'C@d7': 77, 'D@d7': 86, 'E@d7': 93, 'F@d7': 84, 'G@d7': 83,
};

const out: Record<string, number | null> = {};
let bad = 0;
for (const c of CODES) {
  for (const k of KEYS) {
    const view = withVerdict(viewOf(c, k), defaultVerdict(c, k));
    const total = view.score.total;
    const key = `${c}@${k}`;
    out[key] = total;
    const want = EXPECTED[key];
    const ok = total === want;
    if (!ok) bad += 1;
    console.log(`${ok ? 'OK  ' : 'DIFF'} ${key.padEnd(8)} 本地=${total} 站点=${want}`);
  }
}
console.log(`\n21 个视图：不一致 ${bad} 个`);
process.exit(bad === 0 ? 0 : 1);
