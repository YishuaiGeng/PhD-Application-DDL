import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { AdmissionSource, SchoolAdmissions } from '../src/data/admissions.ts';
import type { CatalogCollege } from '../src/data/major-index.ts';
import { admissionDocuments, documentHint, publicationLabel, searchDocuments } from '../src/lib/admission-documents.ts';

test('学校研招入口与全国研招网分开登记，所有链接回到对应学校公开站点', () => {
  const read = (file: string) => JSON.parse(readFileSync(new URL(`../src/data/${file}.json`, import.meta.url), 'utf8'));
  const schools = new Set([...read('university-catalog'), ...read('degree-units')].map((school) => school.slug));
  const portals = read('admission-portals');
  assert.match(portals.checkedOn, /^20\d{2}-\d\d-\d\d$/);
  for (const slug of Object.keys(portals.schools)) {
    const record = portals.schools[slug];
    assert.ok(schools.has(slug), slug);
    assert.ok(['column', 'portal'].includes(record.kind), slug);
    for (const link of [record.url, record.portal, ...(record.departmentPages ?? []).map((d: { url: string }) => d.url)].filter(Boolean)) {
      const url = new URL(link);
      assert.equal(url.protocol, 'https:');
      assert.notEqual(url.hostname, 'yz.chsi.com.cn');
      assert.ok(!url.username && !url.password);
    }
  }
});

const source: AdmissionSource = { title: '博士招生简章', url: 'https://admission.example.edu.cn/20261201.pdf' };
const school: SchoolAdmissions = { notice: source, windows: [], departments: [] };
const catalogs: CatalogCollege[] = [
  { name: '计算机学院', code: '101', source, majors: [['081200', '计算机科学与技术'], ['085400', '电子信息']] },
  { name: '深圳研究生院', code: '047', source, majors: [['0812J6', '科学智能']] },
];

test('同一链接只展示一次，保留校、院、目录引用和不同标题，附件页码和查询参数不合并', () => {
  const branch = { ...source, title: '计算机学院实施细则' };
  const documents = admissionDocuments({
    notice: source,
    windows: [{ label: '网报', source }, { label: '寄送材料', kind: 'materials', source }],
    departments: [{ name: '计算机学院', source: branch, windows: [
      { label: '面试', kind: 'review', source: branch },
      ...['#page=1', '#page=2', '?id=1', '?id=2'].map((suffix) => ({ label: '附件', source: { ...source, url: source.url + suffix } })),
    ] }],
  }, catalogs);
  assert.equal(documents.length, 5);
  assert.deepEqual(documents[0].references.map(({ scope }) => scope), ['school', 'department', 'catalog', 'catalog']);
  assert.equal(searchDocuments(documents, '实施细则')[0].references[0].title, branch.title);
});

test('只有同院系、同专业的原始目录行可以共同命中，保留字母代码和前导零', () => {
  const documents = admissionDocuments(school, catalogs);
  assert.deepEqual(searchDocuments(documents, '047 0812j6')[0].references[0].majors, [['0812J6', '科学智能']]);
  assert.equal(searchDocuments(documents, '计算机学院 科学智能').length, 0);
  assert.equal(searchDocuments(documents, '电子信息 081200').length, 0);
  assert.deepEqual(searchDocuments(documents, ' 计算机学院　０８１２ ')[0].references[0].majors, [['081200', '计算机科学与技术']]);
  assert.equal(searchDocuments(documents, ' ').length, 1);
  assert.equal(documents[0].references.length, 3);
});

test('当年目录与通知可独立存在，未收录的学院不从其他学院继承专业', () => {
  assert.deepEqual(admissionDocuments(), []);
  assert.deepEqual(admissionDocuments({ windows: [], departments: [{ name: '经济学院', windows: [] }] }), []);
  assert.equal(admissionDocuments(undefined, catalogs)[0].references.length, 2);
  const documents = admissionDocuments({ ...school, departments: [{ name: '经济学院', source, windows: [] }] }, catalogs);
  assert.equal(searchDocuments(documents, '经济学院 0812').length, 0);
  assert.equal(searchDocuments(documents, '经济学院')[0].references[0].majors, undefined);
  assert.deepEqual(admissionDocuments({ ...school, notice: { ...source, url: 'javascript:void(0)' } }), []);
});

test('发布日期只取来源，空缺、重复与冲突均不从文件名或报名日期推断', () => {
  const windows = [{ label: '网报', source, start: '2026-12-04', end: '2026-12-31' }];
  const documents = admissionDocuments({ ...school, windows });
  assert.equal(publicationLabel(documents[0].dates), '发布日期未收录');
  const dated = (publishedAt: string) => ({ label: '网报', source: { ...source, publishedAt } });
  const first = dated('2026-12-02');
  const single = admissionDocuments({ ...school, windows: [first, first] });
  assert.equal(publicationLabel(single[0].dates), '发布于 2026-12-02');
  const conflict = admissionDocuments({ ...school, windows: [first, dated('2026-12-03')] });
  assert.match(publicationLabel(conflict[0].dates), /不一致.*2026-12-02.*2026-12-03/);
});

test('区分转载、系统入口与含“系统”字样的院系，不把链接直接判为官方公告', () => {
  const hint = (url: string, title = source.title) => documentHint(admissionDocuments({ ...school, notice: { url, title } })[0]);
  assert.match(hint('https://www.lingboyan.com/news/1')!, /第三方转载/);
  assert.equal(hint('https://yz.chsi.com.cn/tm/'), '系统入口');
  assert.equal(hint('https://example.edu.cn/login', '博士申请报名系统'), '系统入口');
  assert.equal(hint(source.url, '系统科学学院申请办法'), undefined);
});
