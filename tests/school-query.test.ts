import assert from 'node:assert/strict';
import test from 'node:test';
import { schoolQuery } from '../src/lib/school-query.ts';

test('院校简称按词展开，支持同时输入院系、地区、英文和代码', () => {
  assert.equal(schoolQuery('  哈工大   深圳  AI  '), '哈尔滨工业大学 深圳 ai');
  assert.equal(schoolQuery('北大 0812'), '北京大学 0812');
  assert.equal(schoolQuery('国科大'), '中国科学院大学');
  assert.equal(schoolQuery('中科大'), '中国科学技术大学');
});

test('院校全名和学院名中的子串保持原样', () => {
  assert.equal(schoolQuery('东北大学'), '东北大学');
  assert.equal(schoolQuery('西北工业大学 航天学院'), '西北工业大学 航天学院');
  assert.equal(schoolQuery('  '), '');
});
