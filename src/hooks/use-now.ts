import { useSyncExternalStore } from 'react';

let offset = 0;
let current = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

const read = () => Date.now() + offset;

// 与墙上时钟的整秒对齐。从通知原文或微信切回来时，先同步再继续倒计时。
function tick() {
  clearTimeout(timer);
  if (document.hidden) return;
  current = read();
  timer = setTimeout(tick, 1000 - current % 1000);
  listeners.forEach((notify) => notify());
}

function subscribe(listener: () => void) {
  if (!listeners.size) {
    const fixed = Number(document.documentElement.dataset.now);
    if (fixed && !offset) offset = fixed - Date.now();
    tick();
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('pageshow', tick);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('pageshow', tick);
    }
  };
}

/**
 * 当前时刻，按 step 毫秒取整后更新。首次渲染使用构建时刻，与静态 HTML 保持一致，随后切换为真实时间。
 */
export function useNow(initial: number, step = 1000) {
  return useSyncExternalStore(
    subscribe,
    () => {
      if (!current) return initial;
      // 部分报名在 23:59:59 截止，按分钟刷新的统计也要在该秒同步移除。
      const precision = step === 60_000 && current % 3_600_000 >= 3_599_000 ? 1000 : step;
      return Math.floor(current / precision) * precision;
    },
    () => initial,
  );
}
