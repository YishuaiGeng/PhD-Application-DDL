import { RiCalendarScheduleLine, RiFilter3Line, RiRefreshLine } from '@remixicon/react';
import { useMemo, useRef, useState } from 'react';
import { Button, ButtonLink } from '@/components/base/buttons/button';
import { Pagination } from '@/components/base/pagination/pagination';
import { SearchField } from '@/components/base/search-field/search-field';
import { SegmentedControl, SegmentedControlItem } from '@/components/base/segmented-control/segmented-control';
import { Switch } from '@/components/base/switch/switch';
import type { SubjectOption } from '@/data/deadlines';
import type { InstituteEntry } from '@/data/institute-partners';
import { SITE } from '@/data/site';
import { useFollows } from '@/hooks/use-follows';
import { useNow } from '@/hooks/use-now';
import { useSchoolFilters } from '@/hooks/use-school-filters';
import {
  bucketOf, compareDeadlines, daysLeft, DEFAULT_FILTERS, dueOf, matchesDeadline, ROUTES,
  type DeadlineItem, type DeadlineSchool, type SchoolTagGroup,
} from '@/lib/deadline';
import { buildIcs, downloadIcs } from '@/lib/ics';
import { relatedSubjects } from '@/lib/major';
import { withBase } from '@/lib/url';
import { cx } from '@/utils/cx';
import { DeadlineDetails } from './deadline-details';
import { DeadlineRow } from './deadline-row';
import { FilterSelect, SubjectPicker } from './filters';
import { InstituteHint } from './institute-hint';
import { MajorResults } from './major-results';
import { Providers } from './providers';
import { SchoolFilterRows } from './school-filters';
import { outlinedField, panel, quietButton } from './styles';

const PAGE_SIZE = 40;
const KINDS = [['registration', '报名'], ['materials', '材料'], ['review', '考核'], ['payment', '缴费'], ['all', '全部']] as const;
const WINDOWS = [['0', '今天'], ['3', '3 天内'], ['7', '7 天内'], ['30', '30 天内']] as const;
const STATUSES = [['active', '未截止'], ['open', '进行中'], ['upcoming', '尚未开始'], ['closed', '近 14 天已截止']] as const;
const AUDIENCES = [['domestic', '国内考生'], ['international', '国际 / 港澳台'], ['all', '全部']] as const;
const RANKS = [['all', '不限'], ['50', '前 50'], ['100', '前 100'], ['200', '前 200']] as const;
const ROUTE_OPTIONS = [['all', '不限'], ...ROUTES.map((route) => [route, route] as const)] as const;

interface Props {
  /** JSON 字符串，体积比 Astro 逐字段序列化小得多 */
  data: string;
  regions: readonly string[];
  moreTags: readonly SchoolTagGroup[];
  subjects: SubjectOption[];
  institutes: InstituteEntry[];
  initialNow: number;
}

export function DeadlineBoard({ data, regions, moreTags, subjects, institutes, initialNow }: Props) {
  const { items, schools } = useMemo(() => {
    const parsed = JSON.parse(data) as { items: DeadlineItem[]; schools: DeadlineSchool[] };
    return { items: parsed.items, schools: new Map(parsed.schools.map((school) => [school.slug, school])) };
  }, [data]);
  const now = useNow(initialNow, 60_000);
  const { filters, tagFilters, set, reset } = useSchoolFilters(DEFAULT_FILTERS, moreTags);
  const { count: followCount, isFollowed } = useFollows();
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const [opened, setOpened] = useState<DeadlineItem>();
  const listRef = useRef<HTMLElement>(null);

  const chosen = useMemo(() => {
    const ids = new Set(filters.subjects.split(','));
    return subjects.filter(({ id }) => ids.has(id)).map(({ id, name }) => ({ id, name }));
  }, [subjects, filters.subjects]);

  // 四个时间范围的数量随其他筛选条件变化，但不受自身选择影响。
  const scopeFilters = { ...filters, within: 'all' };
  const scoped = items.filter((item) => matchesDeadline(item, schools.get(item.school)!, scopeFilters, now, isFollowed, tagFilters));
  const inWindow = (days: string) => scoped.filter((item) => {
    const left = daysLeft(dueOf(item, now), now);
    return left >= 0 && left <= Number(days);
  });
  const results = (filters.within === 'all' ? scoped : inWindow(filters.within)).sort((a, b) => compareDeadlines(a, b, now));
  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const totals = new Map<string, number>();
  const buckets = new Map<string, DeadlineItem[]>();
  results.forEach((item, index) => {
    const bucket = bucketOf(dueOf(item, now), now);
    totals.set(bucket, (totals.get(bucket) ?? 0) + 1);
    if (Math.floor(index / PAGE_SIZE) !== current - 1) return;
    const group = buckets.get(bucket);
    if (group) group.push(item);
    else buckets.set(bucket, [item]);
  });
  const schoolCount = new Set(results.map(({ school }) => school)).size;
  const extraFilters = (['route', 'status', 'audience', 'rank'] as const)
    .filter((key) => filters[key] !== DEFAULT_FILTERS[key]).length;

  const changed = (Object.keys(DEFAULT_FILTERS) as (keyof typeof DEFAULT_FILTERS)[])
    .some((key) => key !== 'kind' && filters[key] !== DEFAULT_FILTERS[key]);

  const update = (patch: Partial<typeof DEFAULT_FILTERS>) => {
    set(patch);
    setPage(1);
  };

  const picker = (
    <SubjectPicker options={subjects} value={filters.subjects}
      onChange={(value) => update({ subjects: value, state: 'all', catalog: value ? filters.catalog : '' })} />
  );
  if (chosen.length) {
    const relatedIds = relatedSubjects(chosen.map(({ id }) => id));
    const related = subjects.filter(({ id }) => relatedIds.includes(id));
    return (
      <Providers>
        <section aria-label="按专业查找" className="flex flex-col gap-2">
          {picker}
          {chosen.length === 1 && !chosen[0].id.startsWith('g:') && (
            <a href={withBase(`/majors/${chosen[0].id}/`)} className="w-fit text-body-2-medium text-link">查看{chosen[0].name}专业介绍</a>
          )}
          {related.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-body-2-regular text-text-secondary">
              相近学科
              {related.map(({ id, name }) => (
                <Button key={id} variant="secondary" size="xs" onClick={() => update({ subjects: `${filters.subjects},${id}` })}>＋ {name}</Button>
              ))}
            </div>
          )}
        </section>
        <InstituteHint subjects={filters.subjects} entries={institutes} now={now} />
        <MajorResults subjects={chosen} regions={regions} filters={filters} tagFilters={tagFilters} now={now} isFollowed={isFollowed} onChange={set} onReset={() => { reset(); setPage(1); setShowFilters(false); }} />
      </Providers>
    );
  }

  return (
    <Providers>
      <div role="group" aria-label="按剩余时间筛选" className="grid auto-rows-fr grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
        {WINDOWS.map(([days, label]) => {
          const matched = inWindow(days);
          const schoolTotal = new Set(matched.map(({ school }) => school)).size;
          const active = filters.within === days;
          return (
            <button
              key={days}
              type="button"
              aria-pressed={active}
              onClick={() => update({ within: active ? 'all' : days })}
              className={cx(
                'flex cursor-pointer flex-col gap-1 rounded-2xl px-2.5 py-3 text-start ring-inset outline-none transition-colors duration-150 sm:p-4',
                'focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                active ? 'bg-background-primary-default ring-2 ring-accent-500' : 'bg-background-secondary-default hover:bg-background-secondary-hover',
              )}
            >
              <span className="text-body-medium text-text-secondary">{label}{filters.kind !== 'review' && filters.kind !== 'all' && '截止'}</span>
              <span className="flex flex-wrap items-baseline gap-x-1 sm:gap-x-2">
                <span className="text-title-1-semibold text-text-primary tabular-nums sm:text-display-4-semibold">{matched.length}</span>
                <span className="text-caption-1-regular text-text-secondary tabular-nums sm:hidden">批次 · {schoolTotal} 校</span>
                <span className="hidden text-body-2-regular text-text-secondary tabular-nums sm:inline">个批次 · {schoolTotal} 所院校</span>
              </span>
            </button>
          );
        })}
      </div>

      <section aria-label="筛选" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start gap-3">
          <SearchField
            aria-label="搜索院校、学院、批次或地区"
            placeholder="搜索院校、学院、批次或地区"
            shape="rounded"
            value={filters.q}
            onChange={(q) => update({ q })}
            className={cx(outlinedField, 'sm:w-auto sm:flex-1')}
          />
          <Button variant="secondary" leadingIcon={RiFilter3Line} aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}>
            {extraFilters ? `筛选 ${extraFilters}` : '筛选'}
          </Button>
          <Switch size="sm" isSelected={Boolean(filters.followed)} onChange={(on) => update({ followed: on ? '1' : '' })} className="h-9">只看关注</Switch>
        </div>
        {showFilters && (
          <div className="grid grid-cols-2 gap-3 rounded-2xl bg-background-secondary-default p-4 lg:grid-cols-4">
            <div className="col-span-full min-w-0">{picker}</div>
            <FilterSelect label="招生方式" value={filters.route} options={ROUTE_OPTIONS} onChange={(route) => update({ route })} />
            <FilterSelect label="软科排名" value={filters.rank} options={RANKS} onChange={(rank) => update({ rank })} />
            <FilterSelect label="状态" value={filters.status} options={STATUSES} onChange={(status) => update({ status, within: 'all' })} />
            <FilterSelect label="考生类型" value={filters.audience} options={AUDIENCES} onChange={(audience) => update({ audience })} />
          </div>
        )}
        <SchoolFilterRows regions={regions} filters={filters} tagFilters={tagFilters} onChange={update} />
        {filters.route !== 'all' && <p className="text-body-2-regular text-text-secondary">名称未注明招生方式的批次也会列出。</p>}
      </section>

      <section ref={listRef} aria-label="截止日期" className={cx(panel, 'scroll-mt-20')}>
        <header className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-6">
          <SegmentedControl
            aria-label="截止类型"
            selectedKeys={[filters.kind]}
            onSelectionChange={(keys) => { if (keys.size) update({ kind: String([...keys][0]) }); }}
          >
            {KINDS.map(([id, label]) => <SegmentedControlItem key={id} id={id}>{label}</SegmentedControlItem>)}
          </SegmentedControl>
          <p role="status" className="me-auto text-body-regular text-text-secondary tabular-nums">{SITE.year} 级 · {results.length} 个批次 · {schoolCount} 所院校</p>
          <div className="flex items-center gap-2">
            {changed && (
              <Button variant="ghost" size="small" leadingIcon={RiRefreshLine} className={quietButton} onClick={() => { reset(); setPage(1); }}>重置</Button>
            )}
            <Button
              variant="secondary"
              size="small"
              leadingIcon={RiCalendarScheduleLine}
              disabled={!results.length}
              onClick={() => downloadIcs('博士招生截止日期.ics', buildIcs(results, (slug) => schools.get(slug)!.name))}
            >
              导出日历
            </Button>
          </div>
        </header>
        {[...buckets].map(([bucket, group]) => (
          <section key={bucket} aria-label={bucket}>
            <h2 className="border-y border-separator-border bg-background-secondary-default px-4 py-2 text-body-2-semibold text-text-primary sm:px-6">
              {bucket}<span className="ms-2 font-normal text-text-secondary tabular-nums">{totals.get(bucket)}</span>
            </h2>
            <ul className="divide-y divide-separator-border">
              {group.map((item) => (
                <DeadlineRow
                  key={item.id}
                  item={item}
                  school={schools.get(item.school)!}
                  now={now}
                  onOpen={setOpened}
                  showKind={filters.kind === 'all'}
                />
              ))}
            </ul>
          </section>
        ))}
        {!results.length && (
          <div className="flex flex-col items-center gap-3 border-t border-separator-border px-5 py-14 text-center">
            <p className="text-headline-medium text-text-primary">
              {filters.followed && !followCount ? '还没有关注院校' : '没有符合条件的批次'}
            </p>
            <p className="text-body-regular text-text-secondary">
              {filters.followed && !followCount ? '在院校库点星标后，这里只显示你关注的院校。' : '可以放宽条件，或到院校库查看尚未公布日期的院校。'}
            </p>
            <ButtonLink href={withBase('/schools')} variant="secondary" size="small">打开院校库</ButtonLink>
          </div>
        )}
        {pages > 1 && (
          <div className="flex justify-center border-t border-separator-border p-4">
            <Pagination
              page={current}
              totalPages={pages}
              onChange={(next) => { setPage(next); listRef.current?.scrollIntoView(); }}
              aria-label="分页"
              previousLabel="上一页"
              nextLabel="下一页"
            />
          </div>
        )}
      </section>
      <DeadlineDetails item={opened} school={opened && schools.get(opened.school)} now={now} onClose={() => setOpened(undefined)} />
    </Providers>
  );
}
