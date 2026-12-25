# 健康管家 · 调整版 demo（已整合 7 位真实受试者与「周期健康评分」站点那套分析）

这是 GitHub 上 `hidari123/health-copilot`（master 分支）**调整后的 UI/UX 版本**，这一版把
→「周期健康评分」站点（`https://raj1jbxzi95w1.space.mcode.cn`）里 7 位真实受试者的数据、
21 份模型分析，以及**站点那套带可视化的总览页与周期健康报告页**整体整合了进来，
用调整后的设计系统与车机版式展示。

## 整合了什么

| 层面 | 内容 |
|---|---|
| 受试者 | 由 4 位（旧「受试者 A–D」）换成 **7 位真实受试者**：mg / zzh / tm / zlc / fangqi / huanghexiao / zhuyonggang，数据与线上站点**同一份**（`src/data/people.json`） |
| 模型分析 | **21 份**固化的模型分析（7 人 × 整周期 / 近 14 天 / 近 7 天），随站点发布，**不依赖任何模型接口**，打开就有结论 |
| 受试者「健康总览」 | 换成**站点那套首屏**（`src/health/components/Overview.tsx`）：状态总结 + 总分环 + 需要关注 + 三段式维度卡（每张卡带逐日趋势小图） |
| 受试者「健康报告」 | 换成**站点那套分层报告**（`src/health/components/ReportView.tsx`）：概览 / 指标详情 / 洞察与建议 / 趋势 /（附加）数据源 五层，每层带图表 |
| 统计窗口 | 整周期 / 近 14 天 / 近 7 天可切换，两页共用同一窗口；模型分析、维度分、下载版全部跟着走 |
| 附加段 | demo 独有的「数据源与可反馈范围」「同一维度不同数据源」保留为报告的第 5 层（`src/health/components/SourceScope.tsx`） |
| 受试者切换 | 顶栏「数据源」与页面内的**下拉框**切换 7 位受试者（顶栏原来铺一排按钮，7 个名字把工具栏挤得很挤；页面里一次铺开 7 份内容也会挤成一团）。下拉框绑的是全局受试者状态，与顶栏一致 |
| 导出健康报告 | 「我」页的导出预览与本机下载都换成**站点那套报告**（`ReportDoc` / `downloadReport`），与页面所见一致，不再是旧版车端报告 |
| 打印 / 存为 PDF | 同样打印**站点那套报告**：按当前窗口与模型分析渲染成一份独立文档（白底、A4 分页、依据自动展开）→ 隐藏 iframe → 浏览器打印框，可另存为 PDF（`src/health/printReport.tsx`） |
| 「我」页入口 | 每个入口都有落点：其他受试者 → 受试者版「趋势与多源」页；我的关注 → 报告「洞察与建议」层；数据来源与授权 → 报告「数据源」层 |
| 展示方式 | 调整版的设计系统（`src/design/`）与车机外壳、顶栏（受试者切换）全部保留 |

> 受试者视角不再同时展示 demo 原有的那套「多源汇总」报告 —— 两套结论并排会出现口径混乱
> （规则总分 vs 模型总分）。主驾（车端演示）视角仍是 demo 原有的报告页。

## 怎么跑

```powershell
npm install --legacy-peer-deps   # 上游 package.json 里 @eslint/js 与 eslint 的版本对不齐，npm 需放宽 peer 校验
npm run dev                      # 本地开发（5173）
npm run build                    # 类型检查 → vite build → 生成 dist/reports/A–G.html
npm run typecheck                # 类型检查
```

> 上游工程用 pnpm（`pnpm-lock.yaml`），pnpm 对 peer 依赖更宽松，所以直接 `npm ci` 会失败。
> 这只影响 lint/test 工具链，不影响构建。

## 构建后置：可下载的单文件报告

站点那套页面的「下载报告」按钮，下载版是**取构建期生成的静态文件当骨架**，再把当前统计窗口与
模型分析的内容替换进去 —— 这样下载版与页面内看到的完全一致，静态文件里也不含任何密钥。

`npm run build` 的最后一步会跑 `scripts/build-reports.mjs`：把 `src/health/entry.tsx` 打成
Node 可执行的 CJS，用构建产物的 CSS 内联，渲染出 `dist/reports/A.html` ~ `G.html` 七份单文件报告。
发布时整个 `dist/` 目录一起上传即可。

## 跳转落点（锚点）

报告页一次只显示一层，所以跨页跳转要带「落到哪一层、滚到哪个元素」：

- `ReportView` 的 `anchor` → `layerOf(anchor)` 决定层与目标元素：
  `dim-*` / `ind-*` → 指标详情层；`sec-insight` / `sec-advice` → 洞察与建议层；
  `sec-trends` / `sec-extras` → 趋势层；`sec-sources` / `sec-cross-source` → 数据源层。
- 总览页点「需要关注」里的某个维度 → 传 `dim-<key>`，报告页直接滚到该维度。
- 「我」页的三个入口 → 分别传 `sec-insight`、`sec-sources`，或直接去「趋势与多源」页。
- 主驾（车端演示）视角没有这套分层，锚点会被忽略，仍旧只到车端报告页。
- 切层时滚回报告顶部：滚的是**真正在滚的容器**（嵌进主应用后是 `.hc-page`，
  `window.scrollTo` 管不到），见 `ReportView` 里的 `findScrollParent`。

`windowKey`（统计窗口）与 `reportAnchor` 由 `App.tsx` 持有，总览页、报告页、导出件共用同一份，
不会出现两套总分。

## 打印 / 存为 PDF

`src/health/printReport.tsx`：

- `buildPrintDoc()` —— 按当前窗口与模型分析，用站点那份单文件报告做骨架
  （样式已内联、含站点自己的打印规则），把正文换成当前内容，再补一段打印样式
  （`@page A4`、卡片不跨页、标题不与正文分离、白底、打印保留背景色）。
- `printHealthReport()` —— 把这份文档放进视口外但**仍参与渲染**的 iframe
  （尺寸为 0 或 `visibility:hidden` 会让打印预览变成空白页），
  打印前先确认文档渲染出来了，再调浏览器打印框。
- 构建期可用 `_build/verifyPrintDoc.ts` 核验 21 份打印文档的内容与打印样式。

## 站点那套样式怎么装进主应用

站点页面自带一套浅色暖白底 + 青绿强调的视觉，和主应用（青蓝主色 + 深色模式）同名变量与类名
（`--cockpit-*`、`.card`、`.panel`、`.bg-slate-200` …）会互相覆盖。所以：

- `src/health/health.css` 全部收进 **`.hc-site` 作用域**：站点变量只在这个作用域内生效，
  主应用的 `:root` 与同名类不受影响；作用域内固定用站点的浅色色阶（主应用切到夜间时，
  白底卡片上仍是深色文字，不会读不出来）。
- 站点页面原本按**浏览器窗口宽度**分栏（Tailwind 的 `sm:` / `lg:` / `xl:`），但主应用里页面
  渲染在设备框内（车机逻辑宽 1200px、内容区约 904px；手机 380px），窗口宽度与内容宽度完全
  不对，窗口断点会「以为」自己很宽。这里改成**容器查询**：`.hc-site` 是查询容器，
  分栏按内容实际宽度判断（`hc-ov-grid` / `hc-ov-dims` / `hc-rp-2` / `hc-rp-3` / `hc-rp-4`）。

## 数据从哪来（都可复现）

| 文件 | 说明 |
|---|---|
| `src/data/people.json` | 7 位受试者的周期数据（脱敏后的周期聚合结果） |
| `src/health/data/people.json` | 站点侧同一份数据（`src/health/model.ts` 直接读它） |
| `src/health/defaultVerdicts.ts` | 站点侧固化的 21 份模型分析原件 |
| `_build/source/defaultVerdicts.ts` | 同上，生成 `src/health/defaultVerdicts.ts` 的输入 |
| `_build/source/analysis_totals.json` | 21 个视图的模型总分与维度分（站点侧按同一套权重算法算出） |
| `_build/_mkwatchreports.mjs` | 由 people.json 生成 `src/data/watchReports.ts` |
| `_build/_mkanalyses.mjs` | 由固化分析 + 总分生成 `src/data/analyses.ts` |
| `_build/_mksources.mjs` | 由 people.json 生成 `src/data/watchSources.generated.ts`（E/F/G 的来源与未采用说明） |
| `_build/_port_site.mjs` | 把站点工程 `src/**` 移植到 `src/health/**`（跨工程引用改写 + 跳过站点自己的 App/入口） |
| `_build/verifyTotals.ts` | 核验 21 个视图的总分与站点发布值是否一致（见下） |

改数据后重跑这三个脚本即可，产物文件勿手改。

```powershell
node '_build/verifyTotals.ts'   # 需要先经 esbuild 打包再执行，见下节「一致性核验」
```

## 口径说明

- **规则总分**：规则引擎按各维度偏离常见区间的幅度算。
- **模型总分**：模型给的各维度分按本次权重加权；没有数据的维度不参与，
  其权重按「组内优先」分给这个人有数据的维度。
- 两者口径不同，页面与下载版分别写明，不混用。
- 报告只作健康趋势参考，不构成临床诊断。

## 与线上的一致性

21 个视图（7 人 × 3 个窗口）的模型总分与线上站点逐个核对一致（`src/health/` 里的页面与
站点是同一套 `model.ts` + `weights.ts` + `effectiveScore.ts`）：

| 受试者 | 整周期 | 近 14 天 | 近 7 天 |
|---|---|---|---|
| mg | 79 | 77 | 83 |
| zzh | 89 | 88 | 84 |
| tm | 90 | 86 | 77 |
| zlc | 88 | 84 | 86 |
| fangqi | 90 | 90 | 93 |
| huanghexiao | 83 | 85 | 84 |
| zhuyonggang | 89 | 83 | 83 |

核验方式（把 TS 核验脚本打成 CJS 后在 Node 里跑，与浏览器无关）：

```powershell
node node_modules/esbuild/bin/esbuild _build/verifyTotals.ts --bundle --platform=node --format=cjs --jsx=automatic --outfile=_build/verifyTotals.cjs
node _build/verifyTotals.cjs
```

---

## 原始数据不在版本库里

原始穿戴导出含**直接个人标识**（账号 ID、出生日期、性别、身高体重），
**一律不进版本库**，放在工程目录之外；`.gitignore` 里已挡住两个导出目录
（`**/健康数据分析/`、`**/extract_*/`）。

**前端不依赖原始数据** —— `src/data/people.json` 与 `src/health/data/people.json`
已固化脱敏后的周期聚合结果，没有原始数据时前端照常运行，只是无法重跑数据管线。

仓库内与个人标识相关的口径：

| 项目 | 仓库内的状态 |
|---|---|
| 出生日期 | **不入库**。常模对照只登记**年龄段**（10 岁一档），见 `src/health/subjectProfile.ts` |
| 账号 ID / 设备序列号 | 不入库（只在原始导出里） |
| 性别、身高、体重 | 不入库；`subjectProfile.ts` 只保留性别（未登记为 `unknown`） |
| 受试者标识 | 内部代号（A–G / mg、zzh…），**不含真实姓名** |
| 逐日生理数据 | 入库，为脱敏后的周期聚合（心率、睡眠、血氧、HRV、呼吸率、步数…），带精确日期 |

> 「即使删除，历史里仍可取回」——所以口径要在**第一次提交**时就定好，不能靠事后清理。

---

## 医疗合规声明

本项目为智能座舱健康管理演示原型，所有生理指标解读与趋势分析仅用于个人纵向健康参考，
**不构成临床疾病诊断、医学处方或药物剂量调整依据**。如出现胸痛、持续心悸、
呼吸困难等不适症状，请及时前往正规医疗机构就诊。

### 关于演示数据

- **周期报告数据**（`src/data/people.json`）来自 7 位真实受试者的穿戴设备导出，
  经脱敏与周期聚合；受试者以内部代号表示，仓库内不含真实姓名与账号标识。
- **年龄分层**只登记年龄段，未登记的受试者一律走**成人总体常模**对照，不做任何年龄推断。
- **车端行程数据**（S2/S3/S4 波形与历史行程）是合成数据，用于演示聚合口径。
- **对外文案不出现厂商品牌词**：健康设备一律用中性表述（如「可穿戴设备健康」「健康 App」），
  只取行业通用报告范式的模块骨架，判定口径与文案由本项目自定。

