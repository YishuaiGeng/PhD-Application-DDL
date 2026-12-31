export const portalLabels = {
  column: '博士招生栏目',
  portal: '学校研招网',
  admissions: '研究生招生',
  graduate: '研究生教育',
  guide: '博士招生简章',
  platform: '研招网单位页',
  historical: '往年博士通知',
} as const;

type NamedLink = { name: string; url: string };

export interface SchoolPortal {
  kind: keyof typeof portalLabels;
  url: string;
  portal?: string;
  profile?: string;
  related?: NamedLink[];
  departmentPages?: NamedLink[];
}

export function entryName(entry: SchoolPortal): string {
  return portalLabels[entry.kind] + (entry.url.startsWith('http:') ? '（HTTP）' : '');
}

export function entryNote(entry: SchoolPortal): string | undefined {
  if (entry.kind === 'historical') {
    return '仅查到 2026 级博士招生通知，原链接可用性待核实。本年度招生安排请向该单位确认。';
  }
  if (entry.kind === 'platform') {
    return '研招网单位页供查询招生单位信息，博士招生安排以该单位当年公布的通知为准。';
  }
  if (entry.url.startsWith('http:')) {
    return '该入口使用 HTTP，仅供查阅。请勿在该页面填写个人信息。可在下方招生资料中查看研招网单位页。';
  }
}
