import catalogJson from './chsi-departments.json';
import admissionsJson from './admissions-2027.json';
import { now } from '@/lib/time';

export interface AdmissionSource {
  title: string;
  url: string;
  publishedAt?: string;
}

export interface AdmissionWindow {
  label: string;
  kind?: 'materials' | 'review' | 'payment' | 'system';
  tentative?: boolean;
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

export function dateText(value: string): string {
  const [day, time] = value.split('T');
  return time ? day + ' ' + time.slice(0, 5) : day;
}

export function windowText(window: AdmissionWindow): string {
  const start = window.start && dateText(window.start);
  const end = window.end && dateText(window.end);
  if (start && end) return start + ' 至 ' + end;
  if (end) return '截止 ' + end;
  return start ? '开始 ' + start : '详见通知';
}

export function calendarInstant(value: string, end = false): number {
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  return Date.parse(dateOnly ? value + (end ? 'T23:59:59.999+08:00' : 'T00:00:00+08:00') : value);
}

export function registrationState(start: string | undefined, end: string | undefined, reference = now()) {
  if (end && calendarInstant(end, true) < +reference) return 'expired';
  if (start && calendarInstant(start) > +reference) return 'upcoming';
  return start && end ? 'open' : 'pending';
}

export function primaryWindow(admissions: SchoolAdmissions | undefined, reference = now()) {
  if (!admissions) return undefined;
  const options = [
    ...admissions.windows.map((window) => ({ window, scope: '校级安排' })),
    ...admissions.departments.flatMap((department) =>
      department.windows.map((window) => ({ window, scope: department.name })),
    ),
  ].filter(({ window }) => window.end && !window.kind && !window.tentative);
  const compare = (a: typeof options[number], b: typeof options[number]) =>
    calendarInstant(a.window.end!, true) - calendarInstant(b.window.end!, true);
  options.sort(compare);
  return options.find(({ window }) => registrationState(window.start, window.end, reference) === 'open')
    ?? options.find(({ window }) => registrationState(window.start, window.end, reference) === 'upcoming')
    ?? options.at(-1);
}
