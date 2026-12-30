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
