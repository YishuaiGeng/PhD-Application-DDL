import type { Tone } from './ui';

/* ---------- 通用 ---------- */

export interface Pill {
  text: string;
  tone: Tone;
}

/* ---------- 院校 ---------- */

export interface University {
  slug: string;
  name: string;
  logoUrl?: string;
  city?: string;
  collegeCode?: string;
  officialUrl?: string;
  introduction?: string;
  doctoralPoints?: { name: string; count: number }[];
  doctoralCatalogUrl?: string;
  sourceUrl?: string;
  /** 卡片头像字 */
  initial: string;
  region: string;
  year: number;
  /** 是否出现在首页院校总览 */
  inOverview: boolean;
  /** 学科方向（用于筛选） */
  disciplines: string[];
  /** 学科 → 相关学院文案 */
  relatedColleges: Record<string, string>;
  stats?: {
    total: number;
    totalLabel: string; // 已收录学院 / 已收录院所
    open: number;
    openLabel: string; // 报名开放 / 滚动招生
    notices: number;
  };
  /** 卡片“关键时间”区 */
  keyDate: {
    scopeLabel: string; // 校级统一安排 / 各学院时间不同 / 各院所时间不同
    title: string;
    /** ISO（+08:00）；缺省表示待公布 */
    deadline?: string;
    opensAt?: string;
    deadlineText: string; // 12 月 10 日 17:00（北京时间）
    countdownLabel?: string; // “材料截止”→ 距材料截止 N 天
    pendingBadge?: string; // 官方日期待公布 / 平台信息待补充
  };
  latestUpdate: { text: string; atText: string };
  updatedAtText: string;
  guideLinkLabel: string; // 校级简章 / 院所简章
  viewLabel: string; // 查看学院 / 查看院所
  /** 学校详情页数据（inOverview 的院校均有） */
  detail?: UniversityDetail;
}

export interface UniversityDetail {
  collegesNote: string;
  lastCheckedText: string;
  arrangement: {
    applyTimeHtml: string;
    requirementsHtml: string;
    notice: { title: string; publishedText: string };
  };
}

/* ---------- 学院 ---------- */

export interface College {
  slug: string;
  uniSlug: string;
  name: string;
  headerTags: Pill[];
  fieldsText: string;
  searchText: string;
  methodFilter: '申请考核' | '硕博连读';
  methodLabel: string;
  stage: string;
  stageTone: Tone;
  /** 关键时间盒 */
  key: {
    label: string; // 距第一批材料提交截止
    deadline?: string;
    valueText: string; // 12 月 10 日 17:00（北京时间）
    /** deadline 缺省时的右侧文案 */
    pendingText?: string;
    /** deadline 缺省时的主文案（body 字体） */
    pendingBody?: boolean;
    tone: Tone;
  };
  preview: { label: string; valueText: string; muted?: boolean; body?: boolean }[];
  materialsSummary: string;
  materialsLinkText: string;
  update: { text: string; atText: string };
  ctaOutline?: boolean;
  detail?: CollegeDetail;
}

/* ---------- 学院详情 ---------- */

export interface TimelineNode {
  dateText?: string;
  dateClass?: string; // 覆盖日期样式
  badges?: Pill[];
  countdown?: { label: string; deadline: string }; // 自动生成 “距XX N 天” 徽章
  title: string;
  titleMuted?: boolean;
  desc: string;
  descStrong?: boolean;
  link?: { href: string; text: string; icon: string };
  /** done 已结束 · next 下一个节点 · current 当前关键节点 · upcoming 后续节点 · pending 日期待公布 */
  dot: 'done' | 'next' | 'current' | 'upcoming' | 'pending';
  highlight?: boolean; // 当前关键节点卡片
}

export interface MaterialRow {
  name: string;
  sources: Pill[]; // 学校要求 / 学院补充 / 本批次要求
  requirementHtml: string;
  nature: Pill; // 必交 / 选交 / 条件性提交
  method: string;
  deadlineText: string;
  deadlinePending?: boolean;
  template: { href?: string; text: string };
}

export interface ChangeRecord {
  title: string;
  badge: Pill;
  oldText: string;
  newText: string;
  basis: string;
  recordedAtText: string;
}

export interface Notice {
  badges: Pill[];
  title: string;
  metaText: string;
}

export interface CollegeDetail {
  statusPill: Pill;
  headerCountdown?: { label: string; deadline: string }; // 距材料提交截止剩 N 天
  publishedText: string;
  lastCheckedText: string;
  methods: string[];
  batches: {
    id: string;
    label: string;
    nodeCount: number;
    headerBadgeText?: string;
    nodes: TimelineNode[];
  }[];
  materials: MaterialRow[];
  changes: ChangeRecord[];
  notices: Notice[];
}

/* ---------- 博导 ---------- */

export interface SupervisorSlide {
  name: string;
  quota: Pill;
  affiliationHtml: string;
  intro: string;
  tags: string[];
  node: {
    scopeLabel: string;
    title: string;
    deadline?: string;
    valueText: string; // 2026-12-10 17:00
  };
  email: string;
  cta: { href: string; text: string };
}

export interface Advisor {
  name: string;
  affiliation: string;
  quota: Pill;
  tags: string[];
  requirement: string;
  node: { text: string; deadline?: string };
  email: string;
  link: { href: string; text: string };
  field: string;
  quotaFilter: '尚有名额' | '急招';
  searchText: string;
}

/* ---------- 截止总表 ---------- */

export interface DirectoryRow {
  uniSlug?: string;
  name: string;
  region: string;
  unitCount: string; // 9 个学院 / 6 个研究所
  guidePublishedText: string;
  scopeText: string;
  /** ISO；缺省 = 待公布 */
  deadline?: string;
  opensAt?: string;
  deadlineText: string; // 展示文案；待公布时如 “官方日期待公布”
  viewLabel: string; // 查看学院 / 查看院所
}

/* ---------- 资料库 ---------- */

export interface ResourceItem {
  cat: 'template' | 'experience';
  discipline: string;
  searchText: string;
  headerLeft: Pill;
  headerRight?: string; // Word / LaTeX
  views?: string; // 1,284 次浏览
  title: string;
  desc: string;
  noteBox?: string; // 包含模块 …
  updatedText: string;
  link?: { href: string; text: string };
  preview: { title: string; body: string; buttonText: string };
}

/* ---------- 更新动态 ---------- */

export interface UpdateItem {
  atText: string;
  source: string;
  text: string;
}
