/** 命令面板的院校索引，首次打开面板时才加载 */
import type { APIRoute } from 'astro';
import { deadlineSchools } from '@/data/deadlines';

export const GET: APIRoute = () => Response.json(
  [...deadlineSchools]
    .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity))
    .map(({ slug, name, region, city }) => ({ slug, name, place: city && city !== region ? `${region} ${city}` : region })),
);
