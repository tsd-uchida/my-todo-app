#!/usr/bin/env node
'use strict';

const { createStore } = require('./store');

const USAGE = `使い方:
  node src/cli.js add <内容>   タスクを追加する
  node src/cli.js list         タスクの一覧を表示する
  node src/cli.js done <番号>  タスクを完了にする`;

function format(todo) {
  return `${String(todo.id).padStart(3)}. [${todo.done ? 'x' : ' '}] ${todo.text}`;
}

function main(argv) {
  const store = createStore(process.env.TODO_FILE || undefined);
  const [command, ...rest] = argv;

  switch (command) {
    case 'add': {
      const todo = store.add(rest.join(' '));
      console.log(`追加しました: ${format(todo)}`);
      break;
    }
    case 'list': {
      const todos = store.list();
      if (todos.length === 0) {
        console.log('タスクはありません');
      } else {
        todos.forEach((t) => console.log(format(t)));
      }
      break;
    }
    case 'done': {
      if (rest.length === 0) throw new Error('番号を指定してください');
      const todo = store.complete(rest[0]);
      console.log(`完了にしました: ${format(todo)}`);
      break;
    }
    default:
      console.log(USAGE);
      if (command !== undefined && command !== 'help') process.exitCode = 1;
  }
}

try {
  main(process.argv.slice(2));
} catch (err) {
  console.error(`エラー: ${err.message}`);
  process.exitCode = 1;
}
