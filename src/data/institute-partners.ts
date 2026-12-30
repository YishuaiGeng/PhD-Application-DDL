/** 联培机构合作高校的报名批次，构建时从院校数据中提取 */
import { deadlineSchools, deadlinesOf, subjectOptions } from './deadlines';
import { universities } from './universities';
import { admissionsOf } from './admissions';
import { trainingUnits } from './training-units';
import { institutes, instituteSchools, INSTITUTE_TYPE, type Institute } from './institutes';
import { searchSchools } from './major-index';
import type { DeadlineSchool } from '@/lib/deadline';
import { jointPartnerOf, partnerOf, trimPartner, viaOf, visibleBatches, type InstituteBatch, type Partner } from '@/lib/institute';

const schools = new Map(searchSchools().map((school) => [school.slug, school]));

export function partnersOf({ name, type, match, partners, subjects, enrollmentMode, evidence }: Institute, now: number): Partner[] {
  if (evidence === 'reference') return [];
  const related = subjectOptions.filter(({ id }) => subjects.includes(id));
  if (related.length !== subjects.length) throw new Error(`${name}：subjects 中有不存在的学科代码`);
  return partners.slugs.map((slug) => {
    const school = schools.get(slug);
    if (!school) throw new Error(`${name}：合作高校 ${slug} 不在院校库中`);
    return trimPartner(type === 'academy' ? partnerOf(school, related) : jointPartnerOf(school, match, enrollmentMode === 'department'), now);
  });
}

/** 新型学院取自己的选拔报名，其他机构取合作高校的专项报名 */
export function batchesOf(institute: Institute, now: number): InstituteBatch[] {
  if (institute.evidence === 'reference') return [];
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
  path?: string;
  typeLabel: string;
  route: string;
  reference?: boolean;
  partnersText?: string;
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
  route: institute.evidence === 'reference' ? '往年参考' : institute.type === 'academy' ? '学院选拔'
    : institute.enrollmentMode === 'department' ? '院系报考' : '高校联培',
  reference: institute.evidence === 'reference',
  partnersText: institute.partners.slugs.map((slug) => schools.get(slug)?.name).join(' '),
  fields: institute.fields,
  summary: institute.summary,
  batches: batchesOf(institute, now),
  partners: institute.type === 'academy'
    ? { total: 0, missing: 0 }
    : { total: institute.partners.slugs.length, missing: partnersOf(institute, now).filter(({ batches }) => !batches.length).length },
}));

/** 自行组织招生的科研单位与合作办学高校复用院校详情，不重复创建招生记录。 */
export function directoryEntries(now: number): InstituteEntry[] {
  const entries = instituteEntries(now);
  for (const [index, u] of universities.entries()) {
    if (u.category !== 'institute' && u.category !== 'joint') continue;
    const joint = u.category === 'joint';
    const batches: InstituteBatch[] = deadlinesOf(u.slug).filter(({ kind, audience }) => kind === 'registration' && audience === 'domestic')
      .map(({ label, start, end, tentative, departments }) => ({
        label, start, end, tentative, via: departments.length === 1 && !label.includes(departments[0]) ? departments[0] : undefined,
      }));
    for (const { label, start, end, kind } of admissionsOf(u.slug)?.windows ?? []) {
      if (!kind && !end) batches.push({ label, start });
    }
    const subjects = subjectOptions.filter(({ id }) => u.disciplines.includes(id));
    const groups = [...new Set(subjects.map(({ group }) => group))];
    entries.push({
      school: deadlineSchools[index], typeLabel: joint ? '合作办学高校' : '研究院所',
      fields: groups, route: joint ? '合作办学' : '院所招生',
      summary: joint ? '培养方式与学位授予方见项目说明' : subjects.slice(0, 3).map(({ name }) => name).join('、') || '学科范围见官方资料',
      batches, partners: { total: 0, missing: 0 },
    });
  }
  // 学校作为报考单位，直接跳转到院系原记录，不为校内实验室重复创建报考院校。
  for (const unit of trainingUnits) {
    if (unit.system !== '高校实验室') continue;
    if (institutes.some((i) => i.partners.slugs.includes(unit.slug) && i.match.some((term) => unit.name.includes(term)))) continue;
    const parent = deadlineSchools.find(({ slug }) => slug === unit.slug)!;
    entries.push({
      school: { ...parent, name: unit.name }, path: unit.path,
      typeLabel: '高校实验室', fields: [...new Set(subjectOptions.filter(({ id }) =>
        unit.majors.some(([code]) => code.startsWith(id))).map(({ group }) => group))],
      route: '院系报考', summary: `报考 ${unit.parent}`, partners: { total: 0, missing: 0 }, batches: unit.windows,
    });
  }
  return entries;
}
