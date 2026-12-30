/** 联培机构：新型学院和实验室。只收录有官方招生通知的机构 */
import type { AdmissionSource, AdmissionWindow } from './admissions';
import institutesJson from './institutes.json';
import type { DeadlineSchool } from '@/lib/deadline';

export interface Institute {
  slug: string;
  name: string;
  /** academy：自行选拔，再由合作高校录取；lab：直接报合作高校的联培专项 */
  type: 'academy' | 'lab';
  region: string;
  city: string;
  summary: string;
  officialUrl: string;
  applyUrl?: string;
  /** 相关学科代码。搜索这些学科时会提示本机构，合作高校也优先显示相关学院的批次 */
  subjects: string[];
  /** 学籍与学位归属 */
  enrollment: string;
  /** 只完成机构选拔会错过什么 */
  warning: string;
  /** 本条记录依据的官方通知 */
  source: AdmissionSource;
  partners: {
    /** 官方称呼，如“共建高校” */
    label: string;
    slugs: string[];
    /** 官方是否公布了完整名单 */
    complete: boolean;
  };
  /** 机构自己的选拔时间，未另列来源的都出自 source */
  windows: (Omit<AdmissionWindow, 'source'> & { source?: AdmissionSource })[];
  details: { label: string; items: string[] }[];
  checkedOn: string;
}

export const institutes = institutesJson as Institute[];

export const INSTITUTE_TYPE: Record<Institute['type'], string> = { academy: '新型学院', lab: '联培实验室' };

export const windowsOfInstitute = ({ windows, source }: Institute): AdmissionWindow[] =>
  windows.map((window) => ({ source, ...window }));

/** 与院校结构一致，截止日期列表、日历和命令面板可以直接使用 */
export const instituteSchools: DeadlineSchool[] = institutes.map(({ slug, name, region, city, subjects }) => ({
  slug, name, region, city, disciplines: subjects, tags: [], type: '', institute: true,
}));
