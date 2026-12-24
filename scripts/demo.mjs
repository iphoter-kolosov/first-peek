import { appendFile, copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const out = new URL('dist/demo/', root);
await mkdir(out, { recursive: true });

for (const file of ['engine.js', 'callsign.js', 'game.js', 'board.js', 'style.css']) {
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
footer { position: fixed; bottom: 2.5vh; left: 7vw; font-size: 2.8vh; color: var(--paper); }
footer a { color: var(--accent); margin-left: 1em; }
.playing footer { display: none; }
.board footer { left: auto; right: 6vw; }
`);
