import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      'dist',
      'node_modules',
      'coverage',
      '*.tsbuildinfo',
      // 生成物：由 _build/_mkdata.py 与 scripts/convertCsv.mjs 产出，
      // 格式化或 lint 修复会在下次生成时被覆盖。
      'src/data/watchReports.ts',
      'src/data/exampleCsvData.ts',
    ],
  },

  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      // 演示数据里存在「未使用的类型导出」与「any 兜底」，
      // 先降级为警告，避免一次性改动过多代码。
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/ban-ts-comment': 'warn',
      // U+3000 全角空格是中文排版的正当用法（"图 1　本次行程…"、
      // "${name}　${date}"）。JSX 文本不在 skipStrings/skipTemplates 覆盖范围内，
      // 而本项目是中文优先，误伤大于收益。改成 U+2003 会偏离中文排版惯例。
      'no-irregular-whitespace': 'off',
      // React Compiler 时代的规则，标记的是「弹窗打开时重置 state」这类常见写法。
      // 正确改法是改用 key 重置或 render 期调整 state，属于行为改动，
      // 需要逐个弹窗做应用级验证 —— 记为技术债，见 CHANGELOG。
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/preserve-manual-memoization': 'warn',
    },
  },

  // 引擎与规则层是纯逻辑，不该有 React 依赖
  {
    files: ['src/engine/**/*.ts', 'src/data/**/*.ts', 'src/types/**/*.ts'],
    rules: {
      'react-refresh/only-export-components': 'off',
    },
  },

  // 测试文件
  {
    files: ['**/*.{test,spec}.{ts,tsx}', 'src/test/**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
    },
  },

  // 构建脚本
  {
    files: ['scripts/**/*.mjs', '*.config.{js,ts,mjs}'],
    languageOptions: { globals: globals.node },
  },
);
