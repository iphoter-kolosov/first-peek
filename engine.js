// Pure game rules: no DOM, no clock, no Math.random. The browser plays a run with it and the
// server replays the same clicks with it, so a score on the board is always one the rules produced.

export const WORLD = { w: 1600, h: 900 };
// A click sooner than this after a target appears is a guess, not a reaction
// (sprint starts use the same 100 ms threshold for a false start).
export const GUESS_MS = 100;
export const HIT_RADIUS = 62;
export const SLIDE_MS = 110;

// Each angle is an edge of cover; targets step out from it in direction `dir`.
export const ANGLES = [
  { id: 'left', x: 430, y: 500, dir: 1 },
  { id: 'mid', x: 800, y: 440, dir: -1 },
  { id: 'right', x: 1170, y: 500, dir: -1 },
];

export const ROUNDS = [
  { name: 'Hold one angle', angles: [1], ms: 20000, exposure: 1100, gap: [900, 2300], friendly: 0 },
  { name: 'Hold two angles', angles: [0, 2], ms: 25000, exposure: 950, gap: [700, 2000], friendly: 0.15 },
  { name: 'Under pressure', angles: [0, 1, 2], ms: 30000, exposure: 800, gap: [450, 1500], friendly: 0.25 },
];
export const RUN_MS = ROUNDS.reduce((sum, r) => sum + r.ms, 0);

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function schedule(seed) {
  const rand = rng(seed);
  const peeks = [];
  let start = 0;
  for (const [round, r] of ROUNDS.entries()) {
    let t = start + 700;
    for (;;) {
      t += r.gap[0] + rand() * (r.gap[1] - r.gap[0]);
      if (t + r.exposure > start + r.ms - 100) break;
      const angle = r.angles[Math.floor(rand() * r.angles.length)];
      const friendly = rand() < r.friendly;
      const a = ANGLES[angle];
      peeks.push({
        at: Math.round(t), until: Math.round(t + r.exposure), round, angle, friendly,
        x: a.x + a.dir * 78, y: a.y - 40 + Math.round(rand() * 80),
      });
      t += r.exposure;
    }
    start += r.ms;
  }
  return peeks;
}

export function roundAt(t) {
  let end = 0;
  for (const [i, r] of ROUNDS.entries()) {
    end += r.ms;
    if (t < end) return { index: i, start: end - r.ms, ...r };
  }
  return null;
}

export const hitPoints = (ms, centre) =>
  Math.round(Math.max(200, 1000 - Math.max(0, ms - 180) * 1.1) * (0.75 + 0.25 * centre));

const median = (list) => {
  if (!list.length) return null;
  const s = [...list].sort((a, b) => a - b);
  const m = s.length >> 1;
  return Math.round(s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2);
};

export class Run {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.peeks = schedule(this.seed);
    this.next = 0; // first peek that is not settled yet
    this.score = 0;
    this.times = [];
    this.counts = { hit: 0, missed: 0, early: 0, wide: 0, friendlyHit: 0, held: 0 };
    this.clicks = [];
    this.lastT = 0;
  }

  // Settles every peek whose exposure ended before t. Depends on time only, never on frame rate.
  advance(t) {
    const out = [];
    while (this.next < this.peeks.length && this.peeks[this.next].until <= t) {
      const p = this.peeks[this.next++];
      if (p.friendly) { this.counts.held++; this.score += 150; out.push({ type: 'held', p, points: 150 }); }
      else { this.counts.missed++; out.push({ type: 'missed', p, points: 0 }); }
    }
    return out;
  }

  visible(t) {
    const p = this.peeks[this.next];
    return p && t >= p.at && t < p.until ? p : null;
  }

  click(t, x, y) {
    if (t < this.lastT || t >= RUN_MS) return null;
    this.lastT = t;
    this.advance(t);
    this.clicks.push([t, x, y]);
    const p = this.visible(t);
    if (!p) return this.#penalty('early', -100, x, y);
    const d = Math.hypot(x - p.x, y - p.y);
    if (d > HIT_RADIUS) return this.#penalty('wide', -50, x, y);
    const ms = Math.round(t - p.at);
    this.next++;
    if (p.friendly) return { ...this.#penalty('friendlyHit', -400, x, y), p };
    if (ms < GUESS_MS) return { ...this.#penalty('early', -100, x, y), p };
    const points = hitPoints(ms, 1 - d / HIT_RADIUS);
    this.score += points;
    this.counts.hit++;
    this.times.push(ms);
    return { type: 'hit', p, ms, points, x, y };
  }

  #penalty(type, points, x, y) {
    this.counts[type]++;
    this.score = Math.max(0, this.score + points);
    return { type, points, x, y };
  }

  finish() {
    this.advance(RUN_MS);
    const hostile = this.peeks.filter((p) => !p.friendly).length;
    const shots = this.counts.hit + this.counts.early + this.counts.wide + this.counts.friendlyHit;
    return {
      score: this.score, hostile, ...this.counts,
      medianMs: median(this.times),
      bestMs: this.times.length ? Math.min(...this.times) : null,
      accuracy: shots ? Math.round((100 * this.counts.hit) / shots) : 0,
    };
  }
}

export function replay(seed, clicks) {
  const run = new Run(seed);
  for (const [t, x, y] of clicks) run.click(t, x, y);
  return run.finish();
}
