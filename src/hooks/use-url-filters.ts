import { useEffect, useState } from 'react';

/** 筛选条件与地址栏同步，刷新、收藏和分享链接都能还原当前视图 */
export function useUrlFilters<Filters extends { [Key in keyof Filters]: string }>(defaults: Filters) {
  const [filters, setFilters] = useState(defaults);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const restore = () => {
      const params = new URLSearchParams(location.search);
      const entries = Object.keys(defaults).map((key) => [key, params.get(key) ?? defaults[key as keyof Filters]]);
      setFilters(Object.fromEntries(entries) as Filters);
      setReady(true);
    };
    restore();
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [defaults]);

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
    set: (patch: Partial<Filters>) => setFilters((current) => ({ ...current, ...patch })),
    reset: () => setFilters(defaults),
  };
}
