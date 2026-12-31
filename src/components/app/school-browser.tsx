import { RiBarChartLine, RiExternalLinkLine, RiRefreshLine } from '@remixicon/react';
import { useMemo, useState } from 'react';
import { Chip, type ChipColor } from '@/components/base/badges/chip';
import { Button } from '@/components/base/buttons/button';
import { Checkbox } from '@/components/base/checkbox/checkbox';
import { Modal, ModalBody, ModalHeader } from '@/components/base/modal/modal';
import { Pagination } from '@/components/base/pagination/pagination';
import { SearchField } from '@/components/base/search-field/search-field';
import { Switch } from '@/components/base/switch/switch';
import type { SubjectOption } from '@/data/deadlines';
import type { SchoolRecord } from '@/data/school-records';
import { rankPosition, type RankingBoard } from '@/lib/rankings';
import { useFollows } from '@/hooks/use-follows';
import { useNow } from '@/hooks/use-now';
import { useSchoolFilters } from '@/hooks/use-school-filters';
import { countSelectedFilters, daysLeft, formatEnd, formatStart, isReposted, matchesSchool, offersSubject, SCHOOL_FILTER_DEFAULTS, windowState, type SchoolTagGroup } from '@/lib/deadline';
import { selectRegistration } from '@/lib/school-registration';
import { useResultList } from '@/hooks/use-result-list';
import { withBase } from '@/lib/url';
import { schoolQuery } from '@/lib/school-query';
import { cx } from '@/utils/cx';
import { FilterSelect, SubjectPicker } from './filters';
import { FollowButton } from './follow-button';
import { Providers } from './providers';
import { RankingDetails, RankingSelect } from './ranking-browser';
import { SchoolBadges } from '@/components/app/school-badges';
import { SchoolFilterBar } from './school-filters';
import { SchoolLogo } from './school-logo';
import { outlinedField, panel, quietButton, resultTarget } from './styles';

const PAGE_SIZE = 24;
const COMPARE_LIMIT = 3;
const PANEL_DEFAULTS = { ...SCHOOL_FILTER_DEFAULTS, city: 'all', status: 'all', review: 'all' };
const DEFAULTS = { ...PANEL_DEFAULTS, q: '', subjects: '', board: 'bcur', ranked: '', followed: '' };
const STATUSES = [['all', '不限'], ['open', '报名中'], ['upcoming', '尚未开始'], ['closed', '已截止'], ['pending', '日期待收录']] as const;
const REVIEWS = [['all', '不限'], ['笔试', '有笔试记录'], ['面试', '有面试记录'], ['pending', '考核待核实']] as const;
const GRID = 'lg:grid lg:grid-cols-[minmax(0,13rem)_7rem_9.5rem_minmax(0,1fr)_6.5rem] lg:items-center lg:gap-x-5';

function registrationOf({ registrations }: SchoolRecord, now: number): { state: string; text: string; color: ChipColor; detail?: { label: string; until: string; sourceUrl?: string } } {
  const registration = selectRegistration(registrations, now);
  if (!registration) return { state: 'pending', text: '日期待收录', color: 'neutral' };
  const { label, start, end } = registration;
  const state = windowState(start, end, now);
  const until = formatEnd(end);
  const detail = { label, sourceUrl: registration.sourceUrl, until: `截止 ${until.date}${until.time ? ` ${until.time}` : ''}` };
  if (state === 'closed') return { state, text: '已截止', color: 'neutral', detail };
  if (state === 'upcoming') return { state, text: `${formatStart(start!).date.slice(5)} 开始`, color: 'blue', detail };
  const days = daysLeft(end, now);
  return { state, text: days ? `剩 ${days} 天` : '今天截止', color: days <= 3 ? 'rose' : days <= 7 ? 'orange' : 'lime', detail };
}

function RegistrationSource({ school, detail }: { school: SchoolRecord; detail: ReturnType<typeof registrationOf>['detail'] }) {
  if (!detail) return null;
  const { sourceUrl } = detail;
  const style = 'inline-flex items-center gap-1 whitespace-nowrap text-body-2-regular text-link outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring';
  if (!sourceUrl) return <a href={withBase(`/universities/${school.slug}/#department-admissions`)} className={style}>各院系通知</a>;
  if (sourceUrl === school.notice?.url) return null;
  return (
    <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className={style}>
      {isReposted(sourceUrl) ? '第三方转载，请到官网核对' : '批次原文'}<RiExternalLinkLine aria-hidden className="size-3.5" />
    </a>
  );
}

function reviewText({ review }: SchoolRecord) {
  if (review.departments) return `${review.departments} 个院系有考核安排`;
  return review.schoolWide ? '有校级考核安排' : '考核待核实';
}

const optionsFrom = (names: Iterable<string>) =>
  [['all', '不限'], ...[...new Set(names)].sort((a, b) => a.localeCompare(b, 'zh-CN')).map((name) => [name, name])] as [string, string][];

interface Props {
  data: string;
  regions: readonly string[];
  subjects: SubjectOption[];
  boards: RankingBoard[];
  moreTags: readonly SchoolTagGroup[];
  initialNow: number;
}

export function SchoolBrowser({ data, regions, subjects, boards, moreTags, initialNow }: Props) {
  const schools = useMemo(() => JSON.parse(data) as SchoolRecord[], [data]);
  const now = useNow(initialNow, 60_000);
  const { filters, tagFilters, set, reset } = useSchoolFilters(DEFAULTS, moreTags);
  const { isFollowed } = useFollows();
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [comparing, setComparing] = useState(false);
  const [rankingSchool, setRankingSchool] = useState<SchoolRecord>();
  const { listRef, showResults } = useResultList();
  const board = boards.find(({ id }) => id === filters.board) ?? boards[0];

  const cities = useMemo(
    () => optionsFrom(schools.filter(({ region }) => filters.region === 'all' || filters.region.split(',').includes(region)).flatMap(({ city }) => city ?? [])),
    [schools, filters.region],
  );

  const words = schoolQuery(filters.q).split(' ');
  const matched = schools.filter((school) => (
    words.every((word) => `${school.name} ${school.region} ${school.city ?? ''}`.toLowerCase().includes(word))
    && matchesSchool(school, { ...filters, rank: 'all' }, tagFilters)
    && (filters.city === 'all' || school.city === filters.city)
    && offersSubject(school.disciplines, filters.subjects)
    && (filters.status === 'all' || registrationOf(school, now).state === filters.status)
    && (filters.review === 'all' || (filters.review === 'pending'
      ? !school.review.departments && !school.review.schoolWide
      : school.review.formats.includes(filters.review)))
    && (!filters.followed || isFollowed(school.slug))
  ));
  const ranked = matched.filter((school) => school.rankings[board.id]);
  const results = (filters.ranked ? ranked : matched).sort((a, b) => (
    rankPosition(a.rankings[board.id]) - rankPosition(b.rankings[board.id]) || a.name.localeCompare(b.name, 'zh-CN')
  ));
  const pages = Math.max(1, Math.ceil(results.length / PAGE_SIZE));
  const current = Math.min(page, pages);
  const compared = selected.flatMap((slug) => schools.find((school) => school.slug === slug) ?? []);

  const filterCount = countSelectedFilters(filters, PANEL_DEFAULTS);
  const changed = filterCount > 0 || Boolean(filters.q || filters.subjects || filters.followed || filters.ranked || board.id !== DEFAULTS.board);

  const update = (patch: Partial<typeof DEFAULTS>) => {
    set(patch);
    setPage(1);
  };

  return (
    <Providers>
      <section aria-label="筛选" className="flex flex-col gap-3">
        <SchoolFilterBar
          regions={regions} filters={filters} tagFilters={tagFilters}
          onChange={(patch) => update('region' in patch ? { ...patch, city: 'all' } : patch)}
          count={filterCount} onClear={() => update(PANEL_DEFAULTS)}
          search={<>
            <SearchField
              aria-label="搜索院校或城市"
              placeholder="搜院校、简称或城市"
              shape="rounded"
              value={filters.q}
              onChange={(q) => update({ q })}
              onSubmit={showResults}
              className={cx(outlinedField, 'sm:w-auto sm:flex-1')}
            />
            <SubjectPicker options={subjects} value={filters.subjects} onChange={(value) => update({ subjects: value })} className="w-full sm:w-auto sm:flex-1" />
          </>}
          actions={<Switch size="sm" isSelected={Boolean(filters.followed)} onChange={(on) => update({ followed: on ? '1' : '' })} className="h-9">只看关注</Switch>}
        >
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <FilterSelect label="城市" value={filters.city} options={cities} onChange={(city) => update({ city })} />
            <FilterSelect label="报名状态" value={filters.status} options={STATUSES} onChange={(status) => update({ status })} />
            <FilterSelect label="考核" value={filters.review} options={REVIEWS} onChange={(review) => update({ review })} />
          </div>
        </SchoolFilterBar>
      </section>

      <section ref={listRef} tabIndex={-1} aria-label="院校列表" className={cx(panel, resultTarget)}>
        <header className="flex flex-wrap items-center gap-2 px-4 py-3 sm:gap-x-3 sm:px-6">
          <p role="status" className="me-auto text-body-medium text-text-primary tabular-nums">{results.length} 所院校</p>
          {changed && (
            <Button aria-label="重置" variant="ghost" size="small" leadingIcon={RiRefreshLine} className={cx(quietButton, 'max-sm:[&>span]:hidden')} onClick={() => { reset(); setPage(1); }}>重置</Button>
          )}
          <Switch size="sm" isSelected={Boolean(filters.ranked)} onChange={(on) => update({ ranked: on ? '1' : '' })}>
            仅看有排名<span className="max-[360px]:hidden">（{ranked.length}）</span>
          </Switch>
          <div className="flex min-w-0 items-center gap-2 max-sm:w-full sm:flex-row-reverse sm:gap-3">
            <RankingSelect boards={boards} active={board} onChange={(board) => update({ board })} />
            <a href={board.source} target="_blank" rel="noopener noreferrer" aria-label="榜单来源" title="榜单来源"
              className="shrink-0 rounded-md text-body-2-regular text-link outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring max-sm:p-1.5">
              <span className="max-sm:hidden">榜单来源</span><RiExternalLinkLine aria-hidden className="size-4 sm:hidden" />
            </a>
          </div>
          {board.note && (
            <p className="w-full text-body-2-regular text-text-secondary">
              {board.note}
              {board.records && <a href={board.records} target="_blank" rel="noopener noreferrer" className="ms-1 text-link">查看转录表</a>}
            </p>
          )}
        </header>
        <div aria-hidden className={cx('hidden border-t border-separator-border bg-background-secondary-default px-6 py-2 text-body-2-medium text-text-secondary', GRID)}>
          <span>院校</span><span>排名</span><span>考核</span><span>报名与简章</span><span className="text-end">关注与对比</span>
        </div>
        <ul className="divide-y divide-separator-border border-t border-separator-border">
          {results.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE).map((school) => {
            const href = withBase(`/universities/${school.slug}`);
            const registration = registrationOf(school, now);
            const checked = selected.includes(school.slug);
            return (
              <li key={school.slug} className={cx('relative flex flex-col gap-2.5 px-4 py-4 transition-colors duration-150 hover:bg-background-primary-hover sm:px-6', GRID)}>
                <div className="flex min-w-0 flex-col gap-1.5">
                  <div className="flex min-w-0 items-center gap-2.5 max-lg:pe-28">
                    <SchoolLogo slug={school.slug} logoKind={school.logoKind} noLogo={school.noLogo} />
                    <div className="min-w-0">
                      <a href={href} className="text-headline-semibold text-text-primary hover:underline">{school.name}</a>
                      <p className="text-body-2-regular text-text-secondary">
                        {[school.region, school.city !== school.region && school.city].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                  </div>
                  <SchoolBadges school={school} />
                </div>
                <div className="flex items-center gap-1 text-body-regular text-text-primary tabular-nums">
                  <span className="text-text-secondary lg:sr-only">排名</span>
                  <span className="min-w-0">{school.rankings[board.id] ?? '未收录'}</span>
                  {Object.keys(school.rankings).length > 0 && (
                    <Button iconOnly size="xs" variant="ghost" leadingIcon={RiBarChartLine}
                      aria-label={`查看${school.name}的各榜排名`} title="查看各榜排名"
                      className={cx(quietButton, 'text-link')} onClick={() => setRankingSchool(school)} />
                  )}
                </div>
                <div className="text-body-regular">
                  {school.review.departments || school.review.schoolWide
                    ? <a href={`${href}#assessment`} className="text-link">{reviewText(school)}</a>
                    : <span className="text-text-secondary">{reviewText(school)}</span>}
                </div>
                <div className="flex min-w-0 flex-col items-start gap-1">
                  <div className="flex max-w-full items-start gap-2">
                    <Chip variant="caption" color={registration.color} className="shrink-0 py-0.5">{registration.text}</Chip>
                    {registration.detail && (
                      <span className="min-w-0 text-body-2-regular text-text-secondary tabular-nums">
                        {registration.detail.label} · <span className="whitespace-nowrap">{registration.detail.until}</span>{' '}
                        <RegistrationSource school={school} detail={registration.detail} />
                      </span>
                    )}
                  </div>
                  {school.notice
                    ? <a href={school.notice.url} target="_blank" rel="noopener noreferrer" className="text-link text-body-2-regular">{school.notice.title}{isReposted(school.notice.url) && '（第三方转载）'}<RiExternalLinkLine aria-hidden className="ms-1 inline size-3.5" /></a>
                    : <span className="text-body-2-regular text-text-secondary">{school.evidence === 'conditional' ? '名单要求通过核查后方可招生' : school.evidence === 'approved' ? '有博士培养记录，当年招生待核实' : school.category === 'joint' ? '授位及报考要求见项目说明' : '校级简章待收录'}</span>}
                </div>
                <div className="flex items-center justify-end gap-2 max-lg:absolute max-lg:end-3 max-lg:top-3">
                  <FollowButton compact slug={school.slug} name={school.name} />
                  <Checkbox
                    size="sm"
                    aria-label={`对比${school.name}`}
                    isSelected={checked}
                    isDisabled={!checked && selected.length >= COMPARE_LIMIT}
                    onChange={(on) => setSelected(on ? [...selected, school.slug] : selected.filter((slug) => slug !== school.slug))}
                  >
                    对比
                  </Checkbox>
                </div>
              </li>
            );
          })}
        </ul>
        {!results.length && (
          <p className="px-5 py-14 text-center text-body-regular text-text-secondary">
            {filters.ranked && matched.length ? '符合条件的院校暂无该榜排名，可换个榜单或关闭「仅看有排名」。' : '没有符合条件的院校，可以放宽学科、地区或状态。'}
          </p>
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

      {selected.length > 0 && (
        <div role="region" aria-label="院校对比" className="sticky bottom-4 z-20 mx-auto flex items-center gap-3 rounded-2xl border border-border-button-default bg-background-primary-default px-4 py-2.5 shadow-lg">
          <p role="status" className="text-body-medium text-text-primary">已选 {selected.length}/{COMPARE_LIMIT}</p>
          <Button variant="ghost" size="small" onClick={() => setSelected([])}>清空</Button>
          <Button size="small" disabled={selected.length < 2} onClick={() => setComparing(true)}>
            {selected.length < 2 ? '再选一所' : '查看对比'}
          </Button>
        </div>
      )}
      <Modal size="md" isOpen={Boolean(rankingSchool)} onOpenChange={(open) => { if (!open) setRankingSchool(undefined); }}>
        <ModalHeader title={`${rankingSchool?.name ?? ''} · 各榜排名`} closeLabel="关闭" />
        <ModalBody>
          {rankingSchool && <RankingDetails boards={boards} active={board} schools={[rankingSchool]} />}
        </ModalBody>
      </Modal>
      <Modal size="xl" isOpen={comparing} onOpenChange={setComparing}>
        <ModalHeader title="院校对比" closeLabel="关闭" />
        <ModalBody>
          <div className={cx('grid gap-3 sm:grid-cols-2', compared.length > 2 && 'lg:grid-cols-3')}>
            {compared.map((school) => {
              const registration = registrationOf(school, now);
              const rows: [string, string][] = [
                ['地区', school.city && school.city !== school.region ? `${school.region} · ${school.city}` : school.region],
                [board.label, school.rankings[board.id] ?? '未收录'],
                ['报名', registration.detail ? `${registration.text}，${registration.detail.label}，${registration.detail.until}` : registration.text],
                ['考核', [reviewText(school), ...school.review.formats.map((format) => `涉及${format}`)].join('，')],
              ];
              return (
                <article key={school.slug} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border-button-default p-4">
                  <h3><a href={withBase(`/universities/${school.slug}`)} className="text-body-semibold text-text-primary hover:underline">{school.name}</a></h3>
                  <SchoolBadges school={school} />
                  <dl className="flex flex-col gap-3">
                    {rows.map(([label, value]) => (
                      <div key={label}>
                        <dt className="text-body-2-medium text-text-secondary">{label}</dt>
                        <dd className="text-body-regular text-text-primary">{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <RegistrationSource school={school} detail={registration.detail} />
                  {school.notice && <a href={school.notice.url} target="_blank" rel="noopener noreferrer" className="text-link text-body-regular">{school.notice.title}{isReposted(school.notice.url) && '（第三方转载）'}</a>}
                </article>
              );
            })}
          </div>
          <div className="mt-4"><RankingDetails boards={boards} active={board} schools={compared} /></div>
        </ModalBody>
      </Modal>
    </Providers>
  );
}
