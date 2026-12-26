# AI workflow story

First Peek was built by AI coding agents. This page says who did what, including where the workflow did not work.

## 1. First playable version, outside JetBrains

On 23 December 2026 Claude Code wrote the rules, the booth server, both screens and the tests, outside a JetBrains IDE. It also wrote an endurance test that kills the server while bots are playing. The test found a mistake in the agent's own supervisor: after several quick crashes the booth stayed without a server for 6.6 seconds. After the fix the worst case was 0.6 seconds.

## 2. Air session: attack one failure

In JetBrains Air (plugin in IntelliJ IDEA 2026.3.2), Codex CLI was asked whether a power cut during a write could lose results or stop the booth. A torn last line was already handled. Valid JSON that is not a result, such as `null` or `{}`, was not: it could break the board. Codex wrote a failing test first and then fixed it. 19 of 19 tests passed.

## 3. Air session: a build judges can play

Codex built the static browser demo with the same scoring engine; 21 of 21 tests passed. It could not find a browser inside the IDE and checked the round with a simulated screen in Node.js. A scripted player then ran a full round in a real browser outside Air, on the published page.

## 4. Air session: the booth was silent

A review of our demo video pointed out that hits and penalties made no sound. Codex wrote a test that failed because there was no sound module, then added short synthesized cues with no audio files. Scoring and the rules file did not change. Its sandbox could not open the local port that the server tests need, so the full suite (24 of 24) was run afterwards, outside Air.

## What we keep

- Ask about one way the booth can fail, not for a general review.
- Require a test that fails before the fix.
- Check the result again outside the agent that wrote it. Here that second check was Claude Code, another agent, not a human code review.
- Write down what the tools could not do.

Measurements are in [docs/RUNS.md](docs/RUNS.md); the list of Air sessions is in the [README](README.md). All players in these measurements are bots.
