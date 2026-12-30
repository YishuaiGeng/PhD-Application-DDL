/** 联培机构的合作高校报名批次。纯函数，构建时与浏览器共用。 */
import type { AdmissionWindow } from '../data/admissions.ts';
import { endInstant, startInstant, type DeadlineSchool } from './deadline.ts';
import { isSpecial, searchSchool, stateOf, type SearchSchool, type Subject } from './major.ts';

export interface PartnerBatch {
  window: AdmissionWindow;
  schoolWide: boolean;
  /** 适用的学院，相关的排在前面。校级批次为空 */
  colleges: string[];
  /** 是否有机构相关学科的学院适用 */
  related: boolean;
}

export interface Partner {
  school: Pick<DeadlineSchool, 'slug' | 'name' | 'region' | 'rank' | 'tags'>;
  batches: PartnerBatch[];
}

/** 专项另有报考条件，非全日制不能到机构全程培养，都不列入 */
const isOrdinary = (window: AdmissionWindow) => !isSpecial(window) && !window.label.includes('非全日制');

/** 名称和时间相同的批次合并为一个，备注和来源取相关学院的 */
export function partnerOf(school: SearchSchool, subjects: readonly Subject[]): Partner {
  const matched = searchSchool(school, subjects)?.colleges ?? [];
  const relatedColleges = new Set(matched.map(({ name }) => name));
  const relatedWindows = new Set(matched.flatMap(({ windows }) => windows.map(({ window }) => window)));
  const merged = new Map<string, PartnerBatch>();
  school.windows.forEach((window, index) => {
    if (!isOrdinary(window)) return;
    const key = [window.label, window.start, window.end, window.tentative].join('|');
    const related = relatedWindows.has(window);
    const batch = merged.get(key) ?? { window, schoolWide: false, colleges: [], related };
    if (related && !batch.related) Object.assign(batch, { window, related });
    batch.schoolWide ||= school.shared.includes(index);
    for (const { name, windows } of school.colleges) {
      if (windows.includes(index) && !batch.colleges.includes(name)) batch.colleges.push(name);
    }
    merged.set(key, batch);
  });
  const batches = [...merged.values()].map((batch) => ({
    ...batch,
    colleges: batch.schoolWide ? [] : batch.colleges.sort((a, b) => Number(relatedColleges.has(b)) - Number(relatedColleges.has(a))),
  }));
  const { slug, name, region, rank, tags } = school;
  return { school: { slug, name, region, rank, tags }, batches };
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

/** 已截止的批次不会再开放，只留最近的一个，减少发给浏览器的数据 */
export function trimPartner({ school, batches }: Partner, now: number): Partner {
  const closed = batches.filter(({ window }) => stateOf(window, now) === 'closed');
  const last = pickBatch(closed, now);
  return { school, batches: batches.filter((batch) => batch === last || !closed.includes(batch)) };
}
