import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULT_FILTERS, onlyReposts, schoolTagFilters } from '../src/lib/deadline.ts';
import { itemCalendarPath, subjectCalendarPath } from '../src/lib/calendar-links.ts';
import {
  beijingDate,
  calendarScope,
  compareWeek,
  groupedDay,
  multipleCategories,
  nodePassed,
  orderDots,
  peakOf,
  progress,
  seasonMonths,
  sourceURL,
  statusOf,
  toDots,
  validDate,
  weekOf,
  withinPeriod,
  type Item,
  type Unit,
} from '../src/lib/calendar.ts';

const item = (over: Partial<Item> = {}): Item => ({
  id: 'd',
  school: 'a',
  kind: 'registration',
  audience: 'domestic',
  label: '网上报名',
  routes: [],
  schoolWide: true,
  departments: [],
  special: false,
  repost: false,
  start: '2026-12-20',
  end: '2027-01-08',
  ...over,
});
const school: Unit = { slug: 'a', name: '北京大学', region: '北京市', tags: ['985', '211'], type: '综合类' };
const jan = Date.parse('2027-01-01T00:00:00+08:00');
const tags = schoolTagFilters([], 'all');
const none = () => false;

test('北京时间跨年、自然周及闰年校验不随客户端时区改变', () => {
  assert.equal(beijingDate(jan - 1), '2026-12-31');
  assert.equal(beijingDate(jan), '2027-01-01');
  assert.deepEqual(weekOf('2027-01-03'), [
    '2026-12-28',
    '2026-12-29',
    '2026-12-30',
    '2026-12-31',
    '2027-01-01',
    '2027-01-02',
    '2027-01-03',
  ]);
  assert.equal(validDate('2028-02-29', ['2028-02']), true);
  assert.equal(validDate('2027-02-29', ['2027-02']), false);
  assert.equal(validDate('2027-02-28', ['2028-02']), false);
  assert.equal(validDate('../2027-02-28', ['2027-02']), false);
  const months = seasonMonths(2027, []);
  assert.equal(months.length, 14);
  const extended = seasonMonths(2027, [item({ end: '2026-05-31' }), item({ end: '2027-09-01' })].flatMap(toDots));
  assert.equal(extended[0], '2026-05');
  assert.equal(extended.at(-1), '2027-09');
});

test('午夜截止归前一天，具体时刻按秒失效，日期缺时刻时不虚构钟点', () => {
  const [midnight] = toDots(item({ end: '2027-01-01T00:00:00+08:00' }));
  assert.deepEqual([midnight.day, midnight.time], ['2026-12-31', '24:00']);
  const [day] = toDots(item({ end: '2026-12-31' }));
  assert.equal(day.time, undefined);
  for (const d of [midnight, day]) {
    assert.ok(!nodePassed(d, jan - 1));
    assert.ok(nodePassed(d, jan));
  }
  assert.equal([day, midnight].sort(orderDots)[0], midnight);
});

test('跨日考核列首尾，单日考核只列一项，只有开始的事项不伪造结束', () => {
  const review = item({ kind: 'review', label: '材料审核', start: '2026-12-31', end: '2027-01-01' });
  const nodes = toDots(review);
  assert.deepEqual(
    nodes.map((d) => [d.day, d.label]),
    [
      ['2026-12-31', '审核开始'],
      ['2027-01-01', '审核结束'],
    ],
  );
  assert.equal(nodePassed(nodes[0], jan - 1), false);
  const start = '2027-01-01T09:00:00+08:00';
  const end = '2027-01-01T12:00:00+08:00';
  const single = toDots({ ...review, start, end });
  assert.equal(single.length, 1);
  assert.equal(single[0].time, '09:00–12:00');
  assert.ok(!nodePassed(single[0], Date.parse(start)));
  assert.ok(nodePassed(single[0], Date.parse(end)));
  const startOnly = toDots({ ...review, label: '面试', start, end: start, startOnly: true });
  assert.deepEqual(
    startOnly.map((d) => d.label),
    ['考核开始'],
  );
  assert.ok(nodePassed(startOnly[0], Date.parse(start)));
  assert.equal(toDots({ ...review, label: '拟录取公示', start: undefined })[0].label, '公示结束');
});

test('外语考试报名出现在考核安排中，保留考试报名节点和招生窗口的区别', () => {
  const exam = item({
    kind: 'review',
    label: '医学博士外语考试报名',
    start: '2026-12-22T09:00:00+08:00',
    end: '2027-01-08T23:59:00+08:00',
  });
  assert.deepEqual(toDots(exam).map(({ label }) => label), ['考试报名开始', '考试报名截止']);
  assert.equal(progress([school], [exam], jan)[0].state, 'missing');
});

test('周对照按学校聚合，关注优先，同校同日的多个事项不算跨天', () => {
  const nodes = [
    item(),
    item({ id: 'm', kind: 'materials' }),
    item({ id: 'p', kind: 'payment', end: '2027-01-10' }),
    item({ id: 'b', school: 'b' }),
    item({ id: 'b2', school: 'b', end: '2027-01-11' }),
  ]
    .flatMap(toDots)
    .sort(orderDots);
  const follow = (slug: string) => slug === 'b';
  const week = compareWeek(nodes, '2027-01-08', follow);
  assert.equal(week.busy, 1);
  assert.equal(week.entries.length, 4);
  assert.deepEqual(
    week.rows.map((r) => [r.slug, r.days.size, r.count]),
    [
      ['b', 1, 1],
      ['a', 2, 3],
    ],
  );
  const [date, dots] = peakOf(nodes)!;
  assert.equal(date, '2027-01-08');
  assert.equal(groupedDay(dots, follow)[0][0], 'b');
  assert.deepEqual(
    multipleCategories(dots).map(([slug]) => slug),
    ['a'],
  );
});

test('全国进度按院校互斥归类，只统计报名并排除独立培养单位', () => {
  const pending = item({ start: undefined });
  const past = item({ end: '2026-12-31' });
  const next = item({ start: '2027-01-02' });
  assert.equal(statusOf(school, [next, item(), past], jan).state, 'open');
  assert.equal(statusOf(school, [pending, past, next], jan).state, 'next');
  assert.equal(statusOf(school, [past, pending], jan).state, 'check');
  assert.equal(statusOf(school, [past], jan).state, 'closed');
  assert.equal(statusOf(school, [{ ...past, repost: true }], jan).state, 'check');
  assert.equal(statusOf(school, [item({ tentative: true })], jan).state, 'check');
  const units = ['a', 'b', 'c', 'd', 'e', 'f'].map((slug) => ({ ...school, slug, institute: slug === 'f' }));
  const rows = progress(
    units,
    [
      item(),
      item({ id: 'x' }),
      { ...next, school: 'b' },
      { ...past, school: 'c' },
      { ...pending, school: 'd' },
      item({ kind: 'materials', school: 'e' }),
      item({ school: 'f' }),
    ],
    jan,
  );
  assert.deepEqual(
    rows.map((r) => r.state),
    ['open', 'next', 'closed', 'check', 'missing'],
  );
  assert.equal(rows[0].count, 2);
  assert.equal(rows[4].example, undefined);
});

test('筛选可组合院校名、院系、层次、地区、考生类型和关注，保留未录日期的院校', () => {
  const data = {
    schools: [school, { ...school, name: '其他大学', slug: 'b', tags: [], region: '江苏省' }],
    items: [
      item({ departments: ['地理学院'] }),
      item({ id: 'other', audience: 'international' }),
      item({ id: 'law', departments: ['法学院'], routes: ['直博'] }),
    ],
  };
  const scope = (f: Partial<typeof DEFAULT_FILTERS>, slug = '') =>
    calendarScope(data, { ...DEFAULT_FILTERS, ...f }, tags, none, slug);
  assert.equal(scope({}).schools.length, 2);
  assert.deepEqual(
    scope({ q: '北京大学 地理', tag: '985,211', region: '江苏省,北京市' }).items.map((i) => i.id),
    ['d'],
  );
  assert.equal(scope({ q: '江苏省' }).schools.length, 1);
  assert.equal(scope({ followed: '1' }).items.length, 0);
  assert.equal(scope({ audience: 'all' }).items.length, 3);
  assert.equal(scope({ route: '申请考核' }).items.length, 1);
  assert.equal(scope({}, 'b').items.length, 0);
  assert.equal(scope({ tag: '985' }).schools.length, 1);
});

test('分享地址保留考生范围与专业条件，原文链接过滤非网页协议', () => {
  const path = itemCalendarPath({ ...item({ audience: 'international' }), notes: [], sources: [] }, jan);
  assert.match(path, /date=2027-01-08&focus=d&audience=international/);
  const params = new URL(
    subjectCalendarPath(['0812', '0854'], { ...DEFAULT_FILTERS, region: '上海市', catalog: '1' }),
    'https://example.com',
  ).searchParams;
  assert.equal(params.get('subjects'), '0812,0854');
  assert.equal(params.get('region'), '上海市');
  assert.equal(params.get('catalog'), '1');
  assert.equal(sourceURL('javascript:void(0)'), undefined);
  assert.equal(sourceURL('relative'), undefined);
  assert.ok(sourceURL('https://example.edu.cn'));
  assert.ok(onlyReposts([{ title: '转载', url: 'https://example.163.com/' }]));
  assert.ok(onlyReposts([{ title: '转载', url: 'https://www.ais.cn/news/cooperation/45827' }]));
  assert.ok(onlyReposts([
    { title: '转载', url: 'https://wentchina.com/ynmu-international-admission-2027/' },
    { title: '转载', url: 'https://nihaouhak.com/zh/guide/ymu-csc-2027.html' },
  ]));
  assert.ok(!onlyReposts([{ title: '官网', url: 'https://example.edu.cn/' }]));
  assert.ok(!onlyReposts([{ title: '官网', url: 'https://example.edu.cn/?source=ais.cn' }]));
});

test('切换类型保留所查看的周或月，空期间不自动跳到其他月份', () => {
  const nodes = [item({ end: '2026-12-31' }), item({ end: '2027-01-12' })].flatMap(toDots);
  assert.equal(withinPeriod(nodes, '2027-01-01', true), '2026-12-31');
  assert.equal(withinPeriod(nodes, '2027-01-08', true), '2027-01-08');
  assert.equal(withinPeriod(nodes, '2027-01-08', false), '2027-01-12');
  assert.equal(withinPeriod(nodes, '2027-02-01', false), '2027-02-01');
  const rows = progress(
    [school, { ...school, slug: 'b', name: '乙校', notice: 'https://example.edu.cn/' }],
    [],
    jan,
  );
  assert.equal(rows[0].unit.slug, 'b');
});
