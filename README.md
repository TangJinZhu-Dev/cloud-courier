# Cloud Courier

[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/TangJinZhu-Dev/cloud-courier/rank.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/TangJinZhu-Dev/cloud-courier/reward.svg)](https://make.fun/bounty/best-flight-game-20261219-1200)

A complete, original flight game for the [make.fun "Make the best flight game" bounty](https://make.fun/bounty/best-flight-game-20261219-1200).

Our little white robot pilot flies a courier plane over a dusk cloud-island
archipelago, delivering glowing chips through golden rings — and dreaming of
one last delivery: a real GPU of its very own.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
HTTP server, e.g. `node serve.ts`). No network requests, no build step.

- **W / S** — throttle
- **↑ / ↓** — pitch
- **← / → or A / D** — bank
- **Mouse** — steer
- **Space / Enter** — start / restart
- **P / Esc** — pause

Three missions (Sunny Run, Storm Front, Night Shift): fly the golden rings,
watch your fuel and hull, dodge storm clouds, and land on the runway to refuel
and repair. Then free flight.

## Tech

- Static files under `game/`; three.js r160 vendored as `game/vendor/three.module.min.js`
- Synthesised WebAudio sounds only; no external assets
- `main.ts` hands the entry in: it copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json` via `vendor/makefun-game.ts`

## License

MIT — see [LICENSE](LICENSE).
