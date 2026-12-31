import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { indexRankings, rankPosition } from '../src/lib/rankings.ts';

const read = (path: string) => JSON.parse(readFileSync(new URL(`../src/data/${path}`, import.meta.url), 'utf8'));
const schools = [...read('university-catalog.json'), ...read('degree-units.json')];
const names = new Map<string, string>(schools.map(({ slug, name }) => [slug, name]));
const soft = read('school-ranking-2026.json');
const extra: { id: string; label: string; source: string; rows: string[][] }[] =
  readdirSync(new URL('../src/data/rankings/', import.meta.url)).filter((name) => name.endsWith('.json'))
    .flatMap((name) => read(`rankings/${name}`));
const boards = [{ id: 'bcur', rows: soft.bcur }, { id: 'arwu', rows: soft.arwu }, ...extra];
const rankings = indexRankings(boards);
const school = (name: string) => rankings.get(schools.find((item) => item.name === name).slug);

test('各版榜单保留年份与公开来源，所有名次对应唯一的站内院校', () => {
  for (const board of extra) {
    assert.match(board.label, /^20\d\d/);
    assert.equal(new URL(board.source).protocol, 'https:');
  }
  for (const { id, rows } of boards) {
    assert.match(id, /^[a-z][a-z0-9-]+$/);
    assert.ok(rows.length > 0);
    let prev = 0;
    for (const [slug, label] of rows) {
      assert.ok(names.has(slug), `${id}: ${slug}`);
      assert.equal(rankings.get(slug)?.[id], label);
      assert.ok(rankPosition(label) >= prev, `${id}: ${slug} ${label} after ${prev}`);
      prev = rankPosition(label);
    }
  }
});

test('保留并列、区间与参考排名，按名次排序，缺失的排在最后', () => {
  assert.equal(rankPosition('=13'), rankPosition('13'));
  assert.equal(rankPosition('1401+'), 1401);
  assert.equal(rankPosition('医2 · 参考 37'), 37);
  assert.equal(rankPosition('42*'), 42);
  assert.equal(rankPosition('801–1000'), 801);
  assert.equal(rankPosition('701-710'), 701);
  assert.equal(rankPosition(undefined), Infinity);
  assert.equal(school('北京大学')?.qs, '13');
  assert.equal(school('清华大学')?.usnews, '6');
  assert.equal(school('北京协和医学院')?.['bcur-medicine'], '1');
  assert.equal(school('国防科技大学')?.arwu, '301–400');
  assert.equal(school('华北电力大学（保定）')?.bcur, undefined);
  assert.equal(school('北京大学医学部')?.qs, undefined);
});

test('同一榜单重复录入院校或无效名次时停止构建', () => {
  const a = { id: 'qs', rows: [['a', '13']] };
  assert.throws(() => indexRankings([a, a]), /榜单重复/);
  assert.throws(() => indexRankings([{ ...a, rows: [...a.rows, ...a.rows] }]), /排名异常/);
  assert.throws(() => indexRankings([{ ...a, rows: [['b', '未上榜']] }]), /排名异常/);
});
