'use strict';

// todos.json の読み書きをまとめたモジュール。
// CLI と Web サーバーの両方がこのモジュールだけを通してデータに触れる。
// 毎回ファイルから読み直すので、片方で追加した内容はもう片方にもすぐ反映される。

const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_FILE = path.join(__dirname, '..', 'todos.json');

function createStore(filePath = DEFAULT_FILE) {
  function load() {
    let raw;
    try {
      raw = fs.readFileSync(filePath, 'utf8');
    } catch (err) {
      if (err.code === 'ENOENT') return [];
      throw err;
    }
    if (raw.trim() === '') return [];
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) {
      throw new Error(`${filePath} の形式が正しくありません(配列ではありません)`);
    }
    return data;
  }

  function save(todos) {
    // 一時ファイルに書いてから置き換え、書き込み途中で壊れたファイルが残らないようにする
    const tmp = `${filePath}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(todos, null, 2) + '\n', 'utf8');
    fs.renameSync(tmp, filePath);
  }

  function list() {
    return load();
  }

  function add(text) {
    const title = typeof text === 'string' ? text.trim() : '';
    if (title === '') {
      throw new Error('タスクの内容を入力してください');
    }
    const todos = load();
    const nextId = todos.reduce((max, t) => Math.max(max, t.id), 0) + 1;
    const todo = {
      id: nextId,
      text: title,
      done: false,
      createdAt: new Date().toISOString(),
    };
    todos.push(todo);
    save(todos);
    return todo;
  }

  function complete(id) {
    const num = Number(id);
    if (!Number.isInteger(num) || num < 1) {
      throw new Error(`番号が正しくありません: ${id}`);
    }
    const todos = load();
    const todo = todos.find((t) => t.id === num);
    if (!todo) {
      throw new Error(`番号 ${num} のタスクは見つかりません`);
    }
    todo.done = true;
    save(todos);
    return todo;
  }

  function clearDone() {
    const todos = load();
    const remaining = todos.filter((t) => !t.done);
    const removed = todos.length - remaining.length;
    if (removed > 0) save(remaining);
    return removed;
  }

  return { list, add, complete, clearDone, filePath };
}

module.exports = { createStore, DEFAULT_FILE };
