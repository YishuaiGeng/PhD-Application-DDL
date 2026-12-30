import type { University } from '@/lib/types';
import { catalogOf } from './admissions';
import disciplineCatalog from './chsi-disciplines.json';
import { SITE } from './site';
import catalog from './university-catalog.json';

const disciplinesBySchool: Record<string, string[]> = disciplineCatalog.schools;
const regionNames: Record<string, string> = { 广东: '广东省', 甘肃: '甘肃省', 天津: '天津市' };

export const universities: University[] = catalog.map((school) => ({
  ...school,
  region: regionNames[school.region] ?? school.region,
  doctoralCatalogUrl: catalogOf(school.slug)?.url ?? school.doctoralCatalogUrl,
  year: SITE.year,
  disciplines: disciplinesBySchool[school.slug] ?? [],
}));
