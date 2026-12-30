export interface SupervisorPost {
  id: string;
  advisor_name: string;
  affiliation: string;
  field: string;
  admission_year: number;
  quota: number;
  deadline: string;
  contact_email: string;
  source_url: string;
  description: string;
  created_at: string;
  tags?: string[];
}

export const PAGE_SIZE = 12;
export const DIRECTORY_DEFAULTS = { q: '', field: '', year: '', within: '', sort: 'latest', saved: '', page: '1', view: 'cards' };
export type DirectoryFilters = typeof DIRECTORY_DEFAULTS;
export interface DirectoryPage {
  items: SupervisorPost[];
  fields: string[];
  years: number[];
  total: number;
  quota: number;
  page: number;
}

export function directoryFilters(values: DirectoryFilters): DirectoryFilters {
  return {
    q: values.q.slice(0, 120),
    field: values.field.slice(0, 80),
    year: /^(20\d\d|2100)$/.test(values.year) ? values.year : '',
    within: ['7', '14', '30'].includes(values.within) ? values.within : '',
    sort: ['deadline', 'quota'].includes(values.sort) ? values.sort : 'latest',
    saved: values.saved === '1' ? '1' : '',
    page: /^[1-9]\d{0,6}$/.test(values.page) ? values.page : '1',
    view: values.view === 'list' ? 'list' : 'cards',
  };
}

/** 截止日按北京时间整天计算，今天算第 0 天。 */
export const beijingDate = (now: number) => new Date(now + 8 * 3600_000).toISOString().slice(0, 10);
export const daysRemaining = (date: string, today: string) => (Date.parse(date) - Date.parse(today)) / 86_400_000;

/** 示例和仍在使用旧版查询接口的项目沿用同一套筛选与分页规则。 */
export function localDirectory(
  posts: SupervisorPost[], filters: DirectoryFilters, today: string, saved: readonly string[],
): DirectoryPage {
  const open = posts.filter((post) => post.deadline >= today);
  const words = filters.q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const keep = new Set(saved);
  const results = open.filter((post) => {
    if (filters.saved && !keep.has(post.id)) return false;
    if (filters.year && post.admission_year !== Number(filters.year)) return false;
    if (filters.field && post.field !== filters.field) return false;
    if (filters.within && daysRemaining(post.deadline, today) > Number(filters.within)) return false;
    if (!words.length) return true;
    const text = [post.advisor_name, post.affiliation, post.field, post.description, post.admission_year, ...(post.tags ?? [])].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  });
  // 旧接口原始顺序为最近审核发布在前，相同值按原顺序稳定排列。
  if (filters.sort === 'deadline') results.sort((a, b) => a.deadline.localeCompare(b.deadline));
  if (filters.sort === 'quota') results.sort((a, b) => b.quota - a.quota);
  const page = Math.min(Number(filters.page), Math.max(1, Math.ceil(results.length / PAGE_SIZE)));
  return {
    items: results.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    fields: [...new Set(open.map((post) => post.field))].sort((a, b) => a.localeCompare(b, 'zh-CN')),
    years: [...new Set(open.map((post) => post.admission_year))].sort((a, b) => b - a),
    total: results.length,
    quota: results.reduce((sum, post) => sum + post.quota, 0),
    page,
  };
}
