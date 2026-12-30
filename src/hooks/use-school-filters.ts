import { useUrlFilters } from '@/hooks/use-url-filters';
import { schoolTagFilters, type SchoolTagGroup } from '@/lib/deadline';

/** 兼容旧分享链接中放在 tag 里的附加标签，下一次操作时分开保存。 */
export function useSchoolFilters<T extends { [K in keyof T]: string } & { tag: string; extraTag: string }>(
  defaults: T,
  groups: readonly SchoolTagGroup[],
) {
  const { filters: params, set, reset } = useUrlFilters(defaults);
  const legacy = groups.some(({ tags }) => tags.includes(params.tag));
  const filters = legacy ? { ...params, extraTag: params.tag, tag: 'all' } : params;
  return {
    filters,
    tagFilters: schoolTagFilters(groups, filters.extraTag),
    set: (patch: Partial<T>) => set(legacy ? { ...filters, ...patch } : patch),
    reset,
  };
}
