import { indexRankings, type RankingBoard } from '@/lib/rankings';
import soft from './school-ranking-2026.json';
import shanghai from './rankings/shanghai.json';
import china from './rankings/china.json';
import qs from './rankings/qs.json';
import the from './rankings/the.json';
import usnews from './rankings/usnews.json';
import cwur from './rankings/cwur.json';
import nature from './rankings/nature.json';

const boards = [
  { id: 'bcur', label: '2026 软科中国大学排名（总榜）', source: 'https://www.shanghairanking.cn/rankings/bcur/202610', rows: soft.bcur },
  { id: 'arwu', label: '2026 软科世界大学学术排名（ARWU）', source: 'https://www.shanghairanking.cn/rankings/arwu/2026', rows: soft.arwu },
  ...shanghai, ...china, ...qs, ...the, ...usnews, ...cwur, ...nature,
];

const groups: Record<string, string[]> = {
  '国内综合与研究生院': ['bcur', 'wushulian-grad', 'cuaa', 'abc', 'wushulian', 'bcur-main'],
  '世界大学': ['qs', 'the', 'arwu', 'usnews', 'cwur'],
  '亚洲大学': ['qs-asia', 'the-asia'],
  '科研与专题': ['nature', 'qs-sustainability'],
  '软科中国分类榜': shanghai.filter(({ id }) => id !== 'bcur-main').map(({ id }) => id),
};

const notes: Record<string, string> = {
  'bcur-main': '仅含软科主榜，医药、财经等分类院校可切换到总榜或对应分类榜。',
  'cuaa': '* 为参考名次。来源为高考直通车转载的校友会榜单原图。',
  'abc': '* 为发布方标注的参考名次。',
  'wushulian': '查看原榜时请选择「综合实力」。',
  'usnews': '名次据公开转录表整理。无法确认对应院校的记录未收录。',
  'nature': '按 2025 年自然指数研究份额（Share）排序，仅反映所收录期刊的科研产出。',
  'qs-sustainability': '此榜评估高校的可持续发展表现。',
};

// 仅将元数据随选择器下发，学校名次在构建时按 slug 汇总一次。
export const rankingBoards: RankingBoard[] = Object.entries(groups).flatMap(([group, ids]) =>
  ids.map((id) => {
    const board = boards.find((item) => item.id === id);
    if (!board) throw new Error(`缺少榜单 ${id}`);
    return {
      id, group, label: board.label, source: board.source, note: notes[id],
      records: id === 'usnews' ? 'https://baoyanjingyan.com/rankings/usnews'
        : id === 'nature' ? 'https://superscout.co/rankings/nature-index-research-leaders/2026' : undefined,
    };
  }),
);

export const schoolRankings = indexRankings(boards);
