'use client';

// BoardUI 的 HeatmapChartCard，在同一格中保留数量、键盘操作和月历入口。
import { useState, type ComponentProps } from 'react';
import { panel } from '@/components/app/styles';
import { Button } from '@/components/base/buttons/button';
import { cx } from '@/utils/cx';

export type HeatmapRow = { label: string; values: number[] };
export interface HeatmapChartCardProps {
  title: string;
  columns: string[];
  rows: HeatmapRow[];
  onSelect: (row: number, col: number) => void;
  className?: string;
}
const ramp = [
  'bg-background-secondary-default',
  'bg-chart-4/10',
  'bg-chart-4/20',
  'bg-chart-4/35',
  'bg-chart-4/50',
  'bg-chart-4/70',
];
const stops = [0, 1, 10, 50, 100, 300];
const level = (n: number) => stops.filter((v) => v <= n).length - 1;
export function HeatmapCell({
  value,
  description,
  selected,
  className,
  children,
  ...props
}: Omit<ComponentProps<typeof Button>, 'value'> & { value: number; description: string; selected?: boolean }) {
  return (
    <Button
      variant="ghost"
      size="xs"
      aria-label={description}
      title={description}
      disabled={!value}
      className={cx(
        'h-8 min-w-0 rounded-md px-0 text-caption-1-medium tabular-nums text-text-primary transition-colors hover:bg-chart-4/35 disabled:text-text-tertiary disabled:opacity-100 [&>span]:px-0',
        ramp[level(value)],
        selected && 'ring-2 ring-inset ring-border-focus-ring',
        className,
      )}
      {...props}
    >
      {children ?? (value || '–')}
    </Button>
  );
}
export function HeatmapChartCard({ title, rows, columns, onSelect, className }: HeatmapChartCardProps) {
  const [active, setActive] = useState<{ row: number; col: number } | null>(null);
  const label = (r: number, c: number) => columns[c] + ' · ' + rows[r].label + ' ' + rows[r].values[c] + ' 项';
  const section = (start: number, count: number, style: string) => (
    <div
      className={cx('grid min-h-0 w-full gap-1', style)}
      style={{ gridTemplateColumns: 'auto repeat(' + count + ',minmax(0,1fr))' }}
      onMouseLeave={() => setActive(null)}
    >
      <span aria-hidden />
      {[...new Set(columns.slice(start, start + count).map((c) => c.slice(0, 5)))].map((year) => (
        <span
          key={year}
          style={{
            gridColumn: 'span ' + columns.slice(start, start + count).filter((c) => c.startsWith(year)).length,
          }}
          className="border-b border-separator-border pb-1 text-center text-caption-1-medium text-text-secondary"
        >
          {year}
        </span>
      ))}
      <span aria-hidden />
      {columns.slice(start, start + count).map((column, i) => (
        <span
          key={column}
          className={cx(
            'truncate text-center text-caption-1-medium',
            active?.col === start + i ? 'text-text-primary' : 'text-text-secondary',
          )}
        >
          {column.slice(5)}
        </span>
      ))}
      {rows.map((row, r) => (
        <div key={row.label} className="contents">
          <span
            className={cx(
              'flex items-center pe-1 text-body-2-medium',
              active?.row === r ? 'text-text-primary' : 'text-text-secondary',
            )}
          >
            {row.label}
          </span>
          {row.values.slice(start, start + count).map((v, i) => {
            const c = i + start,
              isActive = active?.row === r && active.col === c;
            return (
              <HeatmapCell
                key={columns[c]}
                value={v}
                description={label(r, c)}
                selected={isActive}
                onMouseEnter={() => setActive({ row: r, col: c })}
                onFocus={() => setActive({ row: r, col: c })}
                onBlur={() => setActive(null)}
                onClick={() => onSelect(r, c)}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
  const half = Math.ceil(columns.length / 2);
  return (
    <section className={cx(panel, 'flex min-w-0 flex-col gap-4 p-4 sm:p-5', className)}>
      <div className="flex flex-wrap items-center justify-between gap-1">
        <h2 className="text-headline-semibold">{title}</h2>
        <span className="text-caption-1-medium text-text-secondary">
          {active ? label(active.row, active.col) : '按节点数统计，点数字查看当月'}
        </span>
      </div>
      {section(0, columns.length, 'hidden md:grid')}
      {section(0, half, 'md:hidden')}
      {section(half, columns.length - half, 'md:hidden')}
      <div className="flex flex-wrap items-center justify-between gap-2 text-caption-1-regular text-text-secondary">
        <span>
          {columns[0]}至{columns.at(-1)} · 含独立选拔的培养单位
        </span>
        <div className="flex flex-wrap gap-2">
          {stops.map((v, i) => (
            <span key={v} className="inline-flex items-center gap-1">
              <span className={cx('size-3 rounded-sm', ramp[i])} />
              {v === 0 ? '无记录' : v + '+'}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
