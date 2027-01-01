import { createContext, useContext, useEffect, useState } from 'react';
import type { CalendarData, CalendarMonth, Notices, Unit } from '@/lib/calendar';
import { withBase } from '@/lib/url';

export const CalendarContext = createContext<{
  lookup: Map<string, Unit>;
  today: string;
  now: number;
  months: string[];
  notices?: Notices;
  registrationOnly: boolean;
  unit?: string;
  focus?: string;
}>({ lookup: new Map(), today: '', now: 0, months: [], registrationOnly: false });
export const useCalendar = () => useContext(CalendarContext);

const files = new Map<string, Promise<CalendarData | CalendarMonth>>();
/** 请求按月份共享。同一页面内只解析一次，失败后重试按需刷新。 */
function read(path: string, version?: string) {
  let result = files.get(path);
  if (!result) {
    result = fetch(path, { cache: 'no-cache' }).then(async (response) => {
      if (!response.ok) throw new Error(response.statusText);
      const data: CalendarData | CalendarMonth = await response.json();
      if (
        !data.version ||
        (version
          ? data.version !== version || !('notices' in data)
          : !('months' in data) || !data.months.length || !data.items || !data.schools)
      )
        throw new Error('日历数据版本已更新');
      return data;
    });
    files.set(path, result);
    result.catch(() => files.delete(path));
  }
  return result;
}
export function useCalendarFile<T extends CalendarData | CalendarMonth>(part?: string, version?: string) {
  const path = part ? withBase('/calendar/' + part + '.json' + (version ? '?v=' + version : '')) : '';
  const [loaded, setLoaded] = useState<{ path: string; data?: T; failed?: boolean }>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!path) return;
    let current = true;
    read(path, version).then(
      (data) => {
        if (current) setLoaded({ path, data: data as T });
      },
      () => {
        if (current) setLoaded({ path, failed: true });
      },
    );
    return () => {
      current = false;
    };
  }, [path, version, attempt]);
  const value = loaded?.path === path ? loaded : undefined;
  return {
    data: value?.data,
    failed: !!value?.failed,
    retry: () => {
      setLoaded(undefined);
      setAttempt((n) => n + 1);
    },
  };
}
