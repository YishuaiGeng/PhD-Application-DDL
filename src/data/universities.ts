import type { University } from '@/lib/types';
import { SITE } from './site';
import catalog from './university-catalog.json';
import disciplineCatalog from './chsi-disciplines.json';
import { admissionsOf, catalogOf, primaryWindow, windowText } from './admissions';

const disciplinesBySchool: Record<string, string[]> = disciplineCatalog.schools;
const regionNames: Record<string, string> = { 广东: '广东省', 甘肃: '甘肃省', 天津: '天津市' };

export const universities: University[] = catalog.map((school) => {
  const points = school.doctoralPoints.slice(0, 2).map((item) => item.name + ' ' + item.count + ' 个');
  const admissions = admissionsOf(school.slug);
  const key = primaryWindow(admissions);
  return {
    ...school,
    region: regionNames[school.region] ?? school.region,
    doctoralCatalogUrl: catalogOf(school.slug)?.url ?? school.doctoralCatalogUrl,
    initial: school.name[0],
    year: SITE.year,
    inOverview: true,
    disciplines: disciplinesBySchool[school.slug] ?? [],
    keyDate: key ? {
      scopeLabel: key.scope,
      title: key.window.label,
      opensAt: key.window.start,
      deadline: key.window.end,
      deadlineText: windowText(key.window),
      countdownLabel: '报名截止',
    } : {
      scopeLabel: '博士招生',
      title: '当年报名时间待收录',
      deadlineText: points.join(' · ') || '已列入研招网 2026 年博士专业目录',
    },
    latestUpdate: { text: '', atText: '' },
    updatedAtText: school.collegeCode ? '院校代码 ' + school.collegeCode : '',
    guideLinkLabel: '校级简章',
    viewLabel: '院校详情',
  };
});

export const overviewUniversities = universities.filter((u) => u.inOverview);

export function getUniversity(slug: string): University | undefined {
  return universities.find((u) => u.slug === slug);
}
