import { boardNames, DEFAULT_BOARD, rankLabel, withinRank, type SchoolRankings } from './rankings.ts';

/**
 * 截止项的时间推导与筛选规则。纯函数，构建时与浏览器共用，全部按北京时间计算。
 */
export type DeadlineKind = 'registration' | 'materials' | 'review' | 'payment';
export type Route = '申请考核' | '硕博连读' | '直博' | '普通招考';
export type Audience = 'domestic' | 'international';
export type WindowState = 'open' | 'upcoming' | 'closed';
export type Urgency = 'closed' | 'urgent' | 'warning' | 'normal' | 'safe';

export interface DeadlineItem {
  id: string;
  school: string;
  label: string;
  kind: DeadlineKind;
  audience: Audience;
  /** 名称中写明的招生方式；空数组表示官方名称未注明 */
  routes: Route[];
  start?: string;
  /** 考核只公布了开始时间。end 此时与 start 相同，仅用于判断该提醒是否已过。 */
  startOnly?: boolean;
  end: string;
  tentative?: boolean;
  /** 是否来自校级通知 */
  schoolWide: boolean;
  departments: string[];
  notes: string[];
  sources: { title: string; url: string }[];
}

export interface DeadlineSchool {
  slug: string;
  name: string;
  region: string;
  city?: string;
  /** 软科中国大学排名名次 */
  rank?: number;
  rankings?: SchoolRankings;
  disciplines: string[];
  /** 985、211、双一流、C9 等 */
  tags: string[];
  /** 综合类、理工类等 */
  type: string;
  category?: 'university' | 'institute' | 'joint';
  evidence?: 'admissions' | 'approved' | 'conditional' | 'joint';
  /** 详情页位于培养单位栏目 */
  institute?: boolean;
  /** 没有取得官方标志 */
  noLogo?: boolean;
  logoKind?: 'group' | 'publication';
}

export const schoolPath = ({ slug, institute }: Pick<DeadlineSchool, 'slug' | 'institute'>) =>
  `/${institute ? 'institutes' : 'universities'}/${slug}`;

export const SCHOOL_TYPES = ['综合类', '理工类', '医药类', '师范类', '农林类', '财经类', '政法类', '语言类', '艺术类', '体育类', '民族类', '军事类', '科研院所', '合作办学'];

/** 按院校数量降序排列地区，数量相同时按中文名称排序。 */
export function regionsBySchoolCount(schools: readonly Pick<DeadlineSchool, 'region'>[]): string[] {
  const counts = new Map<string, number>();
  for (const { region } of schools) counts.set(region, (counts.get(region) ?? 0) + 1);
  return [...counts]
    .sort(([a, countA], [b, countB]) => countB - countA || a.localeCompare(b, 'zh-CN'))
    .map(([region]) => region);
}

/** 北京市 → 北京，广西壮族自治区 → 广西 */
export const shortRegion = (region: string) => region.replace(/(?:维吾尔|壮族|回族)?自治区$|[省市]$/, '');

export const PRIMARY_LEVELS = ['985', '211', '双一流'];
export const SCHOOL_LEVELS = [...PRIMARY_LEVELS, 'C9'];

/** 简短说明中只显示最高的一项层次 */
export const topLevel = (tags: readonly string[]) => PRIMARY_LEVELS.find((level) => tags.includes(level));

/** 已单独展示院校标签时，摘要中省略层次。 */
export function schoolSummary(
  school: Pick<DeadlineSchool, 'region' | 'tags' | 'rank' | 'rankings' | 'institute'>,
  { showLevel = true, board = DEFAULT_BOARD } = {},
) {
  const rank = rankLabel(school, board);
  const display = !school.institute && (rank || board !== DEFAULT_BOARD)
    && `${boardNames[board]} ${rank ?? '未收录'}`;
  return [school.region, showLevel && topLevel(school.tags), display, school.institute && '培养单位'].filter(Boolean).join(' · ');
}

export const KIND_LABEL: Record<DeadlineKind, string> = {
  registration: '报名',
  materials: '材料',
  review: '考核',
  payment: '缴费',
};

export const ROUTES: readonly Route[] = ['申请考核', '硕博连读', '直博', '普通招考'];

const DAY = 86_400_000;
const BEIJING_OFFSET = 8 * 3_600_000;
/** 按北京时间回看两个星期，含今天。 */
export const KEEP_CLOSED_DAYS = 14;

/** 官方是否写明了具体时刻 */
export const hasClock = (value: string) => value.includes('T');

export const startInstant = (value: string) =>
  Date.parse(hasClock(value) ? value : `${value}T00:00:00+08:00`);

/** 到达该时刻即过期。未写明时刻时，保留整个北京时间当天。 */
export const endInstant = (value: string) =>
  hasClock(value) ? Date.parse(value) : startInstant(value) + DAY;

const beijing = (instant: number) => new Date(instant + BEIJING_OFFSET);
const beijingDay = (instant: number) => Math.floor((instant + BEIJING_OFFSET) / DAY);
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

function parts(instant: number, clock?: string) {
  const day = beijing(instant);
  return { date: day.toISOString().slice(0, 10), weekday: WEEKDAYS[day.getUTCDay()], time: clock };
}

const clockAt = (instant: number) => beijing(instant).toISOString().slice(11, 19).replace(/:00$/, '');

export function formatStart(value: string) {
  const at = startInstant(value);
  return parts(at, hasClock(value) ? clockAt(at) : undefined);
}

/** 数据把“12 月 21 日 24:00”存成 22 日 00:00。显示时还原成 21 日 24:00，避免考生误以为多一天。 */
export function formatEnd(value: string) {
  const at = endInstant(value);
  if (!hasClock(value)) return parts(at - 1);
  const clock = clockAt(at);
  return clock === '00:00' ? parts(at - 1, '24:00') : parts(at, clock);
}

/** 起止时间的一行文字，没有日期时返回 undefined */
export function formatRange({ start, end, startOnly }: { start?: string; end?: string; startOnly?: boolean }) {
  const text = ({ date, time }: ReturnType<typeof formatEnd>) => (time ? `${date} ${time}` : date);
  if (startOnly && start) return `${text(formatStart(start))} 开始`;
  if (start && end) return `${text(formatStart(start))} 至 ${text(formatEnd(end))}`;
  if (end) return `截止 ${text(formatEnd(end))}`;
  return start ? `${text(formatStart(start))} 开始` : undefined;
}

/** 识别转载招生通知的媒体站点，调用方可传来源 URL 或域名。 */
export function isReposted(source: string) {
  const hostname = URL.canParse(source) ? new URL(source).hostname : source;
  return /(?:^|\.)(?:lingboyan\.com|gaodun\.com|educity\.cn|zhinengdayi\.com|163\.com|clewm\.net|synapse\.zhihuiya\.com|ais\.cn|wentchina\.com|nihaouhak\.com)$/i.test(hostname);
}

export const onlyReposts = (sources: DeadlineItem['sources']) => sources.every(({ url }) => isReposted(url));

/** 午夜开始属于当天，午夜截止属于前一天。负数表示已过的日历天数。 */
export const daysLeft = (value: string, now: number, asStart = false) =>
  beijingDay(asStart ? startInstant(value) : endInstant(value) - 1) - beijingDay(now);

export function windowState(start: string | undefined, end: string, now: number): WindowState {
  if (endInstant(end) <= now) return 'closed';
  return start && startInstant(start) > now ? 'upcoming' : 'open';
}

export function urgencyOf(end: string, now: number, asStart = false): Urgency {
  if (endInstant(end) <= now) return 'closed';
  const days = daysLeft(end, now, asStart);
  if (days <= 3) return 'urgent';
  if (days <= 7) return 'warning';
  return days <= 14 ? 'normal' : 'safe';
}

type TimedItem = Pick<DeadlineItem, 'kind' | 'start' | 'end' | 'startOnly'>;

/** 考核开始后改看结束时间。只发布了开始时间的提醒始终按开始时间展示。 */
export function isStartDue(item: TimedItem, now: number): item is TimedItem & { start: string } {
  return item.kind === 'review' && !!item.start && (item.startOnly || startInstant(item.start) > now);
}

export const dueOf = (item: TimedItem, now: number) => isStartDue(item, now) ? item.start : item.end;

export const daysToDue = (item: TimedItem, now: number) =>
  isStartDue(item, now) ? daysLeft(item.start, now, true) : daysLeft(item.end, now);

/** 未来窗口按相距天数，回看窗口按含今天在内的日历天数，0 都表示今天。 */
export function inTimeWindow(item: TimedItem, now: number, within: string, closed: boolean) {
  if ((endInstant(item.end) <= now) !== closed) return false;
  const days = daysToDue(item, now);
  if (!closed) return days >= 0 && (within === 'all' || days <= Number(within));
  const span = within === 'all' ? KEEP_CLOSED_DAYS : Math.min(KEEP_CLOSED_DAYS, Math.max(1, Number(within)));
  return days <= 0 && -days < span;
}

export function countdown(end: string, now: number) {
  const left = Math.max(0, Math.ceil((endInstant(end) - now) / 1000));
  const pad = (value: number) => String(value).padStart(2, '0');
  return {
    days: Math.floor(left / 86_400),
    clock: `${pad(Math.floor(left / 3600) % 24)}:${pad(Math.floor(left / 60) % 60)}:${pad(left % 60)}`,
  };
}

/** 报名期已过去的百分比；开始时间未收录时返回 undefined */
export function elapsedPercent(start: string | undefined, end: string, now: number) {
  if (!start) return undefined;
  const from = startInstant(start);
  const span = endInstant(end) - from;
  return span > 0 ? Math.min(100, Math.max(0, ((now - from) / span) * 100)) : 100;
}

/* ---------- 从官方名称识别招生方式与考生类型 ---------- */

const ROUTE_PATTERNS: [Route, RegExp][] = [
  ['申请考核', /申请.{0,2}[考审]核/],
  ['硕博连读', /硕博连读/],
  ['直博', /直博|直接攻博|本科直攻/],
  ['普通招考', /普通招[考收]|公开招考|统考/],
];

export const routesOf = (label: string) =>
  ROUTE_PATTERNS.filter(([, pattern]) => pattern.test(label)).map(([route]) => route);

export const audienceOf = (label: string): Audience =>
  /国际学生|国际生|国际博士|来华|留学生|留学博士|外籍|港澳台/.test(label) ? 'international' : 'domestic';

/* ---------- 筛选与分组 ---------- */

/** 同一栏匹配任一项，多个选项用逗号分隔，all 表示不限。 */
export interface SchoolFilters {
  region: string;
  board: string;
  ranked: string;
  /** 所选榜单的排名上限 */
  rank: string;
  tag: string;
  type: string;
  extraTag: string;
}

/** 收起筛选时仍需显示生效条件的数量。多选项逐项计数，单选项和各自的默认值比较。 */
export function countSelectedFilters<K extends string>(filters: Record<NoInfer<K>, string>, defaults: Record<K, string>) {
  return (Object.keys(defaults) as K[]).reduce((count, key) => {
    const value = filters[key];
    return count + (value === defaults[key] ? 0 : new Set(value.split(',').filter(Boolean)).size);
  }, 0);
}

export const SCHOOL_FILTER_DEFAULTS = { region: 'all', tag: 'all', type: 'all', extraTag: 'all' };
export const MAJOR_FILTER_DEFAULTS = { ...SCHOOL_FILTER_DEFAULTS, route: 'all', board: DEFAULT_BOARD, rank: 'all', ranked: '' };
export const DEADLINE_FILTER_DEFAULTS = { ...MAJOR_FILTER_DEFAULTS, status: 'active', audience: 'domestic' };

export interface SchoolTagGroup {
  label: string;
  tags: readonly string[];
}

export type SchoolTagFilters = ReturnType<typeof schoolTagFilters>;

/** 忽略旧链接中已下线的层次，把早期放在 tag 里的联盟、特色等移回 extraTag。 */
export function normalizeSchoolTags({ tag, extraTag }: Pick<SchoolFilters, 'tag' | 'extraTag'>, groups: readonly SchoolTagGroup[]) {
  const levels = tag.split(',');
  const extras = new Set([...extraTag.split(','), ...levels]);
  const available = new Set(groups.flatMap(({ tags }) => tags));
  return {
    tag: levels.filter((value) => SCHOOL_LEVELS.includes(value)).join(',') || 'all',
    extraTag: [...extras].filter((value) => available.has(value)).join(',') || 'all',
  };
}

export function matchesSchool(
  school: Pick<DeadlineSchool, 'region' | 'rank' | 'rankings' | 'tags' | 'type'>,
  { region, board, rank, ranked, tag, type }: SchoolFilters,
  tagFilters: SchoolTagFilters,
) {
  return (region === 'all' || region.split(',').includes(school.region))
    && withinRank(rankLabel(school, board), ranked ? 'ranked' : rank)
    && (tag === 'all' || tag.split(',').some((level) => school.tags.includes(level)))
    && (type === 'all' || type.split(',').includes(school.type))
    && tagFilters.matches(school.tags);
}

/** 附加标签共用 extraTag 网址参数，按所属栏分别多选。 */
export function schoolTagFilters(groups: readonly SchoolTagGroup[], extraTag: string) {
  const chosen = new Set(extraTag.split(','));
  const rows = groups.map(({ label, tags }) => ({ label, tags, selected: tags.filter((tag) => chosen.has(tag)) }));
  const active = rows.filter(({ selected }) => selected.length > 0);
  return {
    rows,
    activeCount: active.length,
    matches: (tags: readonly string[]) => active.every(({ selected }) => selected.some((tag) => tags.includes(tag))),
    withSelection(label: string, value: string) {
      const next = value === 'all' ? [] : value.split(',');
      return rows.flatMap((row) => row.label === label ? next : row.selected).join(',') || 'all';
    },
  };
}

export interface DeadlineFilters extends SchoolFilters {
  q: string;
  kind: string;
  route: string;
  status: string;
  audience: string;
  /** 逗号分隔的学科代码，g: 前缀表示整个学科大类 */
  subjects: string;
  followed: string;
  /** 距今天数上限，all 表示不限 */
  within: string;
  /** 专业搜索结果的报名状态 */
  state: string;
  /** 仅看当年学校目录能确认专业及学院的结果 */
  catalog: string;
}

export const DEFAULT_FILTERS: DeadlineFilters = {
  ...DEADLINE_FILTER_DEFAULTS,
  q: '',
  kind: 'registration',
  subjects: '',
  followed: '',
  within: 'all',
  state: 'all',
  catalog: '',
};

/** 学科小类代码以所属大类的两位代码开头，如 0812、08x016 */
export function offersSubject(codes: readonly string[], subjects: string) {
  if (!subjects) return true;
  return subjects.split(',').some((subject) => subject.startsWith('g:')
    ? codes.some((code) => code.startsWith(subject.slice(2)))
    : codes.includes(subject));
}

export function matchesDeadline(
  item: DeadlineItem,
  school: DeadlineSchool,
  filters: DeadlineFilters,
  now: number,
  isFollowed: (slug: string) => boolean,
  tagFilters: SchoolTagFilters,
) {
  const state = windowState(item.start, item.end, now);
  if (filters.status === 'confirmed') {
    // 快捷筛选只列出有明确起止、来源可用且当前在报的批次。默认未截止列表仍保留日期不完整的线索。
    if (item.kind !== 'registration' || state !== 'open' || !item.start || item.tentative || onlyReposts(item.sources)) return false;
  } else if (filters.status === 'active' ? state === 'closed' : filters.status !== state) return false;
  if ((state === 'closed' || filters.within !== 'all') && !inTimeWindow(item, now, filters.within, state === 'closed')) return false;
  if (filters.kind !== 'all' && item.kind !== filters.kind) return false;
  if (filters.audience !== 'all' && item.audience !== filters.audience) return false;
  // 名称未注明招生方式的批次可能适用于所有考生，保留下来以免漏掉截止日期。
  if (filters.route !== 'all' && item.routes.length && !item.routes.includes(filters.route as Route)) return false;
  if (!matchesSchool(school, filters, tagFilters)) return false;
  if (!offersSubject(school.disciplines, filters.subjects)) return false;
  if (filters.followed && !isFollowed(school.slug)) return false;
  const words = filters.q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const text = [school.name, school.region, school.city, item.label, ...item.departments].join(' ').toLowerCase();
  return words.every((word) => text.includes(word));
}

/** 未截止的由近到远，已截止的由新到旧 */
export function compareDeadlines(left: DeadlineItem, right: DeadlineItem, now: number) {
  const a = endInstant(dueOf(left, now));
  const b = endInstant(dueOf(right, now));
  const leftClosed = a <= now;
  if (leftClosed !== (b <= now)) return leftClosed ? 1 : -1;
  // 同一午夜，前一天 24:00 截止的条目应排在次日 00:00 开始的条目前面。
  const order = a - b || daysToDue(left, now) - daysToDue(right, now);
  return (leftClosed ? -order : order) || left.school.localeCompare(right.school) || left.id.localeCompare(right.id);
}

export function bucketOf(end: string, now: number, asStart = false) {
  if (endInstant(end) <= now) return '近期已过';
  const days = daysLeft(end, now, asStart);
  if (days === 0) return '今天';
  if (days <= 3) return '3 天内';
  if (days <= 7) return '一周内';
  return days <= 30 ? '一个月内' : '一个月后';
}

export const bucketOfItem = (item: TimedItem, now: number) =>
  isStartDue(item, now) ? bucketOf(item.start, now, true) : bucketOf(item.end, now);
