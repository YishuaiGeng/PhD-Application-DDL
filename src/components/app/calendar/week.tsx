import { Fragment, useState } from 'react';
import { RiArrowLeftSLine, RiArrowRightSLine, RiStarFill } from '@remixicon/react';
import { Button } from '@/components/base/buttons/button';
import { HeatmapCell } from '@/components/application/charts/heatmap-chart-card';
import { SchoolLogo } from '@/components/app/school-logo';
import { quietButton } from '@/components/app/styles';
import { useFollows } from '@/hooks/use-follows';
import { KIND_LABEL } from '@/lib/deadline';
import { cx } from '@/utils/cx';
import { compareWeek, kinds, shortDay, weekday, type Dot } from '@/lib/calendar';
import { Empty, shortName } from './parts';
import { useCalendar } from './context';

type Props = {
  date: string;
  dots: Dot[];
  unit?: string;
  onSelect: (day: string, slug?: string) => void;
  onClear: () => void;
};
const size = 8;
const intensity = [
  'bg-background-secondary-default',
  'bg-chart-4/10',
  'bg-chart-4/20',
  'bg-chart-4/35',
  'bg-chart-4/50',
];
const bucket = (n: number) => (n === 0 ? 0 : n === 1 ? 1 : n <= 4 ? 2 : n <= 9 ? 3 : 4);

export function WeekGrid({ date, dots, unit, onSelect, onClear }: Props) {
  const { isFollowed } = useFollows();
  const { lookup } = useCalendar();
  const { days, entries, rows, busy } = compareWeek(dots, date, isFollowed);
  const [page, move] = useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(page, pages - 1);
  const visible = rows.slice(current * size, (current + 1) * size);
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 px-4 pb-3 text-body-2-regular text-text-secondary">
        <span>
          本周 <b className="text-body-medium text-text-primary">{rows.length} 所</b> · {entries.length} 项
        </span>
        {!!busy && <span>{busy} 所在多个日期有安排</span>}
      </div>
      {!rows.length ? (
        <Empty onReset={!dots.length ? onClear : undefined}>本周未收录匹配的事项，可切换周次或返回月历。</Empty>
      ) : (
        <>
          <div className="grid grid-cols-[4rem_repeat(7,minmax(0,1fr))] items-center gap-0.5 px-1 min-[375px]:grid-cols-[5rem_repeat(7,minmax(0,1fr))] min-[375px]:px-2 sm:grid-cols-[9rem_repeat(7,minmax(0,1fr))] sm:gap-1 sm:px-4 xl:grid-cols-[11rem_repeat(7,minmax(0,1fr))]">
            <span className="ps-1 text-caption-1-medium text-text-secondary">院校</span>
            {days.map((day) => (
              <Button
                size="small"
                variant="ghost"
                key={day}
                aria-label={shortDay(day) + '全部事项'}
                aria-pressed={day === date && !unit}
                disabled={!entries.some((d) => d.day === day)}
                className={cx(
                  quietButton,
                  'h-11 px-0 [&>span]:p-0',
                  day === date && 'bg-accent-500/10 text-status-blue-text',
                )}
                onClick={() => onSelect(day)}
              >
                <span className="flex flex-col text-caption-2-medium">
                  <span className="hidden sm:inline">{weekday(day)}</span>
                  <span className="sm:hidden">{weekday(day).slice(-1)}</span>
                  <span className="text-body-medium tabular-nums">{Number(day.slice(-2))}</span>
                </span>
              </Button>
            ))}
            {visible.map((row) => {
              const school = lookup.get(row.slug)!;
              return (
                <Fragment key={row.slug}>
                  <div
                    title={school.name}
                    className={cx(
                      'flex min-w-0 items-center gap-1 text-caption-2-medium sm:gap-2 sm:ps-1 sm:text-body-2-medium',
                      unit === row.slug && 'text-status-blue-text',
                    )}
                  >
                    <SchoolLogo {...school} className="size-4.5 rounded-full p-0 min-[375px]:size-5 sm:size-7" />
                    <span className="truncate">
                      <span className="sm:hidden">{shortName(school.name)}</span>
                      <span className="hidden sm:inline">{school.name}</span>
                    </span>
                    {isFollowed(row.slug) && (
                      <RiStarFill
                        aria-label="已关注"
                        className="hidden size-3 shrink-0 text-status-orange-text sm:block"
                      />
                    )}
                  </div>
                  {days.map((day) => {
                    const tasks = row.days.get(day) ?? [];
                    const types = kinds.filter((k) => tasks.some((d) => d.item.kind === k));
                    const label =
                      school.name +
                      ' · ' +
                      shortDay(day) +
                      ' · ' +
                      tasks.length +
                      ' 项 ' +
                      types.map((k) => KIND_LABEL[k]).join('、');
                    const selected = unit === row.slug && day === date;
                    return (
                      <HeatmapCell
                        key={day}
                        description={label}
                        value={tasks.length}
                        selected={selected}
                        aria-pressed={selected}
                        className={cx('h-11 sm:h-13', intensity[bucket(tasks.length)])}
                        onClick={() => onSelect(day, row.slug)}
                      >
                        <span className="flex flex-col items-center justify-center">
                          <span className="text-body-medium tabular-nums">{tasks.length || '–'}</span>
                          {!!tasks.length && (
                            <span className="hidden text-caption-2-regular sm:block">
                              {types.map((t) => KIND_LABEL[t][0]).join('')}
                            </span>
                          )}
                        </span>
                      </HeatmapCell>
                    );
                  })}
                </Fragment>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 p-3 text-caption-1-regular text-text-secondary">
            <div className="flex items-center gap-2">
              <span>事项</span>
              {['0', '1', '2-4', '5-9', '10+'].map((v, i) => (
                <span key={v} className="inline-flex items-center gap-1">
                  <span className={cx('size-3 rounded-sm', intensity[i])} />
                  {v}
                </span>
              ))}
            </div>
            {pages > 1 && (
              <div className="ms-auto flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="small"
                  iconOnly
                  className={quietButton}
                  leadingIcon={RiArrowLeftSLine}
                  disabled={current === 0}
                  aria-label="上一组院校"
                  onClick={() => move(current - 1)}
                />
                <span aria-live="polite" className="tabular-nums">
                  {current + 1} / {pages}
                </span>
                <Button
                  variant="ghost"
                  size="small"
                  iconOnly
                  className={quietButton}
                  leadingIcon={RiArrowRightSLine}
                  disabled={current + 1 === pages}
                  aria-label="下一组院校"
                  onClick={() => move(current + 1)}
                />
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}
