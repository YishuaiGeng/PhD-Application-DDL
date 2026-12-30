import { RiArrowRightSLine } from '@remixicon/react';
import { compareDeadlines, daysLeft, formatEnd, offersSubject, schoolPath, windowState, type DeadlineItem, type DeadlineSchool } from '@/lib/deadline';
import { withBase } from '@/lib/url';
import { SchoolLogo } from './school-logo';

interface Props {
  /** 逗号分隔的学科代码 */
  subjects: string;
  items: DeadlineItem[];
  schools: ReadonlyMap<string, DeadlineSchool>;
  now: number;
}

/** 专业搜索结果上方：招收该学科且正在报名的联培机构 */
export function InstituteHint({ subjects, items, schools, now }: Props) {
  const open = items
    .filter((item) => {
      const school = schools.get(item.school)!;
      return school.institute && item.kind === 'registration' && windowState(item.start, item.end, now) === 'open' && offersSubject(school.disciplines, subjects);
    })
    .sort((a, b) => compareDeadlines(a, b, now));
  if (!open.length) return null;
  return (
    <ul aria-label="相关联培机构" className="flex flex-col gap-2">
      {open.map((item) => {
        const school = schools.get(item.school)!;
        const { date, time } = formatEnd(item.end);
        const days = daysLeft(item.end, now);
        return (
          <li key={item.id}>
            <a href={withBase(schoolPath(school))} className="flex items-center gap-3 rounded-2xl bg-background-secondary-default p-3 pe-4 outline-none transition-colors duration-150 hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring">
              <SchoolLogo institute slug={school.slug} />
              <span className="min-w-0 flex-1">
                <span className="block text-body-medium text-text-primary">{school.name} · {item.label}</span>
                <span className="block text-body-2-regular text-text-secondary tabular-nums">相关联培机构，{date} {time} 截止（{days ? `剩 ${days} 天` : '今天'}），入选后仍需高校录取</span>
              </span>
              <RiArrowRightSLine aria-hidden className="size-5 shrink-0 text-foreground-icon-tertiary" />
            </a>
          </li>
        );
      })}
    </ul>
  );
}
