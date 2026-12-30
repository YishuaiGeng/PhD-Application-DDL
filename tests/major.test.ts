import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AdmissionWindow } from '../src/data/admissions.ts';
import {
  degreeOfMajor, degreeOfWindow, degreeOfSubjects, matchDepartment, matchesMajor, matchesSubject, rankWindows, relatedSubjects, resemblesCollege, searchSchool, stateOfSchool,
  stateOfWindows, windowsFor, type SearchSchool,
} from '../src/lib/major.ts';

const now = Date.parse('2026-12-30T12:00:00+08:00');
const source = { title: '通知', url: 'https://example.edu.cn/' };
const window = (label: string, over: Partial<AdmissionWindow> = {}): AdmissionWindow => ({ label, source, ...over });
const first = window('第一批学术学位博士网报', { start: '2026-12-01', end: '2026-12-25' });
const second = window('工程类专业学位博士第二批报名');

test('同名不同码的专业能一起搜到，四位代码覆盖自设专业', () => {
  assert.equal(matchesMajor('人工智能', ['0812Z3', '人工智能']), true);
  assert.equal(matchesMajor('人工智能', ['085410', '人工智能']), true);
  assert.equal(matchesMajor('0812', ['0812J1', '智慧治理']), true);
  assert.equal(matchesMajor('0812', ['085410', '人工智能']), false);
  assert.equal(matchesMajor('通信工程', ['085402', '通信工程（含宽带网络、移动通信等）']), true);
  assert.equal(matchesMajor('计算机', ['081200', '计算机科学与技术']), false);
});

test('学位类型：代码判断专业，名称判断批次，人工标注优先', () => {
  assert.equal(degreeOfMajor('085400'), 'professional');
  assert.equal(degreeOfMajor('105100'), 'professional');
  assert.equal(degreeOfMajor('0812J1'), 'academic');
  assert.equal(degreeOfWindow(first), 'academic');
  assert.equal(degreeOfWindow(second), 'professional');
  assert.equal(degreeOfWindow(window('网上报名')), 'unknown');
  assert.equal(degreeOfWindow(window('网上报名', { degree: 'academic' })), 'academic');
});

test('专业学位不会套用学术学位批次的截止时间', () => {
  const academic = windowsFor([first, second], [], 'academic');
  const professional = windowsFor([first, second], [], 'professional');
  assert.deepEqual(academic.map(({ window: { label } }) => label), [first.label]);
  assert.equal(stateOfWindows(academic, now), 'closed');
  assert.deepEqual(professional.map(({ window: { label } }) => label), [second.label]);
  assert.equal(stateOfWindows(professional, now), 'undated');
});

test('学院没有批次时用校级批次，复制到院系的校级批次也标为学校统一时间', () => {
  assert.equal(windowsFor([], [first], 'academic')[0].scope, 'school');
  assert.equal(windowsFor([{ ...first }], [first], 'academic')[0].scope, 'school');
  assert.equal(windowsFor([first], [window('网上报名', { end: '2027-01-05' })], 'academic')[0].scope, 'college');
});

test('国际生批次和材料、考核时间不算报名时间', () => {
  const windows = [window('来华留学博士网上申请', { end: '2027-03-01' }), window('材料寄送', { kind: 'materials', end: '2027-01-05' })];
  assert.deepEqual(windowsFor(windows, [], 'academic'), []);
  assert.equal(stateOfWindows([], now), 'none');
});

test('第一批截止、第二批未定时不显示为已截止，专项不影响主状态', () => {
  const applied = windowsFor([first, window('第二批学术学位博士网报')], [], 'academic');
  assert.equal(stateOfWindows(applied, now), 'undated');
  const special = window('鹏城国家实验室联合培养专项报名', { start: '2026-12-01', end: '2027-01-10' });
  const mixed = windowsFor([special, first], [], 'academic');
  assert.equal(stateOfWindows(mixed, now), 'closed');
  assert.equal(rankWindows(mixed, now)[0].window.label, first.label);
});

test('学院匹配：名称优先，只有代码一致时不匹配，同名不唯一时不猜', () => {
  const department = (name: string, code?: string) => ({ name, code, windows: [] });
  assert.equal(matchDepartment({ code: '015', name: '网络与信息安全学院' }, [department('马克思主义学院', '015')]), undefined);
  assert.equal(matchDepartment({ name: '信息学院（专业学位）' }, [department('信息学院', '160')])?.code, '160');
  assert.equal(matchDepartment({ name: '医学院' }, [department('医学院', '1'), department('医学院', '2')]), undefined);
  assert.equal(matchDepartment({ code: '2', name: '医学院' }, [department('医学院', '1'), department('医学院', '2')])?.code, '2');
});

const computing = { id: '0812', name: '计算机科学与技术' };
const ai = { id: '08x001', name: '人工智能' };
const school = (over: Partial<SearchSchool> = {}): SearchSchool => ({
  slug: 'cn-1', name: '示例大学', region: '北京市', disciplines: ['0812', '0854'], tags: [], type: '',
  windows: [first, second], shared: [0, 1], colleges: [], ...over,
});

test('学科匹配：代码前缀或同名专业', () => {
  assert.equal(matchesSubject(computing, ['0812J1', '智慧治理']), true);
  assert.equal(matchesSubject(ai, ['085410', '人工智能']), true);
  assert.equal(matchesSubject({ id: 'g:08', name: '工学（全部）' }, ['0812J1', '智慧治理']), true);
  assert.equal(matchesSubject(computing, ['085400', '电子信息']), false);
  assert.equal(degreeOfSubjects([computing]), 'academic');
  assert.equal(degreeOfSubjects([computing, { id: '0854', name: '电子信息' }]), undefined);
  assert.equal(degreeOfSubjects([ai]), undefined);
});

test('按名称推测学院', () => {
  assert.equal(resemblesCollege(computing, '计算机学院'), true);
  assert.equal(resemblesCollege(computing, '材料科学与工程学院'), false);
  assert.equal(resemblesCollege({ id: '0301', name: '法学' }, '法学院'), true);
  assert.equal(resemblesCollege({ id: '0701', name: '数学' }, '数学科学学院'), true);
  assert.equal(resemblesCollege({ id: '0501', name: '中国语言文学' }, '文学院'), true);
});

test('有目录时只列目录写明的学院，同一学院的两种学位分开', () => {
  const result = searchSchool(school({ colleges: [
    { name: '计算机学院', majors: [['081200', '计算机科学与技术'], ['085400', '电子信息']], windows: [] },
    { name: '计算机基础教学部', windows: [] },
  ] }), [computing, { id: '0854', name: '电子信息' }])!;
  assert.equal(result.basis, 'catalog');
  assert.deepEqual(result.colleges.map(({ degree, windows }) => [degree, stateOfWindows(windows, now)]), [['academic', 'closed'], ['professional', 'undated']]);
  assert.equal(stateOfSchool(result, now), 'undated');
});

test('没有目录时标明依据，不开设该学科的学校不出现', () => {
  assert.equal(searchSchool(school({ colleges: [{ name: '计算机学院', windows: [] }] }), [computing])?.basis, 'name');
  assert.equal(searchSchool(school(), [computing])?.basis, 'school');
  assert.equal(searchSchool(school(), [{ id: '0301', name: '法学' }]), undefined);
});

test('目录有专业但不含所选学科的学院，不会再按名称推测', () => {
  const result = searchSchool(school({ colleges: [{ name: '计算机学院', majors: [['083500', '软件工程']], windows: [] }] }), [computing])!;
  assert.equal(result.basis, 'school');
});

test('相近学科不重复列出已选的学科', () => {
  assert.deepEqual(relatedSubjects(['08x001', '0812']), ['0835', '1405', '0854', '0839']);
  assert.deepEqual(relatedSubjects(['0601']), []);
});
