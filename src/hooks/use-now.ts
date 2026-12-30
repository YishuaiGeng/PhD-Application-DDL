import { useSyncExternalStore } from 'react';

let offset = 0;
let current = 0;
let timer: ReturnType<typeof setInterval> | undefined;
const listeners = new Set<() => void>();

const read = () => Date.now() + offset;

function subscribe(listener: () => void) {
  if (!listeners.size) {
    const fixed = Number(document.documentElement.dataset.now);
    if (fixed && !offset) offset = fixed - Date.now();
    current = read();
    timer = setInterval(() => {
      current = read();
      listeners.forEach((notify) => notify());
    }, 1000);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) clearInterval(timer);
  };
}

/**
 * 当前时刻，按 step 毫秒取整后更新。首次渲染使用构建时刻，与静态 HTML 保持一致，随后切换为真实时间。
 */
export function useNow(initial: number, step = 1000) {
  return useSyncExternalStore(
    subscribe,
    () => (current ? Math.floor(current / step) * step : initial),
    () => initial,
  );
}
