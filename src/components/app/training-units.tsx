import { RiRefreshLine } from '@remixicon/react';
import { useState } from 'react';
import { Button } from '@/components/base/buttons/button';
import { Pagination } from '@/components/base/pagination/pagination';
import { SearchField } from '@/components/base/search-field/search-field';
import type { TrainingUnit } from '@/data/training-units';
import { useUrlFilters } from '@/hooks/use-url-filters';
import { countSelectedFilters, formatRange } from '@/lib/deadline';
import { compareBatches } from '@/lib/institute';
import { useNow } from '@/hooks/use-now';
import { useResultList } from '@/hooks/use-result-list';
import { withBase } from '@/lib/url';
import { schoolQuery } from '@/lib/school-query';
import { cx } from '@/utils/cx';
import { Providers } from './providers';
import { FilterBar, FilterRow } from './school-filters';
import { outlinedField, panel, quietButton, resultTarget } from './styles';

const PANEL_DEFAULTS = { system: 'all' };
const defaults = { ...PANEL_DEFAULTS, q: '' };
const size = 20;

export function TrainingUnits({ units, initialNow }: { units: TrainingUnit[]; initialNow: number }) {
  const now = useNow(initialNow, 60_000);
  const { filters, set, reset } = useUrlFilters(defaults);
  const [page, setPage] = useState(1);
  const { listRef, showResults } = useResultList();
  const words = schoolQuery(filters.q).split(' ').filter(Boolean);
  const results = units.filter(({ system, name, parent, majors }) => {
    if (filters.system !== 'all' && !filters.system.split(',').includes(system)) return false;
    const text = [name, system, parent, ...majors.flat()].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  });
  const pages = Math.max(1, Math.ceil(results.length / size));
  const current = Math.min(pages, page);
  return (
    <Providers>
      <section aria-label="培养单位筛选">
        <FilterBar
          count={countSelectedFilters(filters, PANEL_DEFAULTS)} onClear={() => { set(PANEL_DEFAULTS); setPage(1); }}
          search={
            <SearchField aria-label="搜索院系、学校或专业代码" placeholder="院系、学校或专业" shape="rounded"
              value={filters.q} onSubmit={showResults} onChange={(q) => { set({ q }); setPage(1); }} className={cx(outlinedField, 'min-w-0 flex-1')} />
          }
        >
          <FilterRow label="单位归属" multiple options={[...new Set(units.map((item) => item.system))]}
            value={filters.system} onChange={(system) => { set({ system }); setPage(1); }} />
        </FilterBar>
      </section>
      <section ref={listRef} tabIndex={-1} aria-label="培养单位列表" className={cx(panel, resultTarget)}>
        <header className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <p role="status" className="text-body-medium text-text-primary">{results.length} 条院系记录</p>
          {(filters.q || filters.system !== 'all') && <Button variant="ghost" size="small" leadingIcon={RiRefreshLine} className={quietButton} onClick={() => { reset(); setPage(1); }}>重置</Button>}
        </header>
        <ul className="divide-y divide-separator-border border-t border-separator-border">
          {results.slice((current - 1) * size, current * size).map(({ name, parent, path, source, majors, windows }) => {
            const [next] = windows.filter((w) => w.end).sort((a, b) => compareBatches(a, b, now));
            const matching = majors.filter(([id, subject]) => words.some((q) => (id + subject).toLowerCase().includes(q)));
            const sample = [...new Set([...matching, ...majors])].slice(0, 3);
            return (
              <li key={path} className="grid gap-x-6 gap-y-2 px-4 py-4 text-body-2-regular text-text-secondary sm:px-6 lg:grid-cols-3">
                <div className="flex flex-col gap-1">
                  <a href={withBase(path)} className="text-headline-semibold text-text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring">{name}</a>
                  <p>报考单位　{parent}</p>
                </div>
                <p>{sample.length ? sample.map(([code, label]) => `${label} ${code}`).join('、') + (majors.length > 3 ? ` 等 ${majors.length} 个专业` : '') : '具体专业请查阅院系通知'}</p>
                <div className="flex flex-col gap-1 lg:items-end lg:text-end">
                  {next ? <p>{next.label} · {formatRange(next)}{next.tentative && '（暂定）'}</p> : <p>单位报名时间待核实</p>}
                  <a href={source.url} className="text-link" target="_blank" rel="noopener noreferrer">{majors.length ? '招生目录原文' : '查看来源'}</a>
                </div>
              </li>
            );
          })}
        </ul>
        {!results.length && <p className="px-4 py-12 text-center text-body-regular text-text-secondary">没有符合条件的培养单位，试试减少关键词。</p>}
        {pages > 1 && <div className="flex justify-center border-t border-separator-border p-4">
          <Pagination page={current} totalPages={pages} aria-label="培养单位分页" onChange={(value) => { setPage(value); showResults(); }} />
        </div>}
      </section>
    </Providers>
  );
}
