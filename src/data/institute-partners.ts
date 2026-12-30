/** 联培机构合作高校的报名批次，构建时从院校数据中提取 */
import { deadlinesOf, subjectOptions } from './deadlines';
import { institutes, instituteSchools, INSTITUTE_TYPE, type Institute } from './institutes';
import { searchSchools } from './major-index';
import type { DeadlineSchool } from '@/lib/deadline';
import { jointPartnerOf, partnerOf, trimPartner, viaOf, visibleBatches, type InstituteBatch, type Partner } from '@/lib/institute';

const schools = new Map(searchSchools().map((school) => [school.slug, school]));

export function partnersOf({ name, type, match, partners, subjects }: Institute, now: number): Partner[] {
  const related = subjectOptions.filter(({ id }) => subjects.includes(id));
  if (related.length !== subjects.length) throw new Error(`${name}：subjects 中有不存在的学科代码`);
  return partners.slugs.map((slug) => {
    const school = schools.get(slug);
    if (!school) throw new Error(`${name}：合作高校 ${slug} 不在院校库中`);
    return trimPartner(type === 'academy' ? partnerOf(school, related) : jointPartnerOf(school, match), now);
  });
}

/** 新型学院取自己的选拔报名，其他机构取合作高校的专项报名 */
export function batchesOf(institute: Institute, now: number): InstituteBatch[] {
  if (institute.type === 'academy') {
    return deadlinesOf(institute.slug)
      .filter(({ kind }) => kind === 'registration')
      .map(({ label, start, end, tentative }) => ({ label, start, end, tentative }));
  }
  return partnersOf(institute, now).flatMap(({ school, batches }) => visibleBatches(batches, now)
    .map(({ window: { label, start, end, tentative, subjects }, colleges }) => ({ label, start, end, tentative, subjects, via: viaOf(school, colleges) })));
}

export interface InstituteEntry {
  school: DeadlineSchool;
  typeLabel: string;
  fields: string[];
  summary: string;
  batches: InstituteBatch[];
  /** 合作高校总数，以及其中还没有收录专项时间的数量。新型学院看自己的选拔，都记为 0 */
  partners: { total: number; missing: number };
}

/** 机构列表和专业搜索提示共用的精简数据 */
export const instituteEntries = (now: number): InstituteEntry[] => institutes.map((institute, index) => ({
  school: instituteSchools[index],
  typeLabel: INSTITUTE_TYPE[institute.type],
  fields: institute.fields,
  summary: institute.summary,
  batches: batchesOf(institute, now),
  partners: institute.type === 'academy'
    ? { total: 0, missing: 0 }
    : { total: institute.partners.slugs.length, missing: partnersOf(institute, now).filter(({ batches }) => !batches.length).length },
}));
