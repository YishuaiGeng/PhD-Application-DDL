import { RiArrowDownLine, RiArrowUpLine, RiCalendarScheduleLine, RiRefreshLine } from '@remixicon/react';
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
  bucketOfItem, compareDeadlines, countSelectedFilters, DEADLINE_FILTER_DEFAULTS, DEFAULT_FILTERS, inTimeWindow, matchesDeadline, ROUTES,
  type DeadlineItem, type DeadlineSchool, type SchoolTagGroup,
} from '@/lib/deadline';
import { buildIcs, downloadIcs } from '@/lib/ics';
import { relatedSubjects } from '@/lib/major';
import { DEFAULT_BOARD, type RankingBoard } from '@/lib/rankings';
import { schoolQuery } from '@/lib/school-query';
import { useResultList } from '@/hooks/use-result-list';
import { withBase } from '@/lib/url';
import { cx } from '@/utils/cx';
import { DeadlineDetails } from './deadline-details';
import { DeadlineRow } from './deadline-row';
import { FilterSelect, SubjectPicker } from './filters';
import { InstituteHint } from './institute-hint';
import { MajorResults } from './major-results';
import { Providers } from './providers';
import { RankingFilters, RankingNote } from '@/components/app/ranking-browser';
import { SchoolFilterBar } from './school-filters';
import { outlinedField, panel, quietButton, resultTarget } from './styles';

const PAGE_SIZE = 40;
const KINDS = [['registration', '报名'], ['materials', '材料'], ['review', '考核'], ['payment', '缴费'], ['all', '全部']] as const;
const WINDOWS = [['0', '今天'], ['3', '3 天内'], ['7', '7 天内'], ['30', '30 天内']] as const;
const PAST_WINDOWS = [['0', '今天'], ['3', '近 3 天'], ['7', '近 7 天'], ['14', '近 14 天']] as const;
const STATUSES = [['active', '未截止'], ['open', '进行中'], ['upcoming', '尚未开始'], ['closed', '近 14 天已截止']] as const;
const AUDIENCES = [['domestic', '国内考生'], ['international', '国际 / 港澳台'], ['all', '全部']] as const;
const ROUTE_OPTIONS = [['all', '不限'], ...ROUTES.map((route) => [route, route] as const)] as const;

interface Props {
  /** JSON 字符串，体积比 Astro 逐字段序列化小得多 */
  data: string;
  boards: RankingBoard[];
  regions: readonly string[];
  moreTags: readonly SchoolTagGroup[];
  subjects: SubjectOption[];
  institutes: InstituteEntry[];
  initialNow: number;
}

export function DeadlineBoard({ data, boards, regions, moreTags, subjects, institutes, initialNow }: Props) {
  const { items, schools } = useMemo(() => {
    const parsed = JSON.parse(data) as { items: DeadlineItem[]; schools: DeadlineSchool[] };
    return { items: parsed.items, schools: new Map(parsed.schools.map((school) => [school.slug, school])) };
  }, [data]);
  const now = useNow(initialNow, 60_000);
  const { filters, board, tagFilters, set, reset } = useSchoolFilters(DEFAULT_FILTERS, moreTags, boards);
  const { count: followCount, isFollowed } = useFollows();
  const [page, setPage] = useState(1);
  const [opened, setOpened] = useState<DeadlineItem>();
  const { listRef, showResults } = useResultList();
  const filtersRef = useRef<HTMLDivElement>(null);

  const chosen = useMemo(() => {
    const ids = new Set(filters.subjects.split(','));
    return subjects.filter(({ id }) => ids.has(id)).map(({ id, name }) => ({ id, name }));
  }, [subjects, filters.subjects]);

  // 四个时间范围的数量随其他筛选条件变化，但不受自身选择影响。
  const past = filters.status === 'closed';
  const windows = past ? PAST_WINDOWS : WINDOWS;
  const review = filters.kind === 'review' || filters.kind === 'all';
  const range = windows.find(([days]) => days === filters.within);
  const scopeFilters = { ...filters, q: schoolQuery(filters.q), within: 'all' };
  const scoped = items.filter((item) => matchesDeadline(item, schools.get(item.school)!, scopeFilters, now, isFollowed, tagFilters));
  const inWindow = (days: string) => scoped.filter((item) => inTimeWindow(item, now, days, past));
  const results = (range ? inWindow(range[0]) : scoped).sort((a, b) => compareDeadlines(a, b, now));
  const recent = !past && !results.length && filters.status === 'active' && !range
    && items.some((item) => matchesDeadline(item, schools.get(item.school)!, { ...scopeFilters, status: 'closed' }, now, isFollowed, tagFilters));
  const query = filters.q.trim().toLowerCase();
  const suggested = query.length >= 2 && subjects.find(({ id, name, text }) =>
    !id.startsWith('g:') && (name.startsWith(query) || text.toLowerCase().split(' ').includes(query)));
  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const totals = new Map<string, number>();
  const buckets = new Map<string, DeadlineItem[]>();
  results.forEach((item, index) => {
    const bucket = bucketOfItem(item, now);
    totals.set(bucket, (totals.get(bucket) ?? 0) + 1);
    if (Math.floor(index / PAGE_SIZE) !== current - 1) return;
    const group = buckets.get(bucket);
    if (group) group.push(item);
    else buckets.set(bucket, [item]);
  });
  const schoolCount = new Set(results.map(({ school }) => school)).size;
  const filterCount = countSelectedFilters(filters, DEADLINE_FILTER_DEFAULTS);

  const changed = (Object.keys(DEFAULT_FILTERS) as (keyof typeof DEFAULT_FILTERS)[])
    .some((key) => filters[key] !== DEFAULT_FILTERS[key]);

  const update = (patch: Partial<typeof DEFAULT_FILTERS>) => {
    set(patch);
    setPage(1);
  };
  const openSubject = () => {
    if (suggested) update({ subjects: suggested.id, q: '', state: 'all' });
  };
  const rankingParams = new URLSearchParams();
  if (board.id !== DEFAULT_BOARD) rankingParams.set('board', board.id);
  if (filters.ranked) rankingParams.set('ranked', '1');
  const schoolParams = new URLSearchParams(rankingParams);
  if (query) schoolParams.set('q', filters.q.trim());
  else if (filters.followed && followCount) schoolParams.set('followed', '1');
  if (filters.rank !== 'all') {
    rankingParams.set('rank', filters.rank);
    schoolParams.set('ranked', '1');
  }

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
            <a href={withBase(`/majors/${chosen[0].id}/${rankingParams.size ? `?${rankingParams}` : ''}`)} className="w-fit text-body-2-medium text-link">查看{chosen[0].name}专业介绍</a>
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
        <MajorResults subjects={chosen} boards={boards} board={board} regions={regions} filters={filters} tagFilters={tagFilters} now={now} isFollowed={isFollowed} onChange={set} onReset={() => { reset(); setPage(1); }} />
      </Providers>
    );
  }

  return (
    <Providers>
      <div ref={filtersRef} tabIndex={-1} role="group" aria-label={past ? '按已过时间筛选' : '按剩余时间筛选'} className="grid scroll-mt-32 auto-rows-fr grid-cols-2 gap-3 outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring lg:scroll-mt-20 lg:grid-cols-4 lg:gap-4">
        {windows.map(([days, label]) => {
          const matched = inWindow(days);
          const schoolTotal = new Set(matched.map(({ school }) => school)).size;
          const active = filters.within === days;
          return (
            <button
              key={days}
              type="button"
              aria-pressed={active}
              onClick={() => {
                update({ within: active ? 'all' : days });
                if (listRef.current && listRef.current.getBoundingClientRect().top + 180 > window.innerHeight) showResults();
              }}
              className={cx(
                'flex cursor-pointer flex-col gap-1 rounded-2xl px-2.5 py-3 text-start ring-inset outline-none transition-colors duration-150 sm:p-4',
                'focus-visible:ring-2 focus-visible:ring-border-focus-ring',
                active ? 'bg-background-primary-default ring-2 ring-accent-500' : 'bg-background-secondary-default hover:bg-background-secondary-hover',
              )}
            >
              <span className="text-body-medium text-text-secondary">{label}{past ? (review ? '已过' : '已截止') : !review && '截止'}</span>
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
        <SchoolFilterBar
          regions={regions} filters={filters} tagFilters={tagFilters} onChange={update}
          count={filterCount} onClear={() => update({ ...DEADLINE_FILTER_DEFAULTS, ...(past && { within: 'all' }) })}
          search={
            <SearchField
              aria-label="搜索院校、学院、批次或地区"
              placeholder="搜院校、简称、学院或批次"
              shape="rounded"
              value={filters.q}
              onChange={(q) => update({ q })}
              onSubmit={suggested && !results.length ? openSubject : showResults}
              className={cx(outlinedField, 'sm:w-auto sm:flex-1')}
            />
          }
          actions={<>
            <Switch size="sm" isSelected={Boolean(filters.followed)} onChange={(on) => update({ followed: on ? '1' : '' })} className="h-9">只看关注</Switch>
            <Button variant="secondary" size="small" trailingIcon={RiArrowDownLine} onClick={showResults} className="ms-auto h-9 px-1.5 max-[360px]:[&>svg]:hidden lg:hidden">
              {results.length ? `看 ${results.length} 条` : '查看结果'}
            </Button>
          </>}
          suggestion={suggested && (
            <Button variant="secondary" size="small" className="w-fit max-w-full" onClick={openSubject}>
              按专业查「{suggested.name}」招生院校
            </Button>
          )}
        >
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            <div className="col-span-full min-w-0">{picker}</div>
            <RankingFilters boards={boards} active={board} filters={filters} onChange={update} />
            <FilterSelect label="招生方式" value={filters.route} options={ROUTE_OPTIONS} onChange={(route) => update({ route })} />
            <FilterSelect label="状态" value={filters.status} options={STATUSES} onChange={(status) => update({ status, within: 'all' })} />
            <FilterSelect label="考生类型" value={filters.audience} options={AUDIENCES} onChange={(audience) => update({ audience })} />
          </div>
          <RankingNote board={board} />
        </SchoolFilterBar>
        {filters.route !== 'all' && <p className="text-body-2-regular text-text-secondary">名称未注明招生方式的批次也会列出。</p>}
      </section>

      <section ref={listRef} tabIndex={-1} aria-label="截止日期" className={cx(panel, resultTarget)}>
        <header className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-3 sm:px-6">
          <SegmentedControl
            aria-label="截止类型"
            selectedKeys={[filters.kind]}
            onSelectionChange={(keys) => { if (keys.size) update({ kind: String([...keys][0]) }); }}
          >
            {KINDS.map(([id, label]) => <SegmentedControlItem key={id} id={id}>{label}</SegmentedControlItem>)}
          </SegmentedControl>
          <div className="flex w-full flex-wrap items-center gap-1 sm:w-auto sm:grow sm:gap-2">
            <p role="status" className="me-auto text-caption-1-regular text-text-secondary tabular-nums sm:text-body-regular">
              {range?.[1] ?? (past ? '近 14 天' : `${SITE.year} 级`)} · <span className="sm:hidden">{results.length} 批次 · {schoolCount} 校</span>
              <span className="max-sm:hidden">{results.length} 个批次 · {schoolCount} 所院校</span>
            </p>
            <Button variant="ghost" size="small" iconOnly leadingIcon={RiArrowUpLine} aria-label="返回筛选" title="返回筛选" className={cx(quietButton, 'lg:hidden')} onClick={() => {
              filtersRef.current?.focus({ preventScroll: true });
              filtersRef.current?.scrollIntoView();
            }} />
            {changed && (
              <Button variant="ghost" size="small" aria-label="重置" title="重置" leadingIcon={RiRefreshLine} className={cx(quietButton, 'max-sm:size-8 max-sm:p-0')} onClick={() => { reset(); setPage(1); }}><span className="max-sm:hidden">重置</span></Button>
            )}
            {!past && <Button
              variant="secondary"
              size="small"
              aria-label="导出日历"
              title="导出日历"
              className="max-sm:size-8 max-sm:p-0"
              leadingIcon={RiCalendarScheduleLine}
              disabled={!results.length}
              onClick={() => downloadIcs('博士招生截止日期.ics', buildIcs(results, (slug) => schools.get(slug)!.name))}
            >
              <span className="max-sm:hidden">导出日历</span>
            </Button>}
          </div>
        </header>
        {[...buckets].map(([bucket, group]) => (
          <section key={bucket} aria-label={bucket} className="border-t border-separator-border">
            {range?.[0] !== '0' && !past && (
              <h2 className="border-b border-separator-border bg-background-secondary-default px-4 py-2 text-body-2-semibold text-text-primary sm:px-6">
                {bucket}<span className="ms-2 text-body-2-regular text-text-secondary tabular-nums">{totals.get(bucket)}</span>
              </h2>
            )}
            <ul className="divide-y divide-separator-border">
              {group.map((item) => (
                <DeadlineRow
                  key={item.id}
                  item={item}
                  school={schools.get(item.school)!}
                  board={board.id}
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
              {filters.followed && !followCount ? '点院校旁的星标即可关注，记录保存在本机。' : recent ? '近 14 天有符合条件的批次已截止。' : '可放宽筛选条件，或到院校库核对招生简章。'}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {range && <Button size="small" variant="secondary" onClick={() => update({ within: 'all' })}>{past ? '查看近 14 天' : '不限时间'}</Button>}
              {recent && <Button size="small" variant="secondary" onClick={() => update({ status: 'closed', within: 'all' })}>查看近 14 天已截止批次</Button>}
              <ButtonLink href={withBase(`/schools/${schoolParams.size ? `?${schoolParams}` : ''}`)} variant="secondary" size="small">
                {filters.followed && followCount && !query ? '查看已关注院校' : '打开院校库'}
              </ButtonLink>
            </div>
          </div>
        )}
        {pages > 1 && (
          <div className="flex justify-center border-t border-separator-border p-4">
            <Pagination
              page={current}
              totalPages={pages}
              onChange={(next) => { setPage(next); showResults(); }}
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
