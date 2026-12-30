import { Chip, type ChipColor } from '@/components/base/badges/chip';
import { PRIMARY_LEVELS, type DeadlineSchool } from '@/lib/deadline';
import { cx } from '@/utils/cx';

const programs = ['强基', '101计划'];

interface Props {
  school: Pick<DeadlineSchool, 'tags' | 'type' | 'category' | 'evidence'>;
  className?: string;
}

/** 先列院校层次和类型，再列该校实际收录的项目、联盟和特色。 */
export function SchoolBadges({ school: { tags, type, category, evidence }, className }: Props) {
  const categoryTag = category === 'institute' ? '科研院所' : category === 'joint' ? '合作办学' : '';
  if (!tags.length && !type && !categoryTag && !evidence) return null;
  const groups: [ChipColor, string[]][] = [
    ['blue', PRIMARY_LEVELS.filter((tag) => tags.includes(tag))],
    ['soft', [categoryTag !== type ? categoryTag : '', type, ...programs.filter((tag) => tags.includes(tag))].filter(Boolean)],
    ['yellow', evidence === 'conditional' ? ['招生资格待核实'] : []],
    ['purple', tags.filter((tag) => !PRIMARY_LEVELS.includes(tag) && !programs.includes(tag))],
  ];

  return (
    <div role="list" aria-label="院校标签" className={cx('flex min-w-0 flex-wrap gap-1', className)}>
      {groups.flatMap(([color, labels]) => labels.map((label) => (
        <Chip key={label} role="listitem" variant="caption" color={color} className="px-1 py-0.5">
          {label}
        </Chip>
      )))}
    </div>
  );
}
