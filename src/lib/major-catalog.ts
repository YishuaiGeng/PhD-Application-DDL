import { endInstant, startInstant } from './deadline.ts';
import { isSpecial, type SchoolResult, type SearchSchool, type Subject } from './major.ts';

export type Period = [start: number, end: number];

export interface CatalogEntry extends Subject {
  group: string;
  degree: string;
  text: string;
  intro: string;
  topics: string[];
  total: number;
  confirmed: number;
  periods: Period[][];
}

/** 每所院校一组普通报名时段，避免多学院、多批次重复计数。 */
export function schoolPeriods({ colleges }: SchoolResult): Period[] {
  const periods = new Map<string, Period>();
  for (const { windows } of colleges) {
    for (const { window } of windows) {
      if (!window.end || isSpecial(window)) continue;
      const { start, end } = window;
      periods.set(`${start}/${end}`, [start ? startInstant(start) : 0, endInstant(end)]);
    }
  }
  return [...periods.values()];
}

export function openSchools(periods: Period[][], now: number) {
  return periods.filter((school) => school.some(([start, end]) => start <= now && now < end)).length;
}

/** 单专业详情页只传相关院系，保留校级报名批次，并重排院系引用的时间下标。 */
export function schoolForDetail({ school, colleges }: SchoolResult): SearchSchool {
  const names = new Set(colleges.map(({ name }) => name));
  const relevant = school.colleges.filter(({ name }) => names.has(name));
  const used = [...new Set([...school.shared, ...relevant.flatMap(({ windows }) => windows)])];
  const positions = new Map(used.map((index, next) => [index, next]));
  const remap = (index: number) => positions.get(index)!;
  return {
    ...school,
    originalIndexes: used.map((index) => school.originalIndexes?.[index] ?? index),
    windows: used.map((index) => school.windows[index]),
    shared: school.shared.map(remap),
    colleges: relevant.map((college) => ({ ...college, windows: college.windows.map(remap) })),
  };
}

/** 精确名称、代码和简称在先，其次为关键词及研究方向。 */
export function catalogMatch(entry: CatalogEntry, query: string) {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 0;
  const text = entry.text.toLowerCase();
  const topics = entry.topics.join(' ').toLowerCase();
  if (words.every((word) => text.split(' ').includes(word))) return 0;
  if (words.every((word) => text.includes(word))) return 1;
  if (words.every((word) => text.includes(word) || topics.includes(word))) return 2;
  const description = entry.intro.toLowerCase();
  if (words.every((word) => text.includes(word) || topics.includes(word) || description.includes(word))) return 3;
  return -1;
}
