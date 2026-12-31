/** 按专业查学院报名时间的规则。纯函数，构建时与浏览器共用。 */
import type { AdmissionDepartment, AdmissionSource, AdmissionWindow } from '../data/admissions.ts';
import { audienceOf, endInstant, offersSubject, startInstant, type DeadlineSchool } from './deadline.ts';

export type MajorDegree = 'academic' | 'professional';
export type WindowDegree = MajorDegree | 'both' | 'unknown';
export type RowState = 'open' | 'upcoming' | 'undated' | 'closed' | 'none';
export type Major = readonly [code: string, name: string];

/** 归并各校名称差异：全半角、空格、括号内的补充说明 */
export const majorKey = (name: string) => name.normalize('NFKC').replace(/\(.*?\)/g, '').replace(/\s/g, '');

/** 选项可以是专业名称，也可以是代码。四位代码匹配该一级学科下的全部专业，含自设专业 */
export function matchesMajor(option: string, [code, name]: Major) {
  const query = option.trim().toUpperCase();
  return /^\d{4}[0-9A-Z]{0,2}$/.test(query) ? code.startsWith(query) : majorKey(option) === majorKey(name);
}

/** 四位学科代码的第三位为 5 或 6 时是专业学位，如 0854、1051 */
export const degreeOfMajor = (code: string): MajorDegree => (/^\d{2}[56]/.test(code) ? 'professional' : 'academic');

const ACADEMIC = /学术学位|学术型/;
const PROFESSIONAL = /专业学位|专业型|工程博士|工程类|专博/;

export function degreeOfWindow({ degree, label }: Pick<AdmissionWindow, 'degree' | 'label'>): WindowDegree {
  if (degree) return degree;
  const academic = ACADEMIC.test(label);
  const professional = PROFESSIONAL.test(label);
  if (academic && professional) return 'both';
  if (academic) return 'academic';
  return professional ? 'professional' : 'unknown';
}

export const degreeApplies = (window: WindowDegree, major: MajorDegree) =>
  window === major || window === 'both' || window === 'unknown';

export const isSpecial = ({ special, label }: Pick<AdmissionWindow, 'special' | 'label'>) =>
  special ?? /联培|联合培养|专项|骨干|对口支援|少数民族|实验室/.test(label);

/** 国内考生的报名批次。没有日期的也保留，用来显示“时间未定” */
export const registrationWindows = (windows: readonly AdmissionWindow[]) =>
  windows.filter(({ kind, label }) => !kind && audienceOf(label) === 'domestic');

const sameWindow = (a: AdmissionWindow, b: AdmissionWindow) => a.label === b.label && a.start === b.start && a.end === b.end;

export interface AppliedWindow {
  window: AdmissionWindow;
  /** college：学院通知；school：学校统一通知，包括复制到院系名下的校级批次 */
  scope: 'college' | 'school';
}

/** 某学院某专业适用的批次。学院没有普通批次时使用校级批次，学院自己的专项仍然保留 */
export function windowsFor(
  college: readonly AdmissionWindow[],
  school: readonly AdmissionWindow[],
  /** 省略时不按学位类型排除 */
  degree?: MajorDegree,
): AppliedWindow[] {
  const own = registrationWindows(college);
  const shared = registrationWindows(school);
  const applied = own.some((window) => !isSpecial(window))
    ? own
    : [...own, ...shared.filter((window) => !own.some((other) => sameWindow(other, window)))];
  return applied
    .filter((window) => !degree || degreeApplies(degreeOfWindow(window), degree))
    .map((window) => ({ window, scope: shared.some((other) => sameWindow(other, window)) ? 'school' : 'college' }));
}

export function stateOf({ start, end }: Pick<AdmissionWindow, 'start' | 'end'>, now: number): RowState {
  if (end && endInstant(end) <= now) return 'closed';
  if (start && startInstant(start) > now) return 'upcoming';
  return end ? 'open' : 'undated';
}

const STATE_ORDER: Record<RowState, number> = { open: 0, upcoming: 1, undated: 2, closed: 3, none: 4 };
export const compareStates = (a: RowState, b: RowState) => STATE_ORDER[a] - STATE_ORDER[b];

/** 最该关注的批次排在最前。专项另有条件，只在没有普通批次时才作为主批次 */
export function rankWindows(windows: readonly AppliedWindow[], now: number): AppliedWindow[] {
  const at = ({ window }: AppliedWindow, state: RowState) => {
    if (state === 'upcoming') return startInstant(window.start!);
    if (!window.end) return 0;
    return state === 'closed' ? -endInstant(window.end) : endInstant(window.end);
  };
  return [...windows].sort((a, b) => {
    const left = stateOf(a.window, now);
    const right = stateOf(b.window, now);
    return Number(isSpecial(a.window)) - Number(isSpecial(b.window)) || compareStates(left, right) || at(a, left) - at(b, right);
  });
}

export const stateOfWindows = (windows: readonly AppliedWindow[], now: number): RowState => {
  const [first] = rankWindows(windows, now);
  return first && !isSpecial(first.window) ? stateOf(first.window, now) : 'none';
};

/** 在当年院系记录中找到目录里的学院。只有代码一致时不匹配：代码可能已分配给别的学院 */
export function matchDepartment(
  college: { code?: string; name: string },
  departments: readonly AdmissionDepartment[],
): AdmissionDepartment | undefined {
  const key = majorKey(college.name);
  const named = departments.filter(({ name }) => majorKey(name) === key);
  return named.find(({ code }) => code && code === college.code) ?? (named.length === 1 ? named[0] : undefined);
}

/* ---------- 按学科搜索 ---------- */

/** id 为四位学科代码、自设学科编号（如 08x016），或 g: 加两位门类代码 */
export interface Subject {
  id: string;
  name: string;
}

export interface SearchCollege {
  name: string;
  /** 来自院校公布的 2027 年招生目录；缺省表示没有可用的目录 */
  majors?: Major[];
  source?: { title: string; url: string };
  /** 分开发布学博与专博目录时，综合入口仍由 source 提供。 */
  sourcesByDegree?: Record<MajorDegree, AdmissionSource>;
  /** 在 SearchSchool.windows 中的下标 */
  windows: number[];
}

export interface SearchSchool extends DeadlineSchool {
  notice?: { title: string; url: string };
  windows: AdmissionWindow[];
  /** 详情页精简批次后，导出日历仍与首页使用同一事件编号。 */
  originalIndexes?: number[];
  /** 校级批次在 windows 中的下标 */
  shared: number[];
  colleges: SearchCollege[];
}

export interface CollegeResult {
  name: string;
  majors: Major[];
  degree?: MajorDegree;
  source?: { title: string; url: string };
  windows: AppliedWindow[];
}

export interface SchoolResult {
  school: SearchSchool;
  /** catalog：院校目录写明；name：按学院名称推测；school：只能确定学校招生 */
  basis: 'catalog' | 'name' | 'school';
  colleges: CollegeResult[];
}

const isStandard = (id: string) => /^\d{4}$/.test(id);

export function matchesSubject({ id, name }: Subject, [code, major]: Major) {
  if (id.startsWith('g:')) return code.startsWith(id.slice(2));
  // 标准代码须区分同名学博与专博。自设方向的校内代码各异，才按名称查找。
  return isStandard(id) ? code.startsWith(id) : majorKey(name) === majorKey(major);
}

/** 学科名与学院名差别较大时的对应词 */
const COLLEGE_HINTS: Record<string, RegExp> = {
  中国语言文学: /文学院|中文|人文/,
  外国语言文学: /外国语|外语/,
  电子信息: /电子|信息|计算机|通信|自动化|人工智能/,
  临床医学: /临床/,
  管理科学与工程: /管理/,
};

/** 考生常一起考虑的学科。只作为建议，不自动加入结果 */
const RELATED: string[][] = [
  ['08x001', '0812', '0835', '1405', '0854'],
  ['0812', '08x001', '0835', '0839', '0854'],
  ['0835', '0812', '0854'],
  ['0839', '0812', '0854'],
  ['1405', '08x001', '0812', '0811'],
  ['0810', '0809', '0854'],
  ['0811', '1405', '0854'],
  ['0802', '0855'],
  ['0805', '0856'],
  ['0301', '0351'],
  ['0401', '0451'],
  ['1002', '1051'],
];

export const relatedSubjects = (ids: readonly string[]) =>
  [...new Set(RELATED.filter(([id]) => ids.includes(id)).flatMap(([, ...others]) => others))].filter((id) => !ids.includes(id));

/** 没有招生目录时，按学院名称推测。只作提示，界面必须注明 */
export function resemblesCollege({ id, name }: Subject, college: string) {
  if (id.startsWith('g:')) return false;
  const subject = majorKey(name);
  const target = majorKey(college);
  if (COLLEGE_HINTS[subject]) return COLLEGE_HINTS[subject].test(target);
  const words = subject.split(/科学|技术|工程|理论|应用|与|及/).map((word) => word.replace(/学$/, '')).filter((word) => word.length > 1);
  return words.length ? words.some((word) => target.includes(word)) : target.includes(subject);
}

/** 所选学科的学位类型一致时返回该类型。自设学科两种都可能，不作判断 */
export function degreeOfSubjects(subjects: readonly Subject[]): MajorDegree | undefined {
  const degrees = new Set(subjects.map(({ id }) => (isStandard(id) ? degreeOfMajor(id) : undefined)));
  return degrees.size === 1 ? [...degrees][0] : undefined;
}

export function searchSchool(school: SearchSchool, subjects: readonly Subject[]): SchoolResult | undefined {
  const at = (indexes: readonly number[]) => indexes.map((index) => school.windows[index])
    .filter(({ subjects: limit }) => !limit || subjects.some(({ id }) => offersSubject(limit, id)));
  const shared = at(school.shared);
  // 有的“学院”本身就是联培专项，普通批次对它不适用。重点实验室等是普通招生单位，不在此列
  const sharedFor = (college: string) => (/联培|联合培养|专项/.test(college) ? [] : shared);
  const listed = school.colleges.flatMap(({ name, majors = [], source, sourcesByDegree, windows }) => {
    const matched = majors.filter((major) => subjects.some((subject) => matchesSubject(subject, major)));
    return (['academic', 'professional'] as const).flatMap((degree) => {
      const own = matched.filter(([code]) => degreeOfMajor(code) === degree);
      return own.length ? [{
        name, majors: own, degree, source: sourcesByDegree?.[degree] ?? source,
        windows: windowsFor(at(windows), sharedFor(name), degree),
      }] : [];
    });
  });
  if (listed.length) return { school, basis: 'catalog', colleges: listed };

  const offered = subjects.filter(({ id }) => school.disciplines.some((code) => (id.startsWith('g:') ? code.startsWith(id.slice(2)) : code === id)));
  if (!offered.length) return undefined;
  const degree = degreeOfSubjects(offered);
  const similar = school.colleges
    .filter(({ name, majors }) => !majors && offered.some((subject) => resemblesCollege(subject, name)))
    .map(({ name, windows }) => ({ name, majors: [], degree, windows: windowsFor(at(windows), sharedFor(name), degree) }));
  if (similar.length) return { school, basis: 'name', colleges: similar };
  return { school, basis: 'school', colleges: [{ name: '', majors: [], degree, windows: windowsFor([], shared, degree) }] };
}

export const stateOfSchool = ({ colleges }: SchoolResult, now: number): RowState =>
  colleges.map(({ windows }) => stateOfWindows(windows, now)).sort(compareStates)[0] ?? 'none';
