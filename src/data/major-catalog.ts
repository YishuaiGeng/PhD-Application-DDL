import { subjectOptions } from './deadlines';
import { searchSchools } from './major-index';
import descriptions from './discipline-guides.json';
import { degreeOfSubjects, searchSchool, type Subject } from '@/lib/major';
import { schoolForDetail, schoolPeriods, type CatalogEntry } from '@/lib/major-catalog';

const guides: Record<string, Pick<CatalogEntry, 'intro' | 'topics'>> = descriptions;
const schools = searchSchools();

/** 两页共用专业搜索的匹配规则。列表只传时段，详情只传匹配的院校。 */
export const catalog = subjectOptions.filter(({ id }) => !id.startsWith('g:')).map(({ id, name, group, text }) => {
  const subject: Subject = { id, name };
  const guide = guides[id];
  if (!guide?.intro || guide.topics.length !== 3) throw new Error(`缺少专业介绍 ${id} ${name}`);
  const degree = degreeOfSubjects([subject]);
  const results = schools.flatMap((school) => searchSchool(school, [subject]) ?? []);
  const entry: CatalogEntry = {
    ...subject, group, text, ...guide,
    degree: degree === 'academic' ? '学术学位' : degree === 'professional' ? '专业学位' : '自设方向',
    total: results.length,
    confirmed: results.filter(({ basis }) => basis === 'catalog').length,
    periods: results.map(schoolPeriods).filter((periods) => periods.length),
  };
  return { entry, schools: results.map(schoolForDetail) };
});
