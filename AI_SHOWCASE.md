# AI workflow story

First Peek was built by AI coding agents. This page says who did what, including where the workflow did not work.

## 1. First playable version, outside JetBrains

On 23 December 2026 Claude Code wrote the rules, the booth server, both screens and the tests, outside a JetBrains IDE. It also wrote an endurance test that kills the server while bots are playing. The test found a mistake in the agent's own supervisor: after several quick crashes the booth stayed without a server for 6.6 seconds. After the fix the worst case was 0.6 seconds.

## 2. Air session: attack one failure

In JetBrains Air (plugin in IntelliJ IDEA 2026.3.2), Codex CLI was asked whether a power cut during a write could lose results or stop the booth. A torn last line was already handled. Valid JSON that is not a result, such as `null` or `{}`, was not: it could break the board. Codex wrote a failing test first and then fixed it. 19 of 19 tests passed.

The prompt that worked, as sent (Claude Code, which operated the IDE, typed it):

> Review server/store.mjs and server/server.mjs for one booth failure: the power cable is pulled while results are being written to data/runs.jsonl. Check whether a torn or garbage last line can lose earlier results, corrupt the next appended run, or stop the server from starting. First reproduce any problem with a failing test in test/, then fix it with the smallest change and run npm test. Do not commit. End with a short summary: what was broken, what you changed, test output.

![Air session 1: the prompt, the approved test runs and Codex's summary](docs/air/session-1.png)

Codex answered in Russian, the language set on this machine. Its summary says the torn line was already handled, that valid JSON garbage could break the server, and that 19 of 19 tests pass.

## 3. Air session: a build judges can play

Codex built the static browser demo with the same scoring engine; 21 of 21 tests passed. It could not find a browser inside the IDE and checked the round with a simulated screen in Node.js. A scripted player then ran a full round in a real browser outside Air, on the published page.

The prompt, as sent:

> Contest judges need a test build they can play from a link with nothing to install. Add a static browser demo of First Peek that can be hosted on GitHub Pages under the path /first-peek/. Requirements: a script scripts/demo.mjs (npm run demo) that writes the demo into dist/demo from the existing files in public/ and booth.json; no npm packages; all URLs relative. In the demo there is no server: the browser scores the run with the same public/engine.js, keeps the leaderboard in localStorage, and the board page shows it. The player screen must say it is a demo and that scores stay in this browser. The booth version with the server must behave exactly as before. Add tests in test/ for the demo build, run npm test, then serve dist/demo from a subfolder and check that one full run works. Do not commit. End with a short summary: what you changed and test output.

![Air session 2: approved commands and Codex's summary](docs/air/session-2.png)

The summary (in Russian) reports 21 of 21 tests and says the check in a real browser was blocked.

## 4. Air session: the booth was silent

A review of our demo video pointed out that hits and penalties made no sound. Codex wrote a test that failed because there was no sound module, then added short synthesized cues with no audio files. Scoring and the rules file did not change. Its sandbox could not open the local port that the server tests need, so the full suite (24 of 24) was run afterwards, outside Air.

The prompt, as sent:

> Booth players get no sound feedback. Add short synthesized sound effects with the Web Audio API (no audio files, no packages): hit, friendly hit, too early, good hold, and run finished. Put the sound recipes in public/sound.js as data plus a small player, call it from public/game.js, keep scoring and engine.js unchanged. Audio must start only after a user gesture and must never break the game if AudioContext is unavailable. First write a failing test in test/ for the pure part (every effect type has a recipe; missing AudioContext is safe), then implement, then run npm test. Check that npm run demo still includes the new file. Do not commit. End with a short summary in English.

![Air session 3: the prompt, the failing test and the request to leave the sandbox](docs/air/session-3.png)

Captured while Codex asked to run `npm test` outside its sandbox.

## Edits we rejected

None. In these three Air sessions we rejected no edit that Codex proposed. Commands were approved one at a time, with no standing permission.

## What we keep

- Ask about one way the booth can fail, not for a general review.
- Require a test that fails before the fix.
- Check the result again outside the agent that wrote it. Here that second check was Claude Code, another agent, not a human code review.
- Write down what the tools could not do.

Measurements are in [docs/RUNS.md](docs/RUNS.md); the list of Air sessions is in the [README](README.md). All players in these measurements are bots.
