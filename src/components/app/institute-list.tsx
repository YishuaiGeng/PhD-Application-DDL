import { RiArrowRightSLine, RiRefreshLine } from '@remixicon/react';
import { Chip } from '@/components/base/badges/chip';
import { Button } from '@/components/base/buttons/button';
import { SearchField } from '@/components/base/search-field/search-field';
import type { InstituteEntry } from '@/data/institute-partners';
import { useNow } from '@/hooks/use-now';
import { useUrlFilters } from '@/hooks/use-url-filters';
import { countSelectedFilters, formatRange, formatStart, schoolPath, shortRegion } from '@/lib/deadline';
import { compareBatches, stateOfBatch, stateOfInstitute } from '@/lib/institute';
import { useResultList } from '@/hooks/use-result-list';
import { withBase } from '@/lib/url';
import { schoolQuery } from '@/lib/school-query';
import { cx } from '@/utils/cx';
import { Countdown } from './deadline-row';
import { Providers } from './providers';
import { FilterBar, FilterRow } from './school-filters';
import { SchoolLogo } from './school-logo';
import { outlinedField, panel, quietButton, resultTarget } from './styles';

const PANEL_DEFAULTS = { type: 'all', field: 'all', region: 'all', route: 'all' };
const DEFAULTS = { ...PANEL_DEFAULTS, q: '' };
const GROUPS = [['open', '可报名'], ['upcoming', '尚未开始'], ['undated', '时间未定'], ['closed', '已截止'], ['reference', '往年参考'], ['directory', '当年招生待核实']] as const;

/** 按出现次数从多到少排列的选项 */
function optionsOf(values: string[]) {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN')).map(([value]) => value);
}

export function InstituteList({ entries, units, initialNow }: { entries: InstituteEntry[]; units: string[]; initialNow: number }) {
  const { listRef, showResults } = useResultList();
  const now = useNow(initialNow, 60_000);
  const { filters, set, reset } = useUrlFilters(DEFAULTS);
  const picked = (value: string, own: string[]) => value === 'all' || value.split(',').some((option) => own.includes(option));
  const words = schoolQuery(filters.q).split(' ').filter(Boolean);
  const matches = (value: string) => words.every((word) => value.toLowerCase().replace('国家实验室', '实验室').includes(word.replace('国家实验室', '实验室')));
  const unitCount = words.length && units.filter(matches).length;
  const rows = entries
    .filter(({ school, route, summary, partnersText, fields, batches }) => picked(filters.route, [route]) &&
      matches([school.name, school.city, school.region, summary, partnersText, ...fields, ...batches.map((b) => b.via)].join(' ')))
    .filter(({ school, typeLabel, fields }) => picked(filters.type, [typeLabel]) && picked(filters.field, fields) && picked(filters.region, [school.region]))
    .map((entry) => {
      const batches = [...entry.batches].sort((a, b) => compareBatches(a, b, now));
      const state = entry.reference ? 'reference' : !entry.school.institute && !entry.path && !batches.length ? 'directory' : stateOfInstitute(batches, entry.partners, now);
      return { ...entry, next: batches[0], state, more: state === 'open' ? batches.filter((batch) => stateOfBatch(batch, now) === 'open').length - 1 : 0 };
    })
    .sort((a, b) => (a.next && b.next ? compareBatches(a.next, b.next, now) : Number(!a.next) - Number(!b.next)));
  const changed = Object.entries(filters).some(([key, value]) => value !== DEFAULTS[key as keyof typeof DEFAULTS]);
  return (
    <Providers>
      <section aria-label="筛选">
        <FilterBar
          count={countSelectedFilters(filters, PANEL_DEFAULTS)} onClear={() => set(PANEL_DEFAULTS)}
          search={
            <SearchField aria-label="搜索培养单位、领域或合作高校" placeholder="单位、领域或高校" shape="rounded"
              value={filters.q} onSubmit={showResults} onChange={(q) => set({ q })} className={cx(outlinedField, 'min-w-0 flex-1')} />
          }
          suggestion={unitCount > 0 && <a href={withBase(`/institutes/units/?q=${encodeURIComponent(filters.q)}`)} className="w-fit text-body-2-medium text-link">院系检索中有 {unitCount} 条相关记录</a>}
        >
          {new Set(entries.map(({ typeLabel }) => typeLabel)).size > 1 && <FilterRow label="类型" multiple options={optionsOf(entries.map(({ typeLabel }) => typeLabel))} value={filters.type} onChange={(type) => set({ type })} />}
          <FilterRow label="报考渠道" multiple options={optionsOf(entries.map(({ route }) => route))} value={filters.route} onChange={(route) => set({ route })} />
          <FilterRow label="领域" multiple options={optionsOf(entries.flatMap(({ fields }) => fields))} value={filters.field} onChange={(field) => set({ field })} />
          <FilterRow label="地区" multiple options={optionsOf(entries.map(({ school }) => school.region))} format={shortRegion} value={filters.region} onChange={(region) => set({ region })} />
        </FilterBar>
      </section>
      <section aria-label="培养单位列表" ref={listRef} tabIndex={-1} className={cx(panel, resultTarget)}>
        <header className="flex min-h-14 items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <p role="status" className="text-body-medium text-text-primary tabular-nums">{rows.length} 个培养单位</p>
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
                {group.map(({ school, path, typeLabel, route, summary, next, more, partners }) => (
                  <li key={path ?? school.slug} className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-4 py-4 transition-colors duration-150 hover:bg-background-primary-hover sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_9.5rem_1.25rem] lg:gap-x-6">
                    <div className="flex min-w-0 items-center gap-3 max-lg:col-span-2">
                      <SchoolLogo slug={school.slug} noLogo={school.noLogo} className="size-10" />
                      <div className="min-w-0">
                        <h3 className="flex flex-wrap items-center gap-2">
                          <a href={withBase(path ?? schoolPath(school))} className="text-headline-semibold text-text-primary outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-border-focus-ring">{school.name}</a>
                          <Chip variant="caption" color="soft" className="py-0.5">{typeLabel}</Chip>
                          <Chip variant="caption" color="blue" className="py-0.5">{route}</Chip>
                        </h3>
                        <p className="text-body-2-regular text-text-secondary">{school.city || school.region} · {summary}</p>
                      </div>
                    </div>
                    <div className={cx('min-w-0', !next && 'max-lg:col-span-2')}>
                      {next ? (
                        <>
                          <p className="text-body-medium text-text-primary">{next.via && `${next.via} · `}{next.label}</p>
                          <p className="text-body-2-regular text-text-secondary tabular-nums">
                            {formatRange(next) ?? '日期见通知'}{next.tentative && '（暂定）'}{next.end && state === 'undated' && '（已截止）'}{more > 0 && ` · 另有 ${more} 个批次可报名`}{state === 'undated' && partners.missing > 0 && ` · 另有 ${partners.missing} 所高校的时间尚未收录`}
                          </p>
                        </>
                      ) : <p className="text-body-regular text-text-secondary">{
                        state === 'reference' ? '有博士培养记录，2027 级招生待核实' :
                        school.evidence === 'conditional' ? '须通过核查后方可招生，进展待核实' :
                        school.evidence === 'approved' ? '有博士授权记录，2027 级招生待核实' :
                        '2027 级报名日期尚未收录'
                      }</p>}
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
        {!rows.length && <p className="border-t border-separator-border px-5 py-14 text-center text-body-regular text-text-secondary">没有符合条件的培养单位，可以放宽筛选条件。</p>}
      </section>
    </Providers>
  );
}
