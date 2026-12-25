import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './design/layout.css';
import './design/print.css';
// 「周期健康评分」站点那套页面的样式（已收进 .hc-site 作用域，不影响主应用）
import './health/health.css';
import App from './App';
import { ReviewModeProvider } from './design/ReviewMode';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* 评审模式开关包在整棵树外层 —— 产品/演示文字的显隐要在任意深度生效。
        真实模式（默认）隐藏「数据非实测」「演示乘员」等标注；
        评审模式显示，供内部演示与合规说明使用。 */}
    <ReviewModeProvider>
      <App />
    </ReviewModeProvider>
  </StrictMode>,
);
