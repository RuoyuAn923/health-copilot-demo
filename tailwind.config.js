/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        medical: {
          blue: '#073A78',
          'blue-light': '#0E4F9E',
          teal: '#0D9488',
          'teal-soft': '#CCFBF1',
          canvas: '#F4F7FA',
          darkCanvas: '#0B1120',
          darkCard: '#131C31',
          darkBorder: '#1E293B',
        },
        // 文本语义色：日/夜两套色阶分别定义，替代低对比度的 slate-400 / slate-500
        //
        // ⚠️ 命名有点反直觉，这里记一下免得以后用错：
        //   soft  = L2 中间档（正文里的次要内容）—— 比 muted **深**
        //   muted = L3 最弱档（元数据 / 单位 / 注释）    —— 比 soft **浅**
        //
        // 三档：
        //   L1 主   ink       #101828  on canvas 16.4:1
        //   L2 次要 ink-soft  #344054  on canvas  9.7:1
        //   L3 元数据 ink-mute #667085  on canvas  4.6:1
        ink: {
          DEFAULT: 'var(--cockpit-text)',
          muted: 'var(--cockpit-muted)',
          soft: 'var(--cockpit-soft)',
        },
        /* ══ 语义色命名空间 ══════════════════════════════════════
           ★ 第四阶段新色板：青蓝为主，紫色仅装饰。

           为什么用 theme.colors 而不是 `bg-[var(--hc-x)]` 任意值：
           Tailwind 3.x 对任意值里的 CSS 变量需要写 `bg-[color:var(--x)]`，
           而**内容扫描阶段提取不出带冒号的类名** —— 实测产物里
           一条都没生成（静默失效，颜色全部丢失）。
           注册进 theme.colors 后用普通类名 `bg-hc-brand`，原生支持 var()。

           ⚠️ 不能同时存在嵌套 `hc: { brand }` 和扁平 `'hc-brand'` ——
           两者都生成 `hc-brand`，后者被静默丢弃。统一用嵌套写法。

           深色版用 `hc-d-*`（值定义在 .dark 块里，浅色下未定义 → 不生成规则，
           正好避免深浅混用）。 */
        hc: {
          /* ── 主色阶：青→蓝。紫色完全不参与。 ── */
          brand: 'var(--hc-brand)',
          'brand-hover': 'var(--hc-brand-hover)',
          'brand-blue': 'var(--hc-brand-blue)',
          'brand-ink': 'var(--hc-brand-ink)',
          'brand-tint': 'var(--hc-brand-tint)',
          /* ── 紫色 —— 纯装饰 ──
             ⛔ 禁作文字色（#7B6FE8 白底仅 3.5:1）
             ⛔ 禁作按钮底（医疗感过重）
             ⛔ 禁作数据主色（只能排第三） */
          'violet-decor': 'var(--hc-violet-decor)',
          'violet-soft': 'var(--hc-violet-soft)',
          'violet-tint': 'var(--hc-violet-tint)',
          /* ── 表面 ── */
          canvas: 'var(--hc-canvas)',
          card: 'var(--hc-card)',
          sunken: 'var(--hc-sunken)',
          line: 'var(--hc-line)',
          /* ── 文字 4 档（第七阶段：新增 ink-mid） ── */
          ink: 'var(--hc-ink)',
          'ink-soft': 'var(--hc-ink-soft)',
          'ink-mid': 'var(--hc-ink-mid)',
          'ink-mute': 'var(--hc-ink-mute)',
          /* ── 语义色 ── */
          vital: 'var(--hc-vital)',
          notice: 'var(--hc-notice)',
          'notice-tint': 'var(--hc-notice-tint)',
          risk: 'var(--hc-risk)',
          'risk-tint': 'var(--hc-risk-tint)',
          /* ── 图表数据色（紫排第三） ── */
          'data-1': 'var(--hc-data-1)',
          'data-2': 'var(--hc-data-2)',
          'data-3': 'var(--hc-data-3)',
          /* ── 深色版（仅 .dark 下有定义） ── */
          'd-brand': 'var(--hc-d-brand)',
          'd-brand-blue': 'var(--hc-d-brand-blue)',
          'd-brand-ink': 'var(--hc-d-brand-ink)',
          'd-canvas': 'var(--hc-d-canvas)',
          'd-card': 'var(--hc-d-card)',
          'd-ink': 'var(--hc-d-ink)',
          'd-ink-soft': 'var(--hc-d-ink-soft)',
          'd-ink-mid': 'var(--hc-d-ink-mid)',
          'd-ink-mute': 'var(--hc-d-ink-mute)',
          'd-line': 'var(--hc-d-line)',
          'd-sunken': 'var(--hc-d-sunken)',
          'd-vital': 'var(--hc-d-vital)',
          'd-notice': 'var(--hc-d-notice)',
          'd-risk': 'var(--hc-d-risk)',
          'd-violet-decor': 'var(--hc-d-violet-decor)',
          'd-data-1': 'var(--hc-d-data-1)',
        },
        // 数据色：日/夜两套不同。实线=本周，虚线=上周，填充带=基线带。
        // 不靠颜色单独承载信息 —— 灰度相邻差不足的组合靠线型区分。
        data: {
          1: 'var(--data-1)',
          2: 'var(--data-2)',
          3: 'var(--data-3)',
          4: 'var(--data-4)',
        },
      },
      /* ══ 间距阶梯（第四阶段）══════════════════════════════════════
         实测（改前）：
           总览页  gap 4px×13 · 8px×11 · 6px×6   ← 4+8 占 75%
           报告页  gap 8px×79 · 12px×10 · 4px×8   ← 8px 占 78%
         配合 24px 正文，行高:间距 ≈ 1:0.33 —— 看着很挤。

         ⚠️ **只改 gap，不改 padding / margin** ——
         Tailwind 的 gap 和 p/m 共用 theme.spacing，一起改会让全局版式失控
         （实测：gap-2 从 8 提到 12，受试者卡日期就换行）。
         gap 只控制**兄弟元素之间的间距**，不影响任何元素的宽高，
         所以单独放大是安全的。

         新 gap 阶梯：
           gap-1   4 → 6px    同组标签之间
           gap-1.5 6 → 8px    药丸与文字
           gap-2   8 → 12px   相关元素之间
           gap-2.5 10 → 14px  卡片内分组
           gap-3   12 → 16px  卡片内分区
           gap-4   16 → 24px  卡片之间

         同时提供语义档名（按角色而不是数字）：
           gap-sp-tight 6 · gap-sp-rel 12 · gap-sp-block 16 · gap-sp-sec 24
         */
      gap: {
        1: '0.375rem', // 6px（原 4px）
        1.5: '0.5rem', // 8px（原 6px）
        2: '0.75rem', // 12px（原 8px）
        2.5: '0.875rem', // 14px（原 10px）
        3: '1rem', // 16px（原 12px）
        4: '1.5rem', // 24px（原 16px）
        'sp-tight': '0.375rem',
        'sp-rel': '0.75rem',
        'sp-block': '1rem',
        'sp-sec': '1.5rem',
      },
      fontSize: {
        /* 车机字号阶梯（2026-12-21 方案）：
           实测原阶梯正文 14px，车机建议 ≥28px —— 现状小一半。
           全部用 rem，随全局字号档位 --fs 等比缩放。
           手机视口由 index.css 的 --fs-device 缩到约 0.67 倍（正文 16px）。

           ⚠️ Tailwind 默认的 text-xs/sm/base/lg 等也一并重定义 ——
           项目里有大量默认档类名（text-sm 234 处、text-xs 若干），
           不改的话它们仍是 12/14/16px，达不到「无 <20px 文字」的目标。 */
        /* ══ 字号阶梯（2026-12-22 第四阶段重排）══════════════════════
           改之前的实测（Playwright 遍历 280 个文本叶子）：
             20px × 235（84%）· 22px × 32 · 17px × 8
           —— 84% 的文字挤在同一档，这就是「字体大小没区别、看不出重点」。

           根因不是间距不够，而是**阶梯底部三档只差 2px**（20/22/24），
           再加上 `text-xs` 486 处（58%）同时承担了
           按钮文字 / 药丸 / 表格单元 / 来源元数据 / 描述正文 —— 全是同一档。

           重排原则：
             1. 20px 是**车机可读性硬下限**，不能再降 —— 元数据档就停在这。
             2. 把 20–30px 这段**拉开到 20 / 24 / 28**，让相邻档差 ≥4px。
             3. 主数值和结论往上抬，让「重点」真的比「次要」大很多。

           完整阶梯：
             20px  meta    元数据：来源 / 时间戳 / 文件名 / 表格单元
             22px  tag     标签 / 药丸 / 状态
             24px  body    正文（描述 / 归因 / 建议）      ← 主内容
             28px  verdict 结论（需要被注意的那句话）
             34px  title   卡片标题
             52px  value   主数值
             68px  hero    Hero 数值

           Tailwind 默认档同步对齐（项目里有大量 text-xs/sm/base 等调用点）：
             xs   = 22px  （原 20px）—— 原先它承担的是标签/次要内容
             sm   = 24px  （原 22px）—— 正文
             base = 26px  （原 24px）
             lg   = 30px  （原 28px）
             xl   = 34px  （原 30px）

           ⚠️ 改这五档会影响所有用它们的类名（按钮高度、药丸、表格），
           所以必须全量截图验收，不能只看单页。

           ⚠️ 调参记录：先把 xs 提到 24px，实测导致受试者卡的日期换行、
           「本周期发现 N 项需关注」被裁掉、左侧文案断行 —— **提太狠了**。
           现在 xs = 22px，20px 留给 text-meta 元数据档。 */
        /* ⚠️ 第五阶段：默认档也按新比率对齐语义档：
           xs 20px = body（正文最常用，256 处调用）
           sm 22px = tag
           base 26px = emph（强调）
           lg 30px = verdict
           xl 32px = title
           这样「用 text-xs 写的正文」和「用 text-body 写的正文」视觉一致，
           不会出现同一页两种正文字号。 */
        xs: ['1.25rem', { lineHeight: '1.7' }], // 20px（原 22px）
        sm: ['1.375rem', { lineHeight: '1.7' }], // 22px（原 24px）
        base: ['1.625rem', { lineHeight: '1.5' }], // 26px
        lg: ['1.875rem', { lineHeight: '1.55' }], // 30px（原 30px）
        xl: ['2rem', { lineHeight: '1.45' }], // 32px（原 34px）
        '2xl': ['2.25rem', { lineHeight: '1.4' }], // 36px
        '3xl': ['2.75rem', { lineHeight: '1.25' }], // 44px
        '4xl': ['3rem', { lineHeight: '1.1' }], // 48px（原 52px）
        '5xl': ['3.75rem', { lineHeight: '1.05' }], // 60px

        /* ── 项目语义档 ──
           这才是真正表达层级的档位。Tailwind 默认档只是过渡。

           ⚠️ 第五阶段重排（关键）：之前的阶梯是
              20 / 22 / 24 / 28 / 34 / 52 / 68 —— 相邻档只差 2px（10%），
              人眼分不出来。实测报告页 276 个文本里 94% 挤在 20–24px 三档内，
              就是「字体都一个大小」的根因。

           ⚠️ 第七阶段再调整（实测依据）：
              维度卡实测（血氧卡 593.6×599.5px）发现 **20px 也不够细** ——
              指标名 20px 和说明 20px 是同一个颜色 rgb(52,64,84)，
              4 个语义层挤在一档里，读者分不出标签和解释。
              所以在 20px 下面再开一档 **fine 17px**。

           现在的比率阶梯：
              48 : 40 : 32 : 26 : 20 : 17  =  2.82 : 2.35 : 1.88 : 1.53 : 1.18 : 1

           meta   20px 元数据：来源 / 时间戳 / 文件名 / 表格单元 / 口径注释
           tag    22px 标签 / 药丸 / 状态徽标
           body   20px 正文：描述 / 归因 / 建议（第五阶段从 24px 降下来）
           fine   17px 辅助说明：指标解释 / 权重 / 参与计算（第七阶段新增）
           emph   26px 强调：指标名 / 因子名
           number 40px 指标数值：维度卡里的主数值（第七阶段新增，唯一锚点）
           verdict 30px 结论：需要被注意的那句话（整段）
           title  32px 卡片标题 / 模块名 / 维度名
           value  48px 卡片主数值
           hero   68px Hero 数值 */
        meta: ['1.25rem', { lineHeight: '1.7' }], // 20px 元数据（车机硬下限）
        fine: ['1.0625rem', { lineHeight: '1.65' }], // 17px 辅助说明（第七阶段新增）
        tag: ['1.375rem', { lineHeight: '1.7' }], // 22px 标签 / 药丸
        note: ['1.375rem', { lineHeight: '1.7' }], // 22px 次要说明 / 口径注释
        body: ['1.25rem', { lineHeight: '1.7' }], // 20px 正文（第五阶段 24 → 20）
        emph: ['1.625rem', { lineHeight: '1.5' }], // 26px 强调（新增）
        number: ['1.875rem', { lineHeight: '1.25' }], // 30px 指标数值（第七阶段新增，唯一的大元素）
        verdict: ['1.875rem', { lineHeight: '1.55' }], // 30px 结论
        title: ['2rem', { lineHeight: '1.45' }], // 32px 卡片标题
        value: ['3rem', { lineHeight: '1.1' }], // 48px 卡片主数值
        hero: ['4.25rem', { lineHeight: '1.05' }], // 68px Hero 数值
      },
      borderRadius: {
        /* 圆角体系统一为 卡片 16 / 按钮 12 / 胶囊 999
           ⚠️ 第四阶段：实测发现实际用了 7 种（rounded-lg/xl/2xl/md/full/pill/card/btn）。
           这里定义 3 个语义档 + 保留 Tailwind 默认类供局部微调。
           语义档优先用：rounded-card（卡）/ rounded-btn（按钮）/ rounded-pill（胶囊）。 */
        card: '16px',
        btn: '12px',
        pill: '999px',
        // 兼容旧调用点（rounded-2xl → 16px）
        '2xl': '16px',
      },
      boxShadow: {
        /* 两级阴影：卡片（贴纸感）和浮层（弹窗/下拉）
           实测：改之前全库 border 630 处 vs shadow-sm 70 处 ——
           几乎全靠 1px 描边定义边界，页面看着「平」「挤」。 */
        card: 'var(--hc-shadow-card)',
        pop: 'var(--hc-shadow-pop)',
      },
      fontFamily: {
        sans: ['"PingFang SC"', '"Microsoft YaHei"', '"Noto Sans SC"', 'system-ui', 'sans-serif'],
        mono: ['"DIN Alternate"', 'Inter', '"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
