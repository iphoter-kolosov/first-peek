import { appendFile, copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const out = new URL('dist/demo/', root);
await mkdir(out, { recursive: true });

for (const file of ['engine.js', 'callsign.js', 'sound.js', 'game.js', 'board.js', 'style.css']) {
  await copyFile(new URL('public/' + file, root), new URL(file, out));
}
await copyFile(new URL('booth.json', root), new URL('booth.json', out));
await copyFile(new URL('demo-backend.js', import.meta.url), new URL('backend.js', out));

for (const [file, link] of [
  ['index.html', '<a href="board.html">Leaderboard</a>'],
  ['board.html', '<a href="index.html">Play</a>'],
]) {
  const html = await readFile(new URL('public/' + file, root), 'utf8');
  const notice = '<footer>Demo · Scores stay in this browser. ' + link + '</footer>';
  await writeFile(new URL(file, out), html.replace('</body>', notice + '\n</body>'));
}

await appendFile(new URL('style.css', out), `
footer { position: fixed; bottom: 2.5vh; left: 7vw; right: 7vw; display: flex; flex-wrap: wrap; gap: 0 1em; font-size: min(2.8vh, 4.2vw); color: var(--paper); }
footer a { color: var(--accent); }
.playing footer { display: none; }
.board footer { left: 6vw; right: 6vw; justify-content: flex-end; }
@media (max-aspect-ratio: 1/1) { .board footer { justify-content: flex-start; } }
`);
