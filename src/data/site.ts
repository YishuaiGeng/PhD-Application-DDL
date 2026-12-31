export const SITE = {
  name: '数智申博',
  tagline: '面向中国大陆博士申请者的招生时间与报考信息查询工具',
  year: 2027,
  nav: [
    { key: 'deadlines', label: '截止日期', href: '/' },
    { key: 'overview', label: '院校库', href: '/schools' },
    { key: 'majors', label: '专业库', href: '/majors' },
    { key: 'institutes', label: '培养单位', href: '/institutes/' },
    { key: 'supervisors', label: '博导招生', href: '/supervisors' },
  ] as const,
} as const;

export type NavKey = (typeof SITE.nav)[number]['key'];

export const coachingCopy = { format: '一对一辅导', tagline: '全程陪伴' } as const;
export const coachingTitle = `${coachingCopy.format} · ${coachingCopy.tagline}`;

/** 仅填写可公开的累计学生人数。全平台口径单独标注，未确认时展示服务形式。 */
export const coaching: {
  served?: { students: number; scope: '申博辅导' | '数智升学全平台'; lowerBound?: boolean };
} = {};
