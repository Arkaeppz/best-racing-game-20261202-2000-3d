# best-racing-game-20261202-2000-3d

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Arkaeppz/best-racing-game-20261202-2000-3d/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Arkaeppz/best-racing-game-20261202-2000-3d/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

## VOLTA GP 3D — Coastal Chase-Cam Racing

A 3D chase-cam arcade racer built with vendored three.js (fully offline,
no network requests). One signature circuit — the **Volta Coastal
Circuit**, a lightning-bolt loop on a sunset shoreline with the sea, a
sand beach, marina and a lighthouse on the east headland.

## The game

- Chase camera behind the car: speed FOV kick, corner sway, look-ahead.
- 8 cars (you + 7 named rivals) on a spline racing line with ordered
  progress, rubber-banding, overtaking lanes and live positions P1–P8.
- Grid start with 3-2-1-GO, 3 laps, sector times S1/S2/S3 with splits
  vs best, time gaps ahead/behind, standings tower with gaps, corner
  callouts and brake boards, drift-charge → boost, and a full race
  classification (times, gaps, best laps, championship points).
- Roadside density: kerbs, grandstand with a crowd, start gantry, pit
  building, sponsor boards, tyre stacks, cones, instanced pines and
  palms, marina boats and a ferry.
- Deterministic: fixed 1/120 s simulation steps and seeded RNG only —
  the staged screenshots reproduce byte-for-byte.

## Controls

Arrows / WASD drive, Space (or Shift) is the drift handbrake.

## Screenshots

`game/index.html?shot=cover|start|drift|results` renders one staged,
deterministic frame each (see `shots.json`).
