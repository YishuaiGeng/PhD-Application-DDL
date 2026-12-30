/** 联培机构的合作高校报名批次。纯函数，构建时与浏览器共用。 */
import type { AdmissionWindow } from '../data/admissions.ts';
import { endInstant, offersSubject, startInstant, type DeadlineSchool } from './deadline.ts';
import { compareStates, isSpecial, searchSchool, stateOf, type RowState, type SearchSchool, type Subject } from './major.ts';

export interface PartnerBatch {
  window: AdmissionWindow;
  schoolWide: boolean;
  /** 适用的学院，相关的排在前面。校级批次为空 */
  colleges: string[];
  /** 是否有机构相关学科的学院适用 */
  related: boolean;
}

export interface Partner {
  school: Pick<DeadlineSchool, 'slug' | 'name' | 'region' | 'rank' | 'tags' | 'type' | 'logoKind'>;
  batches: PartnerBatch[];
}

/** 名称和时间相同的批次合并为一个，备注和来源取相关学院的。bySource：来源不同时不合并 */
function collect(
  school: SearchSchool,
  keep: (window: AdmissionWindow, colleges: string[]) => boolean,
  relatedWindows: ReadonlySet<AdmissionWindow> = new Set(),
  relatedColleges: ReadonlySet<string> = new Set(),
  bySource = false,
): Partner {
  const merged = new Map<string, PartnerBatch>();
  school.windows.forEach((window, index) => {
    const colleges = school.colleges.filter(({ windows }) => windows.includes(index)).map(({ name }) => name);
    if (!keep(window, colleges)) return;
    const key = [window.label, window.start, window.end, window.tentative, window.subjects, bySource && window.source.url].join('|');
    const related = relatedWindows.has(window);
    const batch = merged.get(key) ?? { window, schoolWide: false, colleges: [], related };
    if (related && !batch.related) Object.assign(batch, { window, related });
    batch.schoolWide ||= school.shared.includes(index);
    batch.colleges = [...new Set([...batch.colleges, ...colleges])];
    merged.set(key, batch);
  });
  const batches = [...merged.values()].map((batch) => ({
    ...batch,
    colleges: batch.schoolWide ? [] : batch.colleges.sort((a, b) => Number(relatedColleges.has(b)) - Number(relatedColleges.has(a))),
  }));
  const { slug, name, region, rank, tags, type, logoKind } = school;
  return { school: { slug, name, region, rank, tags, type, logoKind }, batches };
}

/** 专项另有报考条件，非全日制不能到机构全程培养，都不列入 */
const isOrdinary = (window: AdmissionWindow) => !isSpecial(window) && !window.label.includes('非全日制');

/** 新型学院：没有专门的高校批次，考生报的是高校普通批次 */
export function partnerOf(school: SearchSchool, subjects: readonly Subject[]): Partner {
  const matched = searchSchool(school, subjects)?.colleges ?? [];
  return collect(
    school,
    isOrdinary,
    new Set(matched.flatMap(({ windows }) => windows.map(({ window }) => window))),
    new Set(matched.map(({ name }) => name)),
  );
}

/**
 * 实验室等：只取名称或招生单位中写明本机构的专项，不看备注，避免把顺带提到的算进来。
 * 直博在 10 月推免结束后不再报名，没有日期的不列。
 */
export function jointPartnerOf(school: SearchSchool, match: readonly string[], department = false): Partner {
  const names = (text: string) => match.some((word) => text.includes(word));
  // 院系独立报考时，一份统一通知可能被多个院系引用，只保留对应实验室的院系名。
  const scoped = department ? { ...school, colleges: school.colleges.filter(({ name }) => names(name)) } : school;
  return collect(scoped, (window, colleges) =>
    (names(window.label) || (colleges.length > 0 && colleges.every(names))) && Boolean(window.end || window.start || !window.label.includes('直博')), undefined, undefined, true);
}

const isActive = (state: string) => state === 'open' || state === 'upcoming';

/** 没有日期的批次里，官方预告过的和相关学院的仍可能开放，其余多为“以院系通知为准”之类的说明 */
function tier({ window, related }: PartnerBatch, now: number) {
  const state = stateOf(window, now);
  if (isActive(state)) return 0;
  if (state === 'closed') return 2;
  return window.tentative || related ? 1 : 3;
}

/** 合作高校最值得看的一个批次：先看还能不能报，再看是否与机构方向相关 */
export function pickBatch(batches: readonly PartnerBatch[], now: number): PartnerBatch | undefined {
  const at = ({ window: { start, end } }: PartnerBatch) => {
    if (start && startInstant(start) > now) return startInstant(start);
    // 进行中的取最晚截止，已截止的取最近截止
    return end ? -endInstant(end) : 0;
  };
  return [...batches].sort((a, b) =>
    tier(a, now) - tier(b, now)
    || Number(b.related) - Number(a.related)
    || Number(stateOf(a.window, now) === 'upcoming') - Number(stateOf(b.window, now) === 'upcoming')
    || at(a) - at(b))[0];
}

export const activeCount = (batches: readonly PartnerBatch[], now: number) =>
  batches.filter(({ window }) => isActive(stateOf(window, now))).length;

type Dated = Pick<AdmissionWindow, 'start' | 'end'>;

/** 可报名的按截止、未开始的按开始由近到远，已截止的由新到旧 */
export function compareBatches(a: Dated, b: Dated, now: number) {
  const state = stateOf(a, now);
  const at = ({ start, end }: Dated) => {
    if (state === 'upcoming') return startInstant(start!);
    if (!end) return 0;
    return state === 'closed' ? -endInstant(end) : endInstant(end);
  };
  return compareStates(state, stateOf(b, now)) || at(a) - at(b);
}

/** 专项批次的显示顺序。还有未截止或时间未定的批次时，不列已截止的 */
export function visibleBatches(batches: readonly PartnerBatch[], now: number): PartnerBatch[] {
  const sorted = [...batches].sort((a, b) => compareBatches(a.window, b.window, now));
  const pending = sorted.filter(({ window }) => stateOf(window, now) !== 'closed');
  return pending.length ? pending : sorted.slice(0, 1);
}

/** 已截止的批次不会再开放，只留最近的一个，减少发给浏览器的数据 */
export function trimPartner({ school, batches }: Partner, now: number): Partner {
  const closed = batches.filter(({ window }) => stateOf(window, now) === 'closed');
  const last = pickBatch(closed, now);
  return { school, batches: batches.filter((batch) => batch === last || !closed.includes(batch)) };
}

/** 机构列表和专业搜索提示用的报名批次 */
export interface InstituteBatch extends Dated {
  label: string;
  tentative?: boolean;
  /** 通过哪所高校、哪个院系报名，机构自己的选拔不填 */
  via?: string;
  /** 专项只招这些学科。省略时按机构的学科判断 */
  subjects?: string[];
}

/** 国科大和多学院的高校要写明院系，否则考生不知道报哪里 */
export const viaOf = ({ name }: Pick<DeadlineSchool, 'name'>, colleges: readonly string[]) =>
  colleges.length === 1 && !colleges[0].startsWith(name) ? `${name} ${colleges[0]}` : colleges.length === 1 ? colleges[0] : name;

/** 自设学科（如 08x001 人工智能）很少写进专项简章，按机构的学科判断；其余按专项招收的学科判断 */
export const batchOffers = (batch: InstituteBatch, disciplines: readonly string[], subjects: string) =>
  subjects.split(',').some((id) => offersSubject(/x/.test(id) ? disciplines : batch.subjects ?? disciplines, id));

/** 机构在列表中的状态。没有收录任何批次，或已收录的都截止、但多数合作高校还没有收录时，算“时间未定” */
export function stateOfInstitute(batches: readonly Dated[], partners: { total: number; missing: number }, now: number) {
  const [state] = batches.map((batch) => stateOfBatch(batch, now)).sort(compareStates);
  return !state || (state === 'closed' && partners.missing * 2 > partners.total) ? 'undated' : state;
}

/** 没有收录任何批次的机构归入“时间未定” */
export const stateOfBatch = (batch: Dated | undefined, now: number): Exclude<RowState, 'none'> => {
  const state = batch ? stateOf(batch, now) : 'undated';
  return state === 'none' ? 'undated' : state;
};
