/** 院校库列表所需的精简数据，构建时生成 */
import { admissionsOf, reviewFormats, reviewWindows } from './admissions';
import { deadlineSchools, keyRegistrationOf } from './deadlines';
import { schoolRankings, type SchoolRankings } from './school-rankings';
import type { DeadlineItem, DeadlineSchool } from '@/lib/deadline';

export interface SchoolRecord extends DeadlineSchool {
  rankings: SchoolRankings;
  review: { departments: number; schoolWide: boolean; formats: string[] };
  notice?: { title: string; url: string; publishedAt?: string };
  registration?: Pick<DeadlineItem, 'label' | 'start' | 'end'>;
}

export function schoolRecords(now: number): SchoolRecord[] {
  return deadlineSchools.map((school) => {
    const admissions = admissionsOf(school.slug);
    const schoolReview = reviewWindows(admissions?.windows);
    const departmentReview = (admissions?.departments ?? [])
      .map(({ windows }) => reviewWindows(windows))
      .filter((windows) => windows.length);
    const key = keyRegistrationOf(school.slug, now);
    return {
      ...school,
      rankings: schoolRankings.get(school.slug) ?? {},
      review: {
        departments: departmentReview.length,
        schoolWide: schoolReview.length > 0,
        formats: reviewFormats([...schoolReview, ...departmentReview.flat()]),
      },
      notice: admissions?.notice,
      registration: key && { label: key.label, start: key.start, end: key.end },
    };
  });
}
