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
  audienceOf, endInstant, regionsBySchoolCount, routesOf, SCHOOL_LEVELS, startInstant, windowState,
  type DeadlineItem, type DeadlineSchool,
} from '@/lib/deadline';
import { isSpecial } from '@/lib/major';

/** 截止后仍保留的天数，方便核对刚错过的批次 */
const KEEP_CLOSED_DAYS = 14;

const schools = admissionsJson.schools as Record<string, SchoolAdmissions>;

/** 最近一次逐校核验官方来源的日期 */
export const dataCheckedOn = audit.checkedOn;

/** 之后补录新通知的日期，未逐校复核 */
export const dataAddedOn = audit.directoryUpdate.checkedOn;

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
  rank: rankNumber(schoolRankings.get(u.slug)?.bcur?.label),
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
    const end = window.end ?? (window.kind === 'review' ? start : undefined);
    if (!end || window.kind === 'system') return;
    const kind = window.kind ?? 'registration';
    const key = [school, kind, label, start, end, tentative].join('|');
    let item = merged.get(key);
    if (!item) {
      item = {
        id: createHash('sha1').update(key).digest('hex').slice(0, 10),
        school, label, kind, start, end, tentative,
        audience: audienceOf(label),
        routes: routesOf(label),
        schoolWide: false,
        departments: [], notes: [], sources: [],
      };
      merged.set(key, item);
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
  const since = now - KEEP_CLOSED_DAYS * 86_400_000;
  return deadlinesOf(slug).filter(({ end }) => endInstant(end) >= since);
}

export const currentDeadlines = (now: number) =>
  [...universities, ...institutes].flatMap(({ slug }) => currentDeadlinesOf(slug, now));

/** 院校列表展示的报名批次：国内考生最近的进行中批次，其次即将开始，最后是刚结束的。联培等专项不代表学校的报名状态，只有专项时才使用 */
export function keyRegistrationOf(slug: string, now: number): DeadlineItem | undefined {
  const registrations = deadlinesOf(slug).filter(({ kind, audience }) => kind === 'registration' && audience === 'domestic');
  const ordinary = registrations.filter((item) => !isSpecial(item));
  const items = (ordinary.length ? ordinary : registrations).filter(({ tentative }) => !tentative);
  const upcoming = items
    .filter(({ start, end }) => windowState(start, end, now) === 'upcoming')
    .sort((a, b) => startInstant(a.start!) - startInstant(b.start!));
  return items.find(({ start, end }) => windowState(start, end, now) === 'open') ?? upcoming[0] ?? items.at(-1);
}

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
