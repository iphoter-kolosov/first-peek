# Run log

Every measured run, newest first. Bots are called bots. A bot run says nothing about whether people enjoy or understand the game.

## 24 December 2026: phone and narrow screens

Found by a review of the published demo: on a 390 px wide phone the result screen lost two of its four numbers past the right edge. Sizes followed the screen height only. Fixed with Claude Code, outside Air; the landscape booth layout is unchanged.

| Check, bot at 10 times speed | Before | After |
|---|---|---|
| Screens with text cut off or overlapping, 390 x 844 | result and board | none |
| Same check at 360 x 640, 768 x 1024, 800 x 800, 844 x 390, 1536 x 864 | not measured | none |

Not tested: a physical phone.

## 23 December 2026: first version

| Check | Result |
|---|---|
| Unit and server tests | 18 of 18 pass |
| Server endurance: 1000 simulated sessions, server killed 5 times | 1000 of 1000 stored on disk, 0 wrong scores |
| Time to answer again after a kill, before the fix | 0.7, 1.0, 1.8, 3.8 and 6.6 s |
| Time to answer again after a kill, after the fix | 0.4 to 0.6 s |
| Real browser, full runs by a bot at 25 times speed | 10 runs: 0 score mismatches, 0 page errors, 0 outside requests |
| "Next player" click to a clean start screen, same browser test | typical 99 ms, worst 214 ms |

**What went wrong.** The supervisor doubled its pause after every quick crash, so the fifth crash in 18 seconds kept the booth dark for 6.6 s. Now the first ten quick crashes restart after 200 ms, and only a server that keeps dying is slowed down.

**Not tested yet.** People, a real booth computer, two physical monitors, a power cut, a full day without a restart, and 1000 runs in a browser at normal speed.

## Planned

| Check | Target |
|---|---|
| First-time players who start and understand the game with no help | 9 of 10 |
| Browser left running at normal speed | 8 hours, no reload, no memory growth |
| Power cut in the middle of a run | booth back on the start screen with all earlier results |
| Time from one player's last click to the next player's start screen | under 3 s when "Next player" is pressed |
