import { RiCalendarScheduleLine } from '@remixicon/react';
import { Chip } from '@/components/base/badges/chip';
import { Button } from '@/components/base/buttons/button';
import { useNow } from '@/hooks/use-now';
import {
  countdown, daysLeft, dueOf, formatEnd, formatStart, hasClock, KIND_LABEL, schoolPath, schoolSummary, urgencyOf, windowState,
  type DeadlineItem, type DeadlineSchool, type Urgency,
} from '@/lib/deadline';
import { buildIcs, downloadIcs } from '@/lib/ics';
import { withBase } from '@/lib/url';
import { cx } from '@/utils/cx';
import { FollowButton } from './follow-button';
import { SchoolBadges } from '@/components/app/school-badges';
import { SchoolLogo } from './school-logo';
import { quietButton } from './styles';

export const URGENCY_TEXT: Record<Urgency, string> = {
  urgent: 'text-foreground-icon-error',
  warning: 'text-status-orange-text',
  normal: 'text-status-blue-text',
  safe: 'text-text-primary',
  closed: 'text-text-secondary',
};

interface CountdownProps {
  item: Pick<DeadlineItem, 'kind' | 'start' | 'end'>;
  initialNow: number;
  large?: boolean;
}

/** 每秒走动的倒计时。官方只写日期时只显示天数，不虚构具体时刻。 */
export function Countdown({ item, initialNow, large = false }: CountdownProps) {
  const now = useNow(initialNow);
  const due = dueOf(item, now);
  const days = daysLeft(due, now);
  const tone = URGENCY_TEXT[urgencyOf(due, now)];
  const figure = large ? 'text-display-4-semibold' : 'text-title-2-semibold';
  if (windowState(item.start, item.end, now) === 'closed') {
    return <p className={cx('text-headline-medium', tone)}>{days < 0 ? `已过 ${-days} 天` : '今天已截止'}</p>;
  }
  const left = countdown(due, now);
  return (
    <p role="timer" className={cx('flex items-baseline gap-1.5 whitespace-nowrap tabular-nums', tone)}>
      {hasClock(due) ? (
        <>
          {left.days > 0 && <span className={figure}>{left.days}<span className="text-body-medium"> 天</span></span>}
          <span className={left.days > 0 ? 'text-body-medium' : figure}>{left.clock}</span>
        </>
      ) : (
        <span className={figure}>{days > 0 ? <>{days}<span className="text-body-medium"> 天</span></> : '今天'}</span>
      )}
      {due !== item.end && <span className="text-caption-1-medium">后开始</span>}
    </p>
  );
}

export function scopeText({ departments, schoolWide }: Pick<DeadlineItem, 'departments' | 'schoolWide'>) {
  if (!departments.length) return '校级通知';
  const names = departments.length > 2 ? `${departments[0]} 等 ${departments.length} 个院系` : departments.join('、');
  return schoolWide ? `校级通知，含${names}` : names;
}

export function ItemChips({ item }: { item: DeadlineItem }) {
  return (
    <>
      {item.tentative && <Chip variant="caption" color="yellow" className="py-0.5">暂定</Chip>}
      {item.audience === 'international' && <Chip variant="caption" color="purple" className="py-0.5">国际 / 港澳台</Chip>}
      {item.routes.map((route) => <Chip key={route} variant="caption" color="soft" className="py-0.5">{route}</Chip>)}
    </>
  );
}

export function exportItem(item: DeadlineItem, school: DeadlineSchool) {
  downloadIcs(`${school.name}-${item.label}.ics`, buildIcs([item], () => school.name));
}

const GRID = 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 sm:px-6 lg:gap-x-6';
export const ROW_GRID = cx(GRID, 'lg:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_8.5rem_9.5rem_4.5rem]');
const SCHOOL_ROW_GRID = cx(GRID, 'lg:grid-cols-[minmax(0,1fr)_8.5rem_9.5rem_2.5rem]');

interface RowProps {
  item: DeadlineItem;
  school: DeadlineSchool;
  now: number;
  onOpen: (item: DeadlineItem) => void;
  /** 院校详情页内不重复显示校名 */
  hideSchool?: boolean;
  showKind?: boolean;
}

export function DeadlineRow({ item, school, now, onOpen, hideSchool = false, showKind = false }: RowProps) {
  const due = dueOf(item, now);
  const at = due === item.end ? formatEnd(due) : formatStart(due);
  const upcoming = item.kind !== 'review' && windowState(item.start, item.end, now) === 'upcoming';
  return (
    <li className={cx('group/row relative py-4 transition-colors duration-150 hover:bg-background-primary-hover', hideSchool ? SCHOOL_ROW_GRID : ROW_GRID)}>
      {!hideSchool && (
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-1.5">
          <div className="order-1 flex min-w-0 items-center gap-3">
            <SchoolLogo slug={school.slug} logoKind={school.logoKind} noLogo={school.noLogo} className="size-10" />
            <div className="min-w-0">
              <a
                href={withBase(schoolPath(school))}
                className="relative z-10 text-headline-semibold text-text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring"
              >
                {school.name}
              </a>
              <p className="text-body-2-regular text-text-secondary">
                {schoolSummary(school, { showLevel: false })}
              </p>
            </div>
          </div>
          <SchoolBadges school={school} className="order-3 col-span-2" />
        </div>
      )}
      <div className={cx('flex min-w-0 flex-col items-start gap-1 lg:order-none lg:col-span-1', hideSchool ? 'order-1' : 'order-3 col-span-2')}>
        {/* after 伪元素铺满整行，点任意空白处都能打开详情 */}
        <button
          type="button"
          onClick={() => onOpen(item)}
          className="cursor-pointer text-start text-body-medium text-text-primary outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-border-focus-ring"
        >
          {item.label}
        </button>
        <div className="flex max-w-full flex-wrap items-center gap-1.5">
          {showKind && <Chip variant="caption" color="blue" className="py-0.5">{KIND_LABEL[item.kind]}</Chip>}
          {upcoming && <Chip variant="caption" color="cyan" className="py-0.5">{formatStart(item.start!).date.slice(5)} 开始</Chip>}
          <ItemChips item={item} />
          <span className="min-w-0 text-body-2-regular text-text-secondary">{school.institute ? '入选后仍需高校录取' : scopeText(item)}</span>
        </div>
      </div>
      <p className="order-4 text-body-medium text-text-primary tabular-nums lg:order-none">
        {at.date}
        <span className="text-body-2-regular text-text-secondary max-lg:ms-2 lg:block">{at.weekday} {at.time ?? '未写明时刻'}</span>
      </p>
      <div className="order-2 justify-self-end lg:order-none lg:justify-self-start"><Countdown item={item} initialNow={now} /></div>
      <div className="relative z-10 order-5 flex justify-end lg:order-none">
        {!hideSchool && <FollowButton compact slug={school.slug} name={school.name} />}
        <Button
          iconOnly
          variant="ghost"
          size="small"
          leadingIcon={RiCalendarScheduleLine}
          aria-label={`把${school.name}${item.label}加入日历`}
          title="加入日历"
          onClick={() => exportItem(item, school)}
          className={quietButton}
        />
      </div>
    </li>
  );
}
