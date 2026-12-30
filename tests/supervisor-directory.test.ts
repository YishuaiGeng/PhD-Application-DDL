import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  beijingDate, DIRECTORY_DEFAULTS, directoryFilters, localDirectory, PAGE_SIZE, type SupervisorPost,
} from '../src/lib/supervisor-directory.ts';

const today = '2026-12-31';
const post = (id: string, extra: Partial<SupervisorPost> = {}): SupervisorPost => ({
  id, advisor_name: '张老师', affiliation: '示例大学', field: '医学图像', quota: 1, admission_year: 2027,
  description: '熟悉 Python', deadline: today, contact_email: 'demo@example.invalid',
  source_url: 'https://example.invalid/', created_at: today, ...extra,
});
const posts = [
  post('1', { deadline: '2027-01-07', quota: 2 }),
  post('2', { deadline: '2027-01-08', quota: 4, admission_year: 2028 }),
  post('3', { field: '计算机视觉' }),
  post('4', { deadline: '2026-12-30', field: '已过期', quota: 99 }),
];
const query = (over = {}) => localDirectory(posts, { ...DIRECTORY_DEFAULTS, ...over }, today, ['1', '3', '4']);

test('北京时间跨年后隐藏过期投稿，截止当天仍可见', () => {
  assert.equal(beijingDate(Date.parse('2026-12-31T15:59:59Z')), today);
  assert.equal(beijingDate(Date.parse('2026-12-31T16:00:00Z')), '2027-01-01');
  const page = query({ within: '7', sort: 'deadline' });
  assert.deepEqual(page.items.map((p) => p.id), ['3', '1']);
  assert.deepEqual(page.years, [2028, 2027]);
  assert.ok(!page.fields.includes('已过期'));
  assert.equal(page.quota, 3);
});

test('关键词跨字段组合，方向、年度、收藏与排序同时生效', () => {
  const page = query({ q: ' 张  大学 PYTHON ', field: '医学图像', saved: '1', year: '2027' });
  assert.deepEqual(page.items.map((p) => p.id), ['1']);
  assert.equal(query({ q: '张 北京' }).total, 0);
  assert.deepEqual(query({ sort: 'quota' }).items.map((p) => p.id), ['2', '1', '3']);
  assert.equal(query({ saved: '1' }).total, 2);
});

test('多页只取当页数据，越界回到末页，统计覆盖全部匹配项', () => {
  const many = Array.from({ length: PAGE_SIZE * 2 + 1 }, (_, i) => post(String(i)));
  const page = localDirectory(many, { ...DIRECTORY_DEFAULTS, page: '100' }, today, []);
  assert.equal(page.page, 3);
  assert.equal(page.total, many.length);
  assert.equal(page.quota, many.length);
  assert.deepEqual(page.items, many.slice(-1));
  assert.equal(localDirectory(many, { ...DIRECTORY_DEFAULTS, saved: '1' }, today, []).total, 0);
});

test('分享链接忽略无效的页码、筛选与展示方式', () => {
  assert.deepEqual(directoryFilters({
    ...DIRECTORY_DEFAULTS, page: '-1', year: 'xxxx', saved: 'no', view: 'x', sort: 'x', within: '365',
  }), DIRECTORY_DEFAULTS);
});
