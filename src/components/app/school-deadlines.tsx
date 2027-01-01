import { useState } from 'react';
import { RiCalendar2Line } from '@remixicon/react';
import { withBase } from '@/lib/url';
import { Button, ButtonLink } from '@/components/base/buttons/button';
import { Switch } from '@/components/base/switch/switch';
import { useNow } from '@/hooks/use-now';
import { compareDeadlines, windowState, type DeadlineItem, type DeadlineSchool } from '@/lib/deadline';
import { DeadlineDetails } from './deadline-details';
import { DeadlineRow } from './deadline-row';
import { Providers } from './providers';

interface Props {
  items: DeadlineItem[];
  school: DeadlineSchool;
  initialNow: number;
  calendarAudience?: 'domestic' | 'all';
}

const PREVIEW = 8;

/** 院校详情页顶部：这所学校所有未截止的事项 */
export function SchoolDeadlines({ items, school, initialNow, calendarAudience }: Props) {
  const now = useNow(initialNow, 60_000);
  const [international, setInternational] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [opened, setOpened] = useState<DeadlineItem>();
  const active = items
    .filter(({ start, end }) => windowState(start, end, now) !== 'closed')
    .sort((a, b) => compareDeadlines(a, b, now));
  const shown = active.filter(({ audience }) => international || audience === 'domestic');
  return (
    <Providers>
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 pb-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-body-regular text-text-secondary tabular-nums">{shown.length} 项未截止</p>
          {calendarAudience && (
            <ButtonLink
              href={withBase('/?view=calendar&unit=' + encodeURIComponent(school.slug) + (international || calendarAudience === 'all' ? '&audience=all' : ''))}
              leadingIcon={RiCalendar2Line} variant="secondary" size="small"
            >
              本校月历
            </ButtonLink>
          )}
        </div>
        {active.some(({ audience }) => audience === 'international') && (
          <Switch size="sm" isSelected={international} onChange={setInternational}>包含国际 / 港澳台</Switch>
        )}
      </div>
      {shown.length > 0 ? (
        <ul className="divide-y divide-separator-border border-t border-separator-border">
          {(expanded ? shown : shown.slice(0, PREVIEW)).map((item) => <DeadlineRow key={item.id} item={item} school={school} now={now} onOpen={setOpened} hideSchool showKind />)}
        </ul>
      ) : (
        <p className="border-t border-separator-border px-4 py-8 text-center text-body-regular text-text-secondary sm:px-6">
          {active.length > 0
            ? '当前仅有国际或港澳台事项，打开上方开关可查看。'
            : '本站暂未收录仍在进行或即将开始的事项，请查阅招生单位最新通知。'}
        </p>
      )}
      {!expanded && shown.length > PREVIEW && (
        <div className="flex justify-center border-t border-separator-border p-3">
          <Button variant="secondary" size="small" onClick={() => setExpanded(true)}>显示全部 {shown.length} 项</Button>
        </div>
      )}
      <DeadlineDetails item={opened} school={school} now={now} onClose={() => setOpened(undefined)} />
    </Providers>
  );
}
