/** 首屏只读现有倒计时数据。打开日历/全国进度时读取索引，点进具体月份才取通知原文及备注。 */
import { createHash } from 'node:crypto';
import type { APIRoute, GetStaticPaths } from 'astro';
import { admissionsOf } from '@/data/admissions';
import { deadlineSchools, deadlinesOf } from '@/data/deadlines';
import { instituteSchools } from '@/data/institutes';
import { schoolRankings } from '@/data/school-rankings';
import { SITE } from '@/data/site';
import { onlyReposts } from '@/lib/deadline';
import {
  toDots,
  seasonMonths,
  type CalendarData,
  type CalendarMonth,
  type Item,
  type Notices,
  type Unit,
} from '@/lib/calendar';
import { isSpecial } from '@/lib/major';

export const getStaticPaths = (() => {
  const schools: Unit[] = [...deadlineSchools, ...instituteSchools].map(({ disciplines, ...u }) => ({
    ...u,
    rankings: schoolRankings.get(u.slug),
    notice: !u.institute ? admissionsOf(u.slug)?.notice?.url : undefined,
  }));
  const byMonth = new Map<string, Notices>();
  const items: Item[] = [];
  for (const { slug } of schools) {
    for (const { notes, sources, ...record } of deadlinesOf(slug)) {
      const item = { ...record, special: isSpecial(record), repost: onlyReposts(sources) };
      items.push(item);
      for (const { day } of toDots(item)) {
        const month = day.slice(0, 7);
        if (!byMonth.has(month)) byMonth.set(month, {});
        byMonth.get(month)![item.id] = { notes, sources };
      }
    }
  }
  const months = seasonMonths(Number(SITE.year), items.flatMap(toDots));
  const version = createHash('sha256')
    .update(JSON.stringify([schools, items, months, [...byMonth]]))
    .digest('hex')
    .slice(0, 16);
  const index: CalendarData = { schools, items, months, version };
  return [
    { params: { part: 'index' }, props: { data: index } },
    ...months.map((month) => ({
      params: { part: month },
      props: { data: { version, notices: byMonth.get(month) ?? {} } satisfies CalendarMonth },
    })),
  ];
}) satisfies GetStaticPaths;
export const GET: APIRoute = ({ props }) => Response.json(props.data);
