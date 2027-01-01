import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  audienceOf, bucketOf, bucketOfItem, compareDeadlines, countdown, countSelectedFilters, daysLeft, daysToDue,
  DEADLINE_FILTER_DEFAULTS, DEFAULT_FILTERS, MAJOR_FILTER_DEFAULTS, dueOf,
  elapsedPercent, formatEnd, formatRange, formatStart, inTimeWindow, isStartDue,
  matchesDeadline, matchesSchool, normalizeSchoolTags, offersSubject, regionsBySchoolCount, routesOf, SCHOOL_LEVELS, schoolSummary, schoolTagFilters, shortRegion, urgencyOf, windowState, type DeadlineItem, type DeadlineSchool,
} from '../src/lib/deadline.ts';
import { calendarTarget } from '../src/lib/calendar-links.ts';

const at = (value: string) => Date.parse(`${value}+08:00`);
const item = (over: Partial<DeadlineItem> = {}): DeadlineItem => ({
  id: 'a1', school: 'cn-1', label: '网上报名', kind: 'registration', audience: 'domestic', routes: [],
  end: '2026-12-30T17:00:00+08:00', schoolWide: true, departments: [], notes: [], sources: [], ...over,
});
const school: DeadlineSchool = { slug: 'cn-1', name: '示例大学', region: '北京市', rank: 30, disciplines: ['0812', '08x016'], tags: ['211', '双一流'], type: '理工类' };
const moreTags = [
  { label: '高校联盟', tags: ['E9', '两电一邮'] },
  { label: '工科特色', tags: ['国防七子', '机械五虎'] },
  { label: '艺术医药', tags: ['八大美院', '军地四医'] },
];
const match = (over: Partial<DeadlineItem>, filters = {}, now = at('2026-12-30T12:00:00')) => {
  const params = { ...DEFAULT_FILTERS, ...filters };
  return matchesDeadline(item(over), school, params, now, () => false, schoolTagFilters(moreTags, params.extraTag));
};

test('截止批次与学校摘要共用所选榜单，缺失名次时不借用软科总榜', () => {
  const ranked = { ...school, rankings: { bcur: '30', qs: '=95' } };
  const check = (board: string, rank: string, only = '') => matchesDeadline(
    item(), ranked, { ...DEFAULT_FILTERS, board, rank, ranked: only }, at('2026-12-30T12:00:00'),
    () => false, schoolTagFilters(moreTags, 'all'),
  );
  assert.ok(check('bcur', '50'));
  assert.ok(!check('qs', '50'));
  assert.ok(check('qs', '100'));
  assert.ok(!check('the', '100'));
  assert.ok(check('the', 'all'));
  assert.ok(!check('the', 'all', '1'));
  assert.ok(check('qs', 'all', '1'));
  assert.equal(schoolSummary(ranked, { board: 'qs', showLevel: false }), '北京市 · QS =95');
  assert.equal(schoolSummary(ranked, { board: 'the', showLevel: false }), '北京市 · THE 未收录');
});

test('次日 00:00 显示为前一天 24:00，天数也按前一天算', () => {
  const end = '2026-12-22T00:00:00+08:00';
  assert.deepEqual(formatEnd(end), { date: '2026-12-21', weekday: '周一', time: '24:00' });
  assert.equal(daysLeft(end, at('2026-12-21T09:00:00')), 0);
  assert.equal(windowState(undefined, end, at('2026-12-21T23:59:59')), 'open');
  assert.equal(windowState(undefined, end, at('2026-12-22T00:00:00')), 'closed');
});

test('只有日期的截止到当天结束才算过期', () => {
  assert.equal(formatEnd('2026-12-30').time, undefined);
  assert.equal(formatEnd('2026-12-30').date, '2026-12-30');
  assert.equal(windowState(undefined, '2026-12-30', at('2026-12-30T23:59:00')), 'open');
  assert.equal(windowState(undefined, '2026-12-30', at('2026-12-30T23:59:59.999')), 'open');
  assert.equal(windowState(undefined, '2026-12-30', at('2026-12-31T00:00:00')), 'closed');
});

test('保留通知里的非零秒，最后一秒不提前归零', () => {
  const end = '2027-01-10T23:59:59+08:00';
  assert.equal(formatEnd(end).time, '23:59:59');
  assert.equal(formatStart(end).time, '23:59:59');
  assert.equal(formatEnd('2027-01-11T00:00:01+08:00').time, '00:00:01');
  assert.equal(countdown(end, Date.parse(end) - 1).clock, '00:00:01');
  assert.equal(countdown(end, Date.parse(end)).clock, '00:00:00');
  assert.equal(windowState(undefined, end, Date.parse(end)), 'closed');
});

test('回看统计包含今天，按北京时间跨年，已过期与未截止互斥', () => {
  const now = at('2027-01-01T12:00:00');
  const active = item({ end: '2027-01-01' });
  const expired = item({ end: '2027-01-01T12:00:00+08:00' });
  assert.equal(inTimeWindow(active, now, '0', false), true);
  assert.equal(inTimeWindow(active, now, '0', true), false);
  assert.equal(inTimeWindow(expired, now, '0', false), false);
  assert.equal(inTimeWindow(expired, now, '0', true), true);
  const dates = ['2027-01-01T00:00:00+08:00', '2026-12-30', '2026-12-29', '2026-12-26', '2026-12-25', '2026-12-19', '2026-12-18'];
  for (const [within, expected] of [['0', 0], ['3', 2], ['7', 4], ['14', 6], ['all', 6]] as const) {
    const recent = dates.filter((end) => inTimeWindow(item({ end }), now, within, true));
    assert.equal(recent.length, expected);
    assert.deepEqual(dates.filter((end) => match({ end }, { status: 'closed', within }, now)), recent);
  }
  assert.equal(match({ end: '2026-12-19' }, { status: 'closed' }, at('2027-01-02T00:00:00')), false);
  assert.equal(inTimeWindow(item({ end: '2027-01-04' }), now, '3', false), true);
  assert.equal(inTimeWindow(item({ end: '2027-01-05' }), now, '3', false), false);
});

test('天数按北京时间的日历日计算，与访问者时区无关', () => {
  assert.equal(daysLeft('2026-12-31T17:00:00+08:00', Date.parse('2026-12-30T16:30:00Z')), 0);
  assert.equal(daysLeft('2026-12-31T17:00:00+08:00', Date.parse('2026-12-30T15:30:00Z')), 1);
});

test('倒计时、紧急程度与分组', () => {
  const now = at('2026-12-28T15:58:57');
  assert.deepEqual(countdown('2026-12-30T17:00:00+08:00', now), { days: 2, clock: '01:01:03' });
  assert.equal(urgencyOf('2026-12-30T17:00:00+08:00', now), 'urgent');
  assert.equal(urgencyOf('2027-01-04', now), 'warning');
  assert.equal(bucketOf('2026-12-28', now), '今天');
  assert.equal(bucketOf('2027-01-20', now), '一个月内');
  assert.equal(elapsedPercent(undefined, '2026-12-30', now), undefined);
  assert.equal(elapsedPercent('2027-01-01', '2027-01-10', now), 0);
});

test('招生方式与考生类型识别', () => {
  assert.deepEqual(routesOf('全日制非定向硕博连读及申请考核研招网报名'), ['申请考核', '硕博连读']);
  assert.deepEqual(routesOf('申请审核制研招网报名与缴费'), ['申请考核']);
  assert.deepEqual(routesOf('网上报名及缴费'), []);
  assert.equal(audienceOf('来华留学博士网上申请'), 'international');
  assert.equal(audienceOf('汉语国际教育方向教育博士网上报名'), 'domestic');
  assert.equal(audienceOf('海外高校中国籍本科毕业生直博网报'), 'domestic');
});

test('按招生方式筛选时保留未注明方式的批次', () => {
  assert.equal(match({ routes: [] }, { route: '申请考核' }), true);
  assert.equal(match({ routes: ['硕博连读'] }, { route: '申请考核' }), false);
});

test('缺少开始时间但未到截止的批次仍然显示', () => {
  assert.equal(match({ start: undefined }), true);
  assert.equal(match({ start: undefined }, { status: 'open' }), true);
});

test('其余筛选条件', () => {
  assert.equal(match({}, {}, at('2026-12-30T17:00:00')), false);
  assert.equal(match({}, { within: '0' }), true);
  assert.equal(match({ end: '2027-01-03' }, { within: '3' }), false);
  assert.equal(match({}, { rank: '50' }), true);
  assert.equal(match({}, { rank: '10' }), false);
  assert.equal(match({}, { followed: '1' }), false);
  assert.equal(match({ audience: 'international' }), false);
  assert.equal(match({ departments: ['计算机学院'] }, { q: '示例 计算机' }), true);
  assert.equal(match({ departments: ['计算机学院'] }, { q: '示例 化学' }), false);
  assert.equal(offersSubject(['0812'], 'g:08'), true);
  assert.equal(offersSubject(['0812'], '0835,0812'), true);
  assert.equal(offersSubject(['0812'], '0835'), false);
});

test('排序：未截止由近到远，已截止排在最后', () => {
  const now = at('2026-12-30T12:00:00');
  const ends = ['2026-12-20', '2027-01-05', '2026-12-29', '2026-12-31'];
  const sorted = ends.map((end) => item({ id: end, end })).sort((a, b) => compareDeadlines(a, b, now));
  assert.deepEqual(sorted.map(({ end }) => end), ['2026-12-31', '2027-01-05', '2026-12-29', '2026-12-20']);
});

test('考核按开始日期倒计时，报名按截止日期倒计时', () => {
  const now = at('2026-12-30T12:00:00');
  const window = { start: '2027-01-07', end: '2027-01-09' };
  assert.equal(dueOf({ kind: 'review', ...window }, now), '2027-01-07');
  assert.equal(dueOf({ kind: 'registration', ...window }, now), '2027-01-09');
  assert.equal(dueOf({ kind: 'review', ...window }, at('2027-01-08T12:00:00')), '2027-01-09');
  assert.equal(calendarTarget(item({kind:'review', ...window}),now).date,'2027-01-07');
});

test('同一个午夜，考核开始和报名截止分属两个日期', () => {
  const now = at('2026-12-31T23:59:59');
  const start = '2027-01-01T00:00:00+08:00';
  const exam = item({ kind: 'review', label: '综合面试', start, end: '2027-01-03' });
  const registration = item({ end: start });
  assert.equal(daysToDue(exam, now), 1);
  assert.equal(daysToDue(registration, now), 0);
  assert.equal(bucketOfItem(exam, now), '3 天内');
  assert.equal(bucketOfItem(registration, now), '今天');
  assert.ok(compareDeadlines(registration, exam, now) < 0);
  assert.equal(inTimeWindow(exam, now, '0', false), false);
  assert.equal(inTimeWindow(registration, now, '0', false), true);
  assert.equal(isStartDue(exam, now), true);
  assert.equal(isStartDue(exam, Date.parse(start)), false);
  assert.equal(daysToDue(exam, Date.parse(start)), 2);
  assert.equal(calendarTarget(exam, now).date, '2027-01-01');
  assert.equal(calendarTarget(exam, Date.parse(start)).date, '2027-01-03');
  assert.equal(calendarTarget(registration, now).date, '2026-12-31');
});

test('只公布开始时间的考核不推算结束时间，日期提醒保留至当天结束', () => {
  const now = at('2027-01-01T12:00:00');
  for (const start of ['2027-01-01', '2027-01-01T00:00:00+08:00']) {
    const exam = item({ kind: 'review', label: '综合面试', start, end: start, startOnly: true });
    assert.equal(isStartDue(exam, now), true);
    assert.equal(daysToDue(exam, now), 0);
    assert.match(formatRange(exam)!, /^2027-01-01( 00:00)? 开始$/);
    assert.equal(inTimeWindow(exam, now, '0', true), start.includes('T'));
    assert.equal(calendarTarget(exam, now).date, '2027-01-01');
  }
});

test('收起筛选时计数包含每个多选值和非默认下拉项，忽略搜索框与快捷开关', () => {
  const initial = { ...DEFAULT_FILTERS, q: '大学', subjects: '0812', followed: '1', within: '3' };
  assert.equal(countSelectedFilters(initial, DEADLINE_FILTER_DEFAULTS), 0);
  const selected = {
    ...initial, tag: '985,211', region: '北京市,江苏省', type: '理工类',
    extraTag: '两电一邮,国防七子', rank: '100', status: 'open', audience: 'all',
  };
  assert.equal(countSelectedFilters(selected, DEADLINE_FILTER_DEFAULTS), 10);
  assert.equal(countSelectedFilters(selected, MAJOR_FILTER_DEFAULTS), 8);
  assert.equal(countSelectedFilters({ ...selected, ...MAJOR_FILTER_DEFAULTS }, MAJOR_FILTER_DEFAULTS), 0);
});

test('院校筛选兼容单选和原有地区多选链接', () => {
  const pass = (over = {}) => matchesSchool(school, { ...DEFAULT_FILTERS, ...over }, schoolTagFilters(moreTags, 'all'));
  assert.equal(pass({ region: '江苏省,北京市' }), true);
  assert.equal(pass({ region: '江苏省,上海市' }), false);
  assert.equal(pass({ tag: '211' }), true);
  assert.equal(pass({ tag: '985' }), false);
  assert.equal(pass({ type: '理工类', tag: '双一流', region: '北京市' }), true);
  assert.equal(pass({ type: '综合类' }), false);
  assert.equal(match({}, { tag: '985' }), false);
});

test('地区、层次、类型各自匹配任一选项，三栏需同时满足', () => {
  const filters = { region: '江苏省,北京市', tag: '985,211', type: '综合类,理工类' };
  assert.equal(match({}, filters), true);
  assert.equal(match({}, { ...filters, tag: '211,双一流' }), true);
  assert.equal(match({}, { ...filters, tag: '985,C9' }), false);
  assert.equal(match({}, { ...filters, type: '综合类,医药类' }), false);
  assert.equal(match({}, { ...filters, region: '江苏省,上海市' }), false);
  assert.equal(match({}, { ...filters, rank: '10' }), false);
});

test('截止批次与专业搜索对院校层次和附加标签使用相同的筛选规则', () => {
  const tagged = { ...school, tags: [...school.tags, '两电一邮', '国防七子'] };
  for (const [tag, extraTag, expected] of [
    ['211', 'E9,两电一邮,国防七子', true],
    ['985', '两电一邮,国防七子', false],
    ['211', '两电一邮,机械五虎', false],
    ['211', '八大美院,军地四医', false],
  ] as const) {
    const params = { ...DEFAULT_FILTERS, tag, extraTag };
    const tags = schoolTagFilters(moreTags, extraTag);
    assert.equal(matchesSchool(tagged, params, tags), expected);
    assert.equal(matchesDeadline(item(), tagged, params, at('2026-12-30T12:00:00'), () => false, tags), expected);
  }
  assert.equal(match({}, { extraTag: '两电一邮' }), false);
});

test('院校库附加标签同栏取并集，跨栏取交集，按生效栏数计数', () => {
  const filters = schoolTagFilters(moreTags, 'E9,两电一邮,国防七子,机械五虎');
  assert.equal(filters.activeCount, 2);
  assert.equal(filters.matches(['E9', '国防七子']), true);
  assert.equal(filters.matches(['机械五虎', '两电一邮']), true);
  assert.equal(filters.matches(['E9', '两电一邮']), false);
  assert.equal(filters.matches(['国防七子']), false);
  assert.deepEqual(filters.rows[2].selected, []);
});

test('申博层次不含本科项目，旧链接只保留仍可选择的层次和特色', () => {
  assert.deepEqual(SCHOOL_LEVELS, ['985', '211', '双一流', 'C9']);
  const restore = (tag: string, extraTag = 'all') => normalizeSchoolTags({ tag, extraTag }, moreTags);
  assert.deepEqual(restore('强基,101计划'), { tag: 'all', extraTag: 'all' });
  assert.deepEqual(restore('985,101计划,C9', 'E9,强基'), { tag: '985,C9', extraTag: 'E9' });
  assert.deepEqual(restore('国防七子'), { tag: 'all', extraTag: '国防七子' });
  assert.deepEqual(restore('211,强基,国防七子', 'E9'), { tag: '211', extraTag: 'E9,国防七子' });
});

test('从单选链接追加多选，清空一栏保留其他栏，全部清空恢复不限', () => {
  const initial = schoolTagFilters(moreTags, '两电一邮');
  const combined = initial.withSelection('艺术医药', '八大美院,军地四医');
  assert.equal(combined, '两电一邮,八大美院,军地四医');
  const remaining = schoolTagFilters(moreTags, combined).withSelection('高校联盟', 'all');
  const filters = schoolTagFilters(moreTags, remaining);
  assert.equal(filters.activeCount, 1);
  assert.equal(filters.matches(['八大美院']), true);
  assert.equal(filters.matches(['军地四医']), true);
  assert.equal(filters.matches(['两电一邮']), false);
  assert.equal(filters.withSelection('艺术医药', 'all'), 'all');
  assert.equal(schoolTagFilters(moreTags, 'all').matches([]), true);
});

test('地区按院校数降序去重，同数按中文名称排序', () => {
  const schools = ['西藏自治区', '北京市', '江苏省', '江苏省'].map((region) => ({ region }));
  assert.deepEqual(regionsBySchoolCount(schools), ['江苏省', '北京市', '西藏自治区']);
});

test('地区简称与院校说明', () => {
  assert.deepEqual(['北京市', '江苏省', '广西壮族自治区', '内蒙古自治区', '新疆维吾尔自治区'].map(shortRegion), ['北京', '江苏', '广西', '内蒙古', '新疆']);
  assert.equal(schoolSummary(school), '北京市 · 211 · 软科 30');
  assert.equal(schoolSummary({ region: '海南省', tags: [], rank: undefined }), '海南省');
});

test('只看在报要求有时间依据，默认列表仍显示开始时间未知的线索', () => {
  const official = { title: '研究生院', url: 'https://example.edu.cn/' };
  const repost = { title: '转载', url: 'https://www.163.com/a' };
  const confirmed = { status: 'confirmed' };
  const ready = { start: '2026-12-30T12:00:00+08:00', sources: [official] };
  assert.ok(match(ready, confirmed));
  assert.ok(!match(ready, confirmed, at('2026-12-30T11:59:59')));
  assert.ok(!match(ready, confirmed, at('2026-12-30T17:00:00')));
  assert.ok(!match({ ...ready, sources: [repost] }, confirmed));
  assert.ok(match({ ...ready, sources: [repost, official] }, confirmed));
  assert.ok(!match({ ...ready, tentative: true }, confirmed));
  assert.ok(!match({ ...ready, kind: 'materials' }, { ...confirmed, kind: 'all' }));
  assert.ok(!match({ sources: [official] }, confirmed));
  assert.ok(match({ sources: [official] }));
});
