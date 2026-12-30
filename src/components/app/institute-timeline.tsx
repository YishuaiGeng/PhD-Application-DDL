import { RiCalendarScheduleLine, RiExternalLinkLine } from '@remixicon/react';
import { Chip } from '@/components/base/badges/chip';
import { Button, ButtonLink } from '@/components/base/buttons/button';
import { useNow } from '@/hooks/use-now';
import {
  compareDeadlines, endInstant, formatEnd, formatStart, KIND_LABEL, schoolPath, schoolSummary, startInstant, windowState,
  type DeadlineItem, type DeadlineSchool,
} from '@/lib/deadline';
import { activeCount, pickBatch, visibleBatches, type Partner } from '@/lib/institute';
import { compareStates, stateOf, type RowState } from '@/lib/major';
import { withBase } from '@/lib/url';
import { Countdown, exportItem, ItemChips, scopeText } from './deadline-row';
import { Providers } from './providers';
import { SchoolBadges } from '@/components/app/school-badges';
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
                {item.start && moment(formatStart(item.start))}
                {item.startOnly ? ' 开始' : <>{item.start && ' 至 '}{moment(formatEnd(item.end))}{!item.start && ' 截止'}</>}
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

/** joint：列出全部联培专项；否则每所高校只列一个最值得看的普通批次 */
function PartnerGroups({ partners, joint, now }: { partners: Partner[]; joint: boolean; now: number }) {
  const rows = partners
    .map(({ school, batches }) => {
      const shown = joint ? visibleBatches(batches, now) : [pickBatch(batches, now)].filter((item) => item !== undefined);
      const [batch] = shown;
      const state: RowState = batch ? stateOf(batch.window, now) : 'none';
      const at = state === 'open' ? endInstant(batch!.window.end!) : state === 'upcoming' ? startInstant(batch!.window.start!) : 0;
      return { school, shown, state, at, more: joint ? 0 : activeCount(batches, now) - (state === 'open' || state === 'upcoming' ? 1 : 0) };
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
          {group.map(({ school, shown, more }) => (
            <li key={school.slug} className="grid gap-x-6 gap-y-3 px-4 py-4 sm:px-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
              <div className="flex min-w-0 flex-col gap-1.5 self-start">
                <div className="flex items-center gap-3">
                  <SchoolLogo slug={school.slug} logoKind={school.logoKind} />
                  <div className="min-w-0">
                    <a href={withBase(schoolPath(school))} className="text-body-semibold text-text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring">{school.name}</a>
                    <p className="text-body-2-regular text-text-secondary">{schoolSummary(school, { showLevel: false })}</p>
                  </div>
                </div>
                <SchoolBadges school={school} />
              </div>
              {shown.length > 0
                ? (
                  <ul className="flex flex-col gap-3">
                    {shown.map(({ window, colleges, schoolWide }) => (
                      <li key={`${window.label}${window.end}${colleges.join()}`}>
                        <WindowLine window={window} now={now} remarks={[scopeText({ departments: colleges, schoolWide }), ...(more > 0 ? [`另有 ${more} 个未截止批次，见院校页`] : [])]} />
                      </li>
                    ))}
                  </ul>
                )
                : <p className="text-body-2-regular text-text-secondary">{joint ? '2027 级联培专项的报名时间尚未收录' : '2027 级普通批次的报名时间尚未收录'}</p>}
            </li>
          ))}
        </ul>
      </section>
    );
  });
}

interface Props {
  school: DeadlineSchool;
  /** 新型学院自己办选拔；其他机构只通过合作高校的联培专项招生 */
  selects: boolean;
  department?: boolean;
  items: DeadlineItem[];
  applyUrl?: string;
  warning: string;
  partnerLabel: string;
  partners: Partner[];
  /** 官方是否公布了完整的合作高校名单 */
  complete: boolean;
  /** 院校数据的核验日期 */
  checkedOn: string;
  initialNow: number;
}

/** 新型学院有两条时间线：自己的选拔，以及合作高校的录取报名。其他机构只有后一条 */
export function InstituteTimeline({ school, selects, department, items, applyUrl, warning, partnerLabel, partners, complete, checkedOn, initialNow }: Props) {
  const now = useNow(initialNow, 60_000);
  return (
    <Providers>
      {selects && <section aria-labelledby="selection-heading" className={panel}>
        <h2 id="selection-heading" className="px-4 py-4 text-title-3-semibold text-text-primary sm:px-6">学院选拔</h2>
        {items.length > 0
          ? <Selection items={items} school={school} applyUrl={applyUrl} now={now} />
          : <p className="border-t border-separator-border px-4 py-8 text-center text-body-regular text-text-secondary">2027 级选拔时间未公布</p>}
      </section>}
      <section aria-labelledby="partner-heading" className={panel}>
        <header className="flex flex-col gap-3 px-4 py-4 sm:px-6">
          <h2 id="partner-heading" className="text-title-3-semibold text-text-primary">{partnerLabel}{selects ? '录取' : department ? '报名' : '联培报名'}</h2>
          <p className="rounded-xl bg-status-yellow-background p-3 text-body-regular text-status-yellow-text">{warning}</p>
          {selects && (
            <p className="text-body-2-regular text-text-secondary">
              还没有被录取的考生，要另外报名下列高校之一。高校各有各的截止时间，有的早于学院选拔结束，不要等选拔结果出来再报。
            </p>
          )}
          <p className="text-body-2-regular text-text-secondary">
            {selects
              ? `每所高校只列一个批次，优先显示未截止和与学院方向相关的，不含联培等专项和非全日制批次。高校数据核验至 ${checkedOn}。`
              : department ? '按高校招生目录中的培养单位报考。具体专业和名额请核对当年目录。'
                : `只列写明本机构的联培专项。${complete ? '' : '目前收录的 2027 级合作名单可能不完整。'}`}
          </p>
        </header>
        <PartnerGroups partners={partners} joint={!selects} now={now} />
      </section>
    </Providers>
  );
}
