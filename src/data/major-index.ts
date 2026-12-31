/** 专业搜索的数据，构建时合并。学院与专业的对应只取自院校自己公布的 2027 年招生目录 */
import { admissionsOf, type AdmissionSource, type AdmissionWindow } from './admissions';
import collegeMajors from './college-majors-2027.json';
import { deadlineSchools } from './deadlines';
import { schoolRankings } from './school-rankings';
import { majorKey, registrationWindows, type Major, type SearchCollege, type SearchSchool } from '@/lib/major';

export interface CatalogCollege {
  code?: string;
  name: string;
  majors: Major[];
  source: AdmissionSource;
  sourcesByDegree?: SearchCollege['sourcesByDegree'];
}

const catalogs = collegeMajors.schools as unknown as Record<string, CatalogCollege[]>;

export const catalogsOfSchool = (slug: string) => catalogs[slug] ?? [];

export const catalogOfCollege = (slug: string, name: string) =>
  catalogs[slug]?.find((college) => majorKey(college.name) === majorKey(name));

function indexSchool({ slug, ...school }: (typeof deadlineSchools)[number]): SearchSchool {
  const admissions = admissionsOf(slug);
  const windows: AdmissionWindow[] = [];
  const seen = new Map<string, number>();
  const indexesOf = (list: readonly AdmissionWindow[] = []) => [...new Set(registrationWindows(list).map((window) => {
    const { source, ...rest } = window;
    const compact = { ...rest, source: { title: source.title, url: source.url } };
    const key = JSON.stringify([rest.label, rest.start, rest.end, rest.note, source.url]);
    if (!seen.has(key)) seen.set(key, windows.push(compact) - 1);
    return seen.get(key)!;
  }))];
  const shared = indexesOf(admissions?.windows);
  const listed = new Set<string>();
  const colleges: SearchCollege[] = (admissions?.departments ?? []).map((department) => {
    const catalog = catalogOfCollege(slug, department.name);
    listed.add(majorKey(department.name));
    return {
      name: department.name, majors: catalog?.majors, source: catalog?.source,
      sourcesByDegree: catalog?.sourcesByDegree, windows: indexesOf(department.windows),
    };
  });
  for (const { name, majors, source, sourcesByDegree } of catalogsOfSchool(slug)) {
    if (!listed.has(majorKey(name))) colleges.push({ name, majors, source, sourcesByDegree, windows: [] });
  }
  const notice = admissions?.notice && { title: admissions.notice.title, url: admissions.notice.url };
  return { slug, ...school, rankings: schoolRankings.get(slug), notice, windows, shared, colleges };
}

export const searchSchools = (): SearchSchool[] => deadlineSchools.map(indexSchool);
