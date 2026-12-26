import test from 'node:test';
import assert from 'node:assert/strict';
import { recipes, createPlayer } from '../public/sound.js';

const effects = ['hit', 'friendlyHit', 'early', 'held', 'finish'];

test('each sound cue has a short, playable recipe', () => {
  for (const type of effects) {
    assert.ok(recipes[type]?.length, type);
    for (const [delay, hz, duration] of recipes[type]) {
      assert.ok(delay >= 0 && hz > 0 && duration > 0 && delay + duration <= 0.6, type);
    }
  }
});

test('missing AudioContext leaves all cues safe before and after Start', () => {
  const player = createPlayer(null);
  player.play('hit');
  player.enable();
  for (const type of effects) player.play(type);
});

test('only enable creates a context and blocked audio is harmless', () => {
  let attempts = 0;
  const player = createPlayer(class {
    constructor() {
      attempts++;
      throw new Error('Audio blocked');
    }
  });
  player.play('hit');
  assert.equal(attempts, 0);
  player.enable();
  player.play('finish');
  assert.equal(attempts, 1);
});
