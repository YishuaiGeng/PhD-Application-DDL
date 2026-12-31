import { RiArrowUpSLine, RiFilter3Line } from '@remixicon/react';
import { useId, useRef, useState, type ReactNode } from 'react';
import type { Selection } from 'react-aria-components';
import { Counter } from '@/components/base/badges/counter';
import { Button } from '@/components/base/buttons/button';
import { Tag, TagGroup } from '@/components/base/tag-group/tag-group';
import { SCHOOL_LEVELS, SCHOOL_TYPES, shortRegion, type SchoolFilters, type SchoolTagFilters } from '@/lib/deadline';
import { cx } from '@/utils/cx';
import { quietButton } from './styles';

interface FilterRowProps {
  label: string;
  options: readonly string[];
  /** 逗号分隔的已选项，all 表示不限 */
  value: string;
  onChange: (value: string) => void;
  multiple?: boolean;
  format?: (option: string) => string;
}

export function FilterRow({ label, options, value, onChange, multiple = false, format = (option) => option }: FilterRowProps) {
  const chosen = value.split(',');

  function change(keys: Selection) {
    if (keys === 'all') return;
    const next = [...keys].map(String);
    const pickedAll = next.includes('all') && !chosen.includes('all');
    onChange(pickedAll ? 'all' : next.filter((key) => key !== 'all').join(',') || 'all');
  }

  return (
    <div className="flex items-start gap-3">
      <span aria-hidden className="flex h-6 w-14 shrink-0 items-center text-body-2-medium text-text-secondary">{label}</span>
      <TagGroup
        aria-label={label}
        size="small"
        selectionMode={multiple ? 'multiple' : 'single'}
        selectedKeys={chosen.filter((key) => key === 'all' || options.includes(key))}
        onSelectionChange={change}
        className="min-w-0 flex-1"
      >
        {['all', ...options].map((option) => {
          const text = option === 'all' ? '不限' : format(option);
          return <Tag key={option} id={option} textValue={text}>{text}</Tag>;
        })}
      </TagGroup>
    </div>
  );
}

interface SchoolFilterRowsProps {
  regions: readonly string[];
  filters: Omit<SchoolFilters, 'rank' | 'ranked' | 'board'>;
  tagFilters: SchoolTagFilters;
  onChange: (patch: Partial<SchoolFilterRowsProps['filters']>) => void;
}

interface FilterBarProps {
  search: ReactNode;
  actions?: ReactNode;
  suggestion?: ReactNode;
  children: ReactNode;
  count: number;
  onClear: () => void;
}

/** 面板开合只影响显示，已选条件和分享链接由所在页面维护。 */
export function FilterBar({ search, actions, suggestion, children, count, onClear }: FilterBarProps) {
  const [expanded, setExpanded] = useState(false);
  const id = useId();
  const toolbar = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  function collapse() {
    setExpanded(false);
    trigger.current?.focus({ preventScroll: true });
    toolbar.current?.scrollIntoView({ block: 'nearest' });
  }

  return (
    <div className="flex flex-col gap-3">
      <div ref={toolbar} className="flex scroll-mt-32 flex-wrap items-start gap-x-2 gap-y-3 sm:gap-x-3 lg:scroll-mt-20">
        {search}
        <Button
          ref={trigger}
          variant="secondary"
          leadingIcon={RiFilter3Line}
          aria-expanded={expanded}
          aria-controls={expanded ? id : undefined}
          onClick={() => setExpanded(!expanded)}
          className={cx(expanded && 'border-border-focus-ring')}
        >
          筛选
          {count > 0 && <Counter color="primary" className="ms-1.5 tabular-nums">{count}</Counter>}
        </Button>
        {actions}
      </div>
      {suggestion}
      {expanded && (
        <div id={id} className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-3 sm:p-4">
          {children}
          <div className="flex items-center justify-end gap-2 border-t border-separator-border pt-3">
            <Button variant="ghost" size="small" className={cx(quietButton, 'disabled:bg-transparent disabled:text-text-tertiary')} onClick={onClear} disabled={!count}>清空条件</Button>
            <Button variant="secondary" size="small" trailingIcon={RiArrowUpSLine} onClick={collapse}>收起筛选</Button>
          </div>
        </div>
      )}
    </div>
  );
}

export function SchoolFilterBar({ children, regions, filters, tagFilters, onChange, ...bar }: FilterBarProps & SchoolFilterRowsProps) {
  return (
    <FilterBar {...bar}>
      {children}
      <SchoolFilterRows regions={regions} filters={filters} tagFilters={tagFilters} onChange={onChange} />
    </FilterBar>
  );
}

function SchoolFilterRows({ regions, filters, tagFilters, onChange }: SchoolFilterRowsProps) {
  return (
    <div className="flex flex-col gap-2.5">
      <FilterRow label="院校层次" multiple options={SCHOOL_LEVELS} value={filters.tag} onChange={(tag) => onChange({ tag })} />
      <FilterRow label="地区" multiple options={regions} format={shortRegion} value={filters.region} onChange={(region) => onChange({ region })} />
      <FilterRow label="院校类型" multiple options={SCHOOL_TYPES} value={filters.type} onChange={(type) => onChange({ type })} />
      {tagFilters.rows.map(({ label, tags, selected }) => (
        <FilterRow
          key={label}
          label={label}
          multiple
          options={tags}
          value={selected.join(',') || 'all'}
          onChange={(value) => onChange({ extraTag: tagFilters.withSelection(label, value) })}
        />
      ))}
    </div>
  );
}
