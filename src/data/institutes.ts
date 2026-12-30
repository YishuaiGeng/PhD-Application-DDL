/** 机构资料。历史培养依据与本年度招生信息分开显示。 */
import type { AdmissionSource, AdmissionWindow } from './admissions';
import institutesJson from './institutes.json';
import type { DeadlineSchool } from '@/lib/deadline';

export interface Institute {
  slug: string;
  name: string;
  /** 官方标志，只截取图形部分。没有可靠来源时不填，页面显示通用图标 */
  logoUrl?: string;
  /** 标志取自哪里，更新时核对用 */
  logoSource?: string;
  /** academy：自行选拔，再由合作高校录取。其余类型直接报合作高校的联培专项 */
  type: 'academy' | 'lab' | 'research' | 'university';
  evidence?: 'reference';
  enrollmentMode?: 'department';
  region: string;
  city: string;
  /** 研究领域，用于列表筛选 */
  fields: string[];
  summary: string;
  /** 官网无法访问时不填 */
  officialUrl?: string;
  applyUrl?: string;
  /** 相关学科代码。搜索这些学科时会提示本机构，新型学院的合作高校也优先显示相关学院的批次 */
  subjects: string[];
  /** 识别合作高校专项的关键词，只匹配批次名称和招生单位。新型学院没有专项，留空 */
  match: string[];
  /** 学籍与学位归属 */
  enrollment: string;
  /** 报考时最容易遗漏的一步 */
  warning: string;
  /** 本条记录依据的官方通知，第一条是主要来源 */
  sources: AdmissionSource[];
  partners: {
    /** 官方称呼，如“共建高校” */
    label: string;
    slugs: string[];
    /** 官方是否公布了完整名单 */
    complete: boolean;
  };
  /** 机构自己的选拔时间，未另列来源的都出自第一条来源 */
  windows: (Omit<AdmissionWindow, 'source'> & { source?: AdmissionSource })[];
  details: { label: string; items: string[] }[];
  checkedOn: string;
}

export const institutes = institutesJson as Institute[];

export const INSTITUTE_TYPE: Record<Institute['type'], string> = { academy: '新型学院', lab: '实验室', research: '研究院所', university: '新型大学' };

export const windowsOfInstitute = ({ windows, sources: [source] }: Institute): AdmissionWindow[] =>
  windows.map((window) => ({ source, ...window }));

/** 与院校结构一致，截止日期列表、日历和命令面板可以直接使用 */
export const instituteSchools: DeadlineSchool[] = institutes.map(({ slug, name, region, city, subjects, logoUrl }) => ({
  slug, name, region, city, disciplines: subjects, tags: [], type: '', institute: true, noLogo: !logoUrl,
}));
