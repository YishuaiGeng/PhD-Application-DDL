import rankingData from './school-ranking-2026.json';

export const rankingBoards = [
  { id: 'bcur', label: '2026 软科中国大学排名（总榜）', source: 'https://www.shanghairanking.cn/rankings/bcur/202610' },
  { id: 'arwu', label: '2026 软科世界大学学术排名（ARWU）', source: 'https://www.shanghairanking.cn/rankings/arwu/2026' },
] as const;

export const defaultRankingBoard = rankingBoards[0].id;

type RankingBoardId = (typeof rankingBoards)[number]['id'];
export type SchoolRankings = Partial<Record<RankingBoardId, { position: number; label: string }>>;

export const schoolRankings = new Map<string, SchoolRankings>();

for (const { id } of rankingBoards) {
  rankingData[id].forEach(([slug, label], position) => {
    const rankings = schoolRankings.get(slug) ?? {};
    rankings[id] = { position, label };
    schoolRankings.set(slug, rankings);
  });
}
