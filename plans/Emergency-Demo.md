# Emergency demo: build plan and decision log

Written by Claude Code, night of 2026-12-23. The owner asked for a playable Normal vs Normal demo (vs CPU, and multiplayer if possible) overnight, and could not be asked questions. CLAUDE.md's "ask, don't guess" rule was set aside for this one night by the owner; so **every decision I made alone is listed below**, with its reference. Nothing in `wiki/` was changed. Every number is in `src/data/` and temporary.

## Architecture (what is where)

- `src/data/` numbers only: `stats.ts` (real base stats, costs), `economy.ts` (economy, buildings, tiers, capture), `kits.ts` + `skills.ts` (passives, skills), `itemsFx.ts`, `researchFx.ts`.
- `src/sim/world.ts` keeps movement and squads. A scene with `rules` switches on the real game: `src/sim/economy.ts` (workers, buildings, production, research, capture, upkeep, win), `src/sim/skills.ts` (skills, statuses, passives, items). Old test scenes and the movement lab have no `rules`, so they still run on the placeholder numbers and their tests are unchanged.
- `src/sim/duelMap.ts`: the 1v1 map. `src/ai/`: the computer player (gives commands like a player). `src/net/`: lockstep and PeerJS / copy-paste connection.
- Dynamic art (buildings going up, trees falling, bushes thinning): `src/views/dynArt.ts`.

## Decisions I made alone (please check)

See the list at the end of the night in this file: "Decision log".
