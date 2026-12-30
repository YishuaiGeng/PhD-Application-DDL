/** 联培机构合作高校的报名批次，构建时从院校数据中提取 */
import { subjectOptions } from './deadlines';
import type { Institute } from './institutes';
import { searchSchools } from './major-index';
import { partnerOf, trimPartner, type Partner } from '@/lib/institute';

const schools = new Map(searchSchools().map((school) => [school.slug, school]));

export function partnersOf({ name, partners, subjects }: Institute, now: number): Partner[] {
  const related = subjectOptions.filter(({ id }) => subjects.includes(id));
  if (related.length !== subjects.length) throw new Error(`${name}：subjects 中有不存在的学科代码`);
  return partners.slugs.map((slug) => {
    const school = schools.get(slug);
    if (!school) throw new Error(`${name}：合作高校 ${slug} 不在院校库中`);
    return trimPartner(partnerOf(school, related), now);
  });
}
