import { RiArrowRightSLine, RiRefreshLine } from '@remixicon/react';
import { useMemo, useState } from 'react';
import { Chip } from '@/components/base/badges/chip';
import { Button } from '@/components/base/buttons/button';
import { Pagination } from '@/components/base/pagination/pagination';
import { SearchField } from '@/components/base/search-field/search-field';
import { Switch } from '@/components/base/switch/switch';
import { useNow } from '@/hooks/use-now';
import { useUrlFilters } from '@/hooks/use-url-filters';
import { countSelectedFilters } from '@/lib/deadline';
import { catalogMatch, openSchools, type CatalogEntry } from '@/lib/major-catalog';
import { useResultList } from '@/hooks/use-result-list';
import { withBase } from '@/lib/url';
import { cx } from '@/utils/cx';
import { FilterSelect } from './filters';
import { Providers } from './providers';
import { FilterBar, FilterRow } from './school-filters';
import { outlinedField, panel, quietButton, resultTarget } from './styles';

const PANEL_DEFAULTS = { group: 'all', degree: 'all' };
const DEFAULTS = { ...PANEL_DEFAULTS, q: '', open: '', sort: 'open' };
const SORTS = [['open', '报名中院校优先'], ['total', '相关院校最多'], ['code', '按目录顺序']] as const;
const PAGE_SIZE = 18;

export function MajorCatalog({ data, groups, initialNow }: { data: string; groups: string[]; initialNow: number }) {
  const entries = useMemo(() => JSON.parse(data) as CatalogEntry[], [data]);
  const now = useNow(initialNow, 60_000);
  const counted = useMemo(() => entries.map((entry) => ({ entry, open: openSchools(entry.periods, now) })), [entries, now]);
  const { filters, set, reset } = useUrlFilters(DEFAULTS);
  const [page, setPage] = useState(1);
  const { listRef, showResults } = useResultList();
  const update = (patch: Partial<typeof DEFAULTS>) => { set(patch); setPage(1); };
  const rows = counted.flatMap(({ entry, open }) => {
    if (filters.open && !open) return [];
    if (filters.group !== 'all' && !filters.group.split(',').includes(entry.group)) return [];
    if (filters.degree !== 'all' && !filters.degree.split(',').includes(entry.degree)) return [];
    const score = catalogMatch(entry, filters.q);
    return score < 0 ? [] : [{ entry, open, score }];
  }).sort((a, b) => a.score - b.score || (filters.sort === 'code' ? 0
    : (filters.sort === 'open' ? b.open - a.open : 0) || b.entry.total - a.entry.total));
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(pages, page);
  const changed = (Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]).some((key) => filters[key] !== DEFAULTS[key]);
  return (
    <Providers>
      <section aria-label="专业筛选">
        <FilterBar
          count={countSelectedFilters(filters, PANEL_DEFAULTS)} onClear={() => update(PANEL_DEFAULTS)}
          search={
            <SearchField
              aria-label="搜索专业"
              placeholder="搜专业、方向或代码，如 0812"
              shape="rounded"
              value={filters.q} onSubmit={showResults}
              onChange={(q) => update({ q })}
              className={cx(outlinedField, 'sm:w-auto sm:flex-1')}
            />
          }
          actions={<Switch size="sm" isSelected={Boolean(filters.open)} onChange={(on) => update({ open: on ? '1' : '' })} className="h-9">只看有开放批次的专业</Switch>}
        >
          <FilterRow label="学科门类" multiple options={groups} value={filters.group} onChange={(group) => update({ group })} />
          <FilterRow label="类别" multiple options={['学术学位', '专业学位', '自设方向']} value={filters.degree} onChange={(degree) => update({ degree })} />
        </FilterBar>
      </section>
      <section ref={listRef} tabIndex={-1} aria-label="专业列表" className={cx(panel, resultTarget)}>
        <header className="flex flex-wrap items-center gap-2 px-4 py-3 sm:px-6">
          <p role="status" className="me-auto text-body-medium text-text-primary tabular-nums">{rows.length} 个专业</p>
          {changed && <Button variant="ghost" size="small" leadingIcon={RiRefreshLine} className={quietButton} onClick={() => { reset(); setPage(1); }}>重置</Button>}
          <FilterSelect hideLabel label="专业排序" options={SORTS} value={filters.sort} onChange={(sort) => update({ sort })} />
        </header>
        <p className="border-y border-separator-border bg-background-secondary-default px-4 py-2 text-body-2-regular text-text-secondary sm:px-6">
          相关院校含往年目录及学位授权记录。“报名中”按相关学院或学校的普通批次统计，具体专业是否招生请核对当年目录。
        </p>
        <ul className="divide-y divide-separator-border">
          {rows.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map(({ entry, open }) => {
            const href = withBase(`/majors/${entry.id}/`);
            return (
              <li key={entry.id} className="grid items-center gap-x-6 gap-y-2 px-4 py-4 hover:bg-background-primary-hover sm:px-6 lg:grid-cols-[1fr_2fr_auto]">
                <div className="flex flex-col gap-1">
                  <h2 className="text-headline-semibold text-text-primary">
                    <a href={href} className="rounded-md outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring">{entry.name}</a>
                  </h2>
                  <p className="text-body-2-regular text-text-secondary tabular-nums">
                    {/^\d{4}$/.test(entry.id) && <><bdi dir="ltr">{entry.id}</bdi> · </>}{entry.group} · {entry.degree}
                  </p>
                </div>
                <div className="flex flex-col gap-2">
                  <p className="text-body-regular text-text-secondary">{entry.intro}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {entry.topics.map((topic) => <Chip key={topic} variant="caption" color="soft">{topic}</Chip>)}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 tabular-nums lg:min-w-32 lg:flex-col lg:items-end">
                  {open > 0
                    ? <a className="rounded-md text-body-medium text-link outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring" href={`${href}?state=open#schools`}>{open} 所报名中</a>
                    : <span className="text-body-2-regular text-text-tertiary">暂无开放批次</span>}
                  <a href={href} className="flex items-center gap-1 rounded-md text-body-2-medium text-text-secondary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring">
                    {entry.total} 所相关院校<RiArrowRightSLine className="size-4 rtl:rotate-180" aria-hidden />
                  </a>
                </div>
              </li>
            );
          })}
        </ul>
        {!rows.length && <p className="px-5 py-12 text-center text-body-regular text-text-secondary">没有匹配的专业，试试换个关键词或减少筛选条件。</p>}
        {pages > 1 && (
          <div className="flex justify-center border-t border-separator-border p-4">
            <Pagination page={current} totalPages={pages} aria-label="专业分页" onChange={(next) => { setPage(next); showResults(); }} />
          </div>
        )}
      </section>
    </Providers>
  );
}
