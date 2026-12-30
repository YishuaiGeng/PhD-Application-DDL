import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DeadlineItem } from '../src/lib/deadline.ts';
import { schoolRegistrations, selectRegistration } from '../src/lib/school-registration.ts';

const now = Date.parse('2026-12-31T08:00:00+08:00');
const first = 'https://example.edu.cn/first';
const second = 'https://example.edu.cn/second';
const batch = (patch: Partial<DeadlineItem> = {}): DeadlineItem => ({
  id: '1', label: '网上报名', school: 'cn-1', kind: 'registration', audience: 'domestic',
  end: '2026-12-31', schoolWide: true, routes: [], notes: [], departments: [],
  sources: [{ title: '报名通知', url: first }], ...patch,
});

test('院校列表跨年后自动切换到仍在报名的院系，并同步更新该批次链接', () => {
  const options = schoolRegistrations([
    batch({ end: '2027-01-05T17:00:00+08:00', schoolWide: false, departments: ['理学院'], sources: [{ title: '院系通知', url: second }] }),
    batch({ end: '2026-12-30' }), batch(),
  ], now);
  assert.equal(options.length, 2);
  assert.equal(selectRegistration(options, now)?.sourceUrl, first);
  const next = selectRegistration(options, Date.parse('2027-01-01T00:00:00+08:00'));
  assert.equal(next?.sourceUrl, second);
  assert.equal(next?.label, '理学院 · 网上报名');
});

test('精确时刻结束时按开始日期选下一批，全部截止后只需保留最后一批', () => {
  const items = [
    batch({ label: '第一批', end: '2026-12-31T12:00:00+08:00' }),
    batch({ label: '先开始', start: '2027-01-02', end: '2027-01-10' }),
    batch({ label: '先截止', start: '2027-01-03', end: '2027-01-06' }),
  ];
  const options = schoolRegistrations(items, now);
  assert.equal(selectRegistration(options, now)?.label, '第一批');
  assert.equal(selectRegistration(options, Date.parse('2026-12-31T12:00:00+08:00'))?.label, '先开始');
  assert.equal(selectRegistration(options, Date.parse('2027-01-03T00:00:00+08:00'))?.label, '先截止');
  const after = Date.parse('2027-01-11T00:00:00+08:00');
  assert.equal(selectRegistration(options, after)?.label, '先开始');
  assert.equal(schoolRegistrations(items, after).length, 1);
});

test('院校库排除暂定、国际和非报名事项，有普通批次时不以联培专项代表全校', () => {
  const excluded = [batch({ tentative: true }), batch({ kind: 'review' }), batch({ audience: 'international' })];
  assert.equal(selectRegistration(schoolRegistrations(excluded, now), now), undefined);
  const joint = batch({ label: '联培专项', end: '2027-01-06' });
  assert.equal(schoolRegistrations([joint], now)[0].label, '联培专项');
  assert.equal(schoolRegistrations([joint, batch(), ...excluded], now)[0].label, '网上报名');
});

test('合并多份通知时保留院系范围，避免将某一院系的来源当成共同通知', () => {
  const [option] = schoolRegistrations([batch({
    schoolWide: false, departments: ['理学院', '工学院'],
    sources: [{ title: '理学院通知', url: first }, { title: '工学院通知', url: second }],
  })], now);
  assert.equal(option.label, '理学院等 2 个院系 · 网上报名');
  assert.equal(option.sourceUrl, undefined);
});
