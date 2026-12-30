import catalogJson from './chsi-departments.json';
import admissionsJson from './admissions-2027.json';

export interface AdmissionSource {
  title: string;
  url: string;
  publishedAt?: string;
}

export interface AdmissionWindow {
  label: string;
  kind?: 'materials' | 'review' | 'payment' | 'system';
  tentative?: boolean;
  /** 学位类型。名称能识别时不填，识别不了或识别错误时人工填写 */
  degree?: 'academic' | 'professional' | 'both';
  /** 联培、骨干计划等有特殊条件的专项，默认由名称识别 */
  special?: boolean;
  /** 专项只招这些学科（四位代码）。省略表示通知未限定 */
  subjects?: string[];
  start?: string;
  end?: string;
  note?: string;
  source: AdmissionSource;
}

export interface AdmissionDepartment {
  code?: string;
  name: string;
  windows: AdmissionWindow[];
  source?: AdmissionSource;
}

export interface SchoolAdmissions {
  notice?: AdmissionSource;
  windows: AdmissionWindow[];
  departments: AdmissionDepartment[];
}

interface HistoricalCatalog {
  year: number;
  url: string;
  departments: { code: string; name: string }[];
}

const current = admissionsJson.schools as Record<string, SchoolAdmissions>;
const historical: Record<string, HistoricalCatalog | { error: string }> = catalogJson.schools;

export function admissionsOf(slug: string): SchoolAdmissions | undefined {
  return current[slug];
}

export function reviewWindows(windows: AdmissionWindow[] = []): AdmissionWindow[] {
  return windows.filter((window) => window.kind === 'review');
}

export function reviewFormats(windows: AdmissionWindow[]): string[] {
  const formats = [];
  if (windows.some(({ label }) => label.includes('笔试'))) formats.push('笔试');
  if (windows.some(({ label }) => label.includes('面试'))) formats.push('面试');
  return formats;
}

export function catalogOf(slug: string): HistoricalCatalog | undefined {
  const record = historical[slug];
  return record && 'departments' in record ? record : undefined;
}
