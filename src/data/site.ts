export const SITE = {
  name: '数智申博',
  codeName: 'ShenBo DDL',
  tagline: '面向中国大陆博士申请者的招生时间节点与资料聚合工具',
  year: 2027,
  nav: [
    { key: 'overview', label: '院校总览', href: '/' },
    { key: 'deadlines', label: '截止总表', href: '/deadlines' },
    { key: 'supervisors', label: '博导招生', href: '/supervisors' },
    { key: 'resources', label: '资料库', href: '/resources' },
  ] as const,
  disciplines: ['计算机与信息', '电子与自动化', '理学与数学', '生物与医学', '人文社科'],
  defaultFollows: [],
} as const;

export type NavKey = (typeof SITE.nav)[number]['key'];
