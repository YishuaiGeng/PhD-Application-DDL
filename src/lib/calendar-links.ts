import {
  DEFAULT_FILTERS,
  formatEnd,
  formatStart,
  isStartDue,
  type DeadlineFilters,
  type DeadlineItem,
} from './deadline.ts';

/** 倒计时和整季查询各自记住事项类型。默认看报名倒计时，月历首次看全部。 */
export const BOARD_FILTERS = {
  ...DEFAULT_FILTERS,
  view: 'list',
  span: 'month',
  date: '',
  category: 'all',
  focus: '',
  unit: '',
  group: 'open',
};
export type BoardFilters = typeof BOARD_FILTERS;

export function calendarTarget(item: DeadlineItem, now: number) {
  return {
    view: 'calendar',
    date: isStartDue(item, now) ? formatStart(item.start!).date : formatEnd(item.end).date,
    focus: item.id,
    category: 'all',
    span: 'month',
    unit: '',
  };
}

export function itemCalendarPath(item: DeadlineItem, now: number) {
  const { date, focus } = calendarTarget(item, now);
  const params = new URLSearchParams({ view: 'calendar', date, focus });
  if (item.audience !== 'domestic') params.set('audience', item.audience);
  return '/?' + params;
}

export function subjectCalendarPath(ids: string[], filters: DeadlineFilters) {
  const params = new URLSearchParams({ view: 'calendar', subjects: ids.join(',') });
  for (const key of [
    'region',
    'tag',
    'type',
    'extraTag',
    'rank',
    'ranked',
    'board',
    'followed',
    'q',
    'route',
    'catalog',
    'state',
  ] as const) {
    if (filters[key] !== DEFAULT_FILTERS[key]) params.set(key, filters[key]);
  }
  return '/?' + params;
}
