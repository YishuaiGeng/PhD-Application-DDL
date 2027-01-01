import { useMemo, useState, useRef } from 'react';
import { RiArrowRightLine, RiExternalLinkLine } from '@remixicon/react';
import { Button, ButtonLink } from '@/components/base/buttons/button';
import { ProgressTrack } from '@/components/base/progress/progress';
import { ScrollFade, useScrollFade } from '@/components/foundations/scroll-fade/scroll-fade';
import { HeatmapChartCard } from '@/components/application/charts/heatmap-chart-card';
import { Chip } from '@/components/base/badges/chip';
import { cx } from '@/utils/cx';
import { panel, quietButton } from '@/components/app/styles';
import { KIND_LABEL, formatRange, shortRegion, schoolPath, isReposted } from '@/lib/deadline';
import { Empty, Name, external, titleLink } from './parts';
import { withBase } from '@/lib/url';
import type { BoardFilters } from '@/lib/calendar-links';
import { useCalendar } from './context';
import {
  group,
  kinds,
  progress,
  sourceURL,
  stateLabels,
  states,
  toDots,
  type Dot,
  type Kind,
  type Item,
  type State,
  type Unit,
} from '@/lib/calendar';

const palette = {
  open: 'text-chart-1-active',
  next: 'text-chart-4-active',
  closed: 'text-foreground-icon-tertiary',
  check: 'text-chart-5-active',
  missing: 'text-foreground-icon-quaternary',
};
const tips = {
  open: '至少一个批次已开始且尚未截止。点批次名核对学院、专项与报考资格。',
  next: '没有已确认的在报批次，后续有明确起止时间的报名窗口。',
  closed: '已收录的报名窗口均已过，且至少一批有可用日期。之后仍可能发布新批次。',
  check: '只有暂定或转载时间，或仍有未过截止日但没写开始时间的批次。请查原文。',
  missing: '当前考生类型下还没有收录报名日期，可能已有招生简章或学院通知。',
};
type Props = {
  scope: Unit[];
  all: Dot[];
  filters: BoardFilters;
  items: Item[];
  now: number;
  onGroup: (s: State) => void;
  onReset: () => void;
  onDrill: (key: string, k: Kind) => void;
  onRegion: (region: string) => void;
  onUnit: (u: Unit) => void;
  onOpen: (d: Dot) => void;
};
export function National({
  scope,
  items,
  now,
  onGroup,
  all,
  filters,
  onReset,
  onDrill,
  onRegion,
  onUnit,
  onOpen,
}: Props) {
  const { months: allMonths } = useCalendar();
  const mode = states.find((s) => s === filters.group) ?? 'open';
  const [take, setTake] = useState(8);
  const [expanded, toggle] = useState(false);
  const fade = useScrollFade();
  const target = useRef<HTMLElement>(null);
  const records = useMemo(() => progress(scope, items, now), [scope, items, now]);
  const byState = group(records, (r) => r.state);
  const displayed = byState.get(mode) ?? [];
  const alternative = states.find((s) => byState.has(s));
  const regions = [...group(records, (r) => r.unit.region)]
    .map(([region, r]) => ({ region, count: r.filter((a) => a.state === 'open').length, total: r.length }))
    .sort((a, b) => b.count - a.count || b.total - a.total);
  const values = useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of all) {
      const key = d.item.kind + d.day.slice(0, 7);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return kinds.map((k) => ({ label: KIND_LABEL[k], values: allMonths.map((m) => counts.get(k + m) ?? 0) }));
  }, [all, allMonths]);
  const filtered =
    [filters.region, filters.tag, filters.type, filters.extraTag, filters.rank, filters.route].some(
      (r) => r !== 'all',
    ) ||
    filters.ranked ||
    filters.q ||
    filters.followed;
  const title = filtered ? '筛选范围内的院校' : '全国院校库';
  const withDates = records.length - (byState.get('missing')?.length ?? 0);
  const focusList = () =>
    requestAnimationFrame(() => {
      target.current?.scrollIntoView({ block: 'start' });
      target.current?.focus({ preventScroll: true });
    });
  const choose = (s: State) => {
    onGroup(s);
    setTake(8);
    focusList();
  };
  return (
    <div className="flex flex-col gap-4">
      <section className={cx(panel, 'flex flex-col gap-3 p-4 sm:p-5')} aria-label="报名窗口分布">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-title-3-semibold">
            {title} · {records.length} 所
          </h2>
          <p className="text-body-2-regular text-text-secondary">
            {withDates} 所收录过报名日期，含待核信息 · 不含独立选拔的培养单位
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 sm:gap-3">
          {states.map((s) => {
            const n = byState.get(s)?.length ?? 0;
            const pct = records.length ? (n / records.length) * 100 : 0;
            return (
              <Button
                variant="ghost"
                key={s}
                onClick={() => choose(s)}
                aria-pressed={mode === s}
                aria-label={stateLabels[s] + ' ' + n + ' 所'}
                className={cx(
                  'h-auto min-w-0 rounded-xl border p-3 text-start text-text-primary hover:bg-background-secondary-hover [&>span]:w-full [&>span]:min-w-0 [&>span]:p-0',
                  'max-sm:last:col-span-2',
                  s === mode
                    ? 'border-accent-500 bg-accent-500/5'
                    : 'border-transparent bg-background-secondary-default',
                )}
              >
                <span className="flex w-full flex-col gap-2">
                  <span className="flex items-center justify-between gap-1 text-body-2-medium text-text-secondary">
                    {stateLabels[s]}
                    <RiArrowRightLine aria-hidden className="hidden size-4 rtl:rotate-180 lg:block" />
                  </span>
                  <span className="flex flex-wrap items-baseline justify-between gap-1 tabular-nums">
                    <span className="text-title-1-semibold">{n}</span>
                    <span className="text-body-2-regular text-text-secondary">{pct.toFixed(1)}%</span>
                  </span>
                  <ProgressTrack percentage={pct} className={palette[s]} />
                </span>
              </Button>
            );
          })}
        </div>
        <p className="text-caption-1-regular text-text-secondary">
          每个入库院校条目计一次，有在报批次时优先计入。部分批次限定院系或专项，暂无日期的院校仍可能发布公告。
        </p>
      </section>
      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <HeatmapChartCard
          title="招生季节奏"
          columns={allMonths.map((m) => m.slice(0, 4) + '年' + Number(m.slice(5)) + '月')}
          rows={values}
          onSelect={(r, c) => onDrill(allMonths[c], kinds[r])}
        />
        <section className={cx(panel, 'flex flex-col gap-2 p-4 sm:p-5')}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-headline-semibold">各地在报院校</h2>
            {regions.length > 6 && (
              <Button
                size="xs"
                variant="ghost"
                className={quietButton}
                aria-expanded={expanded}
                onClick={() => {
                  fade.reset();
                  toggle(!expanded);
                }}
              >
                {expanded ? '收起' : '查看全部 ' + regions.length + ' 个地区'}
              </Button>
            )}
            {filters.region !== 'all' && (
              <Button size="xs" variant="ghost" className={quietButton} onClick={() => onRegion('all')}>
                全部地区
              </Button>
            )}
          </div>
          <p className="text-caption-1-regular text-text-secondary">有在报批次的院校数 / 当地入库数</p>
          <div className="relative">
            <div
              role="region"
              aria-label="各地区院校数"
              tabIndex={expanded && regions.length > 6 ? 0 : undefined}
              onScroll={fade.onScroll}
              className={cx(
                'grid gap-x-5 gap-y-0.5 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring sm:grid-cols-2 xl:grid-cols-1',
                expanded && regions.length > 6 && 'max-h-80 overflow-y-auto overscroll-contain pe-1 xl:max-h-60',
              )}
            >
              {(expanded ? regions : regions.slice(0, 6)).map((r) => (
                <Button
                  key={r.region}
                  variant="ghost"
                  size="small"
                  aria-label={'查看' + r.region + '在报院校 ' + r.count + ' 所'}
                  className="h-8 bg-transparent p-0 text-text-primary [&>span]:w-full [&>span]:p-0"
                  onClick={() => {
                    fade.reset();
                    toggle(false);
                    onRegion(r.region);
                    setTake(8);
                    focusList();
                  }}
                >
                  <span className="grid w-full grid-cols-[4rem_1fr_4rem] items-center gap-2 text-start">
                    <span className="text-body-2-medium">{shortRegion(r.region)}</span>
                    <ProgressTrack percentage={(r.count * 100) / r.total} className="text-chart-1-active" />
                    <span className="text-end text-body-2-medium tabular-nums">
                      {r.count}
                      <span className="text-text-secondary"> / {r.total}</span>
                    </span>
                  </span>
                </Button>
              ))}
            </div>
            {expanded && regions.length > 6 && <ScrollFade progress={fade.progress} />}
          </div>
          {!regions.length && <p className="text-caption-1-regular text-text-secondary">院校库里未匹配到单位。</p>}
        </section>
      </div>
      <section
        className={cx(
          panel,
          'scroll-mt-32 lg:scroll-mt-20 outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring',
        )}
        ref={target}
        tabIndex={-1}
      >
        <div className="flex flex-col gap-1 border-b border-separator-border p-4 sm:px-5">
          <h2 className="text-headline-semibold">
            {filters.region !== 'all' ? filters.region.split(',').map(shortRegion).join('、') + ' · ' : ''}
            {stateLabels[mode]} · {displayed.length} 所
          </h2>
          <p className="text-body-2-regular text-text-secondary">{tips[mode]}</p>
          {mode === 'missing' && displayed.some((r) => sourceURL(r.unit.notice)) && (
            <p className="text-body-2-medium text-status-blue-text">
              其中 {displayed.filter((r) => sourceURL(r.unit.notice)).length}{' '}
              所已有招生通知，已优先列出。适用对象和批次请查原文。
            </p>
          )}
        </div>
        {!displayed.length ? (
          <Empty onReset={!alternative ? onReset : undefined}>
            <p>当前条件下没有这类院校</p>
            {alternative && (
              <Button className="mt-3" variant="secondary" size="small" onClick={() => choose(alternative)}>
                查看「{stateLabels[alternative]}」{byState.get(alternative)?.length} 所
              </Button>
            )}
          </Empty>
        ) : (
          <ul className="divide-y divide-separator-border">
            {displayed.slice(0, take).map(({ unit, example, count }) => (
              <li
                key={unit.slug}
                className="grid min-w-0 items-center gap-3 p-4 sm:px-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)_auto] md:gap-6"
              >
                <Name unit={unit} />
                {example ? (
                  <div className="flex min-w-0 flex-col items-start gap-1">
                    <div className="flex flex-wrap items-center gap-1 text-body-2-regular text-text-secondary">
                      <span>
                        {example.departments[0] ?? '校级通知'}
                        {example.departments.length > 1 ? ' 等 ' + example.departments.length + ' 个院系' : ''}
                      </span>
                      {example.special && (
                        <Chip color="orange" variant="caption">
                          专项线索
                        </Chip>
                      )}
                      {count > 1 && (
                        <Chip variant="caption" color="soft">
                          同状态 {count} 批
                        </Chip>
                      )}
                    </div>
                    <Button
                      variant="ghost"
                      className={cx(
                        titleLink,
                        'h-auto max-w-full justify-start bg-transparent p-0 whitespace-normal [&>span]:min-w-0 [&>span]:shrink [&>span]:p-0',
                      )}
                      aria-haspopup="dialog"
                      onClick={() => onOpen(toDots(example)[0])}
                    >
                      {example.label}
                    </Button>
                    <span className="text-body-2-regular text-text-secondary tabular-nums">
                      {!example.start ? '开始时间未收录 · ' : ''}
                      {formatRange(example)}
                      {example.tentative ? ' · 暂定' : ''}
                      {example.repost ? ' · 转载' : ''}
                    </span>
                  </div>
                ) : (
                  <span className="text-body-2-regular text-text-secondary">
                    {sourceURL(unit.notice)
                      ? '已收录招生通知，暂缺匹配的报名日期。'
                      : '可到院校页查看已收录的招生公告与研招网入口。'}
                  </span>
                )}
                <div className="flex flex-wrap gap-2 md:justify-end">
                  {example && (
                    <Button size="small" variant="secondary" onClick={() => onUnit(unit)}>
                      本校日程
                    </Button>
                  )}
                  {!example && unit.notice && sourceURL(unit.notice) && (
                    <ButtonLink
                      variant="secondary"
                      size="small"
                      href={unit.notice}
                      {...external}
                      trailingIcon={RiExternalLinkLine}
                    >
                      {isReposted(unit.notice) ? '通知转载' : '招生通知'}
                    </ButtonLink>
                  )}
                  <ButtonLink
                    variant="ghost"
                    size="small"
                    className={titleLink}
                    href={withBase(schoolPath(unit))}
                    {...external}
                    trailingIcon={RiExternalLinkLine}
                  >
                    院校页
                  </ButtonLink>
                </div>
              </li>
            ))}
          </ul>
        )}
        {displayed.length > take && (
          <div className="flex justify-center border-t border-separator-border p-3">
            <Button variant="secondary" size="small" onClick={() => setTake((n) => n + 12)}>
              继续查看 · 还有 {displayed.length - take} 所
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
