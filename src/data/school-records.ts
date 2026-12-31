/** 院校库列表所需的精简数据，构建时生成 */
import { admissionsOf, reviewFormats, reviewWindows } from './admissions';
import { deadlineSchools, deadlinesOf } from './deadlines';
import { schoolRankings } from './school-rankings';
import type { SchoolRankings } from '@/lib/rankings';
import type { DeadlineSchool } from '@/lib/deadline';
import { schoolRegistrations, type SchoolRegistration } from '@/lib/school-registration';

export interface SchoolRecord extends DeadlineSchool {
  rankings: SchoolRankings;
  review: { departments: number; schoolWide: boolean; formats: string[] };
  notice?: { title: string; url: string; publishedAt?: string };
  registrations: SchoolRegistration[];
}

export function schoolRecords(now: number): SchoolRecord[] {
  return deadlineSchools.map((school) => {
    const admissions = admissionsOf(school.slug);
    const schoolReview = reviewWindows(admissions?.windows);
    const departmentReview = (admissions?.departments ?? [])
      .map(({ windows }) => reviewWindows(windows))
      .filter((windows) => windows.length);
    return {
      ...school,
      rankings: schoolRankings.get(school.slug) ?? {},
      review: {
        departments: departmentReview.length,
        schoolWide: schoolReview.length > 0,
        formats: reviewFormats([...schoolReview, ...departmentReview.flat()]),
      },
      notice: admissions?.notice,
      registrations: schoolRegistrations(deadlinesOf(school.slug), now),
    };
  });
}
