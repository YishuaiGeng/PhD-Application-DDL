/** 把逐院系的招生窗口合并成截止项。仅在构建时运行，避免把 12 MB 原始数据发给浏览器。 */
import { createHash } from 'node:crypto';
import admissionsJson from './admissions-2027.json';
import disciplineCatalog from './chsi-disciplines.json';
import audit from '../../docs/admissions-2027-audit.json';
import type { AdmissionWindow, SchoolAdmissions } from './admissions';
import { institutes, windowsOfInstitute } from './institutes';
import { schoolRankings } from './school-rankings';
import schoolTags from './school-tags.json';
import { universities } from './universities';
import {
  audienceOf, daysToDue, endInstant, KEEP_CLOSED_DAYS, regionsBySchoolCount, routesOf, SCHOOL_LEVELS,
  type DeadlineItem, type DeadlineSchool,
} from '@/lib/deadline';

const schools = admissionsJson.schools as Record<string, SchoolAdmissions>;

/** 最近一次逐校核验官方来源的日期 */
export const dataCheckedOn = audit.checkedOn;

/** 之后补录新通知的日期，未逐校复核 */
export const dataAddedOn = [
  audit.directoryUpdate.checkedOn,
  audit.registrationBackfill.checkedOn,
  audit.registrationFollowup.checkedOn,
  audit.registrationCompletionReview.checkedOn,
  audit.registrationSourceReview.checkedOn,
  audit.registrationPortalReview.checkedOn,
  audit.registrationSelectionReview.checkedOn,
].sort().at(-1)!;

/** “医1 · 参考 14”这类专科榜名次取参考名次 */
export function rankNumber(label: string | undefined): number | undefined {
  const value = label?.match(/(\d+)$/)?.[1];
  return value ? Number(value) : undefined;
}

const tagsBySchool: Record<string, { type: string; tags: string[] }> = schoolTags.schools;

/** 首页和院校库共用的高校联盟、工科特色和艺术医药筛选栏 */
export const moreTagGroups = Object.entries(schoolTags.groups)
  .filter(([label]) => label !== '院校层次')
  .map(([label, tags]) => ({ label, tags }));

/** 原始院校库还包含本科招生项目，申博页面只下发可筛选的标签。 */
const visibleTags = new Set([...SCHOOL_LEVELS, ...moreTagGroups.flatMap(({ tags }) => tags)]);

export const deadlineSchools: DeadlineSchool[] = universities.map((u) => ({
  slug: u.slug,
  name: u.name,
  region: u.region,
  city: u.city,
  rank: rankNumber(schoolRankings.get(u.slug)?.bcur),
  disciplines: u.disciplines,
  tags: tagsBySchool[u.slug]?.tags.filter((tag) => visibleTags.has(tag)) ?? [],
  type: tagsBySchool[u.slug]?.type ?? u.type ?? '',
  noLogo: !u.logoUrl,
  logoKind: u.logoKind,
  category: u.category,
  evidence: u.evidence,
}));

/** 三处筛选共用完整院校库的地区，即使当前没有匹配的批次或专业也保留。 */
export const schoolRegions = regionsBySchoolCount(deadlineSchools);

function mergeWindows(school: string, { windows, departments }: SchoolAdmissions): DeadlineItem[] {
  const merged = new Map<string, DeadlineItem>();
  const add = (window: AdmissionWindow, department?: string) => {
    const { label, start, note, source, tentative } = window;
    // 不少考核只公布了开始日期，同样需要提醒。
    const startOnly = window.kind === 'review' && !window.end;
    const end = startOnly ? start : window.end;
    if (!end || window.kind === 'system') return;
    const kind = window.kind ?? 'registration';
    const key = [school, kind, label, start, end, tentative].join('|');
    let item = merged.get(key);
    if (!item) {
      item = {
        id: createHash('sha1').update(key).digest('hex').slice(0, 10),
        school, label, kind, start, end, tentative,
        ...(startOnly && { startOnly: true }),
        audience: audienceOf(label),
        routes: routesOf(label),
        schoolWide: false,
        departments: [], notes: [], sources: [],
      };
      merged.set(key, item);
    } else if (!startOnly && item.startOnly) {
      // 同一提醒补充了明确的结束时间，保留这一项并更新结束时间。
      delete item.startOnly;
    }
    if (!department) item.schoolWide = true;
    else if (!item.departments.includes(department)) item.departments.push(department);
    if (note && !item.notes.includes(note)) item.notes.push(note);
    if (!item.sources.some(({ url }) => url === source.url)) item.sources.push({ title: source.title, url: source.url });
  };
  windows.forEach((window) => add(window));
  departments.forEach(({ name, windows: own }) => own.forEach((window) => add(window, name)));
  return [...merged.values()].sort((a, b) => endInstant(a.end) - endInstant(b.end));
}

const records: [slug: string, SchoolAdmissions][] = [
  ...Object.entries(schools),
  ...institutes.map((institute): [string, SchoolAdmissions] => [institute.slug, { windows: windowsOfInstitute(institute), departments: [] }]),
];
const itemsBySchool = new Map(records.map(([slug, record]) => [slug, mergeWindows(slug, record)]));

/** 全部事项，含早已截止的 */
export const deadlinesOf = (slug: string): DeadlineItem[] => itemsBySchool.get(slug) ?? [];

export function currentDeadlinesOf(slug: string, now: number): DeadlineItem[] {
  return deadlinesOf(slug).filter((item) => daysToDue(item, now) > -KEEP_CLOSED_DAYS);
}

export const currentDeadlines = (now: number) =>
  [...universities, ...institutes].flatMap(({ slug }) => currentDeadlinesOf(slug, now));

const ALIASES: Record<string, string> = {
  计算机科学与技术: '计科 CS 计算机科学',
  人工智能: 'AI',
  软件工程: '软工',
  信息与通信工程: '通信工程 信通',
  数据科学与工程: '大数据 数据科学',
};

export interface SubjectOption {
  id: string;
  name: string;
  /** 供搜索匹配的文字：名称、简称、代码 */
  text: string;
  group: string;
}

export const subjectOptions: SubjectOption[] = disciplineCatalog.groups.flatMap((group) => [
  { id: `g:${group.code}`, name: `${group.name}（全部）`, text: `${group.name}（全部） ${group.code}`, group: group.name },
  ...group.disciplines.map(({ code, name }) => ({
    id: code,
    name,
    text: [name, ALIASES[name], /^\d{4}$/.test(code) ? code : ''].filter(Boolean).join(' '),
    group: group.name,
  })),
]);
