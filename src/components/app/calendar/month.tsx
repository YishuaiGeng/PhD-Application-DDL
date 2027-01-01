import { useEffect, useRef, useState, type ReactNode } from 'react';
import { parseDate } from '@internationalized/date';
import {
  RiArrowDownLine,
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiArrowUpLine,
  RiCalendar2Line,
  RiStarFill,
} from '@remixicon/react';
import { shiftDay, weekOf } from '@/lib/calendar';
import { WeekGrid } from './week';
import { DateCalendar } from '@/components/base/date-picker/date-calendar';
import { Button } from '@/components/base/buttons/button';
import { SegmentedControl, SegmentedControlItem } from '@/components/base/segmented-control/segmented-control';
import { ScrollFade, useScrollFade } from '@/components/foundations/scroll-fade/scroll-fade';
import { SchoolLogo } from '@/components/app/school-logo';
import { useFollows } from '@/hooks/use-follows';
import { FilterSelect } from '@/components/app/filters';
import { panel, quietButton, resultTarget } from '@/components/app/styles';
import { cx } from '@/utils/cx';
import { KIND_LABEL } from '@/lib/deadline';
import {
  daysOf,
  group,
  groupedDay,
  kinds,
  monthTitle,
  multipleCategories,
  peakOf,
  shiftMonth,
  shortDay,
  unique,
  unitsOf,
  weekday,
  type Dot,
  type Kind,
  type Unit,
} from '@/lib/calendar';
import { Empty, GroupRows, KindMark, KindTabs, Name, Single, shortName } from './parts';
import { useCalendar } from './context';

type Selection = {
  date: string;
  kind: Kind;
  dots: Dot[];
  week: boolean;
  onWeek: (v: boolean) => void;
  onKind: (k: Kind) => void;
  onDate: (d: string) => void;
  onOpen: (d: Dot) => void;
  onUnit: (s: Unit) => void;
  onClear: () => void;
};
const emptyDots: Dot[] = [];
function scrollToSection(section: HTMLElement | null) {
  section?.focus({ preventScroll: true });
  section?.scrollIntoView({ block: 'start' });
}

function DayBody({
  day,
  dots,
  selected,
  focus,
  other,
  hovered,
}: {
  day: string;
  dots: Dot[];
  selected: boolean;
  focus: boolean;
  other: boolean;
  hovered: boolean;
}) {
  const { isFollowed } = useFollows();
  const { lookup, today: reference } = useCalendar();
  const groups = groupedDay(dots, isFollowed);
  const hasStar = groups.some(([s]) => isFollowed(s));
  const d = Number(day.slice(8));
  if (other)
    return (
      <div
        className="h-19 border-t border-e border-separator-border bg-background-secondary-default/60 sm:h-24"
        aria-hidden
      />
    );
  return (
    <div
      data-date={day}
      className={cx(
        'relative flex h-19 min-w-0 cursor-pointer flex-col gap-1 border-t border-e border-separator-border px-0.5 pt-1 transition-colors sm:h-24 sm:pt-1.5 md:px-1.5 lg:px-0.5 xl:px-1.5 2xl:px-2.5',
        hovered && !selected && 'bg-background-secondary-hover',
        selected && 'bg-accent-500/10 ring-2 ring-accent-500 ring-inset',
        focus && 'z-10 ring-2 ring-inset ring-border-focus-ring',
      )}
    >
      <div className="flex items-center justify-center gap-1 sm:justify-between">
        <span
          className={cx(
            'inline-flex size-6 items-center justify-center rounded-full text-body-medium tabular-nums',
            selected
              ? 'bg-accent-600 text-text-white'
              : day === reference
                ? 'bg-status-blue-background text-status-blue-text'
                : groups.length
                  ? 'text-text-primary'
                  : 'text-text-tertiary',
          )}
        >
          {d}
        </span>
        {hasStar && (
          <RiStarFill
            aria-hidden
            className="absolute end-0.5 top-1 size-2.5 text-status-orange-text sm:static sm:me-auto sm:size-3.5"
          />
        )}
        {!!groups.length && (
          <span
            className={cx(
              'hidden text-caption-1-medium tabular-nums sm:block',
              selected ? 'text-status-blue-text' : 'text-text-secondary',
            )}
          >
            {groups.length} 所
          </span>
        )}
      </div>
      {groups.slice(0, 2).map(([slug, entries], index) => {
        const unit = lookup.get(slug)!;
        const present = unique(entries.map((r) => r.item.kind));
        return (
          <div
            key={slug}
            className={cx(
              'flex min-w-0 items-center justify-center gap-0.5 sm:justify-start md:gap-1 lg:gap-0.5 xl:gap-1',
              index === 1 && 'hidden sm:flex',
            )}
            title={
              unit.name + ' · ' + present.map((k) => KIND_LABEL[k]).join(' / ') + ' · ' + entries.length + ' 项'
            }
          >
            <SchoolLogo
              {...unit}
              className="size-5 rounded-full p-0 sm:size-4.5 md:size-5.5 lg:size-4.5 xl:size-5.5"
            />
            <span className="hidden min-w-0 flex-1 truncate text-caption-2-medium text-text-primary sm:inline md:text-caption-1-medium lg:text-caption-2-medium xl:text-caption-1-medium 2xl:text-body-2-medium">
              {shortName(unit.name)}
            </span>
            <span className="hidden gap-0.5 min-[355px]:flex">
              <KindMark kind={present[0]} compact />
              {present.length > 1 && (
                <span className="hidden text-caption-2-medium text-text-secondary sm:inline">+</span>
              )}
            </span>
          </div>
        );
      })}
      {groups.length > 0 && (
        <div className="flex items-center justify-center gap-0.5 text-caption-2-medium text-text-secondary sm:hidden">
          <span>{groups.length} 所</span>
        </div>
      )}
    </div>
  );
}
function Scroller({ children }: { children: ReactNode }) {
  const fade = useScrollFade();
  return (
    <div className="relative min-h-0 flex-1">
      <div
        tabIndex={0}
        aria-label="当日事项列表"
        role="region"
        className="h-full divide-y divide-separator-border overflow-y-auto overscroll-contain outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring"
        onScroll={fade.onScroll}
      >
        {children}
      </div>
      <ScrollFade progress={fade.progress} />
    </div>
  );
}
function Agenda({
  date,
  dots,
  onOpen,
  onUnit,
  onClear,
  onDate,
  all,
  back,
  scoped,
  week,
}: { date: string; dots: Dot[]; all: Dot[]; back: () => void; scoped?: number; week: boolean } & Pick<
  Selection,
  'onOpen' | 'onUnit' | 'onClear' | 'onDate'
>) {
  const { isFollowed } = useFollows();
  const { lookup, unit, focus } = useCalendar();
  const [requested, setMode] = useState('school');
  const multi = scoped !== undefined ? [] : multipleCategories(dots);
  const mode = requested === 'multi' && !multi.length ? 'school' : requested;
  const grouped = groupedDay(dots, isFollowed);
  const picked = focus && dots.find((d) => d.item.id === focus);
  if (picked) {
    const index = grouped.findIndex(([slug]) => slug === picked.item.school);
    const [, entries] = grouped[index];
    grouped.splice(index, 1);
    grouped.unshift([picked.item.school, [picked, ...entries.filter((d) => d !== picked)]]);
  }
  const unknown = dots.filter((d) => !d.time).length;
  const next = all.find((d) => d.day > date)?.day;
  const prev = [...all].reverse().find((d) => d.day < date)?.day;
  const nearest = next ?? prev;
  const entries = (
    <>
      {!dots.length && (
        <Empty onReset={!nearest ? onClear : undefined}>
          <p>当天未收录符合条件的事项</p>
          {nearest && (
            <Button className="mt-3" variant="secondary" onClick={() => onDate(nearest)}>
              查看{shortDay(nearest)}的安排
            </Button>
          )}
        </Empty>
      )}
      {mode !== 'time'
        ? (mode === 'multi' ? multi : grouped).map(([slug, list]) => (
            <GroupRows
              expandedInitially={!!unit || scoped !== undefined}
              unit={lookup.get(slug)!}
              dots={list}
              key={slug}
              onOpen={onOpen}
              onUnit={unit ? undefined : onUnit}
              wide={!week}
            />
          ))
        : dots.map((d) => (
            <div
              className={cx(
                'flex flex-col gap-2 px-4 py-3',
                !week && 'lg:grid lg:grid-cols-[minmax(9rem,1fr)_minmax(0,4fr)] lg:items-start lg:gap-x-4 lg:py-2',
              )}
              key={d.id}
            >
              <Name unit={lookup.get(d.item.school)!} wide={!week} />
              <Single dot={d} onOpen={onOpen} wide={!week} />
            </div>
          ))}
    </>
  );
  const listKey = date + mode + dots.map((d) => d.id).join('');
  return (
    <div className={cx(panel, 'flex min-w-0 flex-col', week && 'h-124 lg:absolute lg:inset-0 lg:h-auto')}>
      <div className="flex flex-col gap-2 border-b border-separator-border p-4">
        <div className="flex flex-wrap items-baseline gap-2">
          <h2 className="text-title-3-semibold" aria-live="polite">
            {shortDay(date)} <span className="text-body-medium text-text-secondary">{weekday(date)}</span>
          </h2>
          <span className="text-body-2-medium text-text-secondary">
            {grouped.length} 所 · {dots.length} 项
          </span>
          {scoped !== undefined && (
            <Button size="xs" variant="secondary" onClick={() => onDate(date)}>
              当天全部 {scoped} 所
            </Button>
          )}
          <Button
            variant="ghost"
            size="small"
            leadingIcon={RiArrowUpLine}
            className={cx(quietButton, 'ms-auto', week && 'lg:hidden')}
            onClick={back}
          >
            {week ? '返回周对照' : '返回月历'}
          </Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-1">
          <SegmentedControl
            aria-label="当天排列"
            className={cx('w-full', !week && 'sm:w-auto')}
            selectedKeys={[mode]}
            onSelectionChange={(k) => setMode(String([...k][0]))}
          >
            <SegmentedControlItem id="school" className="flex-1 px-1 text-body-2-medium">
              按院校
            </SegmentedControlItem>
            <SegmentedControlItem id="time" className="flex-1 px-1 text-body-2-medium">
              按时间
            </SegmentedControlItem>
            {!!multi.length && (
              <SegmentedControlItem id="multi" className="flex-1 px-1 text-body-2-medium">
                同校多类 {multi.length}
              </SegmentedControlItem>
            )}
          </SegmentedControl>
          <p className="mt-1 text-caption-1-regular text-text-secondary">
            {mode === 'multi'
              ? '同校有多类事项，可能涉及不同学院或批次。'
              : mode === 'time'
                ? '已写时刻的在前，' + unknown + ' 项未写时刻。'
                : kinds
                    .map((k) => [KIND_LABEL[k], dots.filter((d) => d.item.kind === k).length] as const)
                    .filter(([, n]) => n)
                    .map(([label, n]) => label + ' ' + n)
                    .join(' · ')}
          </p>
        </div>
      </div>
      {week ? (
        <Scroller key={listKey}>{entries}</Scroller>
      ) : (
        <div key={listKey} className="divide-y divide-separator-border">
          {entries}
        </div>
      )}
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-separator-border px-2 py-2">
        <Button
          variant="ghost"
          size="small"
          leadingIcon={RiArrowLeftSLine}
          className={quietButton}
          disabled={!prev}
          onClick={() => prev && onDate(prev)}
        >
          {prev ? shortDay(prev) : '此前无记录'}
        </Button>
        <span className="text-caption-1-regular text-text-secondary">有事项的日期</span>
        <Button
          variant="ghost"
          size="small"
          trailingIcon={RiArrowRightSLine}
          className={quietButton}
          disabled={!next}
          onClick={() => next && onDate(next)}
        >
          {next ? shortDay(next) : '此后无记录'}
        </Button>
      </div>
    </div>
  );
}
export function MonthView({ date, kind, dots, week, onWeek, onKind, onDate, onOpen, onUnit, onClear }: Selection) {
  const { months: allMonths, today: reference, registrationOnly, focus: linked } = useCalendar();
  const monthOptions = allMonths.map((m) => [m, monthTitle(m)] as const);
  const maxMonth = allMonths.at(-1)!;
  const minDate = parseDate(allMonths[0] + '-01'),
    maxDate = parseDate(maxMonth + '-' + daysOf(maxMonth));

  const month = date.slice(0, 7);
  const days = group(
    dots.filter((d) => d.day.startsWith(month)),
    (d) => d.day,
  );
  const entries = Array.from(days.values()).flat();
  const peak = peakOf(entries);
  const [focus, setFocus] = useState(parseDate(date));
  const [chosen, setChosen] = useState<{ day: string; slug?: string }>();
  const weekdays = weekOf(date);
  const weekTarget = (n: number) => shiftDay(weekdays[0], 7 * n);
  const nextWeek = dots.find((d) => d.day > weekdays[6])?.day;
  const prevWeek = [...dots].reverse().find((d) => d.day < weekdays[0])?.day;
  function step(n: number) {
    const first = weekTarget(n),
      end = shiftDay(first, 6);
    const target = dots.find((d) => d.day >= first && d.day <= end)?.day;
    setChosen(undefined);
    onDate(target ?? (first < minDate.toString() ? minDate.toString() : first));
  }
  useEffect(() => setFocus(parseDate(date)), [date]);
  const agenda = useRef<HTMLElement>(null),
    top = useRef<HTMLElement>(null);
  useEffect(() => {
    if (linked && (!week || !matchMedia('(min-width:64rem)').matches)) scrollToSection(agenda.current);
  }, [linked, week]);
  function choose(m: string) {
    const first = dots.find((d) => d.day.startsWith(m))?.day;
    onDate(first ?? m + '-01');
  }
  function jump(day: string, slug?: string) {
    setChosen({ day, slug });
    onDate(day);
    if (!week || !matchMedia('(min-width:64rem)').matches)
      requestAnimationFrame(() => scrollToSection(agenda.current));
  }
  const today = days.get(date) ?? emptyDots;
  const selected =
    week && chosen?.day === date && today.some((d) => d.item.school === chosen.slug) ? chosen.slug : undefined;
  const focused = days.get(focus.toString()) ?? emptyDots;
  const description = focused.length
    ? [
        unitsOf(focused).size + ' 所',
        focused.length + ' 项',
        ...kinds.flatMap((k) => {
          const count = focused.filter((d) => d.item.kind === k).length;
          return count ? [KIND_LABEL[k] + count + ' 项'] : [];
        }),
      ].join('，')
    : '未收录符合条件的事项';
  const nextMonth =
    dots.find((d) => d.day.slice(0, 7) > month)?.day ??
    [...dots].reverse().find((d) => d.day.slice(0, 7) < month)?.day;
  return (
    <div className={cx(
      'grid min-w-0 gap-4',
      week && 'lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem] 2xl:grid-cols-[minmax(0,1fr)_24rem]',
    )}>
      <section
        ref={top}
        tabIndex={-1}
        className={cx(panel, 'min-w-0', resultTarget)}
        aria-label={week ? '本周院校对照' : '全国招生月历'}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 sm:px-4">
          {week ? (
            <div className="flex items-center gap-1">
              <Button
                iconOnly
                variant="ghost"
                size="small"
                className={quietButton}
                leadingIcon={RiArrowLeftSLine}
                aria-label="上一周"
                disabled={weekdays[0] <= minDate.toString()}
                onClick={() => step(-1)}
              />
              <span className="text-body-medium">
                {shortDay(weekdays[0])} 至 {shortDay(weekdays[6])}
              </span>
              <Button
                iconOnly
                variant="ghost"
                size="small"
                className={quietButton}
                leadingIcon={RiArrowRightSLine}
                aria-label="下一周"
                disabled={weekdays[6] >= maxDate.toString()}
                onClick={() => step(1)}
              />
              <Button
                size="xs"
                variant="secondary"
                onClick={() => {
                  setChosen(undefined);
                  onWeek(false);
                }}
              >
                返回月历
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <Button
                iconOnly
                variant="ghost"
                size="small"
                className={quietButton}
                leadingIcon={RiArrowLeftSLine}
                aria-label="上一月"
                disabled={month === allMonths[0]}
                onClick={() => choose(shiftMonth(month, -1))}
              />
              <FilterSelect
                hideLabel
                label="选择月份"
                options={monthOptions}
                value={month}
                onChange={choose}
                className="w-36"
              />
              <Button
                iconOnly
                variant="ghost"
                size="small"
                className={quietButton}
                leadingIcon={RiArrowRightSLine}
                aria-label="下一月"
                disabled={month === maxMonth}
                onClick={() => choose(shiftMonth(month, 1))}
              />
              <Button
                variant="ghost"
                size="small"
                className={cx(quietButton, 'max-[355px]:hidden')}
                aria-label="回到今天"
                disabled={!allMonths.includes(reference.slice(0, 7))}
                onClick={() => onDate(reference)}
              >
                今天
              </Button>
            </div>
          )}
          {registrationOnly ? (
            <span className="text-body-2-medium text-text-secondary">仅普通报名截止</span>
          ) : (
            <KindTabs kind={kind} onKind={onKind} />
          )}
        </div>
        {week ? (
          <WeekGrid
            key={weekdays[0] + kind}
            date={date}
            dots={dots}
            unit={selected}
            onSelect={jump}
            onClear={onClear}
          />
        ) : (
          <>
            <div className="flex min-h-9 flex-wrap items-center gap-x-3 gap-y-1 border-b border-separator-border px-4 pb-2 text-body-2-regular text-text-secondary">
              <p>
                本月 <b className="text-body-medium text-text-primary">{unitsOf(entries).size} 所</b> ·{' '}
                {entries.length} 项 · {days.size} 天有安排
              </p>
              {peak ? (
                <Button
                  variant="ghost"
                  size="xs"
                  className="ms-auto h-7 bg-status-blue-background text-status-blue-text"
                  onClick={() => jump(peak[0])}
                >
                  最集中 · {shortDay(peak[0])} {peak[1].length} 项
                </Button>
              ) : nextMonth ? (
                <Button variant="secondary" size="xs" onClick={() => onDate(nextMonth)}>
                  看{shortDay(nextMonth)}的安排
                </Button>
              ) : null}
              <Button
                size="xs"
                variant="secondary"
                leadingIcon={RiCalendar2Line}
                onClick={() => {
                  setChosen(undefined);
                  onWeek(true);
                }}
              >
                本周对照
              </Button>
            </div>
            <div className="sr-only" role="status" aria-atomic="true">
              {shortDay(focus.toString())}，{description}
            </div>
            {!dots.length ? (
              <Empty onReset={onClear}>没有符合条件的事项。请更换关键词、筛选条件或先关注院校。</Empty>
            ) : (
              <DateCalendar
                aria-label={monthTitle(month) + '招生月历'}
                firstDayOfWeek="mon"
                fullWidth
                showToday={false}
                minValue={minDate}
                maxValue={maxDate}
                value={parseDate(date)}
                focusedValue={focus}
                onChange={(d) => d && jump(d.toString())}
                onFocusChange={(d) => {
                  setFocus(d);
                  if (!d.toString().startsWith(month)) onDate(d.toString());
                }}
                cellLabel={(key) => {
                  const list = days.get(key) ?? emptyDots;
                  return (
                    key +
                    '，' +
                    unitsOf(list).size +
                    ' 所，' +
                    list.length +
                    ' 项，' +
                    kinds.map((k) => KIND_LABEL[k] + list.filter((d) => d.item.kind === k).length).join('，')
                  );
                }}
                renderCell={(c) => (
                  <DayBody
                    day={c.date.toString()}
                    dots={days.get(c.date.toString()) ?? emptyDots}
                    selected={c.isSelected}
                    focus={c.isFocusVisible}
                    other={c.isOutsideMonth}
                    hovered={c.isHovered}
                  />
                )}
              />
            )}
          </>
        )}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-separator-border px-3 py-2.5 text-caption-1-regular text-text-secondary sm:px-4">
          {week ? (
            <>
              <p>点数字查该校当天事项，点日期看全部。关注优先，再按有安排的天数排序。</p>
              {!dots.some((d) => d.day >= weekdays[0] && d.day <= weekdays[6]) && (nextWeek || prevWeek) && (
                <Button variant="secondary" size="xs" onClick={() => onDate((nextWeek ?? prevWeek)!)}>
                  跳到{shortDay((nextWeek ?? prevWeek)!)}
                </Button>
              )}
            </>
          ) : (
            <>
              <p className="sm:hidden">每格预览一所，点日期看完整名单。</p>
              <p className="hidden sm:block">每格预览两所，优先显示已关注单位。＋ 表示同校有多类事项。</p>
            </>
          )}
          <p className="ms-auto">均为北京时间</p>
          {!week && (
            <Button
              variant="ghost"
              size="xs"
              className={quietButton}
              trailingIcon={RiArrowDownLine}
              onClick={() => scrollToSection(agenda.current)}
            >
              查看{shortDay(date)}明细
            </Button>
          )}
        </div>
      </section>
      <aside ref={agenda} aria-label="当天明细" tabIndex={-1} className={cx('relative min-w-0 rounded-3xl', resultTarget)}>
        <Agenda
          week={week}
          key={linked || selected || 'all'}
          date={date}
          dots={selected ? today.filter((d) => d.item.school === selected) : today}
          scoped={selected ? unitsOf(today).size : undefined}
          all={dots}
          onOpen={onOpen}
          onUnit={onUnit}
          onClear={onClear}
          onDate={(d) => {
            setChosen(undefined);
            onDate(d);
            if (!week) requestAnimationFrame(() => scrollToSection(agenda.current));
          }}
          back={() => scrollToSection(top.current)}
        />
      </aside>
    </div>
  );
}
