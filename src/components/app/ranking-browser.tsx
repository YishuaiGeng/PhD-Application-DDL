import { RiExternalLinkLine } from '@remixicon/react';
import { Header, ListBoxSection } from 'react-aria-components';
import { Select, SelectItem } from '@/components/base/select/select';
import type { SchoolRecord } from '@/data/school-records';
import type { RankingBoard } from '@/lib/rankings';
import { cx } from '@/utils/cx';

interface Props {
  boards: RankingBoard[];
  active: RankingBoard;
}

export function RankingSelect({ boards, active, onChange }: Props & { onChange: (board: string) => void }) {
  const groups = [...new Set(boards.map(({ group }) => group))];
  return (
    <Select
      aria-label="排名榜单" value={active.id} onChange={(key) => onChange(String(key))}
      className="min-w-0 max-w-full max-sm:flex-1"
      renderValue={<span className="text-start text-balance whitespace-normal max-sm:text-body-2-medium">{active.label}</span>}
    >
      {groups.map((group) => (
        <ListBoxSection key={group} className="flex flex-col gap-1">
          <Header className="px-2 pt-2 pb-1 text-caption-1-semibold text-text-secondary">{group}</Header>
          {boards.filter((board) => board.group === group).map(({ id, label }) => (
            <SelectItem key={id} id={id} textValue={label}>{label}</SelectItem>
          ))}
        </ListBoxSection>
      ))}
    </Select>
  );
}

/** 同一行只比较同一版榜单，不将专题榜或区间换算为综合名次。 */
export function RankingDetails({ boards, active, schools }: Props & { schools: SchoolRecord[] }) {
  const available = boards.filter(({ id }) => schools.some(({ rankings }) => rankings[id]));
  if (!available.length) return null;
  const layout = cx('grid items-center gap-2', schools.length === 1
    ? 'grid-cols-[1fr_auto]'
    : schools.length === 2 ? 'grid-cols-2 sm:grid-cols-[2fr_1fr_1fr]' : 'grid-cols-3 sm:grid-cols-[2fr_1fr_1fr_1fr]');
  return (
    <section aria-label="各榜排名" className="flex flex-col gap-2">
      {schools.length > 1 && (
        <div className={cx(layout, 'sticky top-0 z-20 bg-background-full py-2 text-body-2-semibold text-text-primary')}>
          <h3 className="max-sm:col-span-full">各榜排名</h3>
          {schools.map(({ slug, name }) => <span key={slug} className="text-center">{name}</span>)}
        </div>
      )}
      <dl className="divide-y divide-separator-border">
        {available.map(({ id, label, source }) => (
          <div key={id} className={cx(layout, 'py-2.5 text-body-2-regular', id === active.id && 'bg-background-secondary-default')}>
            <dt className={cx(schools.length > 1 && 'max-sm:col-span-full')}>
              <a href={source} target="_blank" rel="noopener noreferrer" className="rounded-md text-link outline-none hover:underline focus-visible:ring-2 focus-visible:ring-border-focus-ring">
                {label}<RiExternalLinkLine className="ms-1 inline size-3.5" aria-hidden />
              </a>
            </dt>
            {schools.map(({ slug, name, rankings }) => (
              <dd key={slug} className={cx('text-body-2-medium text-text-primary tabular-nums', schools.length === 1 ? 'text-end' : 'text-center')}>
                {schools.length > 1 && <span className="sr-only">{name} </span>}
                {rankings[id] ?? '—'}
              </dd>
            ))}
          </div>
        ))}
      </dl>
      <p className="text-body-2-regular text-text-secondary">
        榜名可打开来源。= 表示并列，* 表示参考名次。{schools.length > 1 && '— 表示本站未收录该名次。'}各榜评价范围不同，请按同一榜单比较。
      </p>
    </section>
  );
}
