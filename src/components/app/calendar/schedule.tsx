import { useMemo, useState } from 'react';
import { RiCloseLine, RiRestartLine } from '@remixicon/react';
import { Button } from '@/components/base/buttons/button';
import { Spinner } from '@/components/base/spinner/spinner';
import { quietButton, panel } from '@/components/app/styles';
import type { CalendarProps } from '@/components/app/calendar-loader';
import { useFollows } from '@/hooks/use-follows';
import { SITE } from '@/data/site';
import { KIND_LABEL, shortRegion } from '@/lib/deadline';
import {
  beijingDate,
  bestDate,
  calendarScope,
  kinds,
  orderDots,
  peakOf,
  toDots,
  unique,
  validDate,
  withinPeriod,
  type CalendarData,
  type CalendarMonth,
  type Dot,
  type Kind,
  type Unit,
  type Notices,
} from '@/lib/calendar';
import { majorCalendar } from '@/lib/major-calendar';
import { cx } from '@/utils/cx';
import { CalendarContext, useCalendarFile } from './context';
import { Details, Empty, KindTabs } from './parts';
import { MonthView } from './month';
import { National } from './national';

export default function Schedule(props: CalendarProps) {
  const { majors, filters, now } = props;
  const file = useCalendarFile<CalendarData>(majors ? undefined : 'index');
  const majorData = useMemo(
    () => (majors ? majorCalendar(majors, filters.state, now, Number(SITE.year)) : undefined),
    [majors, filters.state, now],
  );
  const data = majorData ?? file.data;
  if (file.failed)
    return (
      <div className={cx(panel, 'flex flex-col items-center gap-3 p-8 text-body-regular')} role="alert">
        招生数据加载失败，请检查网络后重试。
        <Button variant="secondary" onClick={file.retry}>
          重新加载
        </Button>
      </div>
    );
  if (!data)
    return (
      <div
        className="flex items-center justify-center gap-2 py-12 text-body-regular text-text-secondary"
        role="status"
      >
        <Spinner size="lg" />
        正在读取招生安排
      </div>
    );
  return <ScheduleContent {...props} data={data} local={majorData?.notices} />;
}

function ScheduleContent({
  data,
  local,
  filters: f,
  tagFilters,
  now,
  set,
  navigate,
  reset,
}: CalendarProps & { data: CalendarData; local?: Notices }) {
  const { isFollowed } = useFollows();
  const [opened, setOpened] = useState<Dot>();
  const national = !local && f.view === 'national';
  const today = beijingDate(now);
  const lookup = useMemo(() => new Map(data.schools.map((u) => [u.slug, u])), [data]);
  const unit = !national && lookup.get(f.unit);
  const kind: Kind = local ? 'registration' : (kinds.find((k) => k === f.category) ?? 'all');
  const { schools, items } = useMemo(
    () =>
      local
        ? { schools: data.schools, items: unit ? data.items.filter((i) => i.school === unit.slug) : data.items }
        : calendarScope(data, f, tagFilters, isFollowed, unit ? unit.slug : undefined),
    [data, local, unit, f, tagFilters, isFollowed],
  );
  // 切换日期和展开详情只筛选已有节点，避免重新解析整个招生季的时间。
  const nodes = useMemo(() => data.items.flatMap(toDots).sort(orderDots), [data.items]);
  const all = useMemo(() => {
    if (items === data.items) return nodes;
    const selectedItems = new Set(items);
    return nodes.filter((dot) => selectedItems.has(dot.item));
  }, [nodes, items, data.items]);
  const dots = useMemo(() => (kind === 'all' ? all : all.filter((d) => d.item.kind === kind)), [kind, all]);

  const selected = !!(
    f.q ||
    f.followed ||
    unit ||
    local ||
    kind !== 'all' ||
    f.ranked ||
    [f.region, f.type, f.rank, f.tag, f.extraTag, f.route].some((v) => v !== 'all') ||
    f.audience !== 'domestic'
  );
  const base = validDate(today, data.months) ? today : bestDate(all, today);
  const fallback = validDate(base, data.months) ? base : data.months[0] + '-01';
  const date = validDate(f.date, data.months) ? f.date : selected ? bestDate(dots, fallback) : fallback;
  const focused = f.focus ? dots.find((d) => d.day === date && d.item.id === f.focus)?.item.id : undefined;
  const month =
    opened?.day.slice(0, 7) ?? (!national && dots.some((d) => d.day === date) ? date.slice(0, 7) : undefined);
  const source = useCalendarFile<CalendarMonth>(local ? undefined : month, data.version);
  const notices = local ?? source.data?.notices;
  const regions = f.region === 'all' ? [] : f.region.split(',').map(shortRegion);
  const labels = [
    ...regions,
    ...[f.tag, f.type, f.extraTag, f.route].filter((v) => v !== 'all').flatMap((v) => v.split(',')),
  ];
  const onUnit = (u: Unit) => {
    const sample = all.filter((d) => d.item.school === u.slug);
    navigate({
      view: 'calendar',
      span: 'month',
      unit: u.slug,
      category: 'all',
      focus: '',
      date: bestDate(sample, opened?.day ?? (national ? today : date)),
    });
    window.scrollTo({ top: 0 });
  };
  const goDay = (d: Dot) => {
    navigate({ view: 'calendar', date: d.day, span: 'month', focus: d.item.id, category: 'all' });
    window.scrollTo({ top: 0 });
  };
  const drill = (month: string, kind: Kind) => {
    const matches = all.filter((d) => d.day.startsWith(month) && d.item.kind === kind);
    navigate({
      view: 'calendar',
      span: 'month',
      unit: '',
      date: peakOf(matches)?.[0] ?? month + '-01',
      category: kind,
      focus: '',
    });
    window.scrollTo({ top: 0 });
  };
  const highlight = (type: Kind) =>
    set({
      category: type,
      focus: '',
      date: withinPeriod(type === 'all' ? all : all.filter((d) => d.item.kind === type), date, f.span === 'week'),
    });
  const home = () => reset();
  return (
    <CalendarContext.Provider
      value={{
        lookup,
        today,
        now,
        months: data.months,
        notices,
        registrationOnly: !!local,
        unit: unit ? unit.slug : undefined,
        focus: focused,
      }}
    >
      <section className="flex min-w-0 flex-col gap-3" aria-label={national ? '全国进度' : '招生月历'}>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-caption-1-regular text-text-secondary">
          {unit && (
            <Button
              size="xs"
              variant="secondary"
              trailingIcon={RiCloseLine}
              aria-label={'清除单校筛选，' + unit.name}
              onClick={() => set({ unit: '', focus: '' })}
            >
              {unit.name}
            </Button>
          )}
          <span>
            {SITE.year} 级 ·{' '}
            {local || f.audience === 'domestic'
              ? '国内考生'
              : f.audience === 'international'
                ? '国际 / 港澳台'
                : '全部考生'}
          </span>
          {labels.length > 0 && <span>{labels.join(' · ')}</span>}
          {f.followed && <span>只看关注</span>}
          {selected && !local && (
            <Button size="xs" variant="ghost" className={quietButton} leadingIcon={RiRestartLine} onClick={home}>
              重置
            </Button>
          )}
          {unit && <span>本校日程 · {unique(dots.map((d) => d.day)).length} 天有安排</span>}
          {local ? (
            <span className="ms-auto">仅列匹配专业的普通报名截止，推测院系与校级时间请查目录。</span>
          ) : (
            <span className="ms-auto">按北京时间统计 · 以招生单位原文为准</span>
          )}
        </div>
        {f.focus && !focused && (
          <p className="text-body-2-regular text-status-orange-text" role="status">
            这项安排可能已调整，请核对当日名单或重新搜索。
          </p>
        )}
        {source.failed && !opened && (
          <div
            role="alert"
            className="flex flex-wrap items-center gap-2 text-body-2-regular text-status-orange-text"
          >
            本月通知暂时无法加载，仍可查看日期。
            <Button size="xs" variant="secondary" onClick={source.retry}>
              重试
            </Button>
            <Button size="xs" variant="secondary" onClick={() => location.reload()}>
              刷新数据
            </Button>
          </div>
        )}
        {national ? (
          <National
            scope={schools}
            all={all}
            items={items}
            now={now}
            filters={f}
            onGroup={(group) => set({ group })}
            onReset={home}
            onRegion={(region) => set({ region, group: 'open' })}
            onUnit={onUnit}
            onDrill={drill}
            onOpen={setOpened}
          />
        ) : !dots.length && all.length && kind !== 'all' ? (
          <div className={cx(panel, 'flex flex-col items-center gap-4 p-6 text-body-regular text-text-secondary')}>
            <KindTabs kind={kind} onKind={highlight} />
            <p role="status">当前范围内没有收录{KIND_LABEL[kind]}时间。</p>
            <Button size="small" variant="secondary" onClick={() => highlight('all')}>
              查看全部事项
            </Button>
          </div>
        ) : !dots.length ? (
          <div className={panel}>
            <Empty onReset={home}>
              {local
                ? '当前专业和筛选条件下没有可展示的普通报名日期，可返回院校名单查看校级通知。'
                : f.followed
                  ? '关注范围内暂无匹配事项。请检查关注的院校及筛选条件。'
                  : '没有匹配的时间节点，可更换关键词或放宽筛选。'}
            </Empty>
          </div>
        ) : (
          <MonthView
            date={date}
            kind={kind}
            dots={dots}
            week={f.span === 'week'}
            onWeek={(week) => navigate({ span: week ? 'week' : 'month', date, focus: '' })}
            onKind={highlight}
            onDate={(day) => set({ date: day, focus: '' })}
            onClear={home}
            onOpen={setOpened}
            onUnit={onUnit}
          />
        )}
      </section>
      <Details
        dot={opened}
        onClose={() => setOpened(undefined)}
        onUnit={onUnit}
        onDate={national ? goDay : undefined}
        failed={source.failed}
        retry={source.retry}
      />
    </CalendarContext.Provider>
  );
}
