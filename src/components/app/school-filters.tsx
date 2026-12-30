import { RiArrowDownSLine } from '@remixicon/react';
import { useState } from 'react';
import type { Selection } from 'react-aria-components';
import { Button } from '@/components/base/buttons/button';
import { Tag, TagGroup } from '@/components/base/tag-group/tag-group';
import { SCHOOL_TYPES, shortRegion, type DeadlineSchool, type SchoolFilters } from '@/lib/deadline';
import { cx } from '@/utils/cx';
import { quietButton } from './styles';

const LEVELS = ['985', '211', '双一流', 'C9', '强基', '101计划'];

interface FilterRowProps {
  label: string;
  options: readonly string[];
  /** 逗号分隔的已选项，all 表示不限 */
  value: string;
  onChange: (value: string) => void;
  multiple?: boolean;
  /** 收起时显示的数量，已选项始终显示 */
  preview?: number;
  format?: (option: string) => string;
}

export function FilterRow({ label, options, value, onChange, multiple = false, preview, format = (option) => option }: FilterRowProps) {
  const [expanded, setExpanded] = useState(false);
  const chosen = value.split(',');
  const collapsible = preview !== undefined && options.length > preview;
  const shown = collapsible && !expanded ? options.filter((option, index) => index < preview || chosen.includes(option)) : options;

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
        {['all', ...shown].map((option) => {
          const text = option === 'all' ? '不限' : format(option);
          return <Tag key={option} id={option} textValue={text}>{text}</Tag>;
        })}
      </TagGroup>
      {collapsible && (
        <Button variant="ghost" size="xs" trailingIcon={RiArrowDownSLine} aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className={cx(quietButton, expanded && '[&_svg]:rotate-180')}>
          {expanded ? '收起' : '更多'}
        </Button>
      )}
    </div>
  );
}

interface SchoolFilterRowsProps {
  schools: readonly DeadlineSchool[];
  filters: Pick<SchoolFilters, 'region' | 'tag' | 'type'>;
  onChange: (patch: Partial<Pick<SchoolFilters, 'region' | 'tag' | 'type'>>) => void;
  collapsible?: boolean;
}

/** 地区、院校层次和院校类型，截止列表、专业搜索和院校库共用 */
export function SchoolFilterRows({ schools, filters, onChange, collapsible = false }: SchoolFilterRowsProps) {
  const counts = new Map<string, number>();
  for (const { region } of schools) counts.set(region, (counts.get(region) ?? 0) + 1);
  // 当前结果中没有的已选地区也要保留，否则无法取消
  if (filters.region !== 'all') for (const region of filters.region.split(',')) if (!counts.has(region)) counts.set(region, 0);
  const regions = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh-CN')).map(([region]) => region);
  return (
    <div className="flex flex-col gap-2.5">
      <FilterRow label="院校层次" options={LEVELS} value={filters.tag} onChange={(tag) => onChange({ tag })} />
      <FilterRow label="地区" multiple options={regions} preview={collapsible ? 10 : undefined} format={shortRegion} value={filters.region} onChange={(region) => onChange({ region })} />
      <FilterRow label="院校类型" options={SCHOOL_TYPES} preview={collapsible ? 6 : undefined} value={filters.type} onChange={(type) => onChange({ type })} />
    </div>
  );
}
