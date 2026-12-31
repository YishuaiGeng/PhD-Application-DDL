export interface RankingBoard {
  id: string;
  label: string;
  source: string;
  group: string;
  note?: string;
  records?: string;
}

export type SchoolRankings = Partial<Record<string, string>>;

export const DEFAULT_BOARD = 'bcur';
export const RANK_OPTIONS = [
  ['all', '不限'], ['ranked', '仅看有排名'], ['10', '前 10'], ['20', '前 20'], ['50', '前 50'],
  ['100', '前 100'], ['200', '前 200'], ['500', '前 500'], ['1000', '前 1000'],
] as const;

export const boardNames: Record<string, string> = {
  bcur: '软科', 'bcur-main': '软科主榜', 'wushulian-grad': '武书连研究生院', cuaa: '校友会', abc: 'ABC', wushulian: '武书连',
  qs: 'QS', the: 'THE', arwu: 'ARWU', usnews: 'U.S. News', cwur: 'CWUR', 'qs-asia': 'QS 亚洲', 'the-asia': 'THE 亚洲',
  nature: '自然指数', 'qs-sustainability': 'QS 可持续发展',
  'bcur-medicine': '软科医药', 'bcur-tcm': '软科中医药', 'bcur-finance': '软科财经', 'bcur-language': '软科语言',
  'bcur-law': '软科政法', 'bcur-ethnic': '软科民族', 'bcur-sports': '软科体育', 'bcur-joint': '软科合作办学',
};

export function rankLabel(school: { rank?: number; rankings?: SchoolRankings }, board: string) {
  const label = school.rankings?.[board];
  if (typeof label === 'string') return label;
  return board === DEFAULT_BOARD && school.rank ? String(school.rank) : undefined;
}

/** 前 N 只纳入能确定落在范围内的名次。区间取上界，500+ 等开放区间只计入有排名。 */
export function withinRank(label: string | undefined, limit: string) {
  if (limit === 'all') return true;
  if (limit === 'ranked') return Boolean(label);
  const upper = label?.match(/(\d+)\*?$/)?.[1];
  return upper !== undefined && Number(upper) <= Number(limit);
}

export function normalizeRanking(params: { board: string; rank?: string; ranked: string }, boards: readonly RankingBoard[]) {
  const board = boards.some(({ id }) => id === params.board) ? params.board : DEFAULT_BOARD;
  const rank = RANK_OPTIONS.find(([value]) => value === params.rank && value !== 'ranked')?.[0] ?? 'all';
  const ranked = rank === 'all' && params.ranked === '1' ? '1' : '';
  return params.rank === undefined ? { board, ranked } : { board, ranked, rank };
}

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
