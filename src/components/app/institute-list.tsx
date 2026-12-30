import { RiArrowRightSLine } from '@remixicon/react';
import { Chip } from '@/components/base/badges/chip';
import { useNow } from '@/hooks/use-now';
import { compareDeadlines, formatRange, KIND_LABEL, schoolPath, type DeadlineItem, type DeadlineSchool } from '@/lib/deadline';
import { withBase } from '@/lib/url';
import { cx } from '@/utils/cx';
import { Countdown } from './deadline-row';
import { Providers } from './providers';
import { SchoolLogo } from './school-logo';
import { panel } from './styles';

export interface InstituteEntry {
  school: DeadlineSchool;
  typeLabel: string;
  summary: string;
  items: DeadlineItem[];
}

export function InstituteList({ entries, initialNow }: { entries: InstituteEntry[]; initialNow: number }) {
  const now = useNow(initialNow, 60_000);
  const rows = entries
    .map((entry) => ({ ...entry, next: [...entry.items].sort((a, b) => compareDeadlines(a, b, now))[0] }))
    .sort((a, b) => (a.next && b.next ? compareDeadlines(a.next, b.next, now) : Number(!a.next) - Number(!b.next)));
  return (
    <Providers>
      <ul className={cx(panel, 'divide-y divide-separator-border')}>
        {rows.map(({ school, typeLabel, summary, next }) => (
          <li key={school.slug} className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-4 px-4 py-5 transition-colors duration-150 hover:bg-background-primary-hover sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] lg:gap-x-6">
            <div className="flex min-w-0 items-center gap-3 max-lg:col-span-2">
              <SchoolLogo institute slug={school.slug} className="size-11" />
              <div className="min-w-0">
                <h2 className="flex flex-wrap items-center gap-2">
                  <a href={withBase(schoolPath(school))} className="text-headline-semibold text-text-primary outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-border-focus-ring">{school.name}</a>
                  <Chip variant="caption" color="soft" className="py-0.5">{typeLabel}</Chip>
                </h2>
                <p className="text-body-2-regular text-text-secondary">{school.city} · {summary}</p>
              </div>
            </div>
            <div className="min-w-0 max-lg:col-start-1">
              {next ? (
                <>
                  <p className="flex flex-wrap items-center gap-1.5 text-body-medium text-text-primary">
                    {next.label}<Chip variant="caption" color="blue" className="py-0.5">{KIND_LABEL[next.kind]}</Chip>
                  </p>
                  <p className="text-body-2-regular text-text-secondary tabular-nums">{formatRange(next)}{next.tentative && '（暂定）'}</p>
                </>
              ) : <p className="text-body-regular text-text-secondary">2027 级选拔时间未公布</p>}
            </div>
            <div className="justify-self-end">{next && <Countdown item={next} initialNow={now} />}</div>
            <RiArrowRightSLine aria-hidden className="size-5 text-foreground-icon-tertiary max-lg:hidden" />
          </li>
        ))}
      </ul>
    </Providers>
  );
}
