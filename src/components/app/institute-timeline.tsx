import { RiCalendarScheduleLine, RiExternalLinkLine } from '@remixicon/react';
import { Chip } from '@/components/base/badges/chip';
import { Button, ButtonLink } from '@/components/base/buttons/button';
import { useNow } from '@/hooks/use-now';
import {
  compareDeadlines, endInstant, formatEnd, formatStart, KIND_LABEL, schoolPath, schoolSummary, startInstant, windowState,
  type DeadlineItem, type DeadlineSchool,
} from '@/lib/deadline';
import { activeCount, pickBatch, type Partner } from '@/lib/institute';
import { compareStates, stateOf, type RowState } from '@/lib/major';
import { withBase } from '@/lib/url';
import { Countdown, exportItem, ItemChips, scopeText } from './deadline-row';
import { Providers } from './providers';
import { SchoolLogo } from './school-logo';
import { panel } from './styles';
import { WindowLine } from './window-line';

const STATE_LABEL: Record<RowState, string> = { open: '有批次可报名', upcoming: '尚未开始', undated: '时间未定', closed: '已截止', none: '未收录' };

const moment = ({ date, weekday, time }: ReturnType<typeof formatEnd>) => [date, weekday, time].filter(Boolean).join(' ');

function Selection({ items, school, applyUrl, now }: { items: DeadlineItem[]; school: DeadlineSchool; applyUrl?: string; now: number }) {
  return (
    <ul className="divide-y divide-separator-border border-t border-separator-border">
      {[...items].sort((a, b) => compareDeadlines(a, b, now)).map((item) => {
        const state = windowState(item.start, item.end, now);
        return (
          <li key={item.id} className="grid items-start gap-x-8 gap-y-4 px-4 py-5 sm:px-6 md:grid-cols-[minmax(0,1fr)_auto]">
            <div className="flex min-w-0 flex-col gap-2">
              <h3 className="flex flex-wrap items-center gap-1.5 text-headline-semibold text-text-primary">
                {item.label}<Chip variant="caption" color="blue" className="py-0.5">{KIND_LABEL[item.kind]}</Chip><ItemChips item={item} />
              </h3>
              <p className="text-body-regular text-text-primary tabular-nums">
                {item.start && <>{moment(formatStart(item.start))} 至 </>}{moment(formatEnd(item.end))}{!item.start && ' 截止'}
              </p>
              {item.notes.map((note) => <p key={note} className="text-body-2-regular text-text-secondary">{note}</p>)}
            </div>
            <div className="flex flex-col gap-3 md:items-end">
              <Countdown large={item.kind === 'registration' && state !== 'closed'} item={item} initialNow={now} />
              {state !== 'closed' && (
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" leadingIcon={RiCalendarScheduleLine} onClick={() => exportItem(item, school)}>加入日历</Button>
                  {item.kind === 'registration' && applyUrl && (
                    <ButtonLink href={applyUrl} target="_blank" rel="noopener noreferrer" trailingIcon={RiExternalLinkLine}>前往报名系统</ButtonLink>
                  )}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function PartnerGroups({ partners, now }: { partners: Partner[]; now: number }) {
  const rows = partners
    .map(({ school, batches }) => {
      const batch = pickBatch(batches, now);
      const state: RowState = batch ? stateOf(batch.window, now) : 'none';
      const at = state === 'open' ? endInstant(batch!.window.end!) : state === 'upcoming' ? startInstant(batch!.window.start!) : 0;
      return { school, batch, state, at, more: activeCount(batches, now) - (state === 'open' || state === 'upcoming' ? 1 : 0) };
    })
    .sort((a, b) => compareStates(a.state, b.state) || a.at - b.at || (a.school.rank ?? Infinity) - (b.school.rank ?? Infinity));
  const states = [...new Set(rows.map(({ state }) => state))];
  return states.map((state) => {
    const group = rows.filter((row) => row.state === state);
    return (
      <section key={state} aria-label={STATE_LABEL[state]}>
        <h3 className="border-y border-separator-border bg-background-secondary-default px-4 py-2 text-body-2-semibold text-text-primary sm:px-6">
          {STATE_LABEL[state]}<span className="ms-2 font-normal text-text-secondary tabular-nums">{group.length}</span>
        </h3>
        <ul className="divide-y divide-separator-border">
          {group.map(({ school, batch, more }) => (
            <li key={school.slug} className="grid gap-x-6 gap-y-3 px-4 py-4 sm:px-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
              <div className="flex min-w-0 items-center gap-3 self-start">
                <SchoolLogo slug={school.slug} />
                <div className="min-w-0">
                  <a href={withBase(schoolPath(school))} className="text-body-semibold text-text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring">{school.name}</a>
                  <p className="text-body-2-regular text-text-secondary">{schoolSummary(school)}</p>
                </div>
              </div>
              {batch
                ? <WindowLine window={batch.window} now={now} remarks={[scopeText({ departments: batch.colleges, schoolWide: batch.schoolWide }), ...(more > 0 ? [`另有 ${more} 个未截止批次，见院校页`] : [])]} />
                : <p className="text-body-2-regular text-text-secondary">2027 级普通批次的报名时间未收录</p>}
            </li>
          ))}
        </ul>
      </section>
    );
  });
}

interface Props {
  school: DeadlineSchool;
  items: DeadlineItem[];
  applyUrl?: string;
  warning: string;
  partnerLabel: string;
  partners: Partner[];
  /** 院校数据的核验日期 */
  checkedOn: string;
  initialNow: number;
}

/** 两条时间线：机构自己的选拔，以及合作高校的录取报名 */
export function InstituteTimeline({ school, items, applyUrl, warning, partnerLabel, partners, checkedOn, initialNow }: Props) {
  const now = useNow(initialNow, 60_000);
  return (
    <Providers>
      <section aria-labelledby="selection-heading" className={panel}>
        <h2 id="selection-heading" className="px-4 py-4 text-title-3-semibold text-text-primary sm:px-6">学院选拔</h2>
        {items.length > 0
          ? <Selection items={items} school={school} applyUrl={applyUrl} now={now} />
          : <p className="border-t border-separator-border px-4 py-8 text-center text-body-regular text-text-secondary">2027 级选拔时间未公布</p>}
      </section>
      <section aria-labelledby="partner-heading" className={panel}>
        <header className="flex flex-col gap-3 px-4 py-4 sm:px-6">
          <h2 id="partner-heading" className="text-title-3-semibold text-text-primary">{partnerLabel}录取</h2>
          <p className="rounded-xl bg-status-yellow-background p-3 text-body-regular text-status-yellow-text">{warning}</p>
          <p className="text-body-2-regular text-text-secondary">
            还没有被录取的考生，要另外报名下列高校之一。高校各有各的截止时间，有的早于学院选拔结束，不要等选拔结果出来再报。
          </p>
          <p className="text-body-2-regular text-text-secondary">
            每所高校只列一个批次，优先显示未截止和与学院方向相关的，不含联培等专项和非全日制批次。高校数据核验至 {checkedOn}。
          </p>
        </header>
        <PartnerGroups partners={partners} now={now} />
      </section>
    </Providers>
  );
}
