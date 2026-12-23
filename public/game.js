import { Run, RUN_MS, WORLD, ANGLES, HIT_RADIUS, SLIDE_MS, roundAt } from './engine.js';
import { callsign } from './callsign.js';

const $ = (id) => document.getElementById(id);
const canvas = $('stage'), ctx = canvas.getContext('2d'), panel = $('panel');
const COLORS = { ink: '#0d1524', wall: '#16223a', slab: '#22324f', edge: '#30456b', floor: '#111b2e', paper: '#f3eee3', hot: '#ff6a3d', calm: '#7fd6b0' };
const DEFAULTS = { title: 'FIRST PEEK', tagline: '', accent: '#19b5fe', benchmark: null, resultSeconds: 12, idleSeconds: 12 };
// ?speed=20 is for the endurance test only: it scales the clock, not the rules.
const SPEED = Number(new URLSearchParams(location.search).get('speed')) || 1;
const QUEUE = 'first-peek-unsent';

let config = DEFAULTS;
let state = 'attract';
let game = null; // everything that belongs to one player lives here and is dropped on reset
let timer = 0;
let view = { k: 1, ox: 0, oy: 0 };
let aim = { x: WORLD.w / 2, y: WORLD.h / 2 };
let lastFrame = 0;

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const uint32 = () => crypto.getRandomValues(new Uint32Array(1))[0];
const random = () => uint32() / 4294967296;
const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map((b) => b.toString(16).padStart(2, '0')).join('');
const runTime = (stamp = performance.now()) => (stamp - game.t0) * SPEED;

function show(name, ...nodes) {
  clearTimeout(timer);
  state = name;
  panel.className = name === 'attract' ? 'title' : name === 'play' ? '' : 'dim';
  panel.replaceChildren(...nodes);
  $('hud').hidden = name !== 'play';
  document.body.classList.toggle('playing', name === 'play');
}
const after = (seconds, fn) => { timer = setTimeout(fn, (seconds * 1000) / SPEED); };

function attract() {
  game = null;
  show('attract', el('h1', { textContent: config.title }), el('p', { textContent: config.tagline }),
    el('button', { textContent: 'Play', onclick: pickName }));
}

function pickName() {
  game = { id: newId(), name: callsign(random), effects: [] };
  const name = el('h2', { textContent: game.name });
  const idle = () => { clearTimeout(timer); after(config.idleSeconds, attract); };
  show('name', el('p', { className: 'dimmed', textContent: 'You go on the board as' }), name,
    el('div', { className: 'row' },
      el('button', { textContent: 'Use this name', onclick: brief }),
      el('button', { className: 'quiet', textContent: 'Another name', onclick: () => { game.name = name.textContent = callsign(random); idle(); } })));
  idle();
}

const figure = (friendly, text) => {
  const f = el('figure');
  f.innerHTML = friendly
    ? '<svg viewBox="-50 -60 100 120"><path d="M-30 55V5L-44-30M30 55V5L44-30M-30 55H30V5H-30Z" fill="#7fd6b0" stroke="#7fd6b0" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"/><circle cy="-28" r="20" fill="#7fd6b0"/></svg>'
    : '<svg viewBox="-50 -60 100 120"><path d="M-36 58V12L0-8L36 12V58Z" fill="#ff6a3d"/><path d="M0-56L24-30L0-4L-24-30Z" fill="#ff6a3d" stroke="#0d1524" stroke-width="4"/></svg>';
  f.append(el('figcaption', { textContent: text }));
  return f;
};

function brief() {
  show('brief', el('h2', { textContent: 'Click the moment they peek' }),
    el('div', { className: 'keys' }, figure(false, 'Orange, pointed: shoot'), figure(true, 'Green, hands up: hold fire')),
    el('p', { textContent: 'Keep your crosshair on the edge of cover. Clicking early costs points.' }),
    el('button', { textContent: 'Start', onclick: countdown }));
  after(config.idleSeconds, attract);
}

function countdown() {
  let n = 3;
  const big = el('div', { className: 'big' });
  show('countdown', big);
  const step = () => { if (!n) return play(); big.textContent = n--; after(0.7, step); };
  step();
}

function play() {
  game.run = new Run(uint32());
  game.t0 = performance.now();
  game.lastClick = 0;
  show('play');
}

function fire(e) {
  const t = Math.round(runTime(e.timeStamp));
  if (t < 0) return;
  move(e);
  game.lastClick = t;
  const r = game.run.click(t, Math.round(aim.x), Math.round(aim.y));
  if (r) effect(r, t);
}

const TEXT = { early: 'Too early', wide: 'Off target', friendlyHit: 'Friendly!', missed: 'Too slow', held: 'Good hold' };
function effect(r, t) {
  const at = r.p ?? r;
  game.effects.push({ t, x: at.x, y: at.y, type: r.type, text: r.type === 'hit' ? `${r.ms} ms` : TEXT[r.type], points: r.points });
}

function abandon() {
  send('/api/abandoned', { id: game.id });
  attract();
}

async function finish() {
  const { id, name, run } = game;
  const local = run.finish();
  const rank = el('p', { className: 'dimmed', textContent: '\u00a0' });
  const b = config.benchmark;
  const gap = b && local.medianMs != null ? local.medianMs - b.medianMs : null;
  show('result', el('p', { className: 'dimmed', textContent: name }), el('div', { className: 'big', textContent: local.score }),
    el('div', { className: 'stats' },
      ...[[local.medianMs == null ? 'none' : `${local.medianMs} ms`, 'typical reaction'], [local.bestMs == null ? 'none' : `${local.bestMs} ms`, 'fastest'], [`${local.accuracy}%`, 'accuracy'], [`${local.hit}/${local.hostile}`, 'peeks won']]
        .map(([v, k]) => el('div', {}, el('b', { textContent: v }), k))),
    el('p', { textContent: advice(local, gap) }), rank,
    el('button', { textContent: 'Next player', onclick: attract }));
  after(config.resultSeconds, attract);
  const saved = await send('/api/runs', { id, name, seed: run.seed, clicks: run.clicks });
  if (saved) rank.textContent = `Place ${saved.rank} today`;
}

function advice(r, gap) {
  if (!r.hit) return 'Rest the crosshair on the edge of cover and click when orange appears.';
  if (r.friendlyHit > 1) return 'Next step: look before you click. Friendly hits cost you the most.';
  if (r.early + r.wide > r.hit) return 'Next step: fewer clicks. Wait for the peek with your crosshair already on the edge.';
  if (gap == null) return 'Next step: keep the crosshair still and let the target come to it.';
  return gap <= 0 ? `${-gap} ms faster than the ${config.benchmark.label.toLowerCase()} (${config.benchmark.medianMs} ms).`
    : `${gap} ms behind the ${config.benchmark.label.toLowerCase()} (${config.benchmark.medianMs} ms). Pre-aim closer to the edge.`;
}

// A result is kept in the browser until the server has confirmed it, so a server restart loses nothing.
const unsent = () => { try { return JSON.parse(localStorage.getItem(QUEUE)) ?? []; } catch { return []; } };
const keep = (list) => localStorage.setItem(QUEUE, JSON.stringify(list.slice(-200)));
async function deliver({ path, body }) {
  const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(4000) });
  if (res.status >= 500) throw new Error('server');
  const value = res.ok ? await res.json() : null; // 4xx will never succeed, so it is not retried
  keep(unsent().filter((i) => i.body.id !== body.id));
  return value;
}
async function send(path, body) {
  keep([...unsent(), { path, body }]);
  try { return await deliver({ path, body }); } catch { return null; }
}
setInterval(async () => { for (const item of unsent()) try { await deliver(item); } catch { return; } }, 5000);

// ---------- drawing ----------
function resize() {
  const d = Math.min(devicePixelRatio || 1, 2);
  canvas.width = innerWidth * d; canvas.height = innerHeight * d;
  const k = Math.min(canvas.width / WORLD.w, canvas.height / WORLD.h);
  view = { k, d, ox: (canvas.width - WORLD.w * k) / 2, oy: (canvas.height - WORLD.h * k) / 2 };
}
function move(e) { aim = { x: (e.clientX * view.d - view.ox) / view.k, y: (e.clientY * view.d - view.oy) / view.k }; }
const box = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
const shape = (c, pts) => { ctx.fillStyle = c; ctx.beginPath(); pts.forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath(); ctx.fill(); };

function target(p, out) {
  const a = ANGLES[p.angle];
  ctx.save();
  // Clip to the open side of the cover so the target really steps out from behind it.
  ctx.beginPath(); ctx.rect(a.dir > 0 ? a.x : a.x - 260, 0, 260, 700); ctx.clip();
  ctx.translate(p.x - a.dir * (1 - out) * 135, p.y);
  if (p.friendly) {
    ctx.strokeStyle = ctx.fillStyle = COLORS.calm; ctx.lineWidth = 16; ctx.lineCap = ctx.lineJoin = 'round';
    box(COLORS.calm, -34, 26, 68, 400);
    ctx.beginPath(); ctx.moveTo(-34, 40); ctx.lineTo(-52, -34); ctx.moveTo(34, 40); ctx.lineTo(52, -34); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -8, 25, 0, 7); ctx.fill();
  } else {
    shape(COLORS.hot, [[-46, 430], [-46, 50], [0, 24], [46, 50], [46, 430]]);
    shape(COLORS.ink, [[0, -44], [38, 0], [0, 44], [-38, 0]]);
    shape(COLORS.hot, [[0, -36], [31, 0], [0, 36], [-31, 0]]);
  }
  ctx.restore();
}

function scene(t) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  box(COLORS.wall, 0, 0, canvas.width, canvas.height);
  ctx.setTransform(view.k, 0, 0, view.k, view.ox, view.oy);
  const live = state === 'play' ? roundAt(t)?.angles ?? [] : [0, 1, 2];
  box(COLORS.floor, -2000, 700, 6000, 1500);
  for (const [i, a] of ANGLES.entries()) {
    const on = live.includes(i), x = a.dir > 0 ? a.x : a.x - 210;
    box(on ? '#0a101c' : COLORS.wall, x, a.y - 260, 210, 960 - a.y);
  }
  const p = state === 'play' ? game.run.visible(t) : null;
  if (p) target(p, Math.min(1, (t - p.at) / SLIDE_MS));
  for (const [i, a] of ANGLES.entries()) {
    const on = live.includes(i), w = 190, x = a.dir > 0 ? a.x - w : a.x;
    box(COLORS.slab, x, a.y - 300, w, 1000 - a.y);
    box(on ? config.accent : COLORS.edge, a.dir > 0 ? a.x - 8 : a.x, a.y - 300, 8, 1000 - a.y);
    box(COLORS.edge, x, a.y - 300, w, 10);
  }
  shape('#0a101c', [[-2000, 700], [3600, 700], [3600, 712], [-2000, 712]]);
}

function overlay(t) {
  game.effects = game.effects.filter((e) => t - e.t < 750 && t >= e.t);
  ctx.textAlign = 'center';
  for (const e of game.effects) {
    const k = (t - e.t) / 750, good = e.type === 'hit' || e.type === 'held';
    ctx.globalAlpha = 1 - k * k;
    ctx.strokeStyle = ctx.fillStyle = good ? COLORS.paper : COLORS.hot;
    if (e.type === 'hit') { ctx.lineWidth = 6 * (1 - k); ctx.beginPath(); ctx.arc(e.x, e.y, HIT_RADIUS * (0.6 + k), 0, 7); ctx.stroke(); }
    ctx.font = '800 46px "Avenir Next Condensed","Roboto Condensed","Arial Narrow",sans-serif';
    ctx.fillText(e.text, e.x, e.y - 90 - k * 30);
    if (e.points) { ctx.font = '700 30px "Avenir Next Condensed","Roboto Condensed","Arial Narrow",sans-serif'; ctx.fillText(e.points > 0 ? `+${e.points}` : e.points, e.x, e.y - 52 - k * 30); }
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = COLORS.paper; ctx.lineWidth = 4; ctx.beginPath();
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(aim.x + dx * 9, aim.y + dy * 9); ctx.lineTo(aim.x + dx * 26, aim.y + dy * 26); }
  ctx.stroke();
}

function frame() {
  requestAnimationFrame(frame);
  lastFrame = performance.now();
  if (state !== 'play') return scene(0);
  const t = runTime();
  for (const e of game.run.advance(Math.min(t, RUN_MS))) effect(e, t);
  if (t >= RUN_MS) return void finish();
  if (t - game.lastClick > 25000) return abandon(); // the player walked away
  const r = roundAt(t);
  $('round').textContent = r.name;
  $('score').textContent = game.run.score;
  $('clock').textContent = `${Math.ceil((RUN_MS - t) / 1000)} s`;
  scene(t);
  overlay(t);
}

addEventListener('resize', resize);
addEventListener('pointermove', move);
addEventListener('pointerdown', (e) => { if (state === 'play' && e.button === 0) fire(e); });
for (const type of ['contextmenu', 'dragstart', 'selectstart']) addEventListener(type, (e) => e.preventDefault());

// Read-only view for the endurance test.
window.firstPeek = { get state() { return state; }, get game() { return game; }, get t() { return game?.run ? runTime() : 0; }, get lastFrame() { return lastFrame; }, get unsent() { return unsent().length; }, get view() { return view; } };

try { config = { ...DEFAULTS, ...(await (await fetch('/api/config')).json()) }; } catch { /* the booth still plays with defaults */ }
document.documentElement.style.setProperty('--accent', config.accent);
resize();
attract();
frame();
