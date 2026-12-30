import { ComboBox, ComboBoxItem } from '@/components/base/combobox/combobox';
import { Select, SelectItem } from '@/components/base/select/select';
import type { SubjectOption } from '@/data/deadlines';
import { cx } from '@/utils/cx';
import { outlinedField } from './styles';

interface FilterSelectProps {
  label: string;
  /** 不显示标签文字，仅供读屏使用 */
  hideLabel?: boolean;
  value: string;
  options: readonly (readonly [value: string, label: string])[];
  onChange: (value: string) => void;
  className?: string;
}

export function FilterSelect({ label, hideLabel = false, value, options, onChange, className }: FilterSelectProps) {
  return (
    <Select label={hideLabel ? undefined : label} aria-label={hideLabel ? label : undefined} selectedKey={value} onSelectionChange={(key) => onChange(String(key))} className={className}>
      {options.map(([id, text]) => <SelectItem key={id} id={id} textValue={text}>{text}</SelectItem>)}
    </Select>
  );
}

interface SubjectPickerProps {
  options: SubjectOption[];
  /** 逗号分隔的学科代码 */
  value: string;
  onChange: (value: string) => void;
  /** 显示在输入框上方的标题 */
  label?: string;
  className?: string;
}

export function SubjectPicker({ options, value, onChange, label, className }: SubjectPickerProps) {
  return (
    <ComboBox
      label={label}
      aria-label={label ? undefined : '学科专业'}
      placeholder={value ? '继续添加' : '输入学科名称、简称或代码，如计算机、AI、0812'}
      selectionMode="multiple"
      menuTrigger="focus"
      defaultItems={options}
      value={value ? value.split(',') : []}
      onChange={(keys) => onChange(keys.join(','))}
      renderTag={({ name }) => name}
      removeTagLabel={(text) => `移除${text}`}
      emptyMessage="没有匹配的学科"
      className={cx(outlinedField, className)}
    >
      {({ id, name, text, group }) => (
        <ComboBoxItem id={id} textValue={text}>
          <span className="truncate">{name}</span>
          {!id.startsWith('g:') && <span className="truncate text-body-2-regular text-text-secondary">{group}</span>}
        </ComboBoxItem>
      )}
    </ComboBox>
  );
}
