/** 专业搜索数据，选中学科后才加载 */
import type { APIRoute } from 'astro';
import { searchSchools } from '@/data/major-index';

export const GET: APIRoute = () => Response.json(searchSchools());
