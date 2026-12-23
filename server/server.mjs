import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Store, localDay } from './store.mjs';
import { replay, RUN_MS } from '../public/engine.js';
import { isCallsign } from '../public/callsign.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const PUBLIC = join(ROOT, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml' };
const PAGES = { '/': 'index.html', '/board': 'board.html' };
const MAX_BODY = 64 * 1024;

const validClicks = (list) => Array.isArray(list) && list.length <= 1500 && list.every((c) =>
  Array.isArray(c) && c.length === 3 && c.every(Number.isFinite) && c[0] >= 0 && c[0] < RUN_MS);

async function body(req) {
  let size = 0;
  const parts = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) throw Object.assign(new Error('too large'), { status: 413 });
    parts.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(parts).toString()); }
  catch { throw Object.assign(new Error('bad json'), { status: 400 }); }
}

export function createApp({ dataDir, config }) {
  const store = new Store(dataDir);
  const screens = new Set();
  const board = () => ({ day: localDay(Date.now()), top: store.top(localDay(Date.now())).map(({ id, name, score, medianMs, accuracy }) => ({ id, name, score, medianMs, accuracy })) });
  const push = (extra) => {
    const msg = `data: ${JSON.stringify({ ...board(), ...extra })}\n\n`;
    for (const res of screens) res.write(msg);
  };

  const server = createServer(async (req, res) => {
    const json = (status, value) => { res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(value)); };
    try {
      const path = new URL(req.url, 'http://x').pathname;
      if (req.method === 'POST') {
        // JSON only: a web page elsewhere cannot send it here without a preflight, which is never granted.
        if (!/^application\/json/.test(req.headers['content-type'] ?? '')) return json(415, { error: 'json only' });
        const b = await body(req);
        if (typeof b?.id !== 'string' || !/^[\w-]{8,40}$/.test(b.id)) return json(400, { error: 'bad id' });
        const ts = Date.now();
        if (path === '/api/abandoned') {
          store.add({ kind: 'abandoned', id: b.id, ts, day: localDay(ts) });
          return json(200, { ok: true });
        }
        if (path === '/api/runs') {
          if (!isCallsign(b.name) || !Number.isInteger(b.seed) || !validClicks(b.clicks)) return json(400, { error: 'bad run' });
          let row = { kind: 'run', id: b.id, ts, day: localDay(ts), name: b.name, seed: b.seed, ...replay(b.seed, b.clicks) };
          if (store.add(row)) push({ latest: { id: row.id, name: row.name, score: row.score } });
          else row = store.rows.find((r) => r.id === b.id); // retry after a lost reply: same answer, no second row
          return json(200, { ...row, rank: store.rank(row) });
        }
        return json(404, { error: 'not found' });
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return json(405, { error: 'method' });
      if (path === '/health') return json(200, { ok: true, rows: store.rows.length });
      if (path === '/api/config') return json(200, config);
      if (path === '/api/board') return json(200, board());
      if (path === '/api/report') return json(200, store.report());
      if (path === '/api/stream') {
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
        res.write(`data: ${JSON.stringify(board())}\n\n`);
        screens.add(res);
        req.on('close', () => screens.delete(res));
        return;
      }
      const file = normalize(join(PUBLIC, PAGES[path] ?? decodeURIComponent(path)));
      if (!file.startsWith(PUBLIC + sep)) return json(404, { error: 'not found' });
      const data = await readFile(file).catch(() => null);
      if (!data) return json(404, { error: 'not found' });
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-cache' });
      res.end(data);
    } catch (e) {
      if (!res.headersSent) json(e.status ?? (e instanceof URIError ? 400 : 500), { error: e.status ? e.message : 'server error' });
      else res.end();
    }
  });
  // Keeps the second screen's connection alive and moves the board to a new day at midnight.
  const beat = setInterval(() => push({}), 15000);
  beat.unref();
  server.on('close', () => clearInterval(beat));
  return { server, store };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const config = JSON.parse(readFileSync(process.env.BOOTH_CONFIG ?? join(ROOT, 'booth.json'), 'utf8'));
  const { server, store } = createApp({ dataDir: process.env.DATA_DIR ?? join(ROOT, 'data'), config });
  const port = Number(process.env.PORT ?? 4173);
  const host = process.env.HOST ?? '127.0.0.1';
  server.listen(port, host, () => console.log(`First Peek: http://${host}:${port}  board: /board  runs: ${store.rows.length}  damaged lines skipped: ${store.skipped}`));
}
