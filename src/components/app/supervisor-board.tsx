import { RiExternalLinkLine } from '@remixicon/react';
import { useEffect, useState } from 'react';
import { Chip } from '@/components/base/badges/chip';
import { SearchField } from '@/components/base/search-field/search-field';
import { sourceLink, supervisorPostsEnabled, supervisorRpc, type SupervisorPost } from '@/lib/supervisor-posts';
import { FilterSelect } from './filters';
import { Providers } from './providers';
import { outlinedField } from './styles';

export interface SupervisorCard {
  id: string;
  name: string;
  affiliation: string;
  field: string;
  quota: string;
  tags: string[];
  description: string;
  deadline: string;
  email: string;
  source?: string;
}

const toCard = (post: SupervisorPost): SupervisorCard => ({
  id: post.id,
  name: post.advisor_name,
  affiliation: post.affiliation,
  field: post.field,
  quota: `招 ${post.quota} 名`,
  tags: [post.field, `${post.admission_year} 级`],
  description: post.description,
  deadline: `${post.deadline} 截止（北京时间）`,
  email: post.contact_email,
  source: sourceLink(post.source_url),
});

/** 投稿服务未开通时展示 samples，并逐条标注“示例” */
export function SupervisorBoard({ samples }: { samples: SupervisorCard[] }) {
  const [cards, setCards] = useState(supervisorPostsEnabled ? [] : samples);
  const [status, setStatus] = useState(supervisorPostsEnabled ? '正在加载招生信息…' : '投稿服务尚未开通，以下均为虚构示例，请勿联系。');
  const [query, setQuery] = useState('');
  const [field, setField] = useState('all');

  useEffect(() => {
    if (!supervisorPostsEnabled) return;
    supervisorRpc<SupervisorPost[]>('list_approved_supervisor_posts').then(
      (posts) => {
        setCards(posts.map(toCard));
        setStatus(posts.length ? `${posts.length} 条招生信息` : '暂无已发布的招生信息。');
      },
      () => setStatus('招生信息加载失败，请刷新页面重试。'),
    );
  }, []);

  const fields = [...new Set(cards.map((card) => card.field))].sort((a, b) => a.localeCompare(b, 'zh-CN'));
  const words = query.trim().toLowerCase();
  const shown = cards.filter((card) => (
    (field === 'all' || card.field === field)
    && [card.name, card.affiliation, card.field, card.description, ...card.tags].join(' ').toLowerCase().includes(words)
  ));

  return (
    <Providers>
      <div className="flex flex-wrap items-end gap-3">
        <SearchField aria-label="搜索导师、方向或院校" placeholder="搜索导师、方向或院校" shape="rounded" value={query} onChange={setQuery} className={`${outlinedField} sm:max-w-80`} />
        <FilterSelect hideLabel label="研究方向" value={field} options={[['all', '全部研究方向'], ...fields.map((name) => [name, name] as const)]} onChange={setField} />
      </div>
      <p role="status" className="text-body-regular text-text-secondary">{status}</p>
      <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {shown.map((card) => (
          <li key={card.id} className="flex min-w-0 flex-col gap-3 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-headline-semibold text-text-primary">{card.name}</h2>
                <p className="text-body-2-regular text-text-secondary">{card.affiliation}</p>
              </div>
              <Chip variant="caption" color="lime">{card.quota}</Chip>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {!supervisorPostsEnabled && <Chip variant="caption" color="yellow">示例</Chip>}
              {card.tags.map((tag) => <Chip key={tag} variant="caption" color="soft">{tag}</Chip>)}
            </div>
            <p className="text-body-regular break-words whitespace-pre-wrap text-text-primary">{card.description}</p>
            <div className="mt-auto flex flex-col gap-1 border-t border-separator-border pt-3 text-body-2-regular text-text-secondary">
              <span className="tabular-nums">{card.deadline}</span>
              <span className="break-all">{card.email}</span>
              {card.source && <a href={card.source} target="_blank" rel="noopener noreferrer" className="text-link w-fit">招生来源<RiExternalLinkLine aria-hidden className="ms-1 inline size-3.5" /></a>}
            </div>
          </li>
        ))}
      </ul>
      {cards.length > 0 && !shown.length && <p className="py-10 text-center text-body-regular text-text-secondary">没有符合条件的招生信息。</p>}
    </Providers>
  );
}
