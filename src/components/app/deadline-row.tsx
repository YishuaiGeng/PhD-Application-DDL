import { RiArrowRightSLine, RiCalendar2Line } from '@remixicon/react';
import { Chip } from '@/components/base/badges/chip';
import { ButtonLink } from '@/components/base/buttons/button';
import { useNow } from '@/hooks/use-now';
import {
  countdown, daysToDue, dueOf, formatEnd, formatStart, hasClock, isStartDue, KIND_LABEL, schoolPath, schoolSummary, urgencyOf, windowState,
  type DeadlineItem, type DeadlineSchool, type Urgency,
} from '@/lib/deadline';
import { itemCalendarPath } from '@/lib/calendar-links';
import { withBase } from '@/lib/url';
import { cx } from '@/utils/cx';
import { FollowButton } from './follow-button';
import { SchoolBadges } from '@/components/app/school-badges';
import { SchoolLogo } from './school-logo';


export const URGENCY_TEXT: Record<Urgency, string> = {
  urgent: 'text-foreground-icon-error',
  warning: 'text-status-orange-text',
  normal: 'text-status-blue-text',
  safe: 'text-text-primary',
  closed: 'text-text-secondary',
};

interface CountdownProps {
  item: Pick<DeadlineItem, 'kind' | 'start' | 'end' | 'startOnly'>;
  initialNow: number;
  large?: boolean;
}

/** 每秒走动的倒计时。官方只写日期时只显示天数，不虚构具体时刻。 */
export function Countdown({ item, initialNow, large = false }: CountdownProps) {
  const now = useNow(initialNow, hasClock(item.end) || (item.start && hasClock(item.start)) ? 1000 : 60_000);
  const due = dueOf(item, now);
  const days = daysToDue(item, now);
  const begins = isStartDue(item, now);
  const tone = URGENCY_TEXT[urgencyOf(due, now, begins)];
  const figure = large ? 'text-display-4-semibold' : 'text-title-3-semibold sm:text-title-2-semibold';
  if (windowState(item.start, item.end, now) === 'closed') {
    return <p className={cx('text-body-medium', tone)}>{item.startOnly ? '已到开始时间' : days < 0 ? `已过 ${-days} 天` : item.kind === 'review' ? '今天已结束' : '今天已截止'}</p>;
  }
  const left = countdown(due, now);
  const target = begins ? '开始' : item.kind === 'review' ? '结束' : '截止';
  return (
    <p role="timer" className={cx('flex items-baseline gap-1 whitespace-nowrap tabular-nums', tone)}>
      {(days > 0 || hasClock(due)) && <span className="text-caption-1-medium">{large || begins ? `距${target}` : '剩'}</span>}
      {hasClock(due) ? (
        <>
          {left.days > 0 && <span className={figure}>{left.days}<span className="text-body-medium"> 天</span></span>}
          <span className={left.days > 0 ? 'text-body-medium' : figure}>{left.clock}</span>
        </>
      ) : (
        <span className={days > 0 || large ? figure : 'text-headline-semibold'}>{days > 0 ? <>{days}<span className="text-body-medium"> 天</span></> : `今天${target}`}</span>
      )}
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


const GRID = 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 px-3 sm:gap-x-4 sm:px-6 lg:gap-x-6';
// 首页批次列最多占三成，避免宽屏上把日期推到列表右侧。
export const ROW_GRID = cx(GRID, 'lg:grid-cols-[minmax(15rem,1fr)_minmax(0,30%)_minmax(8.5rem,0.8fr)_minmax(9.5rem,1.2fr)_2.25rem]');
const SCHOOL_ROW_GRID = cx(GRID, 'lg:grid-cols-[minmax(0,1fr)_max(8.5rem,11.5%)_max(9.5rem,13%)]');

interface RowProps {
  item: DeadlineItem;
  school: DeadlineSchool;
  board?: string;
  now: number;
  onOpen: (item: DeadlineItem) => void;
  /** 院校详情页内不重复显示校名 */
  hideSchool?: boolean;
  showKind?: boolean;
  onCalendar?: (item: DeadlineItem) => void;
}

export function DeadlineRow({ item, school, board, now, onOpen, onCalendar, hideSchool = false, showKind = false }: RowProps) {
  const due = dueOf(item, now);
  const at = isStartDue(item, now) ? formatStart(due) : formatEnd(due);
  const upcoming = item.kind !== 'review' && windowState(item.start, item.end, now) === 'upcoming';
  return (
    <li className={cx('group/row relative py-4 transition-colors duration-150 hover:bg-background-primary-hover', hideSchool ? SCHOOL_ROW_GRID : ROW_GRID)}>
      {!hideSchool && (
        <div className="contents lg:flex lg:min-w-0 lg:flex-col lg:gap-1.5">
          <div className="order-1 flex min-w-0 items-center gap-2 sm:gap-3">
            <SchoolLogo slug={school.slug} logoKind={school.logoKind} noLogo={school.noLogo} className="size-8 sm:size-10" />
            <div className="min-w-0">
              <a
                href={withBase(schoolPath(school))}
                className="relative z-10 text-body-semibold text-text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring sm:text-headline-semibold"
              >
                {school.name}
              </a>
              <p className="text-body-2-regular text-text-secondary">
                {schoolSummary(school, { showLevel: false, board })}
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
          aria-haspopup="dialog"
          className="inline-flex cursor-pointer items-center text-start text-body-medium text-text-primary outline-none after:absolute after:inset-0 group-hover/row:text-link focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-border-focus-ring"
        >
          {item.label}
          <RiArrowRightSLine aria-hidden className="size-4 shrink-0 text-foreground-icon-tertiary rtl:rotate-180" />
        </button>
        <div className="flex max-w-full flex-wrap items-center gap-1.5">
          {showKind && <Chip variant="caption" color="blue" className="py-0.5">{KIND_LABEL[item.kind]}</Chip>}
          {upcoming && <Chip variant="caption" color="cyan" className="py-0.5">{formatStart(item.start!).date.slice(5)} 开始</Chip>}
          <ItemChips item={item} />
          <span className="min-w-0 text-body-2-regular text-text-secondary">{school.institute ? '入选后仍需高校录取' : scopeText(item)}</span>
        </div>
      </div>
      <div className="order-4 col-span-2 flex items-center justify-between gap-1 lg:contents">
        <ButtonLink
          href={withBase(itemCalendarPath(item, now))}
          onClick={onCalendar ? (event) => {
            if (event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
            event.preventDefault();
            onCalendar(item);
          } : undefined}
          aria-label={`查看${school.name}${item.label}的月历，${at.date}`}
          title="在招生月历中查看"
          variant="ghost"
          className="relative z-10 h-auto min-w-0 justify-start bg-transparent p-0 text-start text-body-medium text-text-primary hover:text-link [&>span]:min-w-0 [&>span]:p-0"
        >
          <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums lg:flex-col lg:items-start">
            <span className="inline-flex items-center gap-1">{at.date}<RiCalendar2Line aria-hidden className="size-3.5 shrink-0 text-foreground-icon-tertiary" /></span>
            <span className="text-body-2-regular text-text-secondary">{at.weekday} {at.time ?? '未写明时刻'}</span>
          </span>
        </ButtonLink>
        {!hideSchool && <div className="relative z-10 flex justify-end lg:order-last">
          <FollowButton compact slug={school.slug} name={school.name} />
        </div>}
      </div>
      <div className="order-2 justify-self-end lg:order-none lg:justify-self-start"><Countdown item={item} initialNow={now} /></div>
    </li>
  );
}
