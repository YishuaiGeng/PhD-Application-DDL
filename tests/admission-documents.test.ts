import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { AdmissionSource, SchoolAdmissions } from '../src/data/admissions.ts';
import type { CatalogCollege } from '../src/data/major-index.ts';
import { searchSchool, type SearchSchool } from '../src/lib/major.ts';
import { admissionDocuments, documentHint, publicationLabel, searchDocuments } from '../src/lib/admission-documents.ts';
import { entryName, entryNote, portalLabels, type SchoolPortal } from '../src/lib/admission-portals.ts';

test('每条培养单位记录都有明确的查阅入口，全国研招网只允许指向单位页', () => {
  const read = (file: string) => JSON.parse(readFileSync(new URL(`../src/data/${file}.json`, import.meta.url), 'utf8'));
  const schools = new Set([...read('university-catalog'), ...read('degree-units')].map((school) => school.slug));
  const portals = read('admission-portals');
  assert.match(portals.checkedOn, /^20\d{2}-\d\d-\d\d$/);
  assert.deepEqual(new Set(Object.keys(portals.schools)), schools);
  // Preserve the addresses published by these schools. All other links must use HTTPS.
  const httpOnly: Record<string, string> = {
    'cn-114': 'http://www.grs.zju.edu.cn/yjszs/',
    'cn-3429': 'http://www.grs.zju.edu.cn/yjszs/',
    'cn-167': 'http://yjszs.jsnu.edu.cn/',
    'cn-211': 'http://yjs.dep.dlpu.edu.cn/',
    'cn-242': 'http://www.yz.zjut.edu.cn/',
    'cn-365': 'http://yzb.sntcm.edu.cn/',
    'cn-531': 'http://www.yz.gxnu.edu.cn/',
    'degree-81301': 'http://www.cicir.ac.cn/NEW/event.html?id=abb6437c-0c8d-4d6f-a7a0-0642a0a029d5',
    'degree-82301': 'http://gs.iwhr.com/skyyjsy/index.htm',
    'degree-82305': 'http://www.crsri.cn/Postgradedu/article/14780',
    'degree-82715': 'http://grs.caams.org.cn/',
    'degree-83201': 'http://calt.spacechina.com/n487/n2678/n2681/index.html',
    'degree-83401': 'http://riped.cnpc.com.cn/yjs/',
    'degree-92104': 'http://301graduate.mil.cn/zsgz/bszs.htm',
  };
  const profile = /^https:\/\/yz\.chsi\.com\.cn\/sch\/schoolInfo--schId-\d+\.dhtml$/;
  for (const slug of Object.keys(portals.schools)) {
    const record: SchoolPortal = portals.schools[slug];
    assert.ok(Object.hasOwn(portalLabels, record.kind), slug);
    assert.ok(record.url, slug);
    assert.equal(profile.test(record.url), record.kind === 'platform', slug);
    if (record.profile) assert.match(record.profile, profile);
    const links = [record.url, record.portal, record.profile, ...(record.related ?? []).map(d => d.url),
      ...(record.departmentPages ?? []).map(d => d.url)].filter((s): s is string => !!s);
    assert.equal(new Set(links).size, links.length, slug);
    for (const link of links) {
      const url = new URL(link);
      if (url.protocol === 'http:') {
        assert.equal(link, record.url);
        assert.equal(link, httpOnly[slug]);
        assert.match(entryName(record), /HTTP/);
        assert.ok(entryNote(record));
        assert.ok(record.profile || record.kind === 'historical');
      } else assert.equal(url.protocol, 'https:');
      if (/(^|\.)chsi\.com\.cn$/.test(url.hostname)) {
        assert.match(link, profile);
        assert.ok(record.kind === 'platform' || link === record.profile);
      }
      assert.ok(!url.username && !url.password);
      assert.doesNotMatch(link, /(?:[?&](?:token|ticket|session|signature|password)=|\/(?:login|sso|passport)\/)/i);
    }
  }
});

test('往年通知、全国研招网单位信息和学校自建站使用不同的入口名', () => {
  const { schools } = JSON.parse(readFileSync(new URL('../src/data/admission-portals.json', import.meta.url), 'utf8'));
  const past = schools['degree-81301'];
  assert.match(entryName(past), /往年/);
  assert.match(entryNote(past)!, /2026/);
  assert.match(entryName(schools['cn-594']), /博士招生栏目/);
  assert.notEqual(past.url, schools['cn-594'].url);
  assert.equal(entryName({ kind: 'platform', url: 'https://yz.chsi.com.cn/' }), '研招网单位页');
  assert.equal(entryName({ kind: 'portal', url: 'https://example.edu.cn/' }), '学校研招网');
});

const source: AdmissionSource = { title: '博士招生简章', url: 'https://admission.example.edu.cn/20261201.pdf' };
const school: SchoolAdmissions = { notice: source, windows: [], departments: [] };

test('同院系分开公布学博、专博目录时按专业给出原文和发布日期', () => {
  const academic = { ...source, url: source.url + '/research', publishedAt: '2026-12-23' };
  const professional = { ...source, url: source.url + '/practice', publishedAt: '2026-12-25' };
  const mixed: CatalogCollege = {
    name: '水利建筑工程学院', majors: [['082800', '农业工程'], ['085900', '土木水利']],
    source, sourcesByDegree: { academic, professional },
  };
  const documents = admissionDocuments(undefined, [mixed]);
  assert.deepEqual(documents.map(d => [d.url, d.dates, d.references[0].majors]), [
    [professional.url, [professional.publishedAt], [mixed.majors[1]]],
    [academic.url, [academic.publishedAt], [mixed.majors[0]]],
  ]);
  const example = { windows: [], shared: [], colleges: [{ ...mixed, windows: [] }] } as unknown as SearchSchool;
  const result = searchSchool(example, [{ id: '0828', name: '农业工程' }, { id: '0859', name: '土木水利' }]);
  assert.deepEqual(result?.colleges.map(c => [c.degree, c.source?.url]), [
    ['academic', academic.url], ['professional', professional.url],
  ]);
});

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
