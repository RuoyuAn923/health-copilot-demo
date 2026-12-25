# 贡献指南

## 环境

```powershell
# Node 版本见 .nvmrc（>= 20.11）
node --version

# 依赖：上游 package.json 里 @eslint/js 与 eslint 的版本对不齐，npm 需放宽 peer 校验
npm install --legacy-peer-deps
```

> 上游工程用 pnpm（`pnpm-lock.yaml`），pnpm 对 peer 依赖更宽松，所以直接 `npm ci` 会失败。
> 这只影响 lint / test 工具链，不影响构建。

## 提交前必跑

```powershell
npm run typecheck      # 类型检查，必须 0 错误
npm run lint           # 规范检查
npm run format:check   # 格式检查
npm test               # 单元测试
npm run build          # 类型检查 → vite build → 生成 dist/reports/A–G.html
```

或一次跑完：`npm run verify`。

改动涉及健康分析逻辑时，另外跑这两个核验脚本（需先经 esbuild 打包成 CJS）：

```powershell
node node_modules/esbuild/bin/esbuild _build/dumpNorm.ts --bundle --platform=node --format=cjs --jsx=automatic --outfile=_build/dumpNorm.cjs
node _build/dumpNorm.cjs          # 7 人 × 3 窗口的常模判定，末尾应输出「问题数：0」
node _build/check_text_clean.ts   # 文案清洗规则回归
```

## 目录职责

| 目录 | 职责 |
|---|---|
| `src/health/` | **移植进来的「周期健康评分」站点分析能力**：常模对照、总分与维度分、报告渲染、打印导出、文案清洗。改动这里要先看 `README_整合说明.md` |
| `src/components/` | 车机端页面与模块（受试者切换、报告页、导出、对话） |
| `src/design/` | 设计系统：token、面板、图表、打印样式 |
| `src/engine/` | 规则引擎：打分、一致性、安全护栏、行程报告 |
| `src/data/` | 受试者脱敏数据、场景、指南、RFI 矩阵 |
| `src/health/data/` | 站点侧的同一份受试者数据（与 `src/data/people.json` 同源） |
| `scripts/` | 构建后置脚本（生成 7 份单文件报告） |
| `_build/` | 数据生成与验证脚本。**产物**（`.cjs`、备份快照）不入库 |

## 口径纪律

这几条是硬约束，改动前先想清楚：

1. **对照基准用公开人群常模**，不做受试者之间互比——互比结论无法向用户解释。
2. **年龄只取登记过的年龄段**，不估算、不反推。没有登记就用成人总体常模。
3. **对外文案不出现厂商品牌词**，只用中性表述（如「可穿戴设备健康」「健康 App」）。
   检查脚本：`_build/_brand_scan.mjs`（目标 0 命中；
   `_build/check-report-render.mjs` 的黑名单数组里保留词表是**故意**的，那是执行规则的工具）。
4. **数值与单位之间留空格**：「284 分钟」「6,000–10,000 步」，不是「284分钟」。
5. **报告只作健康趋势参考，不构成临床诊断**。这句不能删。
6. **参考区间与出处只在「报告说明」末尾一句里概括**，正文不逐项列表。
7. **不出现内部口径词**（占比、档位、取档位上限这类），它们是算法内部说法，不是给用户看的。
8. **不写「我们参考了某某品牌的报告」**。只取模块骨架，判定口径与文案由本项目自定。

## 改评分逻辑

- 规则总分在 `src/engine/watchScore.ts`，模型总分在 `src/health/model.ts` + `weights.ts` +
  `effectiveScore.ts`。**两者口径不同，不要混用**，页面与下载版分别写明。
- 改完跑 `_build/verifyTotals.ts`，21 个视图的总分要与发布值逐个一致。
- 改 `src/health/indicatorScore.ts` 的参考区间时，注意 `KNOWN_RANGES` 的单位表
  （`RANGE_UNIT`），别把「6,000–10,000 步」写成「6000–100000 步」这种量级错。

## 改数据

- `src/data/people.json`、`src/health/data/people.json`、`src/health/defaultVerdicts.ts`、
  `src/data/watchReports.ts`、`src/data/analyses.ts` 都是**生成物**，不要手改。
- 生成脚本在 `_build/`（`_mkwatchreports.mjs` / `_mkanalyses.mjs` / `_mksources.mjs`）。
  改数据后重跑这些脚本。
- **原始健康导出不入库**。它们含账号 ID、出生日期、性别、身高体重等直接标识，
  放在工程目录之外；`.gitignore` 里已挡住 `**/健康数据分析/` 与 `**/extract_*/`
  （导出目录一律在 `健康数据分析/` 下）。
  - 需要把受试者纳入年龄分层对照时，在 `src/health/subjectProfile.ts` 登记
    **年龄段**（`ageBand`），不要登记出生日期。
  - `src/health/ageEstimate.ts` 的 `SUBJECT_BIRTHS` 默认为空；本地补登记做校验可以，
    **但不要提交**（提交前 `git diff` 看一眼）。

## 已知技术债

- 本机没有 `git` / `gh`，推送到 GitHub 走 REST API（`_build/_gh_push.mjs`），
  单次提交用 Git Data API 批量建 blob。
- 仓库未配置 LICENSE。
- `_build/` 里有历史遗留的一次性输出文本（`report_text_r*.txt` 等），
  已从推送清单排除，但还留在本地。
