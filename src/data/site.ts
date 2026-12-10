export const SITE = {
  name: '数智申博',
  codeName: 'ShenBo DDL',
  tagline: '面向中国大陆博士申请者的招生时间与报考信息查询工具',
  year: 2027,
  nav: [
    { key: 'overview', label: '院校总览', href: '/' },
    { key: 'deadlines', label: '截止总表', href: '/deadlines' },
    { key: 'supervisors', label: '博导招生', href: '/supervisors' },
  ] as const,
  defaultFollows: [],
} as const;

export type NavKey = (typeof SITE.nav)[number]['key'];
