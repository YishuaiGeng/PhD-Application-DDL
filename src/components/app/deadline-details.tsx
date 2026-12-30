import { RiCalendarScheduleLine, RiExternalLinkLine } from '@remixicon/react';
import type { ReactNode } from 'react';
import { Chip } from '@/components/base/badges/chip';
import { Button, ButtonLink } from '@/components/base/buttons/button';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/base/modal/modal';
import { ProgressTrack } from '@/components/base/progress/progress';
import {
  elapsedPercent, formatEnd, formatStart, isReposted, KIND_LABEL, schoolPath, urgencyOf, windowState, type DeadlineItem, type DeadlineSchool,
} from '@/lib/deadline';
import { withBase } from '@/lib/url';
import { cx } from '@/utils/cx';
import { Countdown, exportItem, ItemChips, URGENCY_TEXT } from './deadline-row';

function Field({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return (
    <div className={cx('flex flex-col gap-1', wide && 'sm:col-span-2')}>
      <dt className="text-body-2-medium text-text-secondary">{label}</dt>
      <dd className="text-body-regular text-text-primary">{children}</dd>
    </div>
  );
}

const moment = ({ date, weekday, time }: ReturnType<typeof formatEnd>, missing: string) =>
  `${date} ${weekday} ${time ?? missing}`;

interface Props {
  item: DeadlineItem | undefined;
  school: DeadlineSchool | undefined;
  now: number;
  onClose: () => void;
}

export function DeadlineDetails({ item, school, now, onClose }: Props) {
  const elapsed = item && windowState(item.start, item.end, now) === 'open' ? elapsedPercent(item.start, item.end, now) : undefined;
  return (
    <Modal size="lg" isOpen={Boolean(item && school)} onOpenChange={(open) => { if (!open) onClose(); }}>
      {item && school && (
        <>
          <ModalHeader title={item.label} description={school.name} closeLabel="关闭" />
          <ModalBody>
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-3 rounded-2xl bg-background-secondary-default p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <Countdown large item={item} initialNow={now} />
                  <div className="flex flex-wrap gap-1.5">
                    <Chip variant="caption" color="blue" className="py-0.5">{KIND_LABEL[item.kind]}</Chip>
                    <ItemChips item={item} />
                  </div>
                </div>
                {elapsed !== undefined && (
                  <>
                    <ProgressTrack percentage={elapsed} className={URGENCY_TEXT[urgencyOf(item.end, now)]} />
                    <p className="text-body-2-regular text-text-secondary tabular-nums">时间已过 {Math.floor(elapsed)}%</p>
                  </>
                )}
              </div>
              {item.tentative && (
                <p className="rounded-xl bg-status-yellow-background p-3 text-body-regular text-status-yellow-text">
                  这个时间仍需确认，请核对下方备注和招生单位的最新通知。
                </p>
              )}
              <dl className="grid gap-4 sm:grid-cols-2">
                <Field label="开始（北京时间）">{item.start ? moment(formatStart(item.start), '（未写明时刻）') : '未收录'}</Field>
                <Field label="截止（北京时间）">{moment(formatEnd(item.end), '（未写明时刻，按当天结束计算）')}</Field>
                {item.departments.length > 0 && (
                  <Field wide label={`适用院系（${item.departments.length}）`}>{item.departments.join('、')}</Field>
                )}
                {item.notes.length > 0 && (
                  <Field wide label="备注">
                    <ul className="flex flex-col gap-2">{item.notes.map((note) => <li key={note}>{note}</li>)}</ul>
                  </Field>
                )}
                <Field wide label="来源">
                  <ul className="flex flex-col gap-2">
                    {item.sources.map(({ title, url }) => (
                      <li key={url}>
                        <a href={url} target="_blank" rel="noopener noreferrer" className="text-link">
                          {title}<RiExternalLinkLine aria-hidden className="ms-1 inline size-3.5" />
                        </a>
                        {isReposted(url) && <p className="text-body-2-regular text-status-orange-text">第三方转载，请到院校官网核对。</p>}
                      </li>
                    ))}
                  </ul>
                </Field>
              </dl>
            </div>
          </ModalBody>
          <ModalFooter>
            <ButtonLink href={withBase(schoolPath(school))} variant="secondary">{school.institute ? '机构详情' : '院校详情'}</ButtonLink>
            <Button leadingIcon={RiCalendarScheduleLine} onClick={() => exportItem(item, school)}>加入日历</Button>
          </ModalFooter>
        </>
      )}
    </Modal>
  );
}
