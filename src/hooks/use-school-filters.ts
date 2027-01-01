import { useCallback, useMemo } from 'react';
import { useUrlFilters } from '@/hooks/use-url-filters';
import { normalizeSchoolTags, schoolTagFilters, type SchoolTagGroup } from '@/lib/deadline';
import { normalizeRanking, type RankingBoard } from '@/lib/rankings';

/** 恢复分享链接时同步清理过期的院校标签。 */
export function useSchoolFilters<T extends { [K in keyof T]: string } & { tag: string; extraTag: string; board: string; ranked: string }>(
  defaults: T,
  groups: readonly SchoolTagGroup[],
  boards: readonly RankingBoard[],
) {
  const normalize = useCallback((params: T) => ({
    ...params, ...normalizeSchoolTags(params, groups), ...normalizeRanking(params, boards),
  }), [groups, boards]);
  const state = useUrlFilters(defaults, normalize);
  const board = boards.find(({ id }) => id === state.filters.board) ?? boards[0];
  const tagFilters = useMemo(() => schoolTagFilters(groups, state.filters.extraTag), [groups, state.filters.extraTag]);
  return { ...state, board, tagFilters };
}
