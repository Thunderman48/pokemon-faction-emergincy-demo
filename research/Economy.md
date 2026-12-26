# Economy research and balance

How the numbers of Berries, Stones and Mega Stones were set (owner, 2026-12-26: "I want an economic flow or pace similar to StarCraft or Dawn of War"; what felt wrong: too many Stones and Mega Stones, prices that don't match value, resources without value, no tension). Matches should last 15 to 20 minutes. Only numbers changed; every rule is as in `wiki/Economy.md`.

## What other games do

**StarCraft**
- A Brood War worker brings about 65 minerals a minute and costs 50. The first on a patch pays back in about 1 minute, the second and third in 2, the fourth in more than 6. A base of 9 patches gives 591 a minute with 9 workers, 910 with 18, and at most 1,277 ([StarKraftika](https://starkraftika.com/blog/brood-war-mining-rates)). "Two per patch, then expand."
- StarCraft II: about 57 a minute per worker up to 16, then 22 ([GameReplays](https://www.gamereplays.org/starcraft2/portals.php?show=page&name=SC2-the-mechanics-of-minerals-in-starcraft-2)).
- So each worker is a good deal, then a poor one. That is what makes "one more worker or one more fighter?" a real question, and what makes a second base worth its risk.
- One professional opening puts a third base at 5:11 ([starcraft2.ai](https://www.starcraft2.ai/en/build-orders/protoss), a reference, not a rule).

**Dawn of War**
- Income comes from held ground: a strategic point gives about +6, with a listening post +12, upgraded +18 and +24; the headquarters about 20 (a player's list, [Steam](https://steamcommunity.com/app/9450/discussions/0/3202620911880728135/)). Losing a post is felt at once.
- One guide goes to the next tier at about 7 minutes and to tier 3 at about 10, or up to 15 in a rough match ([Steam guide](https://steamcommunity.com/sharedfiles/filedetails/?id=1463618784)).
- A squad is cheap to start and dear to fill: Tactical Marines cost 190 for four, and each further one 50.

**Upkeep**
- Warcraft III takes 30 % and then 60 % of the gold income at 50 and 80 food. One of its makers on the time before it: "There was just no economic tension." Without upkeep a leading player gets about 180 more gold a minute, one more unit ([Maguro](https://www.maguro.one/2020/10/closer-look-at-upkeep.html)). Average solo match 15.8 minutes.
- Company of Heroes 2: a 240 to 280 manpower squad costs 10.5 a minute, falling as members die ([guide](https://steamcommunity.com/sharedfiles/filedetails/?id=3677494697)).

**What makes a resource feel valuable**, from all of these:
1. It runs out, or has to be held.
2. Two good uses compete for it at the same moment.
3. The next worker earns less than the last one.
4. What it buys is worth its price.

**Couldn't be read:** Liquipedia, TeamLiquid, the GameFAQs Ork guide. **Not found:** Dawn of War's tier prices, average unspent resources by league. The Dawn of War numbers are players' reports.

## Measuring

- `scripts/economy.test.ts`: full matches between computer players with four plans (many workers, early army, fast tiers, holding points). `scripts/economy-report.mjs` adds them up: income, unspent resources, tiers, match length, and how often a player can afford everything (loose), something (a choice) or nothing (starved).
- `scripts/value.test.ts` and `value-report.mjs`: every Pokémon against every other with armies of equal total cost, alone and in a mixed army. Above 0 is a bargain, below 0 too dear.
- `scripts/home.test.ts`: what lies round each start.

Computers measure pace and price, not fun.

`scripts/home.test.ts` and the four plans use the same orders as a player. Maps 1 to 16 were used for tuning; the final results below come from maps that were never used for tuning. That mattered: numbers that gave 15 to 16 minutes on the tuning maps gave only 10 to 12 on fresh ones, and were changed again.

## What was wrong

- Stones came in as fast as Berries, and the rocks at one base held 4,200, about three matches' worth.
- Happiny, Audino and Munchlax beat almost everything of the same price; Zangoose, Kangaskhan and Zigzagoon lost to almost everything.
- Final forms cost far more than they added, so evolving was often the worst purchase.
- Upkeep was too light to slow the leading side.
- A builder could wait for ever at a tree its body couldn't get to, and the building was never finished. This hit players too. Fixed in `src/sim/game.ts`.

## Old and new numbers

| | Old | New | Why |
|---|---|---|---|
| Load per trip: Berries / Stones / Mega Stones | 15 / 11 / 9 | 12 / 8 / 5 | A worker is a decision; Mega Stones are the scarce one |
| Seconds per trip: Berries / Stones / Mega Stones | 6 / 7 / 11 | 6 / 8 / 13 | Same |
| Stones in a rock, by size | 450 / 800 / 1,300 | 160 / 280 / 450 | Home rocks run out: expand |
| Bush: holds / grows back a minute | 520 / 26 | 640 / 32 | Long matches ran dry and stood still |
| Upkeep rise for each squad | 1.5 % | 4 % | A big army costs its owner growth, so the other side can come back. On the same 12 maps this moved the median from 13.3 to 18.9 minutes |
| Reinforce button, full heal | 50 % of the squad's price | 100 % | Saving a squad by walking home is worth something |
| Command Center | 150 Berries, 300 Stones | 200, 150 | A second base has to be possible with scarcer Stones |
| Training Grounds / Lab / Center / Storehouse / Mine | 110 / 40+120 / 60+120 / 70 / 80 | 100 / 40+100 / 60+110 / 60 / 70 | Follows scarcer Stones |
| Watchtower / Safe House / converter | 30+90 / 50+160 / 100+220+50 | 0+80 / 50+130 / 100+160+30 | Same |
| Altars (Regigigas / Arceus) | 150+300+100 / 250+400+200 | 150+200+70 / 250+280+120 | Same |
| Tier 2 | 200+160 | 200+140 | Same |
| Tier 3 | 320+260+80 | 300+180+50 | Same |
| Tier 4 | 450+380+180 | 380+240+100 | Same |
| Tier 5 | 650+550+320 | 550+340+170 | Same |

Two or three prices joined by + are Berries + Stones + Mega Stones.

| First form (Berries) | Old | New |
|---|---|---|
| Munchlax | 140 | 220 |
| Wooloo | 85 | 70 |
| Teddiursa | 110 | 95 |
| Kangaskhan | 240 | 200 |
| Zangoose | 180 | 145 |
| Happiny | 100 | 150 |
| Audino | 170 | 240 (290 until its healing was lowered, see Strength) |
| Porygon | 130 | 135 |
| Castform | 140 | 120 |
| Zigzagoon | 70 | 55 |
| Buneary | 100 | 90 |
| Rattata | 55 | 50 |
| Eevee | 125 | 115 |

| Evolving into (Berries, Mega Stones) | Old | New |
|---|---|---|
| Snorlax | 130, 45 | 140, 45 |
| Dubwool | 90, 30 | 80, 25 |
| Ursaring | 90, 30 | 55, 15 |
| Ursaluna | 180, 90 | 210, 70 (the wiki: "pretty expensive") |
| Kangaskhan Mega | 300, 220 | 250, 130 |
| Loudred | 70, 20 | 45, 10 |
| Exploud | 140, 60 | 60, 20 |
| Chansey | 70, 25 | 90, 30 |
| Blissey | 130, 60 | 170, 70 |
| Audino Mega | 220, 150 | 180, 90 |
| Porygon2 | 80, 35 | 50, 15 |
| Porygon Z | 150, 80 | 60, 25 |
| Linoone | 80, 25 | 65, 20 |
| Lopunny | 100, 35 | 60, 20 |
| Lopunny Mega | 260, 180 | 220, 110 |
| Raticate | 55, 15 | 65, 15 |
| Jolteon | 110, 45 | 65, 25 |
| Flareon | 110, 45 | 85, 35 |
| Espeon | 110, 50 | 70, 30 |
| Umbreon | 110, 45 | 70, 25 |
| Leafeon | 110, 45 | 80, 35 |
| Glaceon | 110, 50 | 75, 30 |
| Sylveon | 110, 45 | 85, 35 |

The computer player was also changed so it can use this economy: more workers, a second base, no single squads sent into whole armies, all three levels retuned (`src/ai/ai.ts`, `src/data/ai.ts`). Part of every before/after difference comes from that.

## Results

Computer against computer at Normal, equal plans. Before: 16 matches. After: 32 matches on fresh maps (12 Small, 8 Large, 12 Small with random parties).

| | Target | Before | After |
|---|---|---|---|
| Match length, median | 15 to 20 min | 11.6 | 15.6 (Small 14.6, Large 17.4, random parties 17.3) |
| Under 10 / 15 to 20 / over 25 minutes | few / most / few | shortest 8.1 | 0 / 8 / 4 of 32; 15 lasted 12 to 15 |
| Unspent, Berries / Stones / Mega Stones | under one purchase | 95 / 360 / 111 | about 170 / 190 / 45 |
| Tier 2 / 3 / 4 / 5 | 5:30 / 9:00 / 12:30 / 15:30 | 5.4 / 10.4 / - / never | 5.7 / 10 to 11 / 13 to 16 / about 16 to 20, rarely |
| Can afford everything / something / nothing | mostly something | - | 3 % / 82 % / 16 % |
| Wins by start side | even | - | 16 and 16 |

- The opening, played in the browser with one action every 6 seconds: Training Grounds ready at 2:43, first fighter 3:13, first point 3:30.
- Easy lost all 6 matches against Normal.

- After Ursaluna's price was raised to fit the wiki: 12 more matches on fresh maps with random parties, median 15.2 minutes (12.0 to 22.7), all finished.

## Not reached

- **Only 8 of 32 matches last 15 to 20 minutes.** About half (15) last 12 to 15. One lost big fight usually decides the match.
- **The worker-heavy plan won 16 of 16** matches against early army, fast tiers and points. Early army won 0 of 8, and a stronger attack at minute 5 to 8 won 1 of 8. Rushing isn't best, as the wiki wants, but growing first is too safe. The computer attacks badly, so this may overstate it: a person has to test it.
- **Hard is only slightly better than Normal:** 13 wins to 9, and 2 matches unfinished after 32 minutes.
- In long matches Stones still pile up to about 600.
- Heroes are rare: about 1 match in 16.

Tried and left out: stronger buildings and towers. They made no difference to match length (13.3 and 13.4 minutes), and they are strength, not price.

## Strength (owner allowed it, 2026-12-26)

Price alone couldn't fix these, so their fighting strength changed in `src/data/stats.ts`. The real base stats and every skill amount in the wiki stay as they were; only each form's own share of HP, attack and the basic heal changed. Score: how much more of its cost it keeps than others in mixed armies of equal price, evolved forms. 0 is fair.

| | Change | Score before | After |
|---|---|---|---|
| Audino | basic heal 35 %, price 290 to 240 | +0.78 | +0.32 |
| Mega Audino | basic heal 40 % | +0.59 | +0.17 |
| Blissey | basic heal 60 % (Chansey 70 %) | +0.47 | +0.12 |
| Ursaluna | HP +65 %, attack +40 % | -0.39 | +0.05; won 15 of 20 matchups alone, before 0 |
| Exploud | HP +15 %, attack +5 % | -0.06 | +0.11; alone from -0.30 to -0.15 |
| Porygon-Z | attack +30 % | -0.20 | -0.05 |
| Lopunny | attack +25 % | -0.29 | -0.29; alone from -0.19 to +0.03 |

Happiny and Sylveon were not too strong and stay. Full matches afterwards, 36 on fresh maps: medians 16.2, 15.5 and 15.3 minutes; 34 finished within 32 minutes. (In the first 24, Audino still healed 45 % and cost 250.)

## Still open, for the owner

- Audino swings: weak against first forms (-0.43), still a bit strong against evolved ones (+0.32). One heal number can't fix both.
- Mega Lopunny loses every matchup at its price; Mega Kangaskhan too when alone, but is fair in a mixed army.
- Munchlax is still strong at 220: 12 of 13 matchups.
- Kangaskhan and Zangoose are weak as first purchases but win most matchups against evolved forms of the same price.
- Assassins (Lopunny, Jolteon, Raticate) do badly in a big mixed fight. The arena only has them walk in from the front, so this may not be a real weakness.
