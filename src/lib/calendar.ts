/** 招生季的静态日期节点与动态报名窗口。纯函数只接收显式的北京时间基准。 */
import {
  endInstant,
  formatEnd,
  formatStart,
  startInstant,
  matchesSchool,
  type DeadlineFilters,
  type DeadlineItem,
  type DeadlineSchool,
  type DeadlineKind,
  type SchoolTagFilters,
  type Route,
} from './deadline.ts';
import { schoolQuery } from './school-query.ts';

export type Unit = Omit<DeadlineSchool, 'disciplines'> & { notice?: string };
export type Item = Omit<DeadlineItem, 'notes' | 'sources'> & {
  special: boolean;
  repost: boolean;
  basis?: 'catalog' | 'name' | 'school';
};
export type Notices = Record<string, Pick<DeadlineItem, 'notes' | 'sources'>>;
export type CalendarData = { schools: Unit[]; items: Item[]; months: string[]; version: string };
export type CalendarMonth = { version: string; notices: Notices };
export type Kind = DeadlineKind | 'all';
export const kinds = ['registration', 'materials', 'review', 'payment'] as const;
export const labels = { registration: '报名截止', materials: '材料截止', review: '考核结束', payment: '缴费截止' };
export type Dot = {
  id: string;
  item: Item;
  day: string;
  time?: string;
  when: number;
  label: string;
  phase: 'start' | 'end' | 'day';
};
export const unique = <T>(arr: readonly T[]) => Array.from(new Set(arr));
export function group<T>(a: readonly T[], key: (it: T) => string) {
  const map = new Map<string, T[]>();
  for (const item of a) {
    const k = key(item);
    if (!map.has(k)) map.set(k, []);
    map.get(k)!.push(item);
  }
  return map;
}
export const unitsOf = (dots: Dot[]) => group(dots, (d) => d.item.school);
export const shortDay = (date: string) => Number(date.slice(5, 7)) + '月' + Number(date.slice(8)) + '日';
export const weekday = (day: string) => formatStart(day).weekday;
export const monthTitle = (key: string) => key.slice(0, 4) + ' 年 ' + Number(key.slice(5, 7)) + ' 月';
export const daysOf = (m: string) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate();
export const shiftMonth = (m: string, n: number) =>
  new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7) - 1 + n, 1)).toISOString().slice(0, 7);
export const shiftDay = (iso: string, offset: number) =>
  new Date(Date.parse(iso) + offset * 86400000).toISOString().slice(0, 10);
export function weekOf(date: string) {
  const mondayOffset = (new Date(date).getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => shiftDay(date, i - mondayOffset));
}
export function compareWeek(dots: Dot[], date: string, follow: (id: string) => boolean) {
  const days = weekOf(date);
  const entries = dots.filter((d) => days.includes(d.day));
  const rows = [...unitsOf(entries)]
    .map(([slug, list]) => ({ slug, count: list.length, days: group(list, (d) => d.day) }))
    .sort(
      (a, b) => Number(follow(b.slug)) - Number(follow(a.slug)) || b.days.size - a.days.size || b.count - a.count,
    );
  return { days, rows, entries, busy: rows.filter((r) => r.days.size > 1).length };
}

export const beijingDate = (now: number) => formatStart(new Date(now).toISOString()).date;
export function validDate(date: string, months: string[]) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    months.includes(date.slice(0, 7)) &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date
  );
}
/** 以入学年份为准，保留完整的前一年 6 月到当年 7 月。若通知早发或延后，按实际扩展。 */
export function seasonMonths(year: number, entries: Dot[]) {
  const sorted = entries.map((d) => d.day.slice(0, 7)).sort();
  const first = [year - 1 + '-06', sorted[0]].filter(Boolean).sort()[0];
  const last = [year + '-07', sorted.at(-1) ?? ''].sort()[1];
  const months: string[] = [];
  for (let key = first; key <= last; key = shiftMonth(key, 1)) months.push(key);
  return months;
}
// review 还包含资格审核、名单公示与确认，保留原文语义，不能都写成面试结束。
function reviewText(label: string, phase: Dot['phase']) {
  const options: [RegExp, string, string, string][] = [
    [/考试报名/, '考试报名开始', '考试报名截止', '当日考试报名'],
    [/公示/, '公示开始', '公示结束', '当日公示'],
    [/确认/, '确认开始', '确认截止', '当日确认'],
    [/(名单|结果).*(公布|发布)/, '公布开始', '公布时限', '当日公布'],
    [/审核|审查/, '审核开始', '审核结束', '当日审核'],
  ];
  const [, start, end, day] = options.find(([test]) => test.test(label)) ?? [
    null,
    '考核开始',
    '考核结束',
    '当日考核',
  ];
  return phase === 'start' ? start : phase === 'end' ? end : day;
}
export function multipleCategories(dots: Dot[]) {
  return [...unitsOf(dots)]
    .filter(([, entries]) => unique(entries.map((d) => d.item.kind)).length > 1)
    .sort((a, b) => b[1].length - a[1].length);
}

/** 月历采用固定节点，不依赖首页“下一个提醒”的动态日期。 */
export function toDots(item: Item): Dot[] {
  const end = formatEnd(item.end);
  const last: Dot = {
    id: item.id + '-end',
    item,
    day: end.date,
    time: end.time,
    when: endInstant(item.end),
    label: labels[item.kind],
    phase: 'end',
  };
  if (item.kind !== 'review') return [last];
  last.label = reviewText(item.label, 'end');
  if (!item.start) return [last];
  const start = formatStart(item.start);
  const first: Dot = {
    id: item.id + '-start',
    item,
    day: start.date,
    time: start.time,
    when: startInstant(item.start),
    label: reviewText(item.label, 'start'),
    phase: 'start',
  };
  if (item.startOnly) return [first];
  if (start.date === end.date) {
    const time =
      start.time && end.time && start.time !== end.time ? start.time + '–' + end.time : (start.time ?? end.time);
    const label =
      !start.time && end.time ? last.label : start.time && !end.time ? first.label : reviewText(item.label, 'day');
    return [
      { ...first, id: item.id + '-day', phase: 'day', time, label, when: !start.time ? last.when : first.when },
    ];
  }
  return [first, last];
}
/** 按展示的节点判断。没有时刻的日期整天有效，单日考核区间以结束时刻为准。 */
export function nodePassed(dot: Dot, now: number) {
  if (!dot.time) return endInstant(dot.day) <= now;
  if (dot.phase === 'day' && formatEnd(dot.item.end).time) return endInstant(dot.item.end) <= now;
  return dot.when <= now;
}
export function orderDots(a: Dot, b: Dot) {
  return (
    a.day.localeCompare(b.day) ||
    Number(!a.time) - Number(!b.time) ||
    (a.time && b.time ? a.when - b.when : 0) ||
    Number(!!a.item.tentative) - Number(!!b.item.tentative) ||
    Number(a.item.repost) - Number(b.item.repost) ||
    kinds.indexOf(a.item.kind) - kinds.indexOf(b.item.kind) ||
    a.item.school.localeCompare(b.item.school) ||
    a.id.localeCompare(b.id)
  );
}
export function groupedDay(dots: Dot[], follow: (id: string) => boolean) {
  return [...unitsOf(dots)].sort(([a], [b]) => Number(follow(b)) - Number(follow(a)));
}
export function bestDate(dots: Dot[], preferred: string) {
  if (!dots.length) return preferred;
  return dots.find((d) => d.day >= preferred)?.day ?? dots.at(-1)!.day;
}
/** 切换事项类型时留在当前月份或当前周。没有匹配节点也保留所选日期。 */
export function withinPeriod(dots: Dot[], date: string, week: boolean) {
  const days = week ? weekOf(date) : undefined;
  const matches = dots.filter((d) => (days ? days.includes(d.day) : d.day.startsWith(date.slice(0, 7))));
  return bestDate(matches, date);
}
export function peakOf(dots: Dot[]) {
  return [...group(dots, (d) => d.day)].sort(([a, x], [b, y]) => y.length - x.length || a.localeCompare(b))[0];
}

/** 院校名称命中则保留其全部事项，院系、批次命中只保留对应记录。 */
export function calendarScope(
  data: Pick<CalendarData, 'schools' | 'items'>,
  f: DeadlineFilters,
  tags: SchoolTagFilters,
  follow: (slug: string) => boolean,
  unit = '',
) {
  const words = schoolQuery(f.q).trim().toLowerCase().split(/\s+/).filter(Boolean);
  const included = new Map<string, string[]>();
  for (const u of data.schools) {
    if ((unit && u.slug !== unit) || (f.followed && !follow(u.slug)) || !matchesSchool(u, f, tags)) continue;
    const name = [u.name, u.city, u.region].join(' ').toLowerCase();
    included.set(
      u.slug,
      words.filter((w) => !name.includes(w)),
    );
  }
  const hits = new Set<string>();
  const items = data.items.filter((i) => {
    const missing = included.get(i.school);
    if (!missing || (f.audience !== 'all' && i.audience !== f.audience)) return false;
    if (f.route !== 'all' && i.routes.length && !i.routes.includes(f.route as Route)) return false;
    if (missing.length) {
      const text = [i.label, ...i.departments].join(' ').toLowerCase();
      if (!missing.every((word) => text.includes(word))) return false;
    }
    hits.add(i.school);
    return true;
  });
  const schools = data.schools.filter((u) => included.get(u.slug)?.length === 0 || hits.has(u.slug));
  return { schools, items };
}
export const stateLabels = {
  open: '有批次在报',
  next: '后续有批次',
  closed: '已知批次已过',
  check: '时间待核',
  missing: '暂无报名日期',
};
export type State = keyof typeof stateLabels;
export const states = Object.keys(stateLabels) as State[];
export type RecordRow = { unit: Unit; state: State; example?: Item; total: number; count: number };
const sourceFlag = (item: Item) => item.tentative || item.repost;
/** 对批次日期作判断，逐所互斥归类。未知的开始日不能支撑“在报”。 */
export function statusOf(unit: Unit, registrations: Item[], now: number): RecordRow {
  const sorted = registrations.slice().sort((a, b) => endInstant(a.end) - endInstant(b.end));
  const left = sorted.filter((i) => endInstant(i.end) > now);
  const reliable = left.filter((i) => !sourceFlag(i) && !!i.start);
  const active = reliable.filter((i) => startInstant(i.start!) <= now);
  const later = reliable
    .filter((i) => startInstant(i.start!) > now)
    .sort((a, b) => startInstant(a.start!) - startInstant(b.start!));
  const row = (state: State, list: Item[]): RecordRow => ({
    unit,
    state,
    example: list[0],
    total: sorted.length,
    count: list.length,
  });
  if (active.length) return row('open', active);
  if (later.length) return row('next', later);
  if (left.length) return row('check', left);
  const past = sorted.filter((i) => !sourceFlag(i)).reverse();
  if (past.length) return row('closed', past);
  return sorted.length ? row('check', sorted) : row('missing', []);
}
export function progress(scope: Unit[], items: Item[], now: number) {
  const registrations = group(
    items.filter((i) => i.kind === 'registration'),
    (i) => i.school,
  );
  return scope
    .filter((u) => !u.institute)
    .map((u) => statusOf(u, registrations.get(u.slug) ?? [], now))
    .sort(
      (a, b) =>
        states.indexOf(a.state) - states.indexOf(b.state) ||
        dateOrder(a) - dateOrder(b) ||
        a.unit.name.localeCompare(b.unit.name, 'zh-CN'),
    );
}
function dateOrder(r: RecordRow) {
  // 暂无日期时，把能直接核对招生通知的院校放在前面。
  if (!r.example) return sourceURL(r.unit.notice) ? -1 : 0;
  return r.state === 'next'
    ? startInstant(r.example.start!)
    : endInstant(r.example.end) * (r.state === 'closed' ? -1 : 1);
}
export function sourceURL(value?: string) {
  if (!value) return;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : undefined;
  } catch {
    return;
  }
}
