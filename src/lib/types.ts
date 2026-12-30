export interface University {
  slug: string;
  name: string;
  logoUrl?: string;
  region: string;
  city?: string;
  collegeCode?: string;
  officialUrl?: string;
  introduction?: string;
  doctoralPoints?: { name: string; count: number }[];
  doctoralCatalogUrl?: string;
  sourceUrl?: string;
  year: number;
  category?: 'university' | 'institute' | 'joint';
  evidence?: 'admissions' | 'approved' | 'conditional' | 'joint';
  sources?: { title: string; url: string; disciplines: string[] }[];
  type?: string;
  logoSource?: string;
  /** 学科目录、招生简章或学位授权名单可核实的学科代码 */
  disciplines: string[];
}

/** 博导招生的示例数据，投稿服务开通后不再展示 */
export interface Advisor {
  name: string;
  affiliation: string;
  quota: string;
  tags: string[];
  requirement: string;
  deadline: string;
  email: string;
  field: string;
}
