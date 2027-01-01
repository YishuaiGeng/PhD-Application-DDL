import { useCallback, useSyncExternalStore } from 'react';

/** 关注的院校保存在浏览器本地，键名与旧版一致，已有关注不会丢失 */
const KEY = 'shenbo:follows';
const EMPTY: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();
let cache: ReadonlySet<string> | undefined;

function parse(raw: string | null): ReadonlySet<string> {
  try {
    const value: unknown = JSON.parse(raw ?? '[]');
    return new Set(Array.isArray(value) ? value.filter((id) => typeof id === 'string') : []);
  } catch {
    return EMPTY;
  }
}

function read() {
  if (cache) return cache;
  try {
    cache = parse(localStorage.getItem(KEY));
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function update(next: ReadonlySet<string>) {
  cache = next;
  listeners.forEach((notify) => notify());
}

function onStorage(event: StorageEvent) {
  if (event.key === KEY) update(parse(event.newValue));
}

function subscribe(listener: () => void) {
  if (!listeners.size) window.addEventListener('storage', onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener('storage', onStorage);
  };
}

export function toggleFollow(slug: string) {
  const next = new Set(read());
  if (!next.delete(`u:${slug}`)) next.add(`u:${slug}`);
  try {
    localStorage.setItem(KEY, JSON.stringify([...next]));
  } catch {
    // 存储不可用时，关注只在本次访问内有效。
  }
  update(next);
}

export function useFollows() {
  const follows = useSyncExternalStore(subscribe, read, () => EMPTY);
  const isFollowed = useCallback((slug: string) => follows.has(`u:${slug}`), [follows]);
  return { count: follows.size, isFollowed };
}
