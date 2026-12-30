import type { APIRoute } from 'astro';
import { subjectOptions } from '@/data/deadlines';

/** 全站搜索只需要名称、代码、门类和简称。 */
export const GET: APIRoute = () => Response.json(subjectOptions.filter(({ id }) => !id.startsWith('g:')));
