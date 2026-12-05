import type { DirectoryRow } from '@/lib/types';
import { universities } from './universities';
import { admissionsOf } from './admissions';

export const directoryRows: DirectoryRow[] = universities.map((u) => {
  const admissions = admissionsOf(u.slug);
  return {
    uniSlug: u.slug,
    name: u.name,
    region: u.region,
    unitCount: admissions?.departments.length ? admissions.departments.length + ' 个已核验院系' : '',
    guidePublishedText: admissions?.notice?.publishedAt ?? (admissions?.notice ? '已收录' : '待收录'),
    scopeText: u.keyDate.deadline ? u.keyDate.scopeLabel + ' · ' + u.keyDate.title : '待收录',
    deadline: u.keyDate.deadline,
    opensAt: u.keyDate.opensAt,
    deadlineText: u.keyDate.deadline ? u.keyDate.deadlineText : '待收录',
    viewLabel: u.viewLabel,
  };
});
