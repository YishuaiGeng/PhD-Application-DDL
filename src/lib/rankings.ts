export interface RankingBoard {
  id: string;
  label: string;
  source: string;
  group: string;
  note?: string;
  records?: string;
}

export type SchoolRankings = Partial<Record<string, string>>;

/** 排序只取区间起点，显示始终沿用原榜名次。软科总榜的分类院校使用主榜参考名次。 */
export function rankPosition(label?: string) {
  const value = label?.split('参考').at(-1)?.match(/\d+/)?.[0];
  return value ? Number(value) : Infinity;
}

export function indexRankings(boards: Array<{ id: string; rows: string[][] }>) {
  const schools = new Map<string, SchoolRankings>();
  const seen = new Set<string>();
  for (const { id, rows } of boards) {
    if (seen.has(id)) throw new Error(`榜单重复 ${id}`);
    seen.add(id);
    for (const [slug, label] of rows) {
      const rankings = schools.get(slug) ?? {};
      if (rankings[id] || !Number.isFinite(rankPosition(label))) throw new Error(`排名异常 ${id} ${slug} ${label}`);
      rankings[id] = label;
      schools.set(slug, rankings);
    }
  }
  return schools;
}
