import { RiCalendarScheduleLine, RiFilter3Line, RiRefreshLine } from '@remixicon/react';
import { useEffect, useMemo, useState } from 'react';
import { Chip } from '@/components/base/badges/chip';
import { Button } from '@/components/base/buttons/button';
import { Pagination } from '@/components/base/pagination/pagination';
import { SearchField } from '@/components/base/search-field/search-field';
import { SegmentedControl, SegmentedControlItem } from '@/components/base/segmented-control/segmented-control';
import { Spinner } from '@/components/base/spinner/spinner';
import { Switch } from '@/components/base/switch/switch';
import {
  endInstant, matchesSchool, ROUTES, routesOf, schoolSummary, startInstant,
  type DeadlineFilters, type DeadlineItem, type Route, type SchoolTagFilters,
} from '@/lib/deadline';
import { buildIcs, downloadIcs } from '@/lib/ics';
import {
  compareStates, degreeOfWindow, isSpecial, rankWindows, searchSchool, stateOf, stateOfSchool, stateOfWindows,
  type AppliedWindow, type CollegeResult, type RowState, type SchoolResult, type SearchSchool, type Subject,
} from '@/lib/major';
import { useResultList } from '@/hooks/use-result-list';
import { withBase } from '@/lib/url';
import { schoolQuery } from '@/lib/school-query';
import { cx } from '@/utils/cx';
import { FilterSelect } from './filters';
import { FollowButton } from './follow-button';
import { SchoolBadges } from '@/components/app/school-badges';
import { SchoolFilterRows } from './school-filters';
import { SchoolLogo } from './school-logo';
import { outlinedField, panel, quietButton, resultTarget } from './styles';
import { WindowLine } from './window-line';

const PAGE_SIZE = 20;
const COLLEGE_PREVIEW = 4;
const STATES: [RowState, string][] = [['open', '可报名'], ['upcoming', '未开始'], ['undated', '时间未定'], ['closed', '已截止'], ['none', '未收录']];
const RANKS = [['all', '不限'], ['50', '前 50'], ['100', '前 100'], ['200', '前 200']] as const;
const ROUTE_OPTIONS = [['all', '不限'], ...ROUTES.map((route) => [route, route] as const)] as const;
const DEGREE_LABEL = { academic: '学术学位', professional: '专业学位' };

let request: Promise<SearchSchool[]> | undefined;

function loadSchools() {
  request ??= fetch(withBase('/major-search.json')).then((response) => {
    if (!response.ok) throw new Error(response.statusText);
    return response.json() as Promise<SearchSchool[]>;
  });
  request.catch(() => { request = undefined; });
  return request;
}

const remarksOf = ({ window, scope }: AppliedWindow, splitDegree: boolean) => [
  ...(scope === 'school' ? ['学校统一时间'] : []),
  ...(splitDegree && degreeOfWindow(window) === 'unknown' ? ['官方未注明学位类型'] : []),
];

function CollegeRow({ college, now, splitDegree }: { college: CollegeResult; now: number; splitDegree: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const windows = rankWindows(college.windows, now);
  // 专项另有报考条件，默认不和普通批次混排
  const main = windows.filter(({ window }) => !isSpecial(window));
  const first = main.slice(0, stateOf(main[0]?.window ?? {}, now) === 'undated' ? 2 : 1);
  const shown = expanded ? windows : first;
  return (
    <li className="grid gap-x-6 gap-y-2 py-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-body-medium text-text-primary">{college.name || '招生学院待确认'}</p>
        <p className="text-body-2-regular text-text-secondary">
          {college.majors.length
            ? college.majors.slice(0, 4).map(([code, name]) => `${name} ${code}`).join('、') + (college.majors.length > 4 ? ` 等 ${college.majors.length} 个专业` : '')
            : !college.name && '该校有相关学科记录，具体学院请看当年招生目录'}
        </p>
        {college.degree && college.majors.length > 0 && <Chip variant="caption" color="soft" className="w-fit py-0.5">{DEGREE_LABEL[college.degree]}</Chip>}
      </div>
      <div className="flex min-w-0 flex-col items-start gap-2">
        {shown.length > 0
          ? <ul className="flex flex-col gap-2">{shown.map((applied, index) => <li key={index}><WindowLine window={applied.window} now={now} remarks={remarksOf(applied, splitDegree)} /></li>)}</ul>
          : <p className="text-body-2-regular text-text-secondary">{windows.length ? '普通批次的报名时间未收录' : '2027 级报名时间未收录'}</p>}
        {windows.length > first.length && (
          <Button variant="ghost" size="xs" className={quietButton} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? '收起' : `另有 ${windows.length - first.length} 个批次或专项`}
          </Button>
        )}
      </div>
    </li>
  );
}

const BASIS_NOTE: Record<SchoolResult['basis'], string> = {
  catalog: '学院与专业来自院校 2027 年招生目录，可能未列全',
  name: '学院按名称推测，请以招生目录为准',
  school: '校级批次是否涵盖该专业，请核对当年招生目录',
};

function SchoolCard({ result, now }: { result: SchoolResult; now: number }) {
  const { school, basis } = result;
  // 多个学院共用一张卡片时，未截止的学院优先出现在前四项。
  const colleges = [...result.colleges].sort((a, b) => compareStates(stateOfWindows(a.windows, now), stateOfWindows(b.windows, now)));
  const [expanded, setExpanded] = useState(false);
  const catalog = colleges.find(({ source }) => source)?.source;
  const splitDegree = school.windows.some((window) => ['academic', 'professional'].includes(degreeOfWindow(window)));
  return (
    <li className="flex flex-col gap-1 px-4 py-4 sm:px-6">
      <div className="flex items-center gap-3">
        <SchoolLogo slug={school.slug} logoKind={school.logoKind} noLogo={school.noLogo} className="size-10" />
        <div className="me-auto min-w-0">
          <a href={withBase(`/universities/${school.slug}`)} className="text-headline-semibold text-text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring">{school.name}</a>
          <p className="text-body-2-regular text-text-secondary">{schoolSummary(school, { showLevel: false })}</p>
        </div>
        <FollowButton compact slug={school.slug} name={school.name} />
      </div>
      <SchoolBadges school={school} className="sm:ps-13" />
      <ul className="divide-y divide-separator-border">
        {(expanded ? colleges : colleges.slice(0, COLLEGE_PREVIEW)).map((college) => (
          <CollegeRow key={`${college.name}${college.degree}`} college={college} now={now} splitDegree={splitDegree} />
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-body-2-regular text-text-secondary">
        {colleges.length > COLLEGE_PREVIEW && (
          <Button variant="secondary" size="xs" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? '收起' : `显示全部 ${colleges.length} 个学院`}
          </Button>
        )}
        {catalog ? <a href={catalog.url} target="_blank" rel="noopener noreferrer" className="text-link">{BASIS_NOTE.catalog}</a>
          : school.evidence === 'approved'
            ? <a href={withBase(`/universities/${school.slug}/#basis-heading`)} className="text-link">有博士授权记录，查看来源并核实当年招生范围</a>
            : <span>{BASIS_NOTE[basis]}</span>}
        {!catalog && school.notice && <a href={school.notice.url} target="_blank" rel="noopener noreferrer" className="text-link">{school.notice.title}</a>}
      </div>
    </li>
  );
}

/** 同状态内：可报名按截止、未开始按开始时间由近到远，其余按排名 */
function sortKey(result: SchoolResult, state: RowState, now: number) {
  if (state !== 'open' && state !== 'upcoming') return 0;
  return Math.min(...result.colleges.flatMap(({ windows }) => windows
    .filter(({ window }) => !isSpecial(window) && stateOf(window, now) === state)
    .map(({ window }) => (state === 'open' ? endInstant(window.end!) : startInstant(window.start!)))));
}

interface Props {
  subjects: Subject[];
  initialSchools?: SearchSchool[];
  regions: readonly string[];
  filters: DeadlineFilters;
  tagFilters: SchoolTagFilters;
  now: number;
  isFollowed: (slug: string) => boolean;
  onChange: (patch: Partial<DeadlineFilters>) => void;
  onReset: () => void;
}

export function MajorResults({ subjects, initialSchools, regions, filters, tagFilters, now, isFollowed, onChange, onReset }: Props) {
  const [schools, setSchools] = useState<SearchSchool[] | undefined>(initialSchools);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [page, setPage] = useState(1);
  const [showFilters, setShowFilters] = useState(false);
  const { listRef, showResults } = useResultList();

  useEffect(() => {
    if (initialSchools) return;
    let current = true;
    setFailed(false);
    loadSchools().then((loaded) => { if (current) setSchools(loaded); }, () => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [attempt, initialSchools]);

  const found = useMemo(() => (schools ?? []).flatMap((school) => searchSchool(school, subjects) ?? []), [schools, subjects]);

  const words = schoolQuery(filters.q).split(' ');
  const matched = found.flatMap((result) => {
    if (filters.catalog && result.basis !== 'catalog') return [];
    const { school } = result;
    if (!matchesSchool(school, filters, tagFilters)) return [];
    if (filters.followed && !isFollowed(school.slug)) return [];
    const text = [school.name, school.region, school.city, ...result.colleges.map(({ name }) => name)].join(' ').toLowerCase();
    if (!words.every((word) => text.includes(word))) return [];
    if (filters.route === 'all') return [result];
    const colleges = result.colleges.flatMap((college) => {
      const windows = college.windows.filter(({ window }) => { const routes = routesOf(window.label); return !routes.length || routes.includes(filters.route as Route); });
      return windows.length || !college.windows.length ? [{ ...college, windows }] : [];
    });
    return colleges.length ? [{ ...result, colleges }] : [];
  }).map((result) => ({ result, state: stateOfSchool(result, now) }));
  const count = (state: RowState) => matched.filter((entry) => entry.state === state).length;
  const open = count('open');
  const confirmedOpen = matched.filter(({ result, state }) => state === 'open' && result.basis === 'catalog').length;
  const results = matched
    .filter(({ state }) => filters.state === 'all' || state === filters.state)
    .sort((a, b) => compareStates(a.state, b.state)
      || sortKey(a.result, a.state, now) - sortKey(b.result, b.state, now)
      || (a.result.school.rank ?? Infinity) - (b.result.school.rank ?? Infinity));
  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const extraFilters = (['route', 'rank'] as const).filter((key) => filters[key] !== 'all').length;
  const update = (patch: Partial<DeadlineFilters>) => { onChange(patch); setPage(1); };
  const showOpen = (confirmedOnly: boolean) => {
    update({ state: 'open', catalog: confirmedOnly ? '1' : filters.catalog });
    showResults();
  };

  function exportCalendar() {
    const items = new Map<string, DeadlineItem>();
    for (const { result: { school, colleges } } of results) {
      for (const { name, windows } of colleges) {
        for (const { window } of windows) {
          if (!window.end || isSpecial(window) || stateOf(window, now) === 'closed') continue;
          const index = school.windows.indexOf(window);
          const id = `${school.slug}-${school.originalIndexes?.[index] ?? index}`;
          const item = items.get(id) ?? {
            id, school: school.slug, label: window.label, kind: 'registration', audience: 'domestic', routes: routesOf(window.label),
            start: window.start, end: window.end, tentative: window.tentative, schoolWide: false, departments: [],
            notes: window.note ? [window.note] : [], sources: [window.source],
          };
          if (name && !item.departments.includes(name)) item.departments.push(name);
          items.set(id, item);
        }
      }
    }
    const names = new Map(results.map(({ result: { school } }) => [school.slug, school.name]));
    downloadIcs(`${subjects.map(({ name }) => name).join('、').slice(0, 40)}-报名截止.ics`, buildIcs([...items.values()], (slug) => names.get(slug)!));
  }

  return (
    <>
      <section aria-label="筛选" className="flex flex-col gap-3">
        {schools && (
          <div className="flex flex-wrap items-center gap-2">
            {open > 0
              ? <Button variant="primary" size="small" onClick={() => showOpen(false)}>查看 {open} 所报名中院校</Button>
              : <span className="text-body-2-regular text-text-secondary">当前条件下暂无开放的普通报名批次</span>}
            {confirmedOpen > 0 && !filters.catalog && (
              <Button variant="secondary" size="small" onClick={() => showOpen(true)}>只看其中目录已确认的 {confirmedOpen} 所</Button>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-start gap-3">
          <SearchField aria-label="在结果中搜索院校或学院" placeholder="在结果中搜索院校或学院" shape="rounded" value={filters.q} onChange={(q) => update({ q })} onSubmit={showResults} className={cx(outlinedField, 'sm:w-auto sm:flex-1')} />
          <Button variant="secondary" leadingIcon={RiFilter3Line} aria-expanded={showFilters} onClick={() => setShowFilters(!showFilters)}>
            {extraFilters ? `筛选 ${extraFilters}` : '筛选'}
          </Button>
          <Switch size="sm" isSelected={Boolean(filters.catalog)} onChange={(on) => update({ catalog: on ? '1' : '' })} className="h-9">仅看 2027 级目录已确认</Switch>
          <Switch size="sm" isSelected={Boolean(filters.followed)} onChange={(on) => update({ followed: on ? '1' : '' })} className="h-9">只看关注</Switch>
        </div>
        {showFilters && (
          <div className="grid grid-cols-2 gap-3 rounded-2xl bg-background-secondary-default p-4">
            <FilterSelect label="招生方式" value={filters.route} options={ROUTE_OPTIONS} onChange={(route) => update({ route })} />
            <FilterSelect label="软科排名" value={filters.rank} options={RANKS} onChange={(rank) => update({ rank })} />
          </div>
        )}
        <SchoolFilterRows regions={regions} filters={filters} tagFilters={tagFilters} onChange={update} />
      </section>

      <section ref={listRef} id="schools" tabIndex={-1} aria-label="招生学院" className={cx(panel, resultTarget)}>
        <header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-separator-border px-4 py-4 sm:px-6">
          <FilterSelect label="报名状态" hideLabel className="sm:hidden" value={filters.state} onChange={(state) => update({ state })}
            options={[['all', `全部 ${matched.length}`], ...STATES.map(([id, label]) => [id, `${label} ${count(id)}`] as const)]} />
          <div className="hidden max-w-full overflow-x-auto sm:block">
            <SegmentedControl aria-label="报名状态" selectedKeys={[filters.state]} onSelectionChange={(keys) => { if (keys.size) update({ state: String([...keys][0]) }); }}>
              <SegmentedControlItem id="all">全部 {matched.length}</SegmentedControlItem>
              {STATES.map(([id, label]) => <SegmentedControlItem key={id} id={id}>{label} {count(id)}</SegmentedControlItem>)}
            </SegmentedControl>
          </div>
          <p role="status" className="me-auto text-body-regular text-text-secondary tabular-nums">{schools ? `${results.length} 所院校${filters.catalog ? ' · 目录已确认' : ''}` : failed ? '' : '正在加载'}</p>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="small" leadingIcon={RiRefreshLine} className={quietButton} onClick={() => { setPage(1); onReset(); }}>重置</Button>
            <Button variant="secondary" size="small" leadingIcon={RiCalendarScheduleLine} disabled={!results.some(({ state }) => state === 'open' || state === 'upcoming')} onClick={exportCalendar}>导出日历</Button>
          </div>
        </header>
        {!schools && !failed && <div className="flex justify-center py-16"><Spinner size="lg" aria-label="正在加载" /></div>}
        {failed && !schools && (
          <div className="flex flex-col items-center gap-3 px-5 py-14 text-center">
            <p className="text-headline-medium text-text-primary">数据加载失败</p>
            <Button variant="secondary" size="small" onClick={() => setAttempt(attempt + 1)}>重试</Button>
          </div>
        )}
        {schools && !results.length && (
          <p className="px-5 py-14 text-center text-body-regular text-text-secondary">
            {found.length ? '没有符合条件的院校，可以放宽筛选条件。' : '没有找到招收该学科的院校，可以换一个相近的学科。'}
          </p>
        )}
        <ul className="divide-y divide-separator-border">
          {results.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map(({ result }) => <SchoolCard key={result.school.slug} result={result} now={now} />)}
        </ul>
        {pages > 1 && (
          <div className="flex justify-center border-t border-separator-border p-4">
            <Pagination page={current} totalPages={pages} onChange={(next) => { setPage(next); showResults(); }} aria-label="分页" previousLabel="上一页" nextLabel="下一页" />
          </div>
        )}
      </section>
    </>
  );
}
