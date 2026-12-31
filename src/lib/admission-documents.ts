import type { AdmissionSource, SchoolAdmissions } from '../data/admissions.ts';
import type { CatalogCollege } from '../data/major-index.ts';
import { isReposted } from './deadline.ts';
import { degreeOfMajor, type Major } from './major.ts';

/** 引用位置与发布单位分开。一个链接可能被多个院系分别引用。 */
export interface AdmissionReference {
  title: string;
  scope: 'school' | 'department' | 'catalog';
  name?: string;
  code?: string;
  majors?: Major[];
}

export interface AdmissionDocument {
  url: string;
  dates: string[];
  references: AdmissionReference[];
}

/** 构建时只读取当年已收录的来源，保留不同附件参数与 PDF 页码。 */
export function admissionDocuments(admissions?: SchoolAdmissions, catalogs: readonly CatalogCollege[] = []) {
  const documents = new Map<string, AdmissionDocument>();
  const seen = new Set<string>();
  function add(source: AdmissionSource | undefined, position: Omit<AdmissionReference, 'title'>) {
    if (!source?.url) return;
    const { url, title, publishedAt } = source;
    if (!URL.canParse(url) || !['http:', 'https:'].includes(new URL(url).protocol)) return;
    const document: AdmissionDocument = documents.get(url) ?? { url, dates: [], references: [] };
    if (publishedAt && !document.dates.includes(publishedAt)) document.dates.push(publishedAt);
    const key = JSON.stringify([url, title, position]);
    if (!seen.has(key)) {
      document.references.push({ title, ...position });
      seen.add(key);
    }
    documents.set(url, document);
  }

  add(admissions?.notice, { scope: 'school' });
  for (const window of admissions?.windows ?? []) add(window.source, { scope: 'school' });
  for (const { name, code, source, windows } of admissions?.departments ?? []) {
    const position = { scope: 'department', name, code } as const;
    add(source, position);
    for (const window of windows) add(window.source, position);
  }
  for (const { name, code, source, sourcesByDegree, majors } of catalogs) {
    if (!sourcesByDegree) {
      add(source, { scope: 'catalog', name, code, majors });
      continue;
    }
    for (const degree of ['academic', 'professional'] as const) {
      const selected = majors.filter(([id]) => degreeOfMajor(id) === degree);
      if (selected.length) add(sourcesByDegree[degree], { scope: 'catalog', name, code, majors: selected });
    }
  }

  // 校级总入口优先。发布日期不明或冲突时保留原顺序，不采用报名日期补位。
  const notice = admissions?.notice?.url;
  const published = ({ dates }: AdmissionDocument) => dates.length === 1 ? dates[0] : '';
  return [...documents.values()].sort((a, b) =>
    Number(b.url === notice) - Number(a.url === notice) || published(b).localeCompare(published(a)));
}

export function publicationLabel(dates: string[]) {
  if (!dates.length) return '发布日期未收录';
  return dates.length === 1 ? `发布于 ${dates[0]}` : `发布日期不一致，请核对原文（${dates.join('、')}）`;
}

export function documentHint({ url, references }: AdmissionDocument) {
  const { hostname, pathname } = new URL(url);
  if (isReposted(hostname) || references.some(({ title }) => title.includes('转载'))) return '第三方转载，请到院校官网核对';
  if ((hostname === 'yz.chsi.com.cn' && /^\/tm\/?$/.test(pathname))
    || references.some(({ title }) => /(?:报名|申请|推免|服务|填报|登录)系统(?:入口)?$|(?:报名|申请|登录)入口$/.test(title))) {
    return '系统入口';
  }
  return undefined;
}

const normalize = (s: string) => s.normalize('NFKC').toLowerCase();

/** 多个关键词必须落在同一条引用中，专业名与原码也要对应同一行目录。 */
export function searchDocuments(documents: AdmissionDocument[], query: string) {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return documents;
  return documents.flatMap((document) => {
    const references = document.references.flatMap((ref): AdmissionReference[] => {
      const text = normalize([ref.title, ref.name, ref.code].join(' '));
      const remaining = words.filter((word) => !text.includes(word));
      if (!remaining.length) return [ref];
      const majors = ref.majors?.filter((major) => {
        const line = normalize(major.join(' '));
        return remaining.every((word) => line.includes(word));
      });
      return majors?.length ? [{ ...ref, majors }] : [];
    });
    return references.length ? [{ ...document, references }] : [];
  });
}
