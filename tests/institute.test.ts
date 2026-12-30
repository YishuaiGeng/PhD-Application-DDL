import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { AdmissionWindow } from '../src/data/admissions.ts';
import { schoolPath, schoolSummary, windowState } from '../src/lib/deadline.ts';
import {
  activeCount, batchOffers, compareBatches, jointPartnerOf, partnerOf, pickBatch, stateOfBatch, stateOfInstitute, trimPartner, viaOf, visibleBatches, type PartnerBatch,
} from '../src/lib/institute.ts';
import { searchSchool, windowsFor, type SearchSchool } from '../src/lib/major.ts';

const now = Date.parse('2026-12-30T12:00:00+08:00');
const source = { title: '通知', url: 'https://example.edu.cn/' };
const window = (label: string, over: Partial<AdmissionWindow> = {}): AdmissionWindow => ({ label, source, ...over });
const batch = (label: string, over: Partial<AdmissionWindow> = {}, related = false): PartnerBatch =>
  ({ window: window(label, over), schoolWide: false, colleges: [], related });
const pick = (...batches: PartnerBatch[]) => pickBatch(batches, now)?.window.label;

test('还能报的批次优先于已截止的，相关学院的优先于其他学院', () => {
  const closed = batch('已截止', { end: '2026-12-20' }, true);
  const other = batch('其他学院', { end: '2027-03-10' });
  assert.equal(pick(closed, other), '其他学院');
  assert.equal(pick(other, batch('相关学院', { end: '2027-01-05' }, true)), '相关学院');
  assert.equal(pick(other, batch('相关学院第二批', { start: '2027-03-01', end: '2027-04-01' }, true)), '相关学院第二批');
});

test('进行中优先于未开始；进行中取截止最晚的，未开始取最早开始的', () => {
  const upcoming = batch('春季', { start: '2027-03-01', end: '2027-04-09' });
  assert.equal(pick(upcoming, batch('秋季', { end: '2026-12-31' })), '秋季');
  assert.equal(pick(batch('短', { end: '2026-12-31' }), batch('长', { end: '2027-01-08' })), '长');
  assert.equal(pick(batch('五月', { start: '2027-05-20', end: '2027-05-23' }), upcoming), '春季');
});

test('官方预告的后续批次优先于已截止批次，笼统说明排在最后', () => {
  const closed = batch('第一批', { end: '2026-12-20' });
  assert.equal(pick(closed, batch('第二批预告', { tentative: true })), '第二批预告');
  assert.equal(pick(closed, batch('时间以院系通知为准')), '第一批');
  assert.equal(pick(), undefined);
});

const school: SearchSchool = {
  slug: 'cn-1', name: '示例大学', region: '北京市', disciplines: ['0812'], tags: [], type: '',
  windows: [
    window('学校统一报名', { end: '2026-12-01' }),
    window('申请考核报名', { end: '2027-01-10' }),
    window('某实验室联合培养专项', { end: '2027-01-20' }),
    window('非全日制工程博士报名', { end: '2027-01-16' }),
    window('更早的批次', { end: '2026-09-01' }),
    window('申请考核报名', { end: '2027-01-10', note: '历史学院另有要求' }),
  ],
  shared: [0, 4],
  colleges: [{ name: '历史学院', windows: [5] }, { name: '文学院', windows: [1, 2, 3] }, { name: '计算机学院', windows: [1] }],
};

test('合作高校只列普通批次，相同批次合并，相关学院排在前面', () => {
  const { batches } = partnerOf(school, [{ id: '0812', name: '计算机科学与技术' }]);
  assert.deepEqual(batches.map(({ window: { label }, related }) => [label, related]), [
    ['学校统一报名', false], ['申请考核报名', true], ['更早的批次', false],
  ]);
  assert.deepEqual(batches[1].colleges, ['计算机学院', '文学院', '历史学院']);
  assert.equal(activeCount(batches, now), 1);
  assert.deepEqual(trimPartner({ school, batches }, now).batches.map(({ window: { label } }) => label), ['学校统一报名', '申请考核报名']);
});

const read = (name: string) => JSON.parse(readFileSync(new URL(`../src/data/${name}`, import.meta.url), 'utf8'));

test('机构数据：引用的高校都存在且不重复，日期可解析，来源是 https', () => {
  const known = new Set([...read('university-catalog.json'), ...read('degree-units.json')].map(({ slug }) => slug));
  const slugs = new Set();
  for (const { slug, type, match, partners, windows, sources } of read('institutes.json')) {
    assert.ok(!known.has(slug) && !slugs.has(slug));
    slugs.add(slug);
    // 新型学院有自己的选拔时间，其他机构靠关键词关联高校专项
    assert.equal(type === 'academy', windows.length > 0, slug);
    assert.equal(type === 'academy', match.length === 0, slug);
    assert.equal(new Set(partners.slugs).size, partners.slugs.length);
    for (const partner of partners.slugs) assert.ok(known.has(partner), partner);
    for (const { start, end } of windows) assert.ok(Date.parse(start) < Date.parse(end));
    assert.ok(sources.length > 0, slug);
    for (const { url } of sources) assert.match(url, /^https:/);
  }
});

test('往年参考条目不能生成当年批次或报考单位', () => {
  const labs = read('institutes.json');
  for (const name of ['之江实验室', '紫金山实验室', '临港实验室']) {
    const entry = labs.find((item: { name: string }) => item.name === name);
    assert.ok(entry?.sources.length && entry.logoUrl, name);
  }
  for (const row of labs) {
    if (row.evidence !== 'reference') continue;
    assert.deepEqual(row.windows, [], row.slug);
    assert.deepEqual(row.partners.slugs, [], row.slug);
    assert.ok(!row.applyUrl);
  }
});

test('学位授权补录均有出处，未核实招生资格的单位不进入专业结果', () => {
  const known = read('university-catalog.json') as { name: string; slug: string }[];
  const ids = new Set(known.map((u) => u.slug));
  const names = new Set(known.map((u) => u.name));
  const codes = new Set(read('chsi-disciplines.json').groups.flatMap((g: { disciplines: { code: string }[] }) => g.disciplines.map((s) => s.code)));
  for (const row of read('degree-units.json')) {
    assert.ok(row.name && row.region && row.sources.length > 0 && !names.has(row.name), row.name);
    assert.ok(!ids.has(row.slug) && /^[a-z0-9]+(-[a-z0-9]+)+$/.test(row.slug), row.slug);
    names.add(row.name);
    ids.add(row.slug);
    const provided = new Set(row.sources.flatMap((source: { disciplines: string[] }) => source.disciplines));
    for (const source of row.sources) assert.ok(source.title && /^https?:\/\//.test(source.url), row.name);
    for (const code of row.disciplines) assert.ok(codes.has(code) && provided.has(code), row.name + code);
    if (row.evidence === 'conditional' || row.category === 'joint') assert.deepEqual(row.disciplines, []);
    assert.ok(row.logoUrl && existsSync(new URL(`../public${row.logoUrl}`, import.meta.url)), row.name);
    assert.match(row.logoSource, /^https?:\/\//, row.name);
    if (row.logoKind) assert.match(row.logoEvidence, /^https?:\/\//, row.name);
  }
});

test('院系报考可匹配多院系共用的网报通知，联培专项仍要求名称明确', () => {
  const example = {
    ...school, windows: [window('普通招考网上报名')], shared: [],
    colleges: [{ name: '示例实验室', windows: [0] }, { name: '其他学院', windows: [0] }],
  };
  assert.equal(jointPartnerOf(example, ['示例实验室']).batches.length, 0);
  const only = jointPartnerOf(example, ['示例实验室'], true);
  assert.deepEqual(only.batches.map((item) => item.colleges), [['示例实验室']]);
});

test('机构标志：文件都存在、写明来源，且没有多余的文件', () => {
  const logos = read('institutes.json').filter(({ logoUrl }: { logoUrl?: string }) => logoUrl);
  for (const { slug, logoUrl, logoSource } of logos) {
    assert.equal(logoUrl, `/institute-logos/${slug}.png`);
    assert.ok(existsSync(new URL(`../public${logoUrl}`, import.meta.url)), slug);
    assert.match(logoSource, /^https:/);
  }
  assert.equal(readdirSync(new URL('../public/institute-logos/', import.meta.url)).length, logos.length);
});

test('实验室的专项批次能对上合作高校，且没有遗漏的合作高校', () => {
  const schools = read('admissions-2027.json').schools as Record<string, { windows: AdmissionWindow[]; departments: { windows: AdmissionWindow[] }[] }>;
  for (const { slug, match, partners } of read('institutes.json')) {
    if (!match.length) continue;
    for (const [school, { windows, departments }] of Object.entries(schools)) {
      const named = [...windows, ...departments.flatMap((department) => department.windows)]
        .some(({ kind, label }) => !kind && match.some((word: string) => label.includes(word)));
      if (named) assert.ok(partners.slugs.includes(school), `${slug} 缺少合作高校 ${school}`);
    }
  }
});

test('中关村学院冬令营 1 月 4 日 14:00 截止，共 31 所共建高校', () => {
  const [bza] = read('institutes.json');
  const [{ start, end }] = bza.windows;
  assert.equal(bza.partners.slugs.length, 31);
  assert.equal(windowState(start, end, Date.parse('2027-01-04T13:59:59+08:00')), 'open');
  assert.equal(windowState(start, end, Date.parse('2027-01-04T14:00:00+08:00')), 'closed');
});

test('实验室只列写明本机构的专项，直博没有日期时不列', () => {
  const lab: SearchSchool = {
    ...school,
    windows: [
      window('学校统一报名', { end: '2027-01-10', note: '甲实验室专项另见通知' }),
      window('甲实验室联培专项报名', { end: '2027-01-08' }),
      window('甲实验室联培直博预报名'),
      window('申请考核报名', { end: '2027-01-20' }),
      window('乙实验室联培专项报名', { end: '2027-01-09' }),
    ],
    shared: [0, 1],
    colleges: [{ name: '甲实验室联合培养专项', windows: [2, 3] }, { name: '文学院', windows: [4] }],
  };
  assert.deepEqual(jointPartnerOf(lab, ['甲实验室']).batches.map(({ window: { label } }) => label), ['甲实验室联培专项报名', '申请考核报名']);
});

test('专项有未截止的批次时不列已截止的，全部截止时只留最近一个', () => {
  const labels = (...batches: PartnerBatch[]) => visibleBatches(batches, now).map(({ window: { label } }) => label);
  const old = batch('首轮', { end: '2026-07-28' });
  const recent = batch('第二轮', { end: '2026-11-30' });
  assert.deepEqual(labels(old, batch('春季批', { start: '2027-04-30', end: '2027-05-15' }), recent, batch('秋季批', { end: '2027-01-08' })), ['秋季批', '春季批']);
  assert.deepEqual(labels(old, recent), ['第二轮']);
  assert.deepEqual(labels(recent, batch('时间待定')), ['时间待定']);
});

test('多数合作高校没有收录时，不把机构标成已截止', () => {
  const closed = [{ end: '2026-11-20' }];
  assert.equal(stateOfInstitute(closed, { total: 12, missing: 11 }, now), 'undated');
  assert.equal(stateOfInstitute(closed, { total: 5, missing: 1 }, now), 'closed');
  assert.equal(stateOfInstitute(closed, { total: 0, missing: 0 }, now), 'closed');
  assert.equal(stateOfInstitute([...closed, { end: '2027-01-08' }], { total: 12, missing: 11 }, now), 'open');
  assert.equal(stateOfInstitute([], { total: 3, missing: 3 }, now), 'undated');
});

test('不同研究所的同名专项分开列，各自保留来源', () => {
  const notice = (label: string, url: string) => window(label, { end: '2027-01-08', source: { title: '通知', url } });
  const lab: SearchSchool = {
    ...school,
    windows: [notice('甲实验室联培专项', 'https://a.example.cn/'), notice('甲实验室联培专项', 'https://b.example.cn/')],
    shared: [],
    colleges: [{ name: '第一研究所', windows: [0] }, { name: '第二研究所', windows: [1] }],
  };
  assert.deepEqual(jointPartnerOf(lab, ['甲实验室']).batches.map(({ window: { source: { url } }, colleges }) => [url, colleges]), [
    ['https://a.example.cn/', ['第一研究所']], ['https://b.example.cn/', ['第二研究所']],
  ]);
});

test('没有收录批次的机构算时间未定，排在可报名之后', () => {
  assert.equal(stateOfBatch(undefined, now), 'undated');
  assert.equal(stateOfBatch({ start: '2026-12-14' }, now), 'undated');
  assert.ok(compareBatches({ end: '2027-01-04' }, { end: '2027-01-08' }, now) < 0);
  assert.ok(compareBatches({ end: '2027-01-08' }, {}, now) < 0);
  assert.ok(compareBatches({ end: '2026-12-28' }, { end: '2026-11-13' }, now) < 0);
});

test('专业搜索按专项实际招收的学科提示机构', () => {
  const disciplines = ['0710', '0812', '08x001'];
  const biology = { label: '联培专项', subjects: ['0710'] };
  assert.equal(batchOffers(biology, disciplines, '0812'), false);
  assert.equal(batchOffers(biology, disciplines, '0812,0710'), true);
  assert.equal(batchOffers(biology, disciplines, 'g:07'), true);
  assert.equal(batchOffers({ label: '联培专项' }, disciplines, '0812'), true);
  assert.equal(batchOffers({ label: '联培专项', subjects: ['0812'] }, disciplines, '08x001'), true);
});

test('报名单位写明院系，院系名已含校名时不重复', () => {
  assert.equal(viaOf({ name: '中国科学院大学' }, ['深圳先进技术研究院']), '中国科学院大学 深圳先进技术研究院');
  assert.equal(viaOf({ name: '清华大学' }, ['清华大学深圳国际研究生院']), '清华大学深圳国际研究生院');
  assert.equal(viaOf({ name: '中山大学' }, ['数学学院', '物理学院']), '中山大学');
});

test('学院只有专项时，仍显示学校的普通批次', () => {
  const shared = window('学校统一报名', { end: '2027-01-08' });
  const special = window('某实验室联培专项', { end: '2027-01-08' });
  assert.deepEqual(windowsFor([special], [shared]).map(({ window: { label } }) => label), ['某实验室联培专项', '学校统一报名']);
  assert.deepEqual(windowsFor([window('学院报名')], [shared]).map(({ window: { label } }) => label), ['学院报名']);
});

test('学校的普通批次适用于重点实验室，不适用于联培专项', () => {
  const units: SearchSchool = {
    ...school,
    disciplines: ['0710'],
    windows: [window('学校统一报名', { end: '2027-01-08' })],
    shared: [0],
    colleges: [{ name: '生物医药重点实验室', windows: [] }, { name: '某实验室生物联合培养专项', windows: [] }],
  };
  const { colleges } = searchSchool(units, [{ id: '0710', name: '生物学' }])!;
  assert.deepEqual(colleges.map(({ windows }) => windows.length), [1, 0]);
});

test('限定学科的专项不会出现在其他学科的结果里', () => {
  const limited: SearchSchool = {
    ...school,
    disciplines: ['0812', '0501'],
    windows: [window('学校统一报名', { end: '2027-01-08' }), window('某实验室联培专项', { end: '2027-01-08', subjects: ['0812'] })],
    shared: [0, 1],
    colleges: [],
  };
  const found = (id: string, name: string) => searchSchool(limited, [{ id, name }])!.colleges[0].windows.map(({ window: { label } }) => label);
  assert.deepEqual(found('0812', '计算机科学与技术'), ['学校统一报名', '某实验室联培专项']);
  assert.deepEqual(found('0501', '中国语言文学'), ['学校统一报名']);
});

test('机构链接到自己的详情页', () => {
  assert.equal(schoolPath({ slug: 'bza', institute: true }), '/institutes/bza');
  assert.equal(schoolPath({ slug: 'cn-1' }), '/universities/cn-1');
  assert.equal(schoolSummary({ region: '北京市', tags: [], institute: true }), '北京市 · 培养单位');
});
