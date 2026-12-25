import { useEffect, useState } from 'react';

/**
 * 真机检测。
 *
 * 演示时页面被套在设备框里（带刘海、状态栏、圆角边框）。
 * 装到真机上时不该再有这些装饰 —— 系统状态栏和 Home 条由操作系统负责，
 * 页面只需要让出安全区即可。
 *
 * 判定依据（任一成立即认为是真机）：
 * 1. 视口宽度 ≤ 520px 且没有竖直滚动条 —— 手机竖屏
 * 2. 触摸设备（pointer: coarse）且没有横屏空间
 * 3. 已声明 viewport-fit=cover 且有安全区内边距
 */
export interface RealDeviceInfo {
  /** 是否运行在真机浏览器里（而不是桌面演示）。 */
  isRealDevice: boolean;
  /** 横屏（宽 > 高）。 */
  isLandscape: boolean;
  /** 顶部安全区高度（px）。 */
  safeTop: number;
  /** 底部安全区高度（px）。 */
  safeBottom: number;
  /** 左右安全区宽度（px）。 */
  safeLeft: number;
  safeRight: number;
}

function readInsets(): {
  safeTop: number;
  safeBottom: number;
  safeLeft: number;
  safeRight: number;
} {
  if (typeof window === 'undefined' || !document.documentElement) {
    return { safeTop: 0, safeBottom: 0, safeLeft: 0, safeRight: 0 };
  }
  const cs = getComputedStyle(document.documentElement);
  const num = (v: string) => {
    const n = Number.parseFloat(v);
    return Number.isFinite(n) ? n : 0;
  };
  return {
    safeTop: num(cs.getPropertyValue('--hc-safe-top')),
    safeBottom: num(cs.getPropertyValue('--hc-safe-bottom')),
    safeLeft: num(cs.getPropertyValue('--hc-safe-left')),
    safeRight: num(cs.getPropertyValue('--hc-safe-right')),
  };
}

export function useRealDevice(): RealDeviceInfo {
  const [info, setInfo] = useState<RealDeviceInfo>(() => ({
    isRealDevice: false,
    isLandscape: false,
    ...readInsets(),
  }));

  useEffect(() => {
    const update = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const coarse =
        typeof window.matchMedia === 'function'
          ? window.matchMedia('(pointer: coarse)').matches
          : false;
      const insets = readInsets();

      // 真机判定（任一成立）：
      // 1. 触摸设备 + 窄视口（竖屏手机）
      // 2. 触摸设备 + 矮视口（横屏手机，高度通常 < 600px）
      // 3. 存在安全区内边距（浏览器已声明 viewport-fit=cover 且真机有刘海）
      //
      // ⚠️ 不能只看宽度：横屏手机是 844×390，比很多平板还宽，
      // 只按 narrow 判定会把横屏真机误当成桌面。
      const narrow = vw <= 520;
      const short = vh <= 600 && vw <= 1200;
      const hasSafeArea = insets.safeTop > 0 || insets.safeBottom > 0;
      const isRealDevice = (coarse && (narrow || short)) || (hasSafeArea && vh > 0);

      setInfo({
        isRealDevice,
        isLandscape: vw > vh,
        ...insets,
      });
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return info;
}
