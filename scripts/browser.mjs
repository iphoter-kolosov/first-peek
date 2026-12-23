// Endurance test in a real browser: plays full runs through the real page, on an accelerated clock.
// Usage: PLAYWRIGHT=<path to playwright/index.mjs> node scripts/browser.mjs [runs] [speed] [screenshots dir]
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { createApp } from '../server/server.mjs';
const { chromium } = await import(process.env.PLAYWRIGHT ?? 'playwright');
const [runs = 20, speed = 20, shots] = process.argv.slice(2);
const config = { ...JSON.parse(readFileSync(new URL('../booth.json', import.meta.url))), resultSeconds: 60, idleSeconds: 600 };
const { server, store } = createApp({ dataDir: mkdtempSync(join(tmpdir(), 'fp-browser-')), config });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const outside = [], errors = [];
page.on('request', (r) => { if (!r.url().startsWith(base)) outside.push(r.url()); });
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const board = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await board.goto(`${base}/board`);
await page.goto(`${base}/?speed=${speed}`);
const shot = async (p, name) => { if (shots) await p.screenshot({ path: join(shots, `${name}.png`) }); };
const resets = [];
let mismatched = 0;
for (let n = 0; n < Number(runs); n++) {
  if (!n) await shot(page, '1-attract');
  await page.getByText('Play', { exact: true }).click();
  if (!n) await shot(page, '2-name');
  await page.getByText('Use this name').click();
  if (!n) await shot(page, '3-brief');
  await page.getByText('Start', { exact: true }).click();
  await page.waitForFunction(() => firstPeek.state === 'play');
  // The bot answers each hostile peek 150-450 ms after it appears, through real pointer events on the page.
  const local = await page.evaluate(() => new Promise((done) => {
    let planned = null, delay = 0;
    const loop = () => {
      if (firstPeek.state !== 'play') return done(document.querySelector('.big').textContent);
      const { run } = firstPeek.game, p = run.visible(firstPeek.t), v = firstPeek.view;
      if (p && p !== planned) { planned = p; delay = 150 + Math.random() * 300; }
      if (p && !p.friendly && firstPeek.t - p.at >= delay) {
        const at = { clientX: (p.x * v.k + v.ox) / v.d, clientY: (p.y * v.k + v.oy) / v.d, button: 0, bubbles: true };
        dispatchEvent(new PointerEvent('pointerdown', at));
      }
      setTimeout(loop, 1);
    };
    loop();
  }));
  await page.getByText(/^Place \d+ today$/).waitFor();
  if (String(store.rows.at(-1).score) !== local) mismatched++;
  if (!n) await shot(page, '5-result');
  const t = Date.now();
  await page.getByText('Next player').click();
  await page.waitForFunction(() => firstPeek.state === 'attract' && firstPeek.game === null);
  resets.push(Date.now() - t);
}
await shot(board, '6-board');
const nodes = await page.evaluate(() => document.querySelectorAll('*').length);
resets.sort((a, b) => a - b);
console.log(JSON.stringify({ runs: Number(runs), speed: Number(speed), stored: store.rows.length, scoreMismatches: mismatched, unsent: await page.evaluate(() => firstPeek.unsent), pageErrors: errors, outsideRequests: outside.length, resetMs: { typical: resets[resets.length >> 1], worst: resets.at(-1) }, domNodes: nodes }));
await browser.close();
server.closeAllConnections(); server.close();
