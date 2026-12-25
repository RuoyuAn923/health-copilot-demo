import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  server: {
    port: 5173,
    open: false,
    watch: {
      // Windows 上原生 fs.watch 会在编辑器/格式化工具留下的临时文件上抛
      // EBUSY（resource busy or locked）并让 dev server 直接退出。
      // 改用轮询规避；代价是变更感知略慢，本地开发可接受。
      usePolling: true,
      interval: 300,
    },
  },
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          echarts: ['echarts'],
          react_vendor: ['react', 'react-dom', 'lucide-react'],
        },
      },
    },
  },
});
