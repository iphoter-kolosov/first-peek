import test from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../server/server.mjs';
import { Store } from '../server/store.mjs';
import { replay, schedule } from '../public/engine.js';

async function booth(t) {
  const dataDir = mkdtempSync(join(tmpdir(), 'first-peek-'));
  const { server, store } = createApp({ dataDir, config: { title: 'T' } });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => { server.closeAllConnections(); server.close(); rmSync(dataDir, { recursive: true }); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (path, body, type = 'application/json') => fetch(base + path, { method: 'POST', headers: { 'content-type': type }, body: typeof body === 'string' ? body : JSON.stringify(body) });
  return { base, post, store, dataDir };
}
const run = (n, seed = 5, ms = 250) => ({ id: `run-0000-${n}`, name: 'Quiet Otter 42', seed, clicks: schedule(seed).filter((p) => !p.friendly).map((p) => [p.at + ms, p.x, p.y]) });

test('the server computes the score itself and ignores a claimed one', async (t) => {
  const { post } = await booth(t);
  const r = run(1);
  const got = await (await post('/api/runs', { ...r, score: 999999 })).json();
  assert.equal(got.score, replay(r.seed, r.clicks).score);
  assert.equal(got.rank, 1);
});

test('a retried run is stored once and keeps its result', async (t) => {
  const { post, store } = await booth(t);
  const a = await (await post('/api/runs', run(1))).json();
  const b = await (await post('/api/runs', run(1))).json();
  assert.deepEqual(a, b);
  assert.equal(store.rows.length, 1);
});

test('bad input is refused and not stored', async (t) => {
  const { post, store } = await booth(t);
  assert.equal((await post('/api/runs', '{oops')).status, 400);
  assert.equal((await post('/api/runs', { ...run(1), name: '<script>' })).status, 400);
  assert.equal((await post('/api/runs', { ...run(1), clicks: [['a', 1, 2]] })).status, 400);
  assert.equal((await post('/api/runs', JSON.stringify(run(1)), 'text/plain')).status, 415);
  assert.equal((await post('/api/runs', ' '.repeat(70000))).status, 413);
  assert.equal(store.rows.length, 0);
});

test('files outside public are not served', async (t) => {
  const { base } = await booth(t);
  assert.equal((await fetch(`${base}/..%2fpackage.json`)).status, 404);
  assert.equal((await fetch(`${base}/%ff`)).status, 400);
});

test('results survive a restart, and a line cut by a power loss is skipped', async (t) => {
  const { post, dataDir } = await booth(t);
  await post('/api/runs', run(1));
  await post('/api/runs', run(2, 5, 400));
  appendFileSync(join(dataDir, 'runs.jsonl'), '{"kind":"run","id":"cut');
  const again = new Store(dataDir);
  assert.equal(again.rows.length, 2);
  assert.equal(again.skipped, 1);
  again.add({ ...again.rows[0], id: 'after-the-cut' });
  assert.equal(new Store(dataDir).rows.length, 3);
});

test('JSON garbage cannot break the board or reserve the next run id', async (t) => {
  const { post, store, dataDir } = await booth(t);
  await post('/api/runs', run(1));
  const first = store.rows[0];
  const next = { ...first, id: run(2).id };
  appendFileSync(store.file, 'null\n42\n[]\n{}\n' + JSON.stringify({ ...next, score: undefined }));
  const again = new Store(dataDir);
  assert.deepEqual(again.top(first.day), [first]);
  assert.equal(again.skipped, 5);
  assert.equal(again.add(next), true);
  assert.deepEqual(new Store(dataDir).rows, [first, next]);
});

test('the board stream receives a new run', async (t) => {
  const { base, post } = await booth(t);
  const reader = (await fetch(`${base}/api/stream`)).body.getReader();
  await reader.read();
  await post('/api/runs', run(1));
  assert.match(new TextDecoder().decode((await reader.read()).value), /"latest".*Quiet Otter 42/);
  await reader.cancel();
});

test('the report counts finished and abandoned runs', async (t) => {
  const { base, post } = await booth(t);
  await post('/api/runs', run(1));
  await post('/api/abandoned', { id: 'abandoned-1' });
  const [day] = await (await fetch(`${base}/api/report`)).json();
  assert.deepEqual([day.finished, day.abandoned, day.typicalReactionMs], [1, 1, 250]);
});
