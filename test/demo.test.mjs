import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import '../scripts/demo.mjs';
const read = path => readFileSync(path, 'utf8');
const built = file => read('dist/demo/' + file);

test('demo uses the booth engine and config with relative URLs only', () => {
  assert.equal(built('engine.js'), read('public/engine.js'));
  assert.equal(built('sound.js'), read('public/sound.js'));
  assert.equal(built('booth.json'), read('booth.json'));
  assert.match(built('index.html'), /Demo.*Scores stay in this browser.*href="board.html"/);
  assert.match(built('board.html'), /href="index.html"/);
  for (const file of ['index.html', 'board.html', 'game.js', 'board.js', 'backend.js', 'engine.js', 'callsign.js', 'sound.js', 'style.css']) {
    assert.doesNotMatch(built(file), /EventSource|\/api\/|(?:src=|href=|from |fetch\(|url\()["']?(?:\/|https?:)/);
  }
});

test('demo saves completed runs locally and shows the daily top ten in score order', async t => {
  const values = new Map();
  const events = new EventTarget();
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  for (const [key, value] of Object.entries({ localStorage: storage, addEventListener: events.addEventListener.bind(events) })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => original ? Object.defineProperty(globalThis, key, original) : delete globalThis[key]);
  }
  const { saveRun, abandonRun, watchBoard } = await import('../dist/demo/backend.js');
  let board;
  watchBoard(data => { board = data; });
  abandonRun('unfinished');
  assert.equal(values.size, 0);
  assert.deepEqual(board.top, []);
  for (let i = 1; i <= 11; i++) {
    assert.equal(saveRun({ id: String(i), name: 'Ace' }, { score: i, medianMs: 200 }).rank, 1);
  }
  assert.equal(saveRun({ id: 'tie', name: 'Fox' }, { score: 9, medianMs: 300 }).rank, 3);
  const [key] = values.keys();
  events.dispatchEvent(Object.assign(new Event('storage'), { key }));
  assert.deepEqual(board.top.map(r => r.score), [11, 10, 9, 9, 8, 7, 6, 5, 4, 3]);
  assert.equal(board.latest.name, 'Fox');
  assert.equal(board.top[3].medianMs, 300);
  const saved = JSON.parse(values.get(key));
  storage.setItem(key, JSON.stringify({ ...saved, day: 'yesterday' }));
  watchBoard(data => assert.deepEqual(data.top, []));
});
