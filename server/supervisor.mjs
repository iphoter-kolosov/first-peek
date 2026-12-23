// Keeps the booth up without staff: restarts the server when it exits or stops answering.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SERVER = fileURLToPath(new URL('./server.mjs', import.meta.url));
const URL_ = `http://127.0.0.1:${process.env.PORT ?? 4173}/health`;
const EVERY = 1000;
const MAX_FAILS = 3;
let child, fails = 0, quickExits = 0, stopping = false;

function start() {
  const born = Date.now();
  fails = 0;
  child = spawn(process.execPath, [SERVER], { stdio: 'inherit' });
  child.on('exit', (code, signal) => {
    if (stopping) return;
    quickExits = Date.now() - born < 5000 ? quickExits + 1 : 0;
    // A few quick crashes restart at once; only a server that keeps dying at start is slowed down.
    const wait = quickExits <= 10 ? 200 : Math.min(200 * 2 ** (quickExits - 10), 10000);
    console.error(`server stopped (${signal ?? code}), restarting in ${wait} ms`);
    setTimeout(start, wait);
  });
}

setInterval(async () => {
  if (!child || child.exitCode !== null || child.signalCode) return;
  try { fails = (await fetch(URL_, { signal: AbortSignal.timeout(900) })).ok ? 0 : fails + 1; } catch { fails++; }
  if (fails >= MAX_FAILS) { console.error('server is not answering, replacing it'); fails = 0; child.kill('SIGKILL'); }
}, EVERY);

for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { stopping = true; child?.kill(); process.exit(0); });
start();
