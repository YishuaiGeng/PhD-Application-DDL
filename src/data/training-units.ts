import { admissionsOf } from './admissions';
import { catalogOfCollege } from './major-index';
import { universities } from './universities';
import { registrationWindows } from '@/lib/major';

/** 培养单位指向所属院校的院系条目，从不单独计算为一所学位授予单位。 */
export const trainingUnits = universities.flatMap((school) => {
  const admissions = admissionsOf(school.slug);
  const system = school.slug === 'cn-3145' ? '国科大' : school.category === 'institute' ? school.name : undefined;
  return (admissions?.departments ?? []).flatMap(({ name, windows, source }, index) => {
    const catalog = catalogOfCollege(school.slug, name);
    // 国科大仅收录 2027 目录中的培养单位，排除旧院系记录。
    if (system === '国科大' && !catalog) return [];
    if (!system && (!/实验室|研究院|研究所/.test(name) || /联培|联合培养|专项/.test(name))) return [];
    const basis = catalog?.source ?? source ?? windows[0]?.source;
    if (!basis) return [];
    return [{
      name, system: system ?? (name.includes('实验室') ? '高校实验室' : '校内研究院所'), parent: school.name, slug: school.slug,
      path: `/universities/${school.slug}/#dept-${index + 1}`,
      source: basis, majors: catalog?.majors ?? [],
      windows: registrationWindows(windows).map(({ label, start, end, tentative }) => ({ label, start, end, tentative })),
    }];
  });
});

export type TrainingUnit = (typeof trainingUnits)[number];
