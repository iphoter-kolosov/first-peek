import test from 'node:test';
import assert from 'node:assert/strict';
import { Run, replay, schedule, ROUNDS, RUN_MS, HIT_RADIUS, GUESS_MS } from '../public/engine.js';

const perfect = (seed, ms = 250) => schedule(seed).filter((p) => !p.friendly).map((p) => [p.at + ms, p.x, p.y]);

test('a run lasts 75 seconds', () => assert.equal(RUN_MS, 75000));

test('schedule is repeatable, ordered, never overlaps and stays inside its round', () => {
  for (let seed = 0; seed < 500; seed++) {
    const s = schedule(seed);
    assert.deepEqual(s, schedule(seed));
    assert.ok(s.length >= 20, `seed ${seed}: ${s.length} peeks`);
    s.forEach((p, i) => {
      if (i) assert.ok(p.at > s[i - 1].until);
      const start = ROUNDS.slice(0, p.round).reduce((a, r) => a + r.ms, 0);
      assert.ok(p.at > start && p.until < start + ROUNDS[p.round].ms);
      assert.ok(ROUNDS[p.round].angles.includes(p.angle));
    });
  }
});

test('hitting every hostile gives exact reaction time and no misses', () => {
  const r = replay(7, perfect(7, 250));
  assert.equal(r.hit, r.hostile);
  assert.equal(r.missed + r.early + r.wide + r.friendlyHit, 0);
  assert.equal(r.medianMs, 250);
  assert.equal(r.accuracy, 100);
});

test('faster is worth more', () => assert.ok(replay(7, perfect(7, 200)).score > replay(7, perfect(7, 400)).score));

test('doing nothing scores no hits', () => {
  const r = replay(3, []);
  assert.equal(r.hit, 0);
  assert.equal(r.missed, r.hostile);
  assert.equal(r.medianMs, null);
});

test('a click before 100 ms is a guess, at 100 ms it is a reaction', () => {
  const p = schedule(1)[0];
  assert.equal(new Run(1).click(p.at + GUESS_MS - 1, p.x, p.y).type, 'early');
  assert.equal(new Run(1).click(p.at + GUESS_MS, p.x, p.y).type, 'hit');
});

test('hit radius edge', () => {
  const p = schedule(1)[0];
  assert.equal(new Run(1).click(p.at + 200, p.x + HIT_RADIUS, p.y).type, 'hit');
  assert.equal(new Run(1).click(p.at + 200, p.x + HIT_RADIUS + 1, p.y).type, 'wide');
});

test('shooting a friendly costs points and is not a hit', () => {
  const seed = [...Array(50).keys()].find((s) => schedule(s).some((p) => p.friendly));
  const f = schedule(seed).find((p) => p.friendly);
  const run = new Run(seed);
  assert.equal(run.click(f.at + 200, f.x, f.y).type, 'friendlyHit');
  assert.equal(run.finish().hit, 0);
});

test('spam-clicking an angle loses to holding it', () => {
  for (let seed = 0; seed < 50; seed++) {
    const spam = [];
    for (let t = 0; t < RUN_MS; t += 90) { const p = schedule(seed).find((q) => q.until > t); if (p) spam.push([t, p.x, p.y]); }
    assert.ok(replay(seed, spam).score < replay(seed, perfect(seed, 450)).score);
  }
});

test('the result does not depend on frame rate', () => {
  const clicks = perfect(9, 300);
  const run = new Run(9);
  let i = 0;
  for (let t = 0; t < RUN_MS; t += 7) { while (i < clicks.length && clicks[i][0] <= t) run.click(...clicks[i++]); run.advance(t); }
  assert.deepEqual(run.finish(), replay(9, clicks));
});

test('clicks that go back in time or past the end are ignored', () => {
  const run = new Run(1);
  run.click(5000, 0, 0);
  assert.equal(run.click(4000, 0, 0), null);
  assert.equal(run.click(RUN_MS, 0, 0), null);
});
