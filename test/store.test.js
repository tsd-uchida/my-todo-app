'use strict';

const { test, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createStore } = require('../src/store');

let dir;
let file;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'todo-test-'));
  file = path.join(dir, 'todos.json');
});

afterEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

test('ファイルがないときは空の一覧を返す', () => {
  assert.deepEqual(createStore(file).list(), []);
});

test('空のファイルでも空の一覧を返す', () => {
  fs.writeFileSync(file, '');
  assert.deepEqual(createStore(file).list(), []);
});

test('add でタスクが追加され、ファイルに保存される', () => {
  const store = createStore(file);
  const todo = store.add('牛乳を買う');

  assert.equal(todo.id, 1);
  assert.equal(todo.text, '牛乳を買う');
  assert.equal(todo.done, false);
  assert.ok(!Number.isNaN(Date.parse(todo.createdAt)));

  const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.deepEqual(saved, [todo]);
});

test('add は前後の空白を取り除く', () => {
  assert.equal(createStore(file).add('  掃除  ').text, '掃除');
});

test('add は番号を1から順に振る', () => {
  const store = createStore(file);
  store.add('a');
  store.add('b');
  store.add('c');
  assert.deepEqual(store.list().map((t) => t.id), [1, 2, 3]);
});

test('add は空の内容を受け付けない', () => {
  const store = createStore(file);
  assert.throws(() => store.add(''), /内容を入力/);
  assert.throws(() => store.add('   '), /内容を入力/);
  assert.throws(() => store.add(undefined), /内容を入力/);
  assert.deepEqual(store.list(), []);
});

test('complete で指定した番号のタスクだけが完了になる', () => {
  const store = createStore(file);
  store.add('a');
  store.add('b');

  const done = store.complete(2);
  assert.equal(done.id, 2);
  assert.equal(done.done, true);
  assert.deepEqual(store.list().map((t) => t.done), [false, true]);
});

test('complete は文字列の番号も受け付ける(CLI 引数を想定)', () => {
  const store = createStore(file);
  store.add('a');
  assert.equal(store.complete('1').done, true);
});

test('complete は存在しない番号や不正な番号でエラーになる', () => {
  const store = createStore(file);
  store.add('a');
  assert.throws(() => store.complete(99), /見つかりません/);
  assert.throws(() => store.complete('abc'), /正しくありません/);
  assert.throws(() => store.complete(0), /正しくありません/);
  assert.throws(() => store.complete(1.5), /正しくありません/);
});

test('別々のストアでも同じファイルを共有する(CLI と Web の両方から見える)', () => {
  const cli = createStore(file);
  const web = createStore(file);

  cli.add('CLI から追加');
  web.add('Web から追加');

  assert.deepEqual(cli.list().map((t) => t.text), ['CLI から追加', 'Web から追加']);
  assert.deepEqual(web.list().map((t) => t.text), ['CLI から追加', 'Web から追加']);

  web.complete(1);
  assert.equal(cli.list()[0].done, true);
});

test('完了済みタスクを消した後でも番号が重複しない', () => {
  fs.writeFileSync(file, JSON.stringify([{ id: 5, text: 'x', done: true, createdAt: '' }]));
  assert.equal(createStore(file).add('y').id, 6);
});

test('clearDone は完了済みだけを消し、件数を返す', () => {
  const store = createStore(file);
  store.add('a');
  store.add('b');
  store.add('c');
  store.complete(1);
  store.complete(3);

  assert.equal(store.clearDone(), 2);
  const rest = store.list();
  assert.deepEqual(rest.map((t) => t.id), [2]);
  assert.equal(rest[0].done, false);
});

test('clearDone は完了済みがなければ 0 を返し、何も変えない', () => {
  const store = createStore(file);
  store.add('a');
  assert.equal(store.clearDone(), 0);
  assert.deepEqual(store.list().map((t) => t.text), ['a']);
});

test('clearDone はファイルがない・空でも 0 を返す', () => {
  assert.equal(createStore(file).clearDone(), 0);
  fs.writeFileSync(file, '');
  assert.equal(createStore(file).clearDone(), 0);
});

test('clearDone の結果は別のストアからも見える', () => {
  const cli = createStore(file);
  const web = createStore(file);
  cli.add('a');
  cli.add('b');
  web.complete(1);
  assert.equal(cli.clearDone(), 1);
  assert.deepEqual(web.list().map((t) => t.text), ['b']);
});

test('配列でない JSON はエラーになる', () => {
  fs.writeFileSync(file, '{"a":1}');
  assert.throws(() => createStore(file).list(), /形式が正しくありません/);
});
