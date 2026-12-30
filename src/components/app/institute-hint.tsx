import { RiArrowRightSLine } from '@remixicon/react';
import { useState } from 'react';
import { Button } from '@/components/base/buttons/button';
import type { InstituteEntry } from '@/data/institute-partners';
import { daysLeft, formatEnd, schoolPath } from '@/lib/deadline';
import { batchOffers, compareBatches, stateOfBatch } from '@/lib/institute';
import { withBase } from '@/lib/url';
import { SchoolLogo } from './school-logo';
import { quietButton } from './styles';

const PREVIEW = 2;

interface Props {
  /** 逗号分隔的学科代码 */
  subjects: string;
  entries: InstituteEntry[];
  now: number;
}

/** 专业搜索结果上方：招收该学科且正在报名的联培机构 */
export function InstituteHint({ subjects, entries, now }: Props) {
  const [expanded, setExpanded] = useState(false);
  const open = entries
    .flatMap(({ school, batches }) => {
      const [next] = batches
        .filter((batch) => stateOfBatch(batch, now) === 'open' && batchOffers(batch, school.disciplines, subjects))
        .sort((a, b) => compareBatches(a, b, now));
      return next ? [{ school, next }] : [];
    })
    .sort((a, b) => compareBatches(a.next, b.next, now));
  if (!open.length) return null;
  return (
    <section aria-label="相关培养单位" className="flex flex-col gap-1 rounded-2xl bg-background-secondary-default p-2">
      <header className="flex min-h-7 items-center justify-between gap-3 px-2">
        <h2 className="text-body-2-medium text-text-secondary">正在报名的相关培养单位 {open.length}</h2>
        {open.length > PREVIEW && (
          <Button variant="ghost" size="xs" className={quietButton} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>{expanded ? '收起' : '全部显示'}</Button>
        )}
      </header>
      <ul>
        {(expanded ? open : open.slice(0, PREVIEW)).map(({ school, next }) => {
          const { date, time } = formatEnd(next.end!);
          const days = daysLeft(next.end!, now);
          return (
            <li key={school.slug}>
              <a href={withBase(schoolPath(school))} className="flex items-center gap-3 rounded-xl px-2 py-1.5 outline-none transition-colors duration-150 hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring">
                <SchoolLogo slug={school.slug} noLogo={school.noLogo} className="size-7" />
                <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-3">
                  <span className="block shrink-0 text-body-medium text-text-primary">{school.name}</span>
                  <span className="block min-w-0 text-body-2-regular text-text-secondary">{next.via ? `报考 ${next.via}` : `${next.label}，入选后仍需高校录取`}</span>
                </span>
                <span className="shrink-0 text-end text-body-2-regular text-text-secondary tabular-nums">{date.slice(5)}{time && ` ${time}`} 截止 · {days ? `剩 ${days} 天` : '今天'}</span>
                <RiArrowRightSLine aria-hidden className="size-4 shrink-0 text-foreground-icon-tertiary" />
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
