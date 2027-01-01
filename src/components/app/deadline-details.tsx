import { RiCalendarScheduleLine, RiExternalLinkLine } from '@remixicon/react';
import type { ReactNode } from 'react';
import { Chip } from '@/components/base/badges/chip';
import { ButtonLink } from '@/components/base/buttons/button';
import { Modal, ModalBody, ModalFooter, ModalHeader } from '@/components/base/modal/modal';
import {
  formatEnd, formatStart, isReposted, KIND_LABEL, schoolPath, type DeadlineItem, type DeadlineSchool,
} from '@/lib/deadline';
import { withBase } from '@/lib/url';
import { cx } from '@/utils/cx';
import { ConsultationButton } from './consultation';
import { itemCalendarPath } from '@/lib/calendar-links';
import { Countdown, ItemChips } from './deadline-row';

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
  onCalendar?: (item: DeadlineItem) => void;
}

export function DeadlineDetails({ item, school, now, onClose, onCalendar }: Props) {
  const source = item?.sources.length === 1 ? item.sources[0] : undefined;
  return (
    <Modal size="lg" isOpen={Boolean(item && school)} onOpenChange={(open) => { if (!open) onClose(); }}>
      {item && school && (
        <>
          <ModalHeader title={item.label} closeLabel="关闭" description={
            <a href={withBase(schoolPath(school))} className="text-link hover:underline">{school.name}</a>
          } />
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
              </div>
              {item.tentative && (
                <p className="rounded-xl bg-status-yellow-background p-3 text-body-regular text-status-yellow-text">
                  这个时间仍需确认，请核对下方备注和招生单位的最新通知。
                </p>
              )}
              <dl className="grid gap-4 sm:grid-cols-2">
                {item.start && <Field label="开始（北京时间）">{moment(formatStart(item.start), '（未写明时刻）')}</Field>}
                {item.startOnly
                  ? <Field label="考核结束时间">通知未写明</Field>
                  : <Field label={item.kind === 'review' ? '结束（北京时间）' : '截止（北京时间）'}>{moment(formatEnd(item.end), '（未写明时刻，请提前核实）')}</Field>}
                {item.departments.length > 0 && (
                  <Field wide label={`适用院系（${item.departments.length}）`}>{item.departments.join('、')}</Field>
                )}
                {item.notes.length > 0 && (
                  <Field wide label="备注">
                    <ul className="flex flex-col gap-2">{item.notes.map((note) => <li key={note}>{note}</li>)}</ul>
                  </Field>
                )}
                <Field wide label={source ? '通知来源' : '相关通知'}>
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
          <ModalFooter className="flex-row items-center">
            <ButtonLink variant="ghost" aria-label="查看当天" title="在招生月历中查看" href={withBase(itemCalendarPath(item, now))}
              onClick={onCalendar ? (event) => {
                if (event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
                event.preventDefault();
                onClose();
                onCalendar(item);
              } : undefined}
              className="me-auto max-sm:size-9 max-sm:p-0" leadingIcon={RiCalendarScheduleLine}><span className="max-sm:hidden">查看当天</span></ButtonLink>
            <ConsultationButton topic={`${school.name} · ${item.label}`} />
            {source && <ButtonLink href={source.url} target="_blank" rel="noopener noreferrer" trailingIcon={RiExternalLinkLine} className="flex-1 sm:flex-none">
              {isReposted(source.url) ? '查看转载' : '通知原文'}
            </ButtonLink>}
          </ModalFooter>
        </>
      )}
    </Modal>
  );
}
