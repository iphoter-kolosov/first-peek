// 1000 sessions back to back through the real server under its supervisor, killing the server on the way.
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { schedule, replay } from '../public/engine.js';
import { Store } from '../server/store.mjs';

const total = Number(process.argv[2] ?? 1000), kills = Number(process.argv[3] ?? 5);
const port = 20000 + Math.floor(Math.random() * 20000), base = `http://127.0.0.1:${port}`;
const dir = mkdtempSync(join(tmpdir(), 'fp-soak-'));
const boss = spawn(process.execPath, [new URL('../server/supervisor.mjs', import.meta.url).pathname], { env: { ...process.env, PORT: port, DATA_DIR: dir }, stdio: ['ignore', 'pipe', 'pipe'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const childPid = async () => (await import('node:fs/promises')).readFile(`/proc/${boss.pid}/task/${boss.pid}/children`, 'utf8').then((s) => Number(s.trim().split(' ')[0]));
const health = async () => { for (;;) { try { if ((await fetch(`${base}/health`)).ok) return; } catch {} await sleep(20); } };
await health();
const killAt = new Set(Array.from({ length: kills }, (_, i) => Math.floor(((i + 1) * total) / (kills + 1))));
const down = [];
let wrong = 0, retries = 0;
const t0 = Date.now();
for (let n = 0; n < total; n++) {
  if (killAt.has(n)) { process.kill(await childPid(), 'SIGKILL'); const t = Date.now(); await sleep(30); await health(); down.push(Date.now() - t); }
  const seed = (Math.random() * 2 ** 32) >>> 0;
  const clicks = schedule(seed).filter(() => Math.random() < 0.85).map((p) => [p.at + 120 + Math.floor(Math.random() * 500), p.x + Math.floor(Math.random() * 90 - 45), p.y]);
  const body = JSON.stringify({ id: `soak-${String(n).padStart(8, '0')}`, name: 'Steady Lynx 77', seed, clicks });
  for (;;) {
    try {
      const got = await (await fetch(`${base}/api/runs`, { method: 'POST', headers: { 'content-type': 'application/json' }, body })).json();
      if (got.score !== replay(seed, clicks).score) wrong++;
      break;
    } catch { retries++; await sleep(50); }
  }
}
const ms = Date.now() - t0;
boss.kill('SIGTERM');
await sleep(200);
const disk = new Store(dir);
console.log(JSON.stringify({ sessions: total, storedOnDisk: disk.rows.length, unique: disk.ids.size, wrongScores: wrong, serverKills: kills, recoveryMs: down, retries, seconds: ms / 1000 }));
process.exit(disk.rows.length === total && !wrong ? 0 : 1);
