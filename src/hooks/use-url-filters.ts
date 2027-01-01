import { useEffect, useState } from 'react';

/** 筛选条件与地址栏同步，刷新、收藏和分享链接都能还原当前视图 */
export function useUrlFilters<Filters extends { [Key in keyof Filters]: string }>(
  defaults: Filters,
  normalize?: (filters: Filters) => Filters,
) {
  const [filters, setFilters] = useState(defaults);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const restore = () => {
      const params = new URLSearchParams(location.search);
      const entries = Object.keys(defaults).map((key) => [key, params.get(key) ?? defaults[key as keyof Filters]]);
      const restored = Object.fromEntries(entries) as Filters;
      setFilters(normalize ? normalize(restored) : restored);
      setReady(true);
    };
    restore();
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [defaults, normalize]);

  useEffect(() => {
    if (!ready) return;
    const params = new URLSearchParams(location.search);
    for (const key of Object.keys(defaults) as (keyof Filters & string)[]) {
      if (filters[key] === defaults[key]) params.delete(key);
      else params.set(key, filters[key]);
    }
    const query = params.toString();
    history.replaceState(history.state, '', `${location.pathname}${query ? `?${query}` : ''}${location.hash}`);
  }, [defaults, filters, ready]);

  return {
    filters,
    /** 视图切换支持浏览器返回，输入和筛选依旧只替换当前网址。 */
    navigate: (patch: Partial<Filters>) => {
      history.pushState(history.state, '', location.href);
      setFilters((current) => ({ ...current, ...patch }));
    },
    set: (patch: Partial<Filters>) => setFilters((current) => ({ ...current, ...patch })),
    reset: () => setFilters(defaults),
  };
}
