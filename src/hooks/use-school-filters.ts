import { useCallback } from 'react';
import { useUrlFilters } from '@/hooks/use-url-filters';
import { normalizeSchoolTags, schoolTagFilters, type SchoolTagGroup } from '@/lib/deadline';

/** 恢复分享链接时同步清理过期的院校标签。 */
export function useSchoolFilters<T extends { [K in keyof T]: string } & { tag: string; extraTag: string }>(
  defaults: T,
  groups: readonly SchoolTagGroup[],
) {
  const normalize = useCallback((params: T) => ({ ...params, ...normalizeSchoolTags(params, groups) }), [groups]);
  const state = useUrlFilters(defaults, normalize);
  return { ...state, tagFilters: schoolTagFilters(groups, state.filters.extraTag) };
}
