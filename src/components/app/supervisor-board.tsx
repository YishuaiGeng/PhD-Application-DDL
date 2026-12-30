import { RiInformationLine, RiRefreshLine } from '@remixicon/react';
import { useMemo, useState } from 'react';
import { Button, ButtonLink } from '@/components/base/buttons/button';
import { Checkbox } from '@/components/base/checkbox/checkbox';
import { ComboBox, ComboBoxItem } from '@/components/base/combobox/combobox';
import { Pagination } from '@/components/base/pagination/pagination';
import { SearchField } from '@/components/base/search-field/search-field';
import { SegmentedControl, SegmentedControlItem } from '@/components/base/segmented-control/segmented-control';
import { Spinner } from '@/components/base/spinner/spinner';
import { useResultList } from '@/hooks/use-result-list';
import { useNow } from '@/hooks/use-now';
import { useSavedPosts, useSupervisorDirectory } from '@/hooks/use-supervisor-directory';
import { useUrlFilters } from '@/hooks/use-url-filters';
import { schoolQuery } from '@/lib/school-query';
import { beijingDate, DIRECTORY_DEFAULTS, directoryFilters, PAGE_SIZE, type DirectoryFilters } from '@/lib/supervisor-directory';
import { supervisorPostsEnabled } from '@/lib/supervisor-posts';
import { withBase } from '@/lib/url';
import type { Advisor } from '@/lib/types';
import { cx } from '@/utils/cx';
import { FilterSelect } from './filters';
import { Providers } from './providers';
import { outlinedField, panel, quietButton, resultTarget } from './styles';
import { SupervisorEntry } from './supervisor-post';

interface Props {
  samples: Advisor[];
  schools: { name: string; slug: string; institute?: boolean; logoKind?: 'group' | 'publication' }[];
  initialNow: number;
  year: number;
}

export function SupervisorBoard({ samples, schools, year, initialNow }: Props) {
  const today = beijingDate(useNow(initialNow, 60_000));
  const { filters, set } = useUrlFilters(DIRECTORY_DEFAULTS, directoryFilters);
  const { ids, toggle } = useSavedPosts();
  const [preview, setPreview] = useState(false);
  const queryFilters = useMemo(() => ({ ...filters, q: schoolQuery(filters.q) }), [filters]);
  const { results, status, retry } = useSupervisorDirectory(queryFilters, ids, samples, year, today);
  const { listRef, showResults } = useResultList();
  const list = filters.view === 'list';
  const loading = status === 'loading';
  const pages = Math.ceil((results?.total ?? 0) / PAGE_SIZE);
  const update = (patch: Partial<DirectoryFilters>) => set({ page: '1', ...patch });
  const reset = () => set({ ...DIRECTORY_DEFAULTS, view: filters.view });
  const fields = useMemo(() => [...new Set([...(results?.fields ?? []), filters.field])]
    .filter(Boolean).sort((a, b) => a.localeCompare(b, 'zh-CN')).map((name) => ({ name })), [results?.fields, filters.field]);
  const years = [...new Set([...(results?.years ?? []).map(String), filters.year])].filter(Boolean);
  const changed = filters.q || filters.field || filters.year || filters.within || filters.saved || filters.sort !== 'latest';

  if (!supervisorPostsEnabled && !preview) {
    return (
      <Providers>
        <section className={cx(panel, 'flex flex-col items-center gap-3 px-4 py-10 text-center')}>
          <h2 className="text-title-3-semibold text-text-primary">暂无已核验的博导招生信息</h2>
          <p className="text-body-regular text-text-secondary">可以先按专业查找报名中的院校，再到学院官网核对导师名额。</p>
          <div className="flex flex-wrap justify-center gap-2">
            <ButtonLink href={withBase('/majors/?open=1')}>按专业查院校</ButtonLink>
            <ButtonLink href={withBase('/?status=open')} variant="secondary">查看报名倒计时</ButtonLink>
          </div>
          <Button variant="ghost" size="small" className={quietButton} onClick={() => setPreview(true)}>查看发布示例</Button>
        </section>
      </Providers>
    );
  }
  return (
    <Providers>
      {!supervisorPostsEnabled && (
        <div className="flex items-center gap-2 rounded-xl bg-status-yellow-background px-4 py-3 text-body-2-regular text-status-yellow-text">
          <RiInformationLine aria-hidden className="size-4 shrink-0" />
          <p className="me-auto">以下导师、名额和日期均为虚构示例，请勿联系。</p>
          <Button variant="secondary" size="small" className="shrink-0" onClick={() => setPreview(false)}>退出示例</Button>
        </div>
      )}
      <section aria-label="筛选招生信息" className={cx(panel, 'grid grid-cols-2 gap-3 p-4 sm:grid-cols-4 lg:grid-cols-12')}>
        <SearchField
          aria-label="搜索导师、方向或院校" placeholder="搜索导师、方向或院校，可用空格组合"
          value={filters.q} onSubmit={showResults} onChange={(q) => update({ q })} maxLength={120}
          className={cx(outlinedField, 'col-span-2 min-w-0 sm:col-span-4 lg:col-span-5')}
        />
        <ComboBox
          aria-label="研究方向" placeholder="全部研究方向" menuTrigger="focus"
          defaultItems={fields} value={filters.field || null} onChange={(key) => update({ field: key ? String(key) : '' })}
          emptyMessage="没有匹配的方向" className={cx(outlinedField, 'col-span-2 min-w-0 lg:col-span-3')}
        >
          {({ name }) => <ComboBoxItem id={name} textValue={name}><span className="truncate">{name}</span></ComboBoxItem>}
        </ComboBox>
        <FilterSelect hideLabel label="招生年度" className="min-w-0 lg:col-span-2" value={filters.year || 'all'}
          onChange={(value) => update({ year: value === 'all' ? '' : value })}
          options={[['all', '全部年度'], ...years.map((value) => [value, `${value} 级`] as const)]} />
        <FilterSelect hideLabel label="报名截止" className="min-w-0 lg:col-span-2" value={filters.within || 'all'}
          onChange={(value) => update({ within: value === 'all' ? '' : value })}
          options={[['all', '不限截止日期'], ['7', '7 天内截止'], ['14', '14 天内截止'], ['30', '30 天内截止']]} />
      </section>
      <section aria-label="博导招生列表" ref={listRef} tabIndex={-1} className={cx(resultTarget, 'flex flex-col gap-4')}>
        <div className="flex flex-wrap items-center gap-3">
          <p role="status" className="me-auto text-body-medium text-text-primary tabular-nums">
            {loading ? '正在加载招生信息…' : status === 'failed' ? '招生信息加载失败' :
              results && `${results.total} 条${supervisorPostsEnabled ? '招生信息' : '示例'} · 共招 ${results.quota} 名`}
          </p>
          <Checkbox isSelected={Boolean(filters.saved)} onChange={(checked) => update({ saved: checked ? '1' : '' })}>只看收藏</Checkbox>
          <div className="flex w-full flex-wrap items-center justify-between gap-1 sm:w-auto sm:gap-3">
            <Button variant="ghost" size="small" leadingIcon={RiRefreshLine} className={quietButton} disabled={!changed} onClick={reset}>重置</Button>
            <FilterSelect hideLabel label="排序方式" value={filters.sort} onChange={(sort) => update({ sort })}
              options={[['latest', '最新发布'], ['deadline', '最早截止'], ['quota', '名额最多']]} />
            <SegmentedControl aria-label="展示方式" selectedKeys={[filters.view]} onSelectionChange={(keys) => {
              if (keys.size) set({ view: String([...keys][0]) });
            }}>
              <SegmentedControlItem id="cards">卡片</SegmentedControlItem>
              <SegmentedControlItem id="list">列表</SegmentedControlItem>
            </SegmentedControl>
          </div>
        </div>
        {loading && <div className="flex justify-center py-16"><Spinner size="lg" aria-label="加载中" /></div>}
        {status === 'failed' && (
          <div className="flex flex-col items-center gap-3 py-12">
            <p className="text-body-regular text-text-secondary">未能读取招生信息，请稍后重试。</p>
            <Button variant="secondary" onClick={retry}>重新加载</Button>
          </div>
        )}
        {status === 'ready' && results && (results.total ? (
          <>
            <ul className={list ? cx(panel, 'divide-y divide-separator-border') : 'grid gap-4 md:grid-cols-2 xl:grid-cols-3'}>
              {results.items.map((post) => (
                <SupervisorEntry key={post.id} post={post} list={list} sample={!supervisorPostsEnabled} today={today}
                  school={schools.find(({ name }) => post.affiliation.startsWith(name))}
                  saved={ids.includes(post.id)} toggle={() => toggle(post.id)} />
              ))}
            </ul>
            {pages > 1 && (
              <div className="flex justify-center">
                <Pagination aria-label="招生分页" page={results.page} totalPages={pages} previousLabel="上一页" nextLabel="下一页"
                  onChange={(page) => { set({ page: String(page) }); showResults(); }} />
              </div>
            )}
          </>
        ) : (
          <div className={cx(panel, 'flex flex-col items-center gap-3 px-4 py-14 text-center')}>
            <p className="text-body-regular text-text-secondary">
              {filters.saved ? '没有符合条件且仍在报名的收藏。点击星标即可在本机收藏招生信息。' :
                changed ? '没有符合条件的招生信息。' : '暂无已发布的招生信息。'}
            </p>
            {changed && <Button size="small" variant="secondary" onClick={reset}>清空筛选</Button>}
          </div>
        ))}
      </section>
    </Providers>
  );
}
