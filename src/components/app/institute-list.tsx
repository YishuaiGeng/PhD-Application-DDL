import { RiArrowRightSLine, RiRefreshLine } from '@remixicon/react';
import { Chip } from '@/components/base/badges/chip';
import { Button } from '@/components/base/buttons/button';
import type { InstituteEntry } from '@/data/institute-partners';
import { useNow } from '@/hooks/use-now';
import { useUrlFilters } from '@/hooks/use-url-filters';
import { formatRange, formatStart, schoolPath, shortRegion } from '@/lib/deadline';
import { compareBatches, stateOfBatch, stateOfInstitute } from '@/lib/institute';
import { withBase } from '@/lib/url';
import { cx } from '@/utils/cx';
import { Countdown } from './deadline-row';
import { Providers } from './providers';
import { FilterRow } from './school-filters';
import { SchoolLogo } from './school-logo';
import { panel, quietButton } from './styles';

const DEFAULTS = { type: 'all', field: 'all', region: 'all' };
const GROUPS = [['open', '可报名'], ['upcoming', '尚未开始'], ['undated', '时间未定'], ['closed', '已截止']] as const;

/** 按出现次数从多到少排列的选项 */
function optionsOf(values: string[]) {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN')).map(([value]) => value);
}

export function InstituteList({ entries, initialNow }: { entries: InstituteEntry[]; initialNow: number }) {
  const now = useNow(initialNow, 60_000);
  const { filters, set, reset } = useUrlFilters(DEFAULTS);
  const picked = (value: string, own: string[]) => value === 'all' || value.split(',').some((option) => own.includes(option));
  const rows = entries
    .filter(({ school, typeLabel, fields }) => picked(filters.type, [typeLabel]) && picked(filters.field, fields) && picked(filters.region, [school.region]))
    .map((entry) => {
      const batches = [...entry.batches].sort((a, b) => compareBatches(a, b, now));
      const state = stateOfInstitute(batches, entry.partners, now);
      return { ...entry, next: batches[0], state, more: state === 'open' ? batches.filter((batch) => stateOfBatch(batch, now) === 'open').length - 1 : 0 };
    })
    .sort((a, b) => (a.next && b.next ? compareBatches(a.next, b.next, now) : Number(!a.next) - Number(!b.next)));
  const changed = Object.values(filters).some((value) => value !== 'all');
  return (
    <Providers>
      <section aria-label="筛选" className="flex flex-col gap-2.5">
        <FilterRow label="类型" options={optionsOf(entries.map(({ typeLabel }) => typeLabel))} value={filters.type} onChange={(type) => set({ type })} />
        <FilterRow label="领域" multiple options={optionsOf(entries.flatMap(({ fields }) => fields))} value={filters.field} onChange={(field) => set({ field })} />
        <FilterRow label="地区" multiple options={optionsOf(entries.map(({ school }) => school.region))} format={shortRegion} value={filters.region} onChange={(region) => set({ region })} />
      </section>
      <section aria-label="机构列表" className={panel}>
        <header className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <p role="status" className="text-body-medium text-text-primary tabular-nums">{rows.length} 家机构</p>
          {changed && <Button variant="ghost" size="small" leadingIcon={RiRefreshLine} className={quietButton} onClick={reset}>重置</Button>}
        </header>
        {GROUPS.map(([state, label]) => {
          const group = rows.filter((row) => row.state === state);
          return group.length > 0 && (
            <section key={state} aria-label={label}>
              <h2 className="border-y border-separator-border bg-background-secondary-default px-4 py-2 text-body-2-semibold text-text-primary sm:px-6">
                {label}<span className="ms-2 font-normal text-text-secondary tabular-nums">{group.length}</span>
              </h2>
              <ul className="divide-y divide-separator-border">
                {group.map(({ school, typeLabel, summary, next, more, partners }) => (
                  <li key={school.slug} className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-4 py-4 transition-colors duration-150 hover:bg-background-primary-hover sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_9.5rem_1.25rem] lg:gap-x-6">
                    <div className="flex min-w-0 items-center gap-3 max-lg:col-span-2">
                      <SchoolLogo slug={school.slug} noLogo={school.noLogo} className="size-10" />
                      <div className="min-w-0">
                        <h3 className="flex flex-wrap items-center gap-2">
                          <a href={withBase(schoolPath(school))} className="text-headline-semibold text-text-primary outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-border-focus-ring">{school.name}</a>
                          <Chip variant="caption" color="soft" className="py-0.5">{typeLabel}</Chip>
                        </h3>
                        <p className="text-body-2-regular text-text-secondary">{school.city} · {summary}</p>
                      </div>
                    </div>
                    <div className={cx('min-w-0', state === 'undated' && 'max-lg:col-span-2')}>
                      {next ? (
                        <>
                          <p className="text-body-medium text-text-primary">{next.via && `${next.via} · `}{next.label}</p>
                          <p className="text-body-2-regular text-text-secondary tabular-nums">
                            {formatRange(next) ?? '日期见通知'}{next.tentative && '（暂定）'}{next.end && state === 'undated' && '（已截止）'}{more > 0 && ` · 另有 ${more} 个批次可报名`}{state === 'undated' && partners.missing > 0 && ` · 另有 ${partners.missing} 所高校的时间尚未收录`}
                          </p>
                        </>
                      ) : <p className="text-body-regular text-text-secondary">2027 级报名日期尚未收录</p>}
                    </div>
                    <div className="justify-self-end lg:justify-self-start">
                      {next?.end && state === 'open' && <Countdown item={{ kind: 'registration', start: next.start, end: next.end }} initialNow={now} />}
                      {next?.start && state === 'upcoming' && <Chip variant="caption" color="cyan" className="py-0.5">{formatStart(next.start).date.slice(5)} 开始</Chip>}
                    </div>
                    <RiArrowRightSLine aria-hidden className="size-5 text-foreground-icon-tertiary max-lg:hidden" />
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
        {!rows.length && <p className="border-t border-separator-border px-5 py-14 text-center text-body-regular text-text-secondary">没有符合条件的机构，可以放宽筛选条件。</p>}
      </section>
    </Providers>
  );
}
