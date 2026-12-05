import type { DirectoryRow } from '@/lib/types';
import { universities } from './universities';

export const directoryRows: DirectoryRow[] = universities.map((u) => ({
  uniSlug: u.slug,
  name: u.name,
  region: u.region,
  unitCount: u.stats ? u.stats.total + ' 个招生单位' : '',
  guidePublishedText: u.detail?.arrangement.notice.publishedText ?? '待收录',
  scopeText: u.keyDate.deadline ? u.keyDate.scopeLabel : '待收录',
  deadline: u.keyDate.deadline,
  deadlineText: u.keyDate.deadline ? u.keyDate.deadlineText : '待收录',
  viewLabel: u.viewLabel,
}));
