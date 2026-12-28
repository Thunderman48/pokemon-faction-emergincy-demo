# Emergency demo: build plan and decision log

Written by Claude Code, night of 2026-12-23. The owner asked for a playable Normal vs Normal demo (vs CPU, and multiplayer if possible) overnight, and could not be asked questions. CLAUDE.md's "ask, don't guess" rule was set aside for this one night by the owner; so **every decision I made alone is listed below**, with its reference. Nothing in `wiki/` was changed. Every number is in `src/data/` and temporary.

## Architecture (what is where)

- `src/data/` numbers only: `stats.ts` (real base stats, costs), `economy.ts` (economy, buildings, tiers, capture), `kits.ts` + `skills.ts` (passives, skills), `itemsFx.ts`, `researchFx.ts`.
- `src/sim/world.ts` keeps movement and squads. A scene with `rules` switches on the real game: `src/sim/game.ts` (workers, buildings, production, research, capture, upkeep, win), `src/sim/skills.ts` (skills, statuses, passives, items). Old test scenes and the movement lab have no `rules`, so they still run on the placeholder numbers and their tests are unchanged.
- `src/sim/duelMap.ts`: the 1v1 map. `src/ai/`: the computer player (gives commands like a player). `src/net/`: lockstep and PeerJS / copy-paste connection.
- Dynamic art (buildings going up, trees falling, bushes thinning): `src/views/dynArt.ts`.

# Decision log

Each line is something I decided alone. If you don't like one, say so and I'll change it. Almost all are numbers or switches in `src/data/`.

## Please look at these first

1. **Evolving makes the squad's HP and attack bigger than the wiki's formula alone.** With real base stats and smaller squads, a squad of 2 Snorlax was weaker than the 4 Munchlax it came from, and the wiki says evolving is the biggest upgrade. I multiply by stage: middle form HP ×1.6 and attack ×1.45, final form ×2.4 and ×2, Pokémon that don't evolve ×1.8 and ×1.55, Mega ×8 and ×5, heroes ×13 and ×6 (`STAGE_POWER` in `src/data/stats.ts`).
2. **Mega Audino uses Audino's sprites and portrait.** I found no finished Mega Audino sheet to use. It looks like a normal Audino for now.
3. **The map, "Twin Rivers", is mine** (`src/sim/duelMap.ts`): 97 × 97 tiles, the same for both sides when turned around, 5 capture points, two starts in opposite corners. Both players see it in the lobby.
4. **The CPU always plays the starter party.** It doesn't copy yours or pick at random.
5. **The starter party** (you can edit yours): Bidoof, Bunnelby, Munchlax, Kangaskhan, Happiny, Porygon, Eevee, Zigzagoon, Regigigas, Arceus, each with a held item.
6. **Sounds.** The wiki doesn't describe any. I made simple ones in code (no sound files). Settings can turn them off.
7. **New screens and buttons without your approval of the look:** party menu, room code panel, results screen, the short guide for new players, price tags and locks on command cards, new icons. They use the existing Pokémon window style and RTS places.

## Economy

| What | Choice | Why |
|---|---|---|
| Start | 100 Berries, 60 Stones, no workers | Owner's answer |
| Load per trip (full squad) | 12 Berries, 8 Stones, 5 Mega Stones | Retuned 2026-12-26, see `research/Economy.md` |
| Bushes | Hold 640 Berries, 32 grow back a minute | You need more bushes as you grow |
| Rocks | 160, 280 or 450 Stones by size, then gone | Pushes you to expand |
| Upkeep | 5 Berries a minute for a first form, 7 middle, 10 final or no evolution, 40 Mega, 60 Regigigas, 90 Arceus, 2 for workers; +4 % for each squad you own | The wiki says it rises a little with each squad |
| Capture | A squad stands within 2.6 tiles for 8 seconds; a mine on the point locks it | Dawn of War |
| Cancelling | A building gives back 75 %, a queue everything | StarCraft |
| Queue | 5 long | StarCraft |
| Prospecting research | Found deposits stay on the minimap; without it they show only while in sight | The wiki only says they "stay visible". Rocks and bushes stay on the ground in explored fog either way. |

Building prices, times and HP, tier prices and research prices are all mine: `src/data/economy.ts` and `researchFx.ts`. Warcraft III's Keep and Castle guided the tiers.

## Fighting

- Command Center upgrades stop at **tier 5**, because tier 6 isn't for Normal.
- Skill cooldowns, ranges and sizes are mine wherever the wiki gives none (`src/data/skills.ts`), and so are item numbers the wiki leaves out (`src/data/itemsFx.ts`).
- **Auto-cast** is on for most skills, as in Warcraft III, and can be switched off for each skill. Hero ultimates never cast by themselves.
- Evolving in the field takes 5 seconds and the squad takes 25 % more damage meanwhile. Mega Evolution needs tier 3.
- **The wiki disagrees with itself about Gluttony.** Zigzagoon's page says its Berry works at 50 % HP instead of 25 %, but the held item list says a Sitrus Berry already works at half HP. For now it's 50 % normally and 65 % with Gluttony. Which do you want?
- Judgment with the Insect Plate rains 5 smaller shots, ×1.5 each, scattered over the area. The wiki gives no numbers. Rainy Castform's extra range is 30 %.
- **Heroes need no research.** The wiki says each hero needs "a specific research", but not which one. For now Regigigas needs tier 4, its Altar and the 3 shards; Arceus needs tier 5, its Altar and all 18 Plates.
- White Herb and Mental Herb block one bad effect, then recharge for 30 seconds.
- A Watchtower hits for 52 every 1.1 seconds, 8 tiles away.
- A building still going up only sees right around itself. Finished ones have their own sight range (Watchtower 11 tiles).

## The CPU

It gets no extra resources and only knows what its own fog of war shows. Easy attacks late with small waves and stays on one base. Normal expands and uses heroes. Hard thinks twice a second, expands early and attacks more often (`src/data/ai.ts`).

## Multiplayer

- An order takes effect 0.2–0.8 seconds after the click, depending on the connection. Both games need that time to stay the same.
- If one player leaves, or isn't heard from for 30 seconds, the other wins.
- Opening the menu doesn't pause a multiplayer match.
- A tab in the background keeps playing on a computer. An iPad stops the page when you leave the browser, so that player drops out after about 30 seconds.
- No relay server (your decision, still open), so some strict networks can't connect.
- If the two games ever stop matching, both stop and a report can be copied from Settings → Test.

# Second pass (2026-12-24)

I compared every kit, item, Plate and research with the wiki again and fixed what didn't match:

- Rain now gives Castform range, and Swift can't be dodged.
- Supersonic, Roar, Snarl and Fake Out no longer do damage, because the wiki gives them none.
- Covet also steals Berries from buildings. Cut fells the tree in one chop, and the wood is carried as usual.
- Gravity stops dashes and jumps for both sides, and no longer slows (that was my own addition).
- Wide Care also widens supporters' buffs.
- Iron Plate follows the squads it locked onto. Insect Plate scatters. Mind Plate makes one second blast instead of one for each squad hit. Spooky Plate raises everyone Arceus defeats in the 6 seconds.
- In Retro, Toon, Painted and Miniature, trees now fall, rocks shrink and bushes go bare.
- If two players have different versions of the game, it says so.

# What was checked

- All automatic tests pass, including new ones: every Pokémon form uses every skill option it has, a fight with every held item, evolving, Megas, all 18 Plates and both heroes, and two connected games over a slow, uneven connection.
- In a browser: whole matches against the CPU to victory and to defeat, Play Again, the sandbox, touch at iPad size, a phone size, Korean, both layouts, and the Pixel and Toon art styles in a match.
- Multiplayer between two browsers on one computer: room code (with a test room server) and copy-and-paste codes, surrender, the other player leaving, and a background tab.

# Not checked

- **A real iPad.** Everything ran on a computer without a graphics card, so I can't say how fast it is on one.
- **The real public room service**, and two computers on different networks. Try this before showing it to anyone.
- **Balance with people.** I only watched CPU against CPU: mostly the starter party on both sides, and six matches with random parties (8–13 minutes each, all played to a finish).

# Known gaps

- In Retro, Toon, Painted and Miniature, buildings use the Classic drawings.
- 1 v 1 only.
- No unlocks yet: everything is open.

# Polish round (2026-12-24)

Your answers I built from: start with no workers, 100 Berries and 60 Stones; make the economy clear without new rules; random maps with different sides, checked fair; four kinds, always random; Small or Large chosen on the ready screen; a Build button that sends the nearest suitable worker. The research is in `research/RTS-Polish.md`.

## What I chose (tell me what to change)

**Maps**

- The two sides may differ by about 15 % in Berries, Stones and walking distances, and by 45 % in wood nearby. A map outside those limits is thrown away and made again. All limits are in `src/data/mapGen.ts`.
- Which player gets which start spot is a coin flip for each map. In CPU against CPU on 24 Small maps, played twice with the spots exchanged, the same spot won both times on 16 (chance alone would give about 12). So one map can still favour a spot a little. Tighter limits in the fairness check are possible, but maps would take longer to make.
- Five capture points on every map, also on Large.

**Economy bar**

- The number beside each stock is the income a minute over the last 45 seconds. For Berries, the upkeep is already taken off.
- Workers: with nothing to do (flashing), resting, building. Click to select them. F1 goes to the next free one.

**Which worker builds**

- The nearest one, with free workers first. Bidoof and Aipom are preferred a little, because the wiki calls them builders. Tired ones and ones already building go last.

**Keys**

- B build, F2 all fighters, Backspace your Command Centers, Shift + train five at once, right click on the minimap to send squads there. All are StarCraft II's, except B with nobody selected, which is this game's own.

**Sandbox**

- Tools → New map starts again on a map of the kind and size you pick. This is for testing. Matches stay random.

## Waiting for you

- **The interface (2026-12-27):** back to the version before the demo, with only what is needed to play added in the old look (owner's choice). The new styles are gone from the game; `research/Game-UI.md` says where they are in the history. What comes next is the owner's call.
- **Pick a design (2026-12-28):** twelve pixel designs on the old structure, in Dev Mode → DESIGNS (or `?design=title` in the link): Title, FireRed, Advance Wars, Moonlighter, Emerald, Fire Emblem, Shovel Knight, Chained Echoes, Ranger, PokéRogue, Loop Hero, Game Boy. Mixing is possible (the frame of one, the keys of another). After the pick the remaining screens are finished in it and the others are removed.
- **Economy (2026-12-26):** growing first is too safe. Healers, Ursaluna, Exploud, Porygon-Z and Lopunny were changed in strength (owner allowed it); what is still open is at the end of `research/Economy.md`.
- **No workers and fewer than 50 Berries:** apart from Covet and the Amulet Coin, only workers bring in Berries. A player who loses all workers while poor usually can't recover, and the match goes on until the other side finishes it. StarCraft leaves it like that. Other ways: a free worker squad after a while, or the Command Center giving a few Berries by itself.

## For the wiki (I didn't edit it)

- UI style: the wiki and `CLAUDE.md` ask for a pixel *Pokémon* style. It will be pixel, but after the chosen style. Update both once it is chosen.
- Start: no workers, 100 Berries, 60 Stones.
- Maps: random, four kinds (River Valley, Highlands, Lake Land, Deep Forest), two sizes, sides differ but are checked fair.

## Checked

- All automatic tests pass. When three groups ran at once, two tests hit their time limit; both pass on their own.
- 46 full matches between two CPUs on 46 different random maps: all finished, most in 8 to 14 minutes, the longest in 28.
- In a browser: the opening with mouse and with touch, both layouts, Korean, the Gen 5 menu style, a phone upright, home screen to Large match, sandbox on new maps, and two browsers in one multiplayer room.
- Not checked: a real iPad, and two computers on different networks.
