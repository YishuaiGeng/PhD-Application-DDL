import type { University } from '@/lib/types';
import { catalogOf } from './admissions';
import disciplineCatalog from './chsi-disciplines.json';
import { SITE } from './site';
import catalog from './university-catalog.json';
import additions from './degree-units.json';
import supplements from './discipline-sources.json';

const disciplinesBySchool: Record<string, string[]> = disciplineCatalog.schools;
const verified = supplements as Partial<Record<string, Pick<University, 'evidence' | 'sources' | 'disciplines'>>>;
const regionNames: Record<string, string> = { 广东: '广东省', 甘肃: '甘肃省', 天津: '天津市' };

export const universities: University[] = catalog.map((school) => ({
  ...school,
  region: regionNames[school.region] ?? school.region,
  doctoralCatalogUrl: catalogOf(school.slug)?.url ?? school.doctoralCatalogUrl,
  year: SITE.year,
  disciplines: disciplinesBySchool[school.slug] ?? [],
  ...verified[school.slug],
}));

const names = new Set(universities.map(({ name }) => name));
const slugs = new Set(universities.map(({ slug }) => slug));
for (const unit of additions as Omit<University, 'year'>[]) {
  if (names.has(unit.name) || slugs.has(unit.slug)) throw new Error(`招生单位重复 ${unit.name} ${unit.slug}`);
  names.add(unit.name);
  slugs.add(unit.slug);
  universities.push({ ...unit, year: SITE.year });
}
