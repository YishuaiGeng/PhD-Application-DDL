import { seasonMonths, toDots, type CalendarData, type Notices, type Item, type Unit } from './calendar.ts';
import { onlyReposts, routesOf } from './deadline.ts';
import { isSpecial, stateOf, type SchoolResult } from './major.ts';

/** 从专业查询已匹配到的具体批次取时间，不能把整所学校的各学院截止日期混入专业结果。 */
export function majorCalendar(
  results: SchoolResult[],
  state: string,
  now: number,
  year: number,
): CalendarData & { notices: Notices } {
  const entries = new Map<string, Item>();
  const notices: Notices = {};
  const schools: Unit[] = [];
  for (const { school, basis, colleges } of results) {
    const { slug, name, region, city, type, tags, noLogo, logoKind } = school;
    schools.push({ slug, name, region, city, type, tags, noLogo, logoKind, notice: school.notice?.url });
    for (const college of colleges) {
      for (const { window, scope } of college.windows) {
        if (!window.end || isSpecial(window) || (state !== 'all' && stateOf(window, now) !== state)) continue;
        const key = JSON.stringify([slug, window.label, window.start, window.end, !!window.tentative]);
        let entry = entries.get(key);
        if (!entry) {
          const id = slug + '-' + school.windows.indexOf(window);
          entry = {
            id,
            school: slug,
            kind: 'registration',
            label: window.label,
            audience: 'domestic',
            routes: routesOf(window.label),
            start: window.start,
            end: window.end,
            tentative: window.tentative,
            schoolWide: false,
            departments: [],
            repost: false,
            special: false,
            basis,
          };
          entries.set(key, entry);
          notices[id] = { notes: [], sources: [] };
        }
        if (scope === 'school') entry.schoolWide = true;
        if (college.name && !entry.departments.includes(college.name)) entry.departments.push(college.name);
        const { sources, notes } = notices[entry.id];
        if (!sources.some((s) => s.url === window.source.url)) sources.push(window.source);
        entry.repost = onlyReposts(sources);
        if (window.note && !notes.includes(window.note)) notes.push(window.note);
      }
    }
  }
  const items = [...entries.values()];
  return { items, schools, months: seasonMonths(year, items.flatMap(toDots)), notices, version: 'major' };
}
