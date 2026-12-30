/** 命令面板的院校索引，首次打开面板时才加载 */
import type { APIRoute } from 'astro';
import { deadlineSchools } from '@/data/deadlines';
import { instituteSchools } from '@/data/institutes';
import { trainingUnits } from '@/data/training-units';

export const GET: APIRoute = () => Response.json(
  [...[...instituteSchools, ...deadlineSchools]
    .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity))
    .map(({ slug, name, region, city, institute }) => ({ slug, name, institute, place: city && city !== region ? `${region} ${city}` : region })),
    ...trainingUnits.map(({ path, name, parent }) => ({ slug: path, name, place: parent, path }))],
);
