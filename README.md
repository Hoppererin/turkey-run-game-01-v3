# The Great Turkey Escape — Turkey Run v3

[![Turkey Run v3](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![Rank](https://make.fun/badge/turkey-run-game-01/Hoppererin/turkey-run-game-01-v3/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![Reward](https://make.fun/badge/turkey-run-game-01/Hoppererin/turkey-run-game-01-v3/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

A turkey escapes becoming Thanksgiving dinner: 1,400 m from the Farmyard at dawn, through the Barn at dusk and the Kitchen at night, to the Forest Gate — chased by the farmer, dodging fences, ovens and carving knives.

## Play

- **Run:** automatic. **Jump:** Space / click (twice in the air — double jump). **Slide:** S / ↓. **Hide:** H near a hay bale, barrel or pot. **Pause:** P. **Mute:** M.
- The farmer patrols, gets suspicious, chases, and lunges — but every lunge is telegraphed (a red "!" and a crouch), so a well-timed jump or slide always dodges it. A missed lunge leaves him stunned and dizzy.
- Grab corn for points, chain pickups into a x1–x5 combo, earn **NEAR MISS!** bonuses for clearing obstacles by a feather, and dodge a lunge for **DODGED! +50**.
- 3 lives. A stumble lets the farmer close in. Reach 1,400 m and the Forest Gate swings open: **ESCAPED!**

## What's in v3 (vs v2)

- **Fairer farmer:** clear telegraphs, a stunned state after a missed lunge, a danger meter in the HUD, and a search behaviour when you hide.
- **Snappier controls:** faster jump, heavier fall, jump buffering + coyote time, slide that cancels cleanly, and squash-and-stretch on every jump and landing.
- **More to see:** 15 obstacle types across 3 stages + the Forest Gate finale, 6 pickups (golden corn, feather shield, chili rush, heart, pumpkin pie), stage-specific props, lighting and particles (leaves, dust, embers, fireflies), and a folk band whose tune changes with each stage.
- **More feedback:** floating score popups, screen shake, hit-stop, combo display, and a stage banner on every transition.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no network requests, no libraries — plain static files under `game/`, all sounds synthesized with WebAudio. Screenshots are real renders of the game's own code (`?shot=title|play|kitchen|caught|escaped`).

## License

MIT — see [LICENSE](LICENSE).
