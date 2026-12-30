import type { Selection } from 'react-aria-components';
import { Tag, TagGroup } from '@/components/base/tag-group/tag-group';
import { SCHOOL_TYPES, shortRegion, type SchoolFilters } from '@/lib/deadline';

const LEVELS = ['985', '211', '双一流', 'C9', '强基', '101计划'];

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
  filters: Pick<SchoolFilters, 'region' | 'tag' | 'type'>;
  onChange: (patch: Partial<Pick<SchoolFilters, 'region' | 'tag' | 'type'>>) => void;
}

/** 地区、院校层次和院校类型，截止列表、专业搜索和院校库共用 */
export function SchoolFilterRows({ regions, filters, onChange }: SchoolFilterRowsProps) {
  return (
    <div className="flex flex-col gap-2.5">
      <FilterRow label="院校层次" multiple options={LEVELS} value={filters.tag} onChange={(tag) => onChange({ tag })} />
      <FilterRow label="地区" multiple options={regions} format={shortRegion} value={filters.region} onChange={(region) => onChange({ region })} />
      <FilterRow label="院校类型" multiple options={SCHOOL_TYPES} value={filters.type} onChange={(type) => onChange({ type })} />
    </div>
  );
}
