'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { createStore } = require('./store');

const PORT = Number(process.env.PORT) || 3000;
const INDEX_HTML = path.join(__dirname, '..', 'public', 'index.html');
const MAX_BODY = 1024 * 1024;

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('リクエストが大きすぎます'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      if (raw === '') return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(Object.assign(new Error('JSON の形式が正しくありません'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function createServer(store = createStore(process.env.TODO_FILE || undefined)) {
  return http.createServer(async (req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');

    try {
      if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        fs.createReadStream(INDEX_HTML).pipe(res);
        return;
      }

      if (pathname === '/api/todos/done') {
        if (req.method === 'DELETE') return sendJson(res, 200, { removed: store.clearDone() });
        return sendJson(res, 405, { error: 'このメソッドは使えません' });
      }

      if (pathname === '/api/todos') {
        if (req.method === 'GET') return sendJson(res, 200, store.list());
        if (req.method === 'POST') {
          const body = await readJsonBody(req);
          return sendJson(res, 201, store.add(body.text));
        }
        return sendJson(res, 405, { error: 'このメソッドは使えません' });
      }

      const doneMatch = pathname.match(/^\/api\/todos\/(\d+)\/done$/);
      if (doneMatch) {
        if (req.method === 'POST') return sendJson(res, 200, store.complete(doneMatch[1]));
        return sendJson(res, 405, { error: 'このメソッドは使えません' });
      }

      sendJson(res, 404, { error: '見つかりません' });
    } catch (err) {
      // store が投げる入力エラーは 400、見つからない場合は 404 として返す
      let status = err.status || 400;
      if (/見つかりません/.test(err.message)) status = 404;
      if (err instanceof SyntaxError || err.code) status = 500;
      sendJson(res, status, { error: err.message });
    }
  });
}

if (require.main === module) {
  createServer().listen(PORT, () => {
    console.log(`TODO アプリを起動しました: http://localhost:${PORT}`);
  });
}

module.exports = { createServer };
