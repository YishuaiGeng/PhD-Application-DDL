import { useState, type ReactNode } from 'react';
import {
  RiArrowRightSLine,
  RiExternalLinkLine,
  RiCalendar2Line,
  RiArrowRightUpLine,
  RiStarFill,
} from '@remixicon/react';
import { Button, ButtonLink } from '@/components/base/buttons/button';
import { Chip, type ChipColor } from '@/components/base/badges/chip';
import { Modal, ModalHeader, ModalBody, ModalFooter } from '@/components/base/modal/modal';
import { SearchField } from '@/components/base/search-field/search-field';
import { SegmentedControl, SegmentedControlItem } from '@/components/base/segmented-control/segmented-control';
import { FollowButton } from '@/components/app/follow-button';
import { SchoolLogo } from '@/components/app/school-logo';
import { ConsultationButton } from '@/components/app/consultation';
import { quietButton, outlinedField } from '@/components/app/styles';
import { useFollows } from '@/hooks/use-follows';
import { formatRange, isReposted, KIND_LABEL, schoolPath, type DeadlineKind } from '@/lib/deadline';
import { cx } from '@/utils/cx';
import { group, kinds, nodePassed, sourceURL, shortDay, type Dot, type Kind, type Unit } from '@/lib/calendar';
import { withBase } from '@/lib/url';
import { useCalendar } from './context';

const names: Record<string, string> = {
  北京大学: '北大',
  清华大学: '清华',
  复旦大学: '复旦',
  中国科学院大学: '国科大',
  中国科学技术大学: '中科大',
  北京航空航天大学: '北航',
  北京理工大学: '北理工',
  北京交通大学: '北交大',
  北京师范大学: '北师大',
  北京邮电大学: '北邮',
  北京中医药大学: '北中医',
  天津中医药大学: '天中医',
  上海交通大学: '上交大',
  上海外国语大学: '上外',
  上海科技大学: '上科大',
  中国人民大学: '人大',
  华东师范大学: '华东师大',
  哈尔滨工业大学: '哈工大',
  石河子大学: '石河子',
  中山大学: '中大',
  北京中关村学院: '中关村学院',
  对外经济贸易大学: '对外经贸',
  西安电子科技大学: '西电',
  吉林大学: '吉大',
  西北农林科技大学: '西农',
  深圳大学: '深大',
  厦门大学: '厦大',
  武汉大学: '武大',
  武汉体育学院: '武体',
  燕山大学: '燕大',
  南方医科大学: '南方医大',
  南京林业大学: '南林',
  苏州大学: '苏大',
  '中国地质大学（北京）': '地大北京',
  '中国石油大学（北京）克拉玛依校区': '克拉玛依校区',
};
export const shortName = (n: string) => names[n] ?? (n.endsWith('大学') && n.length <= 6 ? n.slice(0, -2) : n);
const colors: Record<DeadlineKind, ChipColor> = {
  registration: 'blue',
  materials: 'orange',
  review: 'purple',
  payment: 'cyan',
};
const tones: Record<DeadlineKind, string> = {
  registration: 'bg-status-blue-background text-status-blue-text',
  materials: 'bg-status-orange-background text-status-orange-text',
  review: 'bg-status-purple-background text-status-purple-text',
  payment: 'bg-status-cyan-background text-status-cyan-text',
};
export function KindMark({ kind, compact = false }: { kind: DeadlineKind; compact?: boolean }) {
  return (
    <span
      className={cx(
        'inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-md text-caption-1-medium',
        compact ? 'size-4.5 text-caption-2-semibold' : 'h-5 px-1.5',
        tones[kind],
      )}
    >
      {compact ? KIND_LABEL[kind][0] : KIND_LABEL[kind]}
    </span>
  );
}
export function KindTabs({ kind, onKind }: { kind: Kind; onKind: (v: Kind) => void }) {
  return (
    <SegmentedControl
      aria-label="事项类型"
      selectedKeys={[kind]}
      onSelectionChange={(ks) => onKind([...ks][0] as Kind)}
      className="max-sm:w-full"
    >
      {(['all', ...kinds] as const).map((k) => (
        <SegmentedControlItem key={k} id={k} className="gap-1.5 px-2 max-sm:flex-1 max-sm:px-1">
          {k === 'all' ? (
            '全部'
          ) : (
            <>
              <span aria-hidden className="hidden sm:flex">
                <KindMark kind={k} compact />
              </span>
              {KIND_LABEL[k]}
            </>
          )}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}
export const titleLink =
  'rounded-md text-start text-body-medium text-text-primary outline-none hover:text-link focus-visible:ring-2 focus-visible:ring-border-focus-ring';
export const external = { target: '_blank', rel: 'noopener noreferrer' } as const;
export function Name({ unit, star = true, wide }: { unit: Unit; star?: boolean; wide?: boolean }) {
  const { isFollowed } = useFollows();
  return (
    <div className="flex min-w-0 items-center gap-2">
      <SchoolLogo {...unit} className="size-8" />
      <a {...external} href={withBase(schoolPath(unit))} className={cx(titleLink, 'min-w-0 text-body-semibold')}>
        {unit.name}
      </a>
      {star ? (
        <div className={cx('ms-auto', wide && 'lg:ms-0')}>
          <FollowButton slug={unit.slug} name={unit.name} compact />
        </div>
      ) : isFollowed(unit.slug) ? (
        <RiStarFill className="size-4 text-status-orange-text" aria-hidden />
      ) : null}
    </div>
  );
}
export function Scope({ d, needle = '' }: { d: Dot; needle?: string }) {
  const { departments, schoolWide } = d.item;
  const match =
    departments.find((name) => name.toLowerCase().includes(needle.trim().toLowerCase())) ?? departments[0];
  const desc = departments.length
    ? match + (departments.length > 1 ? ' 等 ' + departments.length + ' 个院系' : '')
    : schoolWide
      ? '校级通知'
      : '见通知';
  return <span className="text-caption-1-regular text-text-secondary">{desc}</span>;
}
export function Tip({ d }: { d: Dot }) {
  return (
    <>
      {d.item.basis && (
        <Chip variant="caption" color={d.item.basis === 'catalog' ? 'blue' : 'yellow'}>
          {{ catalog: '目录确认', name: '学院推测', school: '校级参考' }[d.item.basis]}
        </Chip>
      )}
      {d.item.tentative && (
        <Chip color="orange" variant="caption">
          暂定
        </Chip>
      )}
      {d.item.repost && (
        <Chip color="yellow" variant="caption">
          转载
        </Chip>
      )}
      {d.item.audience === 'international' && (
        <Chip color="purple" variant="caption">
          国际 / 港澳台
        </Chip>
      )}
    </>
  );
}
export function TimeLabel({ d }: { d: Dot }) {
  const { now } = useCalendar();
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Chip color={colors[d.item.kind]} variant="caption">
        {d.label}
      </Chip>
      <span
        className={cx(
          'tabular-nums',
          d.time ? 'text-body-2-semibold text-text-primary' : 'text-caption-1-regular text-text-secondary',
        )}
      >
        {d.time ?? '未写时刻'}
      </span>
      {nodePassed(d, now) && (
        <Chip color="soft" variant="caption">
          已过
        </Chip>
      )}
      <Tip d={d} />
    </div>
  );
}
export function Single({
  dot,
  onOpen,
  needle,
  wide,
}: {
  dot: Dot;
  onOpen: (d: Dot) => void;
  needle?: string;
  wide?: boolean;
}) {
  const { notices, focus } = useCalendar();
  const sources = notices?.[dot.item.id]?.sources;
  const src = sources?.length === 1 ? sourceURL(sources[0].url) : undefined;
  return (
    <div className={cx(
      'flex min-w-0 flex-col gap-1',
      wide && 'lg:grid lg:grid-cols-[9rem_minmax(0,1fr)] lg:items-start lg:gap-x-3',
    )}>
      {focus === dot.item.id && (
        <span className={cx('text-caption-1-medium text-status-blue-text', wide && 'lg:col-span-full')}>
          已定位到所选批次
        </span>
      )}
      <TimeLabel d={dot} />
      <div className="flex min-w-0 flex-col gap-1">
        <Button
          variant="ghost"
          trailingIcon={RiArrowRightSLine}
          aria-haspopup="dialog"
          className={cx(
            titleLink,
            'h-auto justify-between gap-2 bg-transparent p-0 whitespace-normal [&>span]:min-w-0 [&>span]:shrink [&>span]:px-0 [&>svg]:size-4 [&>svg]:text-foreground-icon-tertiary',
            wide && 'lg:self-start lg:text-start',
          )}
          onClick={() => onOpen(dot)}
        >
          {dot.item.label}
        </Button>
        <div className={cx('flex items-start justify-between gap-2', wide && 'lg:justify-start')}>
          <Scope d={dot} needle={needle} />
          {src && (
            <a
              href={src}
              {...external}
              className="inline-flex shrink-0 items-center gap-0.5 text-caption-1-medium text-link"
            >
              {dot.item.repost ? '转载页' : '原文'}
              <RiArrowRightUpLine aria-hidden className="size-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
export function Empty({ children, onReset }: { children: ReactNode; onReset?: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-8 text-center text-body-regular text-text-secondary">
      <RiCalendar2Line aria-hidden className="size-8 text-foreground-icon-tertiary" />
      <div className="max-w-sm">{children}</div>
      {onReset && (
        <Button variant="secondary" onClick={onReset} size="small">
          清空筛选
        </Button>
      )}
    </div>
  );
}
export function GroupRows({
  unit,
  dots,
  onOpen,
  onUnit,
  expandedInitially = false,
  wide,
}: {
  unit: Unit;
  dots: Dot[];
  onOpen: (d: Dot) => void;
  onUnit?: (u: Unit) => void;
  expandedInitially?: boolean;
  wide?: boolean;
}) {
  const [expanded, setExpanded] = useState(expandedInitially);
  const [needle, setNeedle] = useState('');
  const visible = expanded
    ? dots.filter((d) =>
        [d.item.label, ...d.item.departments].join(' ').toLowerCase().includes(needle.trim().toLowerCase()),
      )
    : dots.slice(0, 1);
  const counts = group(dots, (d) => d.item.kind);
  return (
    <div className={cx(
      'flex min-w-0 flex-col gap-2 px-4 py-3',
      wide && 'lg:grid lg:grid-cols-[minmax(9rem,1fr)_minmax(0,4fr)] lg:items-start lg:gap-x-4 lg:py-2',
    )}>
      <Name unit={unit} wide={wide} />
      <div className={cx(
        'flex min-w-0 flex-col gap-2',
        wide && 'lg:grid lg:grid-cols-[minmax(0,1fr)_auto] lg:items-start lg:gap-x-4',
      )}>
        <div className="flex min-w-0 flex-col gap-2">
          {expanded && dots.length > 4 && (
            <>
              <SearchField
                aria-label={'在' + unit.name + '筛选院系或批次'}
                className={cx(outlinedField, wide && 'lg:max-w-sm')}
                placeholder="在该校内搜院系、批次"
                value={needle}
                onChange={setNeedle}
              />
              <span role="status" className="text-caption-1-regular text-text-secondary">
                当前显示 {visible.length} / {dots.length} 项
              </span>
            </>
          )}
          {visible.length ? (
            <div className="divide-y divide-separator-border">
              {visible.map((d) => (
                <div className="py-3 first:pt-0 last:pb-0" key={d.id}>
                  <Single dot={d} onOpen={onOpen} needle={needle} wide={wide} />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-body-2-regular text-text-secondary">没有匹配项，请更换关键词。</p>
          )}
        </div>
        {(dots.length > 1 || onUnit) && (
          <div className={cx('flex flex-wrap items-center gap-1', wide && 'lg:w-52 lg:justify-end')}>
            {dots.length > 1 && (
              <Button
                variant="ghost"
                size="xs"
                className="h-7 bg-background-secondary-default text-text-primary"
                aria-expanded={expanded}
                onClick={() => {
                  setExpanded(!expanded);
                  setNeedle('');
                }}
              >
                {expanded ? '收起' : '展开全部 ' + dots.length + ' 项'}
              </Button>
            )}
            {onUnit && (
              <Button variant="ghost" size="xs" className={quietButton} onClick={() => onUnit(unit)}>
                只看这所学校
              </Button>
            )}
            {dots.length > 1 && !expanded && (
              <span className={cx('text-caption-1-regular text-text-secondary', wide && 'lg:basis-full lg:text-end')}>
                {kinds
                  .filter((k) => counts.has(k))
                  .map((k) => KIND_LABEL[k][0] + counts.get(k)!.length)
                  .join(' · ')}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
export function Details({
  dot,
  onClose,
  onUnit,
  failed,
  retry,
  onDate,
}: {
  dot?: Dot;
  onClose: () => void;
  onUnit: (u: Unit) => void;
  failed: boolean;
  retry: () => void;
  onDate?: (d: Dot) => void;
}) {
  const { lookup, notices } = useCalendar();
  const detail = dot && notices?.[dot.item.id];
  const unit = dot && lookup.get(dot.item.school)!;
  const item = dot?.item;
  return (
    <Modal
      isOpen={!!dot}
      size="lg"
      onOpenChange={(v) => {
        if (!v) onClose();
      }}
    >
      {dot && unit && item && (
        <>
          <ModalHeader title={item.label} description={unit.name + ' · ' + shortDay(dot.day)} closeLabel="关闭" />
          <ModalBody>
            <div className="flex flex-col gap-4 text-body-regular text-text-secondary">
              <Name unit={unit} />
              <div className="flex flex-col gap-1.5 rounded-xl bg-background-secondary-default p-3">
                <TimeLabel d={dot} />
                <span className="text-body-semibold text-text-primary">{formatRange(item)} · 北京时间</span>
                {!dot.time && <p>通知未注明具体时刻，请提前核实。</p>}
              </div>
              <div>
                <h4 className="mb-1 text-body-semibold text-text-primary">适用范围</h4>
                <p>
                  {item.schoolWide ? '校级通知。' : ''}
                  {item.departments.join('、') || '具体学院与资格条件见原文。'}
                </p>
              </div>
              {item.special && <p className="text-status-orange-text">专项可能有特定报考条件，请核对原文。</p>}
              {detail?.notes.map((n, i) => (
                <p key={i}>{n}</p>
              ))}
              <div>
                <h4 className="mb-1 text-body-semibold text-text-primary">来源与核对</h4>
                {!detail &&
                  (failed || notices ? (
                    <div role="alert" className="flex flex-wrap items-center gap-2">
                      通知暂时无法加载。
                      <Button size="small" variant="secondary" onClick={retry}>
                        重试
                      </Button>
                    </div>
                  ) : (
                    <span role="status">正在读取通知…</span>
                  ))}
                {detail?.sources.map((s) =>
                  sourceURL(s.url) ? (
                    <p key={s.url} className="mb-1">
                      <a href={s.url} className="text-link" {...external}>
                        {s.title || '查看原文'} <RiExternalLinkLine aria-hidden className="inline size-3.5" />
                      </a>
                      {isReposted(s.url) && (
                        <span className="text-status-orange-text"> 第三方转载，请到官网核对</span>
                      )}
                    </p>
                  ) : null,
                )}
              </div>
            </div>
          </ModalBody>
          <ModalFooter className="flex-row flex-wrap items-center justify-end gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                onClose();
                onUnit(unit);
              }}
            >
              本校日程
            </Button>
            {onDate && (
              <Button
                variant="secondary"
                onClick={() => {
                  onClose();
                  onDate(dot);
                }}
              >
                查看当天
              </Button>
            )}
            <ConsultationButton topic={unit.name + ' · ' + item.label} />
            <ButtonLink href={withBase(schoolPath(unit))} trailingIcon={RiExternalLinkLine} {...external}>
              单位详情
            </ButtonLink>
          </ModalFooter>
        </>
      )}
    </Modal>
  );
}
