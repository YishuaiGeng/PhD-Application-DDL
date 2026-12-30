import { endInstant, startInstant, windowState, type DeadlineItem } from './deadline.ts';
import { isSpecial } from './major.ts';

export interface SchoolRegistration {
  label: string;
  start?: string;
  end: string;
  /** 多个院系合并成一个批次时，指向院校页的院系通知列表。 */
  sourceUrl?: string;
}

/** 构建时保留所有仍可能显示的国内报名批次，按截止时间升序。 */
export function schoolRegistrations(items: readonly DeadlineItem[], now: number): SchoolRegistration[] {
  const confirmed = items.filter(({ kind, audience, tentative }) =>
    kind === 'registration' && audience === 'domestic' && !tentative);
  const ordinary = confirmed.filter((item) => !isSpecial(item));
  const candidates = (ordinary.length ? ordinary : confirmed).sort((a, b) => endInstant(a.end) - endInstant(b.end));
  const remaining = candidates.filter((item) => endInstant(item.end) > now);
  // 全部结束时只需保留最后一批。不能在构建时把仍在报名或尚未开始的批次也截掉。
  return (remaining.length ? remaining : candidates.slice(-1)).map(({ label, start, end, departments, schoolWide, sources }) => {
    const first = departments[0];
    const scope = !schoolWide && first && (departments.length > 1 ? `${first}等 ${departments.length} 个院系` : first);
    return {
      label: scope && !label.startsWith(scope) ? `${scope} · ${label}` : label,
      start, end,
      sourceUrl: sources.length === 1 ? sources[0].url : undefined,
    };
  });
}

/** 最近截止的进行中批次优先，其次选最早开始的，全部截止后显示最后一批。 */
export function selectRegistration(items: readonly SchoolRegistration[], now: number) {
  let upcoming: SchoolRegistration | undefined;
  for (const item of items) {
    const state = windowState(item.start, item.end, now);
    if (state === 'open') return item;
    if (state === 'upcoming' && (!upcoming || startInstant(item.start!) < startInstant(upcoming.start!))) upcoming = item;
  }
  return upcoming ?? items.at(-1);
}
