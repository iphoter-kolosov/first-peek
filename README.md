# First Peek

A 75-second angle-holding trainer for event booths. One mouse button, two screens, no internet.

The player holds a crosshair on the edge of cover and clicks the moment a target steps out. Three rounds go from one angle to three, and from round two some of the targets are friendly. At the end the player sees a typical reaction time in milliseconds, accuracy, one thing to work on, and a place on today's board.

Status: work in progress for the Cloud9 x JetBrains 2026 hackathon, category 3 (event mini-game).

## Why

At gamescom 2024 the line for one demo reached an estimated 10 hours by 11:30 a.m. ([Rolling Stone](https://www.rollingstone.com/culture/culture-lists/the-best-worst-and-most-wtf-moments-of-gamescom-2024-1235086804/)). Most booths never see that, but every fan who waits has paid for their turn. A booth game should not lose the fan's turn to a login, a frozen screen or the previous player's session. First Peek is built around the queue:

- **Nothing to type.** The name on the board is picked from word lists, so there is no keyboard, no personal data and nothing rude on the big screen.
- **Clean reset.** Everything about a player lives in one object that is dropped when the run ends. If a player walks away, the booth returns to the start screen by itself.
- **No internet.** The game, the scores and the board run on one computer. The page makes no outside requests.
- **It restarts itself.** A supervisor replaces the server when it exits or stops answering, and unsent results wait in the browser.
- **Scores can be checked.** The browser sends the clicks, not the score. The server replays them with the same rules and works out the score itself.

## Play the demo

https://iphoter-kolosov.github.io/first-peek/

Nothing to install. The demo uses the same scoring engine as the booth, but it has no server: today's board lives in the browser that plays it. `npm run demo` builds it into `dist/demo/`, which is published on the `gh-pages` branch.

## Run it

You need Node.js 20 or newer. There is nothing to install.

```sh
npm start
```

- Player screen: http://127.0.0.1:4173
- Second monitor: http://127.0.0.1:4173/board
- Daily numbers for the organiser: http://127.0.0.1:4173/api/report

For a booth, open each page in its own full-screen browser window, for example with `chromium --kiosk`.

`booth.json` holds the title, tagline, accent colour, target reaction time and timings. Results are kept in `data/runs.jsonl`, one line per run.

To put the board on a second computer, start with `HOST=0.0.0.0` on a network you trust. There are no accounts, so anyone on that network can open the pages and send runs.

## Test it

```sh
npm test                 # rules, server, storage
npm run soak             # 1000 sessions, server killed 5 times on the way
PLAYWRIGHT=/path/to/playwright/index.mjs node scripts/browser.mjs 10 25   # full runs in a real browser
```

Results of every measured run, including the bad ones, are in [docs/RUNS.md](docs/RUNS.md).

## How it is measured

Reaction time is the time from a target's scheduled appearance to the click event. It includes up to one screen refresh (about 17 ms at 60 Hz) plus mouse and monitor delay, so compare results from the same booth and not with a laboratory test. A click less than 100 ms after a target appears counts as a guess.

## Methodology: how we worked in JetBrains Air

The first version of the rules, server, screens and tests was written on 23 December 2026 with Claude Code, outside a JetBrains IDE. From 24 December the work moves to JetBrains Air (the Air plugin in IntelliJ IDEA 2026.3.2). Each session is listed here.

| Date | Agent in Air | Task | Accepted | Rejected in review |
|---|---|---|---|---|
| 24 Dec 2026 | Codex CLI, GPT-6.3-Astra | Can a power cut during a write lose results or stop the booth? | A torn last line was already handled. Valid JSON that is not a result (`null`, `{}`) could break the board or block the next run: rows are now checked on load, with a failing test first. 19/19 tests pass. | Nothing |
| 24 Dec 2026 | Codex CLI, GPT-6.3-Astra | A test build judges can play from a link, with nothing to install | A static browser demo (`npm run demo`) with the same scoring engine and a local board; booth behaviour unchanged; 21/21 tests pass. The agent found no browser in the IDE, so a full round was checked in a real browser afterwards, outside Air. | Nothing |
| 26 Dec 2026 | Codex CLI, GPT-6.3-Astra | Players get no sound feedback | Synthesized cues (hit, friendly hit, too early, good hold, finish) with no audio files; a failing test first; the demo build includes them. The agent's sandbox could not open the local port for the server tests, so the full suite (24/24) was run afterwards, outside Air. | Nothing |

## Run log

[docs/RUNS.md](docs/RUNS.md) is updated until the results are announced, around 8 February 2027.

## Licence

[MIT](LICENSE). The names and graphics are original. The project contains no Riot Games content.
