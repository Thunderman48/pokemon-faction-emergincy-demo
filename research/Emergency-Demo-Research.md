# All research since the emergency demo

Everything looked up outside the project since the emergency demo was started on 2026-12-23: every search, every page opened, every game whose screens were studied (owner, 2026-12-31: "keep a separate research doc of every single research you did after starting to make the emergency demo"). New research is added here when it is done.

**Not in here:** measurements of our own game (those are in [Economy.md](Economy.md)) and research from before the demo ([Pathfinding.md](Pathfinding.md)). The three topic notes [RTS-Polish.md](RTS-Polish.md), [Economy.md](Economy.md) and [Game-UI.md](Game-UI.md) stay as they are.

**So far:** 83 searches, 87 pages (39 read, 13 partly, 35 couldn't be opened), and real screenshots of about 45 games. Last entry: 2026-12-28.

**How sure is it?** Every source carries a mark:

| Mark | Means |
|---|---|
| (read) | the page was opened and read |
| (partly read) | too long to read whole: the first part was read, the rest only as a summary |
| (search) | only seen in the summary of a search, not opened. **Weaker: check it before relying on it** |
| (pictures) | real screenshots were looked at |

A search summary doesn't always say which of its results a sentence comes from. Then the link is the result whose title fits best. Quotes are short and in the source's words. "Used" says what the game did with it. Much of the interface work it led to was removed again later (see 6 and 9).

## Contents

1. [Multiplayer](#1-multiplayer)
2. [The computer player](#2-the-computer-player)
3. [Dawn of War, StarCraft and Warcraft III rules](#3-dawn-of-war-starcraft-and-warcraft-iii-rules)
4. [Economy, pace and upkeep](#4-economy-pace-and-upkeep)
5. [Maps](#5-maps)
6. [Match interface](#6-match-interface)
7. [Menus, title screens and lobbies](#7-menus-title-screens-and-lobbies)
8. [What looks professional, and what looks AI-made](#8-what-looks-professional-and-what-looks-ai-made)
9. [Games whose screens were studied](#9-games-whose-screens-were-studied)
10. [Fonts, symbols and art](#10-fonts-symbols-and-art)
11. [Looked for and not found](#11-looked-for-and-not-found)
12. [Every search](#12-every-search)
13. [Every page opened](#13-every-page-opened)

## 1. Multiplayer

2026-12-23. One search; nothing opened. All (search).

- Only the players' inputs are sent; every computer works out the same match. That keeps traffic low and works both through a server and directly between players ([paper on deterministic lockstep](https://hdms.bsz-bw.de/files/7107/DeterministicLockstepInNetworkedGamesPaper.pdf)).
- Strategy games such as Age of Empires and Warcraft III are said to stay playable with delays up to 500 ms (same paper). About 500 ms from order to effect is typical, and games hide it with an instant sound or animation ([GameDev.net](https://www.gamedev.net/forums/topic/644053-client-server-rts-lockstep/)).
- Orders are set for a later step so the other side's have time to arrive. One design plans three steps ahead and changes that with the connection ([Iron Curtain](https://iron-curtain-engine.github.io/iron-curtain-design-docs/netcode/sub-tick-timing.html)). A Supreme Commander developer also describes a number of steps that follows the connection ([Game Developer](https://www.gamedeveloper.com/design/opinion-synchronous-rts-engines-and-a-tale-of-desyncs)). Another example uses the longest round trip among the players as the length of a turn ([Medium](https://medium.com/@evan_73063/rts-client-server-networking-36e8154ff740)).
- With hundreds of units, letting a server decide everything costs too much bandwidth. That is part of why RTS games use lockstep (Iron Curtain).

**Used:** orders take effect 0.2 to 0.8 seconds later, following the measured connection.

**Not found:** anything on WebRTC data channels for lockstep, or the "1500 archers" article that was searched for.

## 2. The computer player

2026-12-23. One search; nothing opened. All (search).

- The first StarCraft programs followed build orders written by hand ([paper on build orders](https://www.cs.mun.ca/~dchurchill/publications/pdf/cog19_buildorder.pdf) and [survey](https://www.cs.mun.ca/~dchurchill/publications/pdf/starcraft_survey.pdf) were among the results). One thesis separates a *robust* build order, which beats many opponents, from a *strong* one, which beats them quickly.
- A commercial RTS computer player attacks in waves with a set size and a shortest time between waves, and decides to fight by comparing army sizes ([Enemy Masses](https://arawn-software-publishing.gitbook.io/enemy-masses/rts/rts-opponent-ai)).
- Retreat can be a score instead of one fixed limit: own health, damage dealt compared with the enemy's, and allies nearby. The same note sorts opponents into rush, turtle, boom and all-in ([Iron Curtain](https://iron-curtain-engine.github.io/iron-curtain-design-docs/decisions/09d/D043-ai-presets.html)).
- A 2005 paper has the computer choose tactics by the state of the game, in a Warcraft II clone ([AAAI](https://cdn.aaai.org/AAAI/2005/IAAI05-012.pdf)).

**Used:** the three difficulties differ in thinking speed, attack size and expanding, never in extra resources. The numbers are our own.

**Not found:** Warcraft III's own computer scripts; when to expand.

## 3. Dawn of War, StarCraft and Warcraft III rules

2026-12-23, for the first playable match. All (search).

**Dawn of War**

- Strategic points give Requisition without workers. A squad plants a flag; the enemy can take it down and plant its own. A listening post on the point shoots, sees through fog and guards it. In Soulstorm a plain point gives +6, a post doubles that and stops the point from being taken. After 15 minutes a point counts as decayed ([Giant Bomb](https://giantbomb.com/wiki/Concepts/Strategic_Point), [Dawn of War wiki](https://dawnofwar2.wiki.gg/wiki/Soulstorm/Listening_Post_(Sisters_of_Battle))).
- A listening post costs the Imperial Guard 100 Requisition ([same wiki](https://dawnofwar2.wiki.gg/wiki/Imperial_Guard/Dawn_of_War)).
- Reinforcing, as described for **Dawn of War IV**: the price is for one lost member; one click brings one back, a double click fills the squad, a right click switches automatic reinforcing. From 8 (Shoota Boyz) to 125 (Bladeguard Veterans) a member ([AllThings.How](https://allthings.how/dawn-of-war-4-units/), [G2A](https://www.g2a.com/news/features/guide/dawn-of-war-iv-unit-veterancy-reinforcement-and-retreat-guide/)).
- In Dawn of War III a post stops the enemy retaking the point but gives nothing extra ([GamePressure](https://www.gamepressure.com/warhammer-40k-dawn-of-war-3/guide/z59ab9)).
- Prices and times from Dark Crusade and Soulstorm, found later, are in 4.

**StarCraft: Brood War mining**

- A forum test gave 59 minerals a minute per SCV at 1 per patch, 43 at about 2.5 and 41 at about 3.1 ([TL.net](https://tl.net/forum/brood-war/89939-ideal-mining-thoughts)). Better numbers are in 4.
- In StarCraft II workers spread out by themselves; in Brood War they don't.

**Warcraft III's Town Hall**

- The sources disagree. One gives the Keep 320 gold and 210 lumber ([Warcraft wiki](https://warcraft.wiki.gg/wiki/Keep_(Warcraft_III))). A Reforged guide gives 705 and 415, the Castle 1,065 and 625, each about 2 minutes 20 seconds ([RankedBoost](https://rankedboost.com/warcraft-3/building-guide/) or [GamingBolt](https://gamingbolt.com/warcraft-3-reforged-guide-all-race-buildings-and-best-orc-build-orders); the summary doesn't say which).
- Altar of Kings: 180 gold, 50 lumber, 60 seconds ([Warcraft wiki](https://warcraft.wiki.gg/wiki/Altar_of_Kings_(Warcraft_III))).

**Used:** a squad captures by standing at a point; tiers are upgrades of the Command Center, guided by Keep and Castle; five in a queue and cancelling as in StarCraft. All prices are our own.

## 4. Economy, pace and upkeep

2026-12-24 (one search) and 2026-12-26 (eight searches, 14 pages). The owner wanted "an economic flow or pace similar to StarCraft or Dawn of War".

**StarCraft: Brood War**

- One base of 9 patches with SCVs, in a simulation of the game's data ([StarKraftika](https://starkraftika.com/blog/brood-war-mining-rates), read):

| Workers | Minerals a minute | Share of the most possible |
|---|---|---|
| 9 (1 per patch) | 591 | |
| 18 (2 per patch) | 910 | 71 % |
| 27 (3 per patch) | 1,184 | 93 % |
| 36 (4 per patch) | 1,277 | 100 % |

- What the next worker on a patch adds, at 50 minerals plus 12.5 for its supply: the 1st about 66 a minute (paid back in about 1 minute), the 2nd 35 (about 2), the 3rd 30 (about 2), the 4th 10 (more than 6), the 5th nothing (same).
- 36 workers bring 1,277 on one base but about 1,820 on two, 43 % more. "Two per patch, then expand. Three if you can't. Never five." His numbers are 5 to 11 % above a test from 2009 (same).
- [Liquipedia](https://liquipedia.net/starcraft/Mining) (search) agrees on about 65 a minute per SCV at full speed; its table has 13 SCVs at 741 and 25 at 1,207. Its own discussion page doubts the 65.
- Gas: at most about 309 a minute, 103 for each of three workers (Liquipedia, search). A test got 296 with the geyser right beside the Command Center and 240 to 272 elsewhere ([TL.net](https://tl.net/forum/bw-strategy/551478-efficient-gas-mining), search).

**StarCraft II**

- About 57 a minute per worker up to 16, then about 22 each up to 24. 24 workers give about 1,090 on one base and about 1,368 on two. Two workers past 24 need 22 minutes to pay for themselves. The author calls 20 the practical limit. Move 8 to a new base ([GameReplays](https://www.gamereplays.org/starcraft2/portals.php?show=page&name=SC2-the-mechanics-of-minerals-in-starcraft-2), a player's test from 2011, read).
- Liquipedia (search): 55 to 60 for one worker on a patch, 110 to 120 for two, 143 for three; a base of 8 patches gives about 925 with two on each and 1,140 with three ([Resources](https://liquipedia.net/starcraft2/Resources)). An older page there says 40 for each of the first two and 20 for the third, a worker paid back in about 92 seconds, and 38 gas a minute for each of three ([Mining](https://liquipedia.net/starcraft2/Mining_Minerals)). The two pages come from different versions of the game.
- The usual target is 16 on minerals and 6 on gas ([TL.net](https://tl.net/forum/starcraft-2/113577-sc2-optimal-worker-saturation), search). One player argued for 27 ([TL.net](https://tl.net/forum/starcraft-2/192072-craftonomics-optimal-saturation); the page couldn't be opened).
- One Protoss opening: Stargate 2:24, Oracle 2:58, Robotics Facility 3:59, Templar Archives 4:46, third Nexus 5:11. The page itself says these are "references, not verified timing benchmarks" ([starcraft2.ai](https://www.starcraft2.ai/en/build-orders/protoss), read).

**Dawn of War**

- Income from ground, Soulstorm: point +6, listening post +12, with a turret +18, fortified +24, headquarters 20 and more. Power generator 10, thermal 40 (30 for Necrons). Economy research +15 % and +20 %. Capturing takes 20 seconds, relics and critical locations 60 (another player says 45). A race's factor is 0.63 for most, 0.85 Imperial Guard, 0.9 Orks, 0.55 Necrons. All from one player's memory ([Steam](https://steamcommunity.com/app/9450/discussions/0/3202620911880728135/), read).
- How often it is paid is disputed: every 60 seconds (that thread), or Requisition about every 30 and power about every 45 in Dark Crusade ([GameFAQs](https://gamefaqs.gamespot.com/pc/931664-warhammer-40000-dawn-of-war-dark-crusade/answers/186031-does-anyone-know-the-requisition-power-rate-per-minute), search).
- Dark Crusade starts with 1,000 Requisition, 100 power, one builder and one headquarters. A Tactical Marine squad costs 190 for 4 of 8 and takes 26.4 seconds; each further Marine 50 and 9 seconds. Two builders cut the building time by 33 %, a third adds nothing. Necrons pay with power only ([Steam guide](https://steamcommunity.com/sharedfiles/filedetails/?id=507880774), partly read).
- A Slugga squad costs 120 for 4 and 30 for each further one, 450 for 15 ([Steam](https://steamcommunity.com/app/4580/discussions/0/3031473435689074583/) or [GameFAQs](https://gamefaqs.gamespot.com/pc/931664-warhammer-40000-dawn-of-war-dark-crusade/faqs/46744); search, the summary doesn't say which).
- Pace, from a Tau guide: barracks started at 0:00 and done at 0:40, first army at the enemy at 1:30, second tier about minute 7 with +90 to +110 income, third about minute 10, or up to 15 in a rough match. "DOW is 100% a game of aggression, not defence." ([Steam guide](https://steamcommunity.com/sharedfiles/filedetails/?id=1463618784), read)
- In the third tier Requisition piles up and power runs short ([GameFAQs](https://gamefaqs.gamespot.com/pc/931664-warhammer-40000-dawn-of-war-dark-crusade/faqs/41633), search). One Ork building of that tier costs 100 and 350 power and takes 95 seconds ([GameFAQs](https://gamefaqs.gamespot.com/pc/931664-warhammer-40000-dawn-of-war-dark-crusade/faqs/50036), search; the page couldn't be opened).
- Upgrading a listening post twice raises its income each time ([AI Owl](https://ai-owl.com/warhammer-40000-dawn-of-war-definitive-edition-tips/), search).

**Upkeep**

- Warcraft III: a worker brings 10 gold up to 50 food, 7 up to 80, 4 above. The mine always loses 10. A player without upkeep gets about 180 more gold a minute than one a level higher, about one more unit. A second base with 5 workers still gives 40 % more at one level higher. The main mine is empty after about 19 minutes; the average solo match (2018) lasts 15.8. Rob Pardo of Blizzard on the time before upkeep: "There was just no economic tension." ([Maguro](https://www.maguro.one/2020/10/closer-look-at-upkeep.html), read)
- Another forum says a 1v1 lasts about 20 minutes ([Neoseeker](https://forums.neoseeker.com/14219/t1233337-questions-about-gameplay-mechanics-in-warcraft-iii/), search).
- Company of Heroes 2: upkeep is 1.5 manpower a minute per population, and each living member counts as one. Squads cost 240 to 280, upkeep 10.5 (12 when upgraded), 20 to 30 to bring one member back. When a member dies, upkeep falls ([Steam guide](https://steamcommunity.com/sharedfiles/filedetails/?id=3677494697), read). The first game counts per man: a Riflemen squad costs 14.4, 2.4 each (search).

**Principles**

- Pay-back time = price ÷ income + building time. Superouman scores the risk of expanding from that, from the price compared with units, and from how fast it can be destroyed: Planetary Annihilation 7, Iron Harvest 7, Immortal: Gates of Pyre 9, StarCraft II 11. In StarCraft II it usually takes more than 20 minutes to own every expansion, and expanding gets cheaper compared with the army ([superouman.net](https://superouman.net/2021/08/the-impact-of-the-economy-in-a-real-time-strategy-game-on-its-multiplayer-level-design/), read).
- Money put into things that can't be moved makes the leader's lead grow: "Sunk costs kill players." Against it: resources that can be won back, short build-up, more places worth holding ([Wayward Strategy](https://waywardstrategy.com/2017/03/03/the-balance-of-power-progression-and-equilibrium-in-real-time-strategy-games/), partly read). A worker made late slows everything after it (same, search).
- Making workers is "part of the rhythm of the gameplay loop". Automating it only works if something better replaces it ([Brown Bear](https://www.illiteracyhasdownsides.com/p/on-autoqueue-for-macromanagement), read).
- StarCraft's resources are scarce, valuable and run dry fairly quickly; people set up their workers in the first 5 minutes and then forget them; several kinds of resource make them change plans ([GameDev.net, 2005](https://www.gamedev.net/forums/topic/348233-rts-economics/), read).
- Balance with plain shapes and tables first, then with matches between computers ([StudioKrew](https://studiokrew.com/blog/rts-game-development-guide/), search).

**Used:** the retune of 2026-12-26. Stones and Mega Stones run out, the next worker earns less, upkeep is heavier, matches aim at 15 to 20 minutes. Numbers and results: [Economy.md](Economy.md).

## 5. Maps

2026-12-24. Six searches, 23 pages (ten of them couldn't be opened). For the random maps.

**Fairness**

- Togelius and others let a computer breed StarCraft maps ([paper, 2013](https://um.edu.mt/library/oar/bitstream/123456789/22906/3/ControllableProceduralMapGeneration.pdf), sections 3 to 7 read). They want maps to be *playable*, *fair*, to *reward skill* and to be *interesting*. Mirrored maps are fair but predictable, so they don't force them.
- They measure along real paths, not straight lines: free space round each base; the shortest way between two bases; how even the distance to the nearest resource is; how clearly each resource belongs to one player; how much the players' paths overlap; and choke points (a gap narrower than 10 cells). A map where a base or resource can't be reached gets zero and is thrown away.
- Bases sit in their own slice of a circle, never closer to the middle than half the radius.
- An [earlier paper](https://um.edu.mt/library/oar/bitstream/123456789/29280/1/Multiobjective_exploration_of_the_starcraft_map_space_2010.pdf) (2010) started this; a [third](https://um.edu.mt/library/oar/bitstream/123456789/22967/1/Towards_Procedural_Strategy_Game_Generation_Evolvi.pdf) did it for Dune 2 and warns that finding maps good in *every* respect is slow (search).

**Order of work**

- Age of Empires II always builds a random map in this order: players, land, elevation, cliffs, terrain, connections, objects ([sections](https://docs.racket-lang.org/aoe2-rms/sections.html), read).
- All players' lands grow at the same time from equal squares, which keeps them even. Hills stay about 9 tiles from players, cliffs 22 tiles from every land. Forests are clumps, whose number and size grow with the map. An object that finds no place is left out silently, so the important ones go first ([blocks](https://docs.racket-lang.org/aoe2-rms/blocks.html), read; [attributes](https://docs.racket-lang.org/aoe2-rms/attributes.html), partly read).

**Land from noise**

- Add several layers of noise, each finer and weaker; raise the result to a power for flat valleys; fold it for mountain ridges; use a second noise for moisture, and height with moisture to choose the kind of land. Noise alone can't promise "between 3 and 5 lakes" or a river from here to there ([Red Blob Games](https://www.redblobgames.com/maps/terrain-from-noise/), read).
- Rivers start at a random place in the mountains, follow the steepest way down, and once they join they "never diverge" ([part 2](https://simblob.blogspot.com/2010/09/polygon-map-generation-part-2.html), partly read). [Part 1](https://simblob.blogspot.com/2010/09/polygon-map-generation-part-1.html) and [part 3](https://simblob.blogspot.com/2010/09/polygon-map-generation-part-3.html) (partly read) add little on rivers; part 3 has rough edges between kinds of land.
- A newer project lets you paint mountains and works out wind, rain and rivers ([Mapgen4](https://www.redblobgames.com/maps/mapgen4/), read).

**What map makers say**

- StarCraft, from [StarEdit's guide](https://staredit.net/8607/) (read): main base 7 to 10 mineral fields and one geyser, natural 7 to 8, others 6 to 8 (its older version says 8 to 11 and 6 to 8). Count patches and test with workers. Similar distances from start to ramp and from ramp to ramp. Room for a Command Center at every expansion. Room to flank, not only narrow valleys. No minerals below the headquarters. With two players, keep the ground distance long.
- Blizzard ([Mastering Mapmaking 2](https://news.blizzard.com/en-us/article/20521249/mastering-mapmaking-part-two), read): no place where a unit can shoot and not be reached; two Pylons must never wall a cannon in; a way behind the minerals and gaps between them, so nobody gets stuck; units must not walk into decoration.
- A "standard" choke is about 9 to 11.4 squares wide, in one player's opinion ([TL.net](https://tl.net/forum/sc2-maps/215186-base-vulnerabilities-and-you?view=all), search). Players like a natural that 3 or 4 buildings can wall off. A natural that is too big wastes space ([TL.net](https://tl.net/forum/sc2-maps/191556-proportions), search; couldn't be opened).

**Making it look right**

- Woods ([Game Developer](https://www.gamedeveloper.com/art/art-tips-for-building-forests), read): group trees and leave other parts "practically barren"; more trunks rather than more leaves; dead trees and stumps; bushes at the foot of trees; put the water down first and build the wood round it; stones along the river; the outline matters more than detail.
- "30% of the space should contain 70% of the detail." Colours can tell parts of a map apart ([80.lv](https://80.lv/articles/environment-design-modularity-color-composition/), read). Calm open surfaces make the busy ones readable ([80.lv](https://80.lv/articles/approaching-organic-environment-building), search).
- Pokémon maps (search only, every guide refused to open): grass in large irregular clumps, flowers here and there, ground and objects on separate layers, plan for the size of buildings first ([PokéCommunity](https://daily.pokecommunity.com/2017/09/14/fangame-tutorials-mapping-routes)). Black and White added corner tiles for slopes ([DS hacking notes](https://ds-pokemon-hacking.github.io/docs/generation-v/resources/bw_b2w2-maps)).

**Used:** the generator lays water, ways and places on purpose and uses noise only for hills and woods; forests are solid masses; nine things are measured by walking distance, and an uneven map is thrown away (`src/data/mapGen.ts`).

## 6. Match interface

2026-12-24 and 2026-12-25. The interface built from this was later replaced by the one from before the demo (owner's choice); what is left in the game is named under "Used".

**Where things are**

- StarCraft II's four corners became the standard: a pane at the bottom with facts and orders for what is selected, resources on top ([Game Developer, Josh Bycer](https://www.gamedeveloper.com/design/ui-strategy-game-design-dos-and-don-ts), read). Planetary Annihilation put orders below, resources above and unit orders on the right, and so split the player's attention in three (same).
- StarCraft's console skins may look different but "follow a strict standard on where elements are located and how they behave", and none may cover much more of the map ([Screen Rant, interview with StarCraft II's designers](https://screenrant.com/starcraft-2-developer-interview-10th-anniversary/), partly read).
- Age of Empires IV, a guide's numbered picture: goals, unit count, idle villagers, resources, villagers on each resource, unit facts, orders, buildings of all four ages, minimap ([GamePressure](https://www.gamepressure.com/age-of-empires-iv/user-interface/z2f048), read).
- An open plan for an RTS interface kit ([GitHub](https://github.com/rluders/cohors/issues/401), read): one unit gets a picture and health, several get a grid, a click narrows the choice; with mixed units the card shows what all share plus the powers of the most numerous kind; every order has a key, a cooldown and a note with the price and *why it is refused*; the minimap looks on a click and orders on a right click.
- One fan wants resources nearer the minimap, because both are looked at most ([TL.net](https://tl.net/forum/starcraft-2/447731-starcraft-compact-ui-concept), search; couldn't be opened).
- Warcraft III players like the 4 × 3 grid because it matches the keys, want keys shown at the left of a symbol, and a choice of side for the map ([Blizzard forum](https://us.forums.blizzard.com/en/warcraft3/t/example-of-simple-ui/12256), search).

**What the designers say**

- Kevin Hustler, Principal UX Designer of Age of Empires IV ([kevinhustler.me](https://kevinhustler.me/aoe4), read):
  - A small interface with few decorations, "to visually show more of the game world". More choices take longer to decide on.
  - Resources in a column close to what is being bought, because comparing price and stock needs the shortest eye movement (from Age of Empires III).
  - Worker counts are buttons that go through those workers (from Age of Empires Online).
  - No sub-menus for buildings: they hid the later ages, and new players never found them. All ages are shown stacked.
  - Switches without a clear "on" were misread, so they became physical switches.
  - Text grows, but big headings needn't. The first tutorial explained too little and was rebuilt after tests. Hints appear only for what a player isn't doing.
- Dave Pottinger, Age of Empires and Halo Wars ([interview](https://wildfiregames.com/forum/topic/20194-interview-let’s-talk-rts-user-interface-part-1), partly read): "RTS UI is hard. Improvements for the hardcore are almost always in opposition to improvements for the casual." Be consistent and quick to answer. Lockstep delays units, so the answer must come another way. Age of Empires III's "giant" interface was mocked at once; the team had argued so long that nobody saw how big it was. Halo Wars' "select all" button undid much of the work on making units different, but without it the game "wouldn't have been playable".
- StarCraft II's team (Screen Rant): beginners struggled in tests, so Legacy of the Void got simpler command cards, a select-all-army button, and enemies can't be selected (in its missions for beginners). Selecting any number of units was controversial at first.
- Browder's talk on StarCraft II as a sport: few kinds of unit, sizes limited so nothing hides the fight, clear enough for spectators ([GDC Vault](https://gdcvault.com/play/1014488/The-Game-Design-of-STARCRAFT), search).
- Josh Bycer's list: every hotkey also needs a visible button; idle workers, attacks and finished buildings must announce themselves and "should never just happen off screen"; attack-move, all army, all buildings of a kind and control groups need keys; the interface should teach keys and counters.
- A 2023 plan for Stormgate, and what came of it: build from anywhere without a worker, a panel with buildings, units and upgrades, a list of what is being made with cancel and jump ([DevTrackers](https://devtrackers.gg/stormgate/p/7106946a-macro-or-micro), [r/Stormgate mirror](https://lr.in.psf.lt/r/Stormgate/comments/1c5bcl9/production_bar), [keys](https://primagames.com/tips/stormgate-early-access-complete-controls-for-pc), search). Patch 0.3.0 gave each command its own key ([notes](https://playstormgate.com/news/stormgate-patch-0-3-0), search); 0.5.0 removed the top bar from Versus ([notes](https://playstormgate.com/news/stormgate-update-0-5-0), search).
- A critic of Stormgate ([blog](https://zhenyi.gibber.blog/the-user-interface-of-stormgate), read): its makers held that "a good UI should show less by default". Free workers are chosen first, but one may come from far away during an attack. The same key means stop in one place and train in another. "Beginners felt the game was too boring to play. The pros spent more time fighting the controls than playing the game."
- Anno 1800's team put function before decoration and used very few ornaments; after tests, factories show their whole production chain ([Anno Union](https://www.anno-union.com/?p=22730), search).
- Civilization VII's left panel shows at once what would change when you hover ([2K](https://civilization.2k.com/civ-vii/from-the-devs/developing-settlements/), search).

**What players say**

- Age of Empires IV ([forum on the selection panel](https://forums.ageofempires.com/t/ui-selection-panel-and-other-mindless-ui-decisions/176394), first page read). *Hated:* selected units merged into one symbol while the queue lists every single one ("the complete wrong way around"), queues spreading over the screen, a big button in the middle, oversized banners, empty space, having to hover. *Praised:* Age of Empires III's groups with count and average health, one symbol with a number for a queue, a choice of layouts.
- Its symbols: "something between traffic signs and Excel's ribbon". Players wanted portraits, because they connect them with their units. Others found them "clean and easy to read" ([forum](https://forums.ageofempires.com/t/ui-icons-traffic-signs/134362), first page read). Gold runs through its whole interface on purpose; some call it sterile ([forum](https://forums.ageofempires.com/t/probably-dumb-question-will-the-ui-get-any-more-character-to-it/174966), search). "Everything is coloured in the same two colours" ([Steam](https://steamcommunity.com/app/1466860/discussions/0/4765458943363669098/), read).
- Age of Mythology: Retold: resources at the bottom left are disliked; players want to move parts and change their size ([forum](https://forums.ageofempires.com/t/first-look-at-the-ui/249358), read).
- Company of Heroes 3: over 100 symbols were redone. The first were "too sanitized and simplified", too alike, and melted into the panels. Players wanted painted ones with "harder borders" ([RetroStyle Games](https://retrostylegames.com/blog/analyzing-company-of-heroes-3-game-design/), read; the studio that made them praises itself). They also asked for a size setting ([Steam](https://steamcommunity.com/app/1677280/discussions/0/3770113150031281201/), search).
- StarCraft II's worker and army counter split its players; Blizzard wanted to show as little as possible at once ([TL.net](https://tl.net/forum/starcraft-2/514029-community-feedback-update-worker-supply-ui), search).

**Showing the economy**

- Income and spending come first; the stock only says how long you can overspend ([Zero-K](https://zero-k.info/Forum/Post/110418), search). Green plus for income, red minus for costs; efficiency can wait in a hover note ([Spring forum](https://springrts.com/phpbb/viewtopic.php?p=374586), search). Its own balance bar confused a player.
- Northgard shows the change beside every stock, six times a month ([wiki](https://northgard.fandom.com/wiki/Resources), search).
- Age of Empires: workers on each resource, idle villagers and one queue for everything ([wiki](https://ageofempires.fandom.com/wiki/User_interface), search). N selects the next idle one.
- Beyond All Reason has three resources, one of them building power; before the second tier have 1,000 to 2,000 metal, +20 metal and +500 energy ([guide](https://www.beyondallreason.info/guide/in-depth-look-at-economy), search).
- Anno 1800: players must close one window to see why another building stands still, and want the reason shown in the chain ([Steam](https://steamcommunity.com/app/916440/discussions/0/3380536561710906714), search).
- The Settlers shows needs, use, output, time and whether anybody works there ([Ludo.guide](https://ludo.guide/guide/the-settlers/the-settlers-part-4), search). A big window in the middle hides the place you build on ([Timberborn](https://timberborn.featureupvote.com/suggestions/223669/comment/459477), search).
- Learning Brood War is held back by building rules (creep, power fields) and by the speed of the hands; beginners should first learn control, economy and placing buildings ([TL.net](https://tl.net/forum/bw-strategy/521629-the-unofficial-day-new-player-resource-hub), search).
- Age of Empires IV on consoles: a round menu of worker priorities replaces managing them one by one. Holding a button to keep a menu open shuts some players out ([Can I Play That?](https://caniplaythat.com/2023/08/25/age-of-empires-iv-on-console-adds-accessibility-with-new-controls/), read). The PC game has a strong-contrast mode, text from 100 to 150 % and menus read aloud ([official](https://www.ageofempires.com/age-iv-accessibility/), search).

**Where players look**

- In an RTS study, looks at the minimap and unit facts rose under time pressure, and the minimap got the most; experience and layout made no clear difference ([Springer](https://link.springer.com/chapter/10.1007/978-3-031-05637-6_22), search; the page never answered).
- An RTS interface is looked at more than a shooter's; beginners look at it longer than experts (search).
- A study of Slay the Spire, a card game, with 32 players ([arXiv](https://arxiv.org/html/2607.17151v1), partly read): winners spread their looks more and look more at what they can do; losers stare at the enemy. It quotes a StarCraft study: strong players look more at progress and production.

**Touch**

- UC Santa Cruz built an RTS interface for the iPad and tested it with ten people ([paper](https://users.soe.ucsc.edu/~fire/resources/Holloway2011OneHandedInterfaceForMultitouchEnabledRTS.pdf), read). They preferred moving the map with two fingers, so one finger is free to select; having to press a button before selecting, or using three fingers, was disliked; the authors also count a bin, where a building plan is dropped to cancel it, as a benefit. **But:** it wasn't clearly easier or more fun than the two games it was compared with: the difference wasn't significant, and its marks were the lowest (fun 2.8 of 5 against 3.4 and 3.1, ease 2.9 against 3.0 and 3.7). The authors blame that partly on their test having no enemies.
- Why RTS games fail on touch: the finger covers what it selects, there are no keys, and desktop layouts get cramped. What works: taps, drags, fewer units, clearly spaced buttons. Northgard's was rebuilt and can be resized; it is cramped on a phone and comfortable on a tablet. Rusted Warfare zooms out without limit. Bad North is nearly all gestures ([StrategyGame.org](https://strategygame.org/best-mobile-real-time-strategy-games-for-touch/), read).
- Feral on ROME: Total War for iPad: taps, holds and swipes only; hold for information; the iPad's usual gestures for the camera; long testing with players ([Feral](https://www.feralinteractive.com/en/games/rometw-ios/building/), search).
- Apple: show controls only when they are needed, stay inside the safe area, don't just shrink a layout ([guidelines](https://developer.apple.com/design/human-interface-guidelines/game-controls.md), search).

**Pokémon UNITE's interface**

- Judged very differently: "striking" and clean, or one of the worst ever (search: [El Estoque](https://elestoque.org/2021/09/30/entertainment/pokemon-unite-is-simple-but-appealing/), [Sensatez](https://sensatez.net/unite.html), [W. C. Robinson](https://wcrobinson.org/2021/08/10/10-hours-with-pokemon-unite/)). A designer's criticism: too many shapes and colours.
- A student asked 12 players ([study](https://heegiyun.com/blog/pokemon-unite), read): the Pokémon page doesn't show the held item or lead to it; long move texts tire; moves need a short tag for what they do; inviting somebody needs an 8-digit number.
- The match screen ([Game8](https://game8.co/games/Pokemon-UNITE/archives/338353), search): minimap top left, players, clock, scores, moves, map view, going home, quick chat. The minimap can be moved to the right for touch.
- Reviews call its menus confusing ([Digital Trends](https://www.digitaltrends.com/gaming/pokemon-unite-review), search); the mobile version was clearer ([Mein-MMO](https://mein-mmo.de/en/7-new-features-that-make-pokemon-unite-finally-playable,724912), search).

**Used and still in the game:** prices, cooldowns and locks on the command card, the training queue, orders on the minimap, F2 for the army and Backspace for the base, hints beside the building instead of on it, holding a finger for information. **Built and removed again** at the owner's wish: Build button, income and worker counts, list of what is being made, news list, guide.

## 7. Menus, title screens and lobbies

2026-12-24 and 2026-12-25.

**StarCraft II**

- Players spend about a third of their time in the menus. "You should be one click away from any major screen." Custom games moved to the main menu, double screens went, parties got one window ([Blizzard, Heart of the Swarm](https://news.blizzard.com/en-gb/starcraft2/10054118/heart-of-the-swarm-ui-update), read).
- Legacy of the Void: navigation on top to free space, a 3D scene on every screen, one chat window that stays, details of a game beside the list instead of a panel to open; joining a full lobby no longer drops you into an empty one ([Blizzard](https://news.blizzard.com/en-us/article/19911221/ii), read).
- Its designer: the first menus were metal frames made for old, narrow screens, with "no place" for new buttons; flat ones were freer, but players got lost in them; then 3D scenes should "put the stars back in StarCraft" (Screen Rant, partly read).
- Today: Home, Campaign, Co-op, Versus, Custom, Collection, Replays on top, tabs in one row below, chat and friends at the bottom ([accessibility project](https://github.com/seanslayer7811/starcraft2-access), search; gone when opened).

**Age of Empires**

- Age of Empires IV sorted its menu with test players: playing first, then rewards, news, friends, everything else. A bar for friends and chat stays on every screen (Kevin Hustler, read).
- Age of Empires II's new menu of 2020 was disliked: one more click to everything, Quick Play hidden behind Battle Royale, huge capitals that waste space, slow animations, "more like a mobile game UI", a clash with the paper look of the rest ([forum](https://forums.ageofempires.com/t/new-main-menu-and-user-interface/108580), first page read).

**Warcraft III**

- Reforged's menu was called "FAR worse" than the old one: half the screen covered, slow, a looping wind that grates. Players missed the 3D background and the menu in the game's own style ([Blizzard forum](https://us.forums.blizzard.com/en/warcraft3/t/new-ui-sucks/24872), read).

**Company of Heroes 3**

- Choices in the lobby open in place instead of leading to another screen ([patch 2.5.0](https://patchbot.io/games/company-of-heroes-3/articles/968-250-update-patch-notes), search).

**About menus in general**

- Most are "extremely lifeless": a picture, a pointer and three words. A menu is the first chapter: let it show the game, move, and answer with sound ([Max Pears](https://www.gamedeveloper.com/design/setting-the-tone-main-menus-are-the-game), read).
- "Some of the best menu screens are the simplest." Life Goes On says everything about itself in one looping picture ([PopMatters](https://www.popmatters.com/182374-a-good-menu-sets-the-mood-part-5-2495654564.html), read).
- Skyrim's menu is "Dull, dull dull" because it says nothing about the game; Killer7 makes its menu part of the story. Still, a menu must not be a maze ([Declan Kolakowski](https://www.gamedeveloper.com/design/thematic-storytelling-through-menu-design), read).
- One clear focus; the logo is part of the picture; calm the background down so the buttons stand out; 3 to 5 clear choices; don't put things where players don't expect them; too much ornament pulls eyes from the choices (search: [student project](https://github-wiki-see.page/m/UQdeco2800/2022-studio-2/wiki/Game-Main-Menu-UI-Visual-Asset-Design), [key art guide](https://madegooddesigns.com/game-key-art-design/), [menu guide](https://www.abratabia.com/game-ui-design/game-menus.php), [Nasty Rodent](https://nastyrodent.com/game-menu-navigation/)).

**Pokémon menus**

- FireRed's main menu, measured in the fan-made source ([pret](https://github.com/pret/pokefirered/blob/master/src/main_menu.c), read; screen 240 × 160): three windows of the same width, 208 with the frame, 87 % of the screen, nothing between them. Inside heights 80, 16 and 16. The chosen window stays as it is, the rest is darkened by 7/16. No arrow, no colour change. Emerald's was read for its positions too ([pret](https://github.com/pret/pokeemerald/blob/master/src/main_menu.c)).
- Black 2 and White 2, measured on the small picture in [Nintendo's manual](https://csassets.nintendo.com/noaext/image/private/t_KA_PDF/DS_pokemon_white_2) (pictures): six equal bars, about 72 % of the width; dark grey with white capitals, the chosen one lighter with a turquoise edge; one big flat shape in pink and grey behind them. The menu has New Game, Mystery Gift, Unova Link, Wi-Fi Setting and Microphone Test ([StrategyWiki](https://strategywiki.org/wiki/Pok%C3%A9mon_Black_and_White_2/Opening), search).
- HeartGold and SoulSilver keep the menu open on the lower screen in two columns of four and three, with an X above it instead of "Exit". The Bag lists six things a page ([Bulbapedia](https://bulbapedia.bulbagarden.net/wiki/Menu), search). Some players liked it better than Black and White's C-Gear, which filled the lower screen even when it was off ([PokéCommunity](https://www.pokecommunity.com/threads/user-interfaces-and-touch-screens.305355), search).
- In FireRed, LeafGreen and Generation IV there is no main menu until there is a save (Bulbapedia, search).
- Explorers of Sky's top menu shows a Pokémon beside each entry, and new pictures behind it ([Wikipedia](https://en.wikipedia.org/wiki/Pok%C3%A9mon_Mystery_Dungeon:_Explorers_of_Sky), search).

**Used:** every mode one press from the menu; difficulty, map and map size chosen in place on the ready screen; the room code on the same screen; a live battle behind the title. Three rounds of new home screens were built and rejected; the title is the one from before the demo.

## 8. What looks professional, and what looks AI-made

2026-12-24 and 2026-12-25, after the owner said the home screens "all have the AI generated feel".

**Signs of AI**

- "Pixel art" that isn't: pixels off the grid or of different sizes (one test measured 26 to 32), blurred edges, several colours in one pixel, noise where edges should step ([developer's test](https://dev.to/handsupmin/why-ai-pixel-art-looks-fake-and-how-i-turned-it-into-real-pixel-art-5b1b), [r/PixelArt](https://redlib.ssps.io/r/PixelArt/comments/1k26vck/i_dont_use_ai/mns3gh6/?context=3), search). Too many shades, one per pixel ([itch.io](https://itch.io/post/10961015), search).
- It looks like the most likely answer instead of the most interesting one ([Creativepool](https://creativepool.com/bhiorns/articles/how-to-avoid-making-creative-work-that-looks-like-ai.35166), search; couldn't be opened). Made interfaces look "like every single UI you've ever encountered" ([Visily](https://www.visily.ai/?p=89825), search).
- No depth: no front, middle and back ([Sam Goree](https://samgoree.github.io/2025/07/11/Why_does_ai_art_look_like_that.html) or [Keith Kisser](https://medium.com/@keithkisser/why-does-all-ai-art-look-like-that-f74e2a9e1c87), search; the summary doesn't say which).
- Artists now leave rough edges and brush marks on purpose ([The Cool Down](https://www.thecooldown.com/green-tech/digital-artists-fighting-ai-look-rough-edged-brush-marks/), search).

**Signs of care**

- One shape everywhere. Beastieball is built from parallelograms with one fixed tilt, a slow pattern inside them, a small numbered palette and one kind of movement. "Our ideas are too complex to communicate via UI means they are inherently confusing." The price: strict shapes sometimes made facts harder to show ([Game Developer](https://www.gamedeveloper.com/art/deep-dive-developing-a-clear-and-consistent-visual-language-in-the-ui-of-beastieball), read).
- The interface belongs to the game's world: the wrong style looks off at once ([Mighty Bear Games](https://medium.com/mighty-bear-games/how-to-find-a-ui-theme-for-your-game-3dc7ce3599fb), search; couldn't be opened). Lettering carries place and time, as in Company of Heroes' film titles ([Space Ape Games](https://medium.com/the-space-ape-games-experience/video-game-typography-part-2-art-direction-39b69158a721), search).
- Order by size, colour, contrast and space, but not all at once ([ProBoxin](https://design.proboxin.com/game-ui-design-best-practices-indie-developers/), search). Keep one or two colours for the interface only, as Uncharted 4 and MTG Arena do ([Don Xu](https://medium.com/@donxu29/review-art-direction-for-aaa-ui-d5f82ab0005b), search; couldn't be opened).
- Small teams win with one clear style, not with detail ([AGFRAG](https://agfrag.com/research/articles/art-of-indie-game-design/), search).
- Frames: carve the corners, keep the edges plain, because the edges are stretched ([Layer](https://layer.ai/use-cases/game-ui-kit), search). Games keep materials and textures longer than apps do, because they belong to the world ([Aalto thesis](https://aaltodoc.aalto.fi/server/api/core/bitstreams/8d4e206c-198c-46dc-b78c-195a788e659c/content), search).
- Pixel interface kits are made of one small tile that is cut in nine and stretched ([Kenney](https://opengameart.org/content/pixel-ui-pack-750-assets), [unTied Games](https://untiedgames.itch.io/royal-rpg-pixel-art-gui), search). None was used.

**Used:** the list "What makes it look like a big studio made it" in [Game-UI.md](Game-UI.md). It comes from studying the screens in 9, not from an article.

## 9. Games whose screens were studied

Real screenshots, looked at to learn how they are built. Nothing was copied into the game. What came of each is in [Game-UI.md](Game-UI.md) and [RTS-Polish.md](RTS-Polish.md); all styles made from them were removed again (2026-12-27 and 2026-12-28).

**Strategy games** (2026-12-24 to 2026-12-26)

| Game | Pictures from | What it really does |
|---|---|---|
| StarCraft II | [Interface In Game](https://interfaceingame.com/games/starcraft-ii-legacy-of-the-void/) | menu in a column at the left, the screen beside it, a grid of portraits, one orange READY; in a match resources top right, map bottom left, an 8 × 3 grid of units coloured by health |
| StarCraft and Remastered | one picture at [Classic DOS Games](https://classicdosgames.com/game/StarCraft.html), eight files from [Mic](https://mic.com/articles/172288/star-craft-remastered-see-how-the-remaster-compares-to-the-original-in-6-screenshots) | bolted steel round black screens, all order symbols in one yellow, green names and numbers, health in small blocks. Its main menu was never found |
| Northgard | [Interface In Game](https://interfaceingame.com/games/northgard/), [Steam](https://store.steampowered.com/app/466560/) | thin bar on top with income beside each stock; one Build button with every building in named groups; army and workers always listed |
| Against the Storm | [Interface In Game](https://interfaceingame.com/games/against-the-storm/) | a small panel at a resource: what is left and who works there |
| Company of Heroes 2 | [Interface In Game](https://interfaceingame.com/games/company-of-heroes-2/) | an ordinary menu at one side over a strong picture |
| Total War: Warhammer II | [Interface In Game](https://interfaceingame.com/games/total-war-warhammer-ii/) | a card for every regiment with health, number and what it is doing |
| Age of Empires IV | [Steam](https://store.steampowered.com/app/1466860/) | slate-blue panels, thin gold lines, white numbers, resources close to the orders |
| Songs of Conquest | [Steam](https://store.steampowered.com/app/867210/) | violet-black panels with grey carved stone corners, a number under each unit |
| Wargroove and Wargroove 2 | [Interface In Game](https://interfaceingame.com/games/wargroove/), Steam ([1](https://store.steampowered.com/app/607050/), [2](https://store.steampowered.com/app/1346020/)) | chipped pale stone with a heavy outline, cream inside, plum ribbon with the name; the chosen row turns brown |
| Into the Breach | [Interface In Game](https://interfaceingame.com/games/into-the-breach/), [Steam](https://store.steampowered.com/app/590380/) | flat blue-black with one line, one cut corner, health in blocks, one colour that means "act here" |
| Bad North | [Interface In Game](https://interfaceingame.com/games/bad-north/) | almost nothing: flags, one yellow |
| Endless Space 2, Frostpunk, Mini Metro, Hades | Interface In Game | Endless Space 2: columns of thin lines. Mini Metro: circles on a line. Nothing was taken from the other two |

**Rich pixel and painted games** (2026-12-25 to 2026-12-28, from Steam)

| Game | What it really does |
|---|---|
| [Sea of Stars](https://store.steampowered.com/app/1244090/) | navy plates with one exact light line, pixel capitals, thin warm health bars |
| [Triangle Strategy](https://store.steampowered.com/app/1850510/), [Octopath Traveler II](https://store.steampowered.com/app/1971650/) | header strips, thin lines, the chosen row filled with light; a calm, dark interface over a rich world |
| [Stardew Valley](https://store.steampowered.com/app/413150/) | orange planks with nailed corners round tan paper, name on a plaque |
| [Blasphemous](https://store.steampowered.com/app/774361/) | hair-thin gold lines, worked corners, old letters for names only, deep red |
| [Moonlighter](https://store.steampowered.com/app/606150/) | a notebook: stacked cream pages, green bookmarks, items on flat squares with the number in the corner, the chosen one held by four corners |
| [Loop Hero](https://store.steampowered.com/app/1282730/) | cracked grey stone round dark red cloth, items on blue, orange and sand squares, heavy capitals |
| [Shovel Knight](https://store.steampowered.com/app/250760/) | black panels in white filigree, capitals, labels between dashes, life as bubbles |
| [Chained Echoes](https://store.steampowered.com/app/1229240/) | dark blue with one thin gold line that curls at the corners, name on a red ribbon, order of turns in diamonds |
| [CrossCode](https://store.steampowered.com/app/368340/) | black slanted strips in the corners, a diamond badge, thin bars. Little interface |
| [Coromon](https://store.steampowered.com/app/1218210/) | dark plates with the level on a tag in the type's colour, thin bars, a column of navy keys. Not used |
| [Cassette Beasts](https://store.steampowered.com/app/1321440/) | purple and white angular cards, buttons like a tape deck. Its interface isn't pixel art |
| [Eastward](https://store.steampowered.com/app/977880/) | hearts, dark number tags, a cream bubble: almost no interface, so replaced by Moonlighter |
| [Owlboy](https://store.steampowered.com/app/115800/) | a cream bubble and one bar: almost no interface, so replaced by Loop Hero |

**Pokémon and Nintendo**

| Game | Pictures from | What it really does |
|---|---|---|
| Red and Blue | [Cubed3](https://www.cubed3.com/games/reviews/game-boy/pokemon-red-blue), graphics in [pret/pokered](https://github.com/pret/pokered) | four shades, double-lined box with a knob in each corner, rail of small squares, bracket with an arrow under the HP bar |
| FireRed and LeafGreen | [RPGFan](https://www.rpgfan.com/gallery/pokemon-firered-leafgreen-screenshots/), [pret/pokefirered](https://github.com/pret/pokefirered) | cream battle boxes with a shadow leaning right, orange HP tag; white menu in a violet frame; navy message box with a gold edge; window tiles of 24 × 24 pixels, lighter at the top left |
| Ruby, Sapphire and Emerald | Serebii ([PokéNav](https://www.serebii.net/rubysapphire/pokenav.shtml), [contests](https://www.serebii.net/rubysapphire/contests.shtml), [Emerald](https://www.serebii.net/emerald/pics.shtml)), [pret/pokeemerald](https://github.com/pret/pokeemerald) | the PokéNav: orange strips, lilac dots, coloured slabs that run off the edge, capitals with a hard shadow; blue bars in the party screen |
| Diamond | [Nintendo's manual](https://csassets.nintendo.com/noaext/image/private/t_KA_PDF/DS_Pokemon_Diamond) | one huge key with a ring, three coloured keys below. The Pokétch: a watch with a dot screen; 25 apps, 4 from the start ([Bulbapedia](https://bulbapedia.bulbagarden.net/wiki/Pok%C3%A9tch_Corp.), search) |
| HeartGold and SoulSilver | [Nintendo's manual](https://csassets.nintendo.com/noaext/image/private/t_KA_PDF/DS_Pokemon_HeartGold) | keys in two flat tones split across the middle, coloured by meaning (FIGHT red, BAG orange, POKéMON green, RUN blue); green party plates on teal stripes |
| Black | [Nintendo's manual](https://csassets.nintendo.com/noaext/image/private/t_KA_PDF/DS_pokemon_black) | black plates with a cut corner on white squared paper, slanted ends, red |
| Mystery Dungeon: Explorers of Sky | [RPGFan](https://www.rpgfan.com/gallery/pokemon-mystery-dungeon-explorers-of-sky-screenshots/), [Serebii](https://www.serebii.net/dungeonsky/pics.shtml), Nintendo's manual | near-black glass in a bright round frame, names in light blue, a white rule under a heading, orange HP |
| Conquest | [RPGFan](https://www.rpgfan.com/gallery/pokemon-conquest-screenshots/), [Serebii](https://www.serebii.net/nobunaga/pics.shtml) | paper with a lattice and gold flecks, slanted navy banners between gold lines (crimson for the enemy), violet keys with a thick shadow |
| Ranger | [Serebii](https://www.serebii.net/ranger/pics.shtml), [Nintendo's manual](https://csassets.nintendo.com/noaext/image/private/t_KA_PDF/DS_Pokemon_Ranger) | red gadget with a glass eye in a gold ring, cells of energy, white cards in grey metal, green striped list, orange clock |
| Let's Go, Pikachu! | [Interface In Game](https://interfaceingame.com/games/pokemon-lets-go-pikachu/) | menu picture seen among the main menus |
| Legends: Z-A | [legends.pokemon.com](https://legends.pokemon.com/en-us/) | see-through dark panels, narrow white letters, cyan for you and pink-red for the enemy, thick green health bar, party as square portraits, moves as diamonds in their type's colour |
| UNITE | [unite.pokemon.com](https://unite.pokemon.com/en-us/) | its site shows almost no interface |
| PokéRogue (a fan game) | [Retro Dodo](https://retrododo.com/pokerogue-is-an-unmissable-pokemon-roguelite-and-its-free-to-play-in-your-browser), window tiles in [its assets](https://github.com/pagefaultgames/pokerogue-assets) | plum-dark windows in a red frame, names on slanted grey tabs, six-sided battle plates, symbols free on a dotted board |
| Advance Wars | [Hardcore Gaming 101](https://hardcoregaming101.net/advance-wars/), [Nintendo's Dual Strike manual](https://csassets.nintendo.com/noaext/image/private/t_KA_PDF/DS_Advance_Wars_Dual_Strike) | striped panels in the side's colour, black outline and hard shadow, headings in outlined capitals on the edge, health in yellow cells, a window with facts on the unit under the cursor |
| Fire Emblem (The Blazing Blade, The Sacred Stones) | RPGFan ([1](https://www.rpgfan.com/gallery/fire-emblem-screenshots/), [2](https://www.rpgfan.com/gallery/fire-emblem-the-sacred-stones-screenshots/)) | blue window woven in stripes with a tan and gold edge, yellow labels, health as a fine comb, red for the other side, a pointing glove |

**From the text about them** (search): PokéRogue is said to feel like the Game Boy Advance games ([Smilebox](https://www.smilebox.co.za/pokerogue-review-the-ultimate-browser-based-pokemon-roguelike-experience/)); its level number turns red at the limit, a boss's HP bar has segments, and holding a key shows more facts ([its wiki](https://wiki.pokerogue.net/guides:new_player_guide)). Pokémon games offer 8 window frames in Generation II, 20 in Ruby, Sapphire and Emerald, 10 in FireRed and LeafGreen ([PokéCommunity](https://www.pokecommunity.com/threads/window-frames.424391/latest)). Conquest's 17 kingdoms each have a battlefield for their type, and its interface was praised as clean ([Worthplaying](https://worthplaying.com/article/2012/5/3/news/85994-pokmon-conquest-nds-new-screens)). StarCraft Remastered's consoles were redrawn in HD by an artist, but his weren't used ([ArtStation](https://danapull.artstation.com/projects/9m1kEv)). In Advance Wars a player wished the menus stood at the side so they wouldn't cover the map ([MobyGames](https://www.mobygames.com/game/4990/advance-wars)).

**Fetched but not looked at:** Stormgate, Company of Heroes 3, Graveyard Keeper, Tooth and Tail. A search for The Fertile Crescent brought a different game.

## 10. Fonts, symbols and art

Checked for licence and use. **In the game now:** Galmuri 9, Pixelify Sans, Jersey 15 and the PMD sprites. The rest was tried and removed.

| What | By | Licence |
|---|---|---|
| PMD sprites and portraits ([SpriteCollab](https://github.com/PMDCollab/SpriteCollab)), its list read on 2026-12-23 for the whole Normal roster. No finished Mega Audino was found, so it uses Audino's | many artists | each credited in [CREDITS.md](../CREDITS.md) |
| Galmuri 7, 9, 11, 11 Bold, 14 ([quiple](https://github.com/quiple/galmuri)), pixel letters with Korean. Sharp only at the sizes they were drawn for | Lee Minseo | OFL 1.1 |
| Pixelify Sans ([source](https://github.com/eifetx/Pixelify-Sans)) | The Pixelify Sans Project Authors | OFL 1.1 |
| Jersey 10, Jersey 15 ([source](https://github.com/scfried/soft-type-jersey)), Jacquard 12 ([source](https://github.com/scfried/soft-type-jacquard)) | Sarah Cadigan-Fried | OFL 1.1 |
| Silkscreen; Press Start 2P; VT323; DotGothic16 ([source](https://github.com/fontworks-fonts/DotGothic16)) | Jason Kottke; CodeMan38; Peter Hull; Fontworks | OFL 1.1 |
| Alegreya Sans SC, Barlow Semi Condensed, Spectral, Archivo, Overpass, Source Sans 3 (smooth) | named in the credits of commit `7035409` | OFL 1.1 |
| [game-icons.net](https://game-icons.net), 4,133 symbols | Lorc, Delapouite and others | CC BY 3.0 |
| [PokéRogue's assets](https://github.com/pagefaultgames/pokerogue-assets) | its makers | CC BY-NC-SA 4.0, and some files without any licence: **not usable for us** |

**Background pictures for the title** (2026-12-24, [OpenGameArt](https://opengameart.org) pages read, some previews looked at, none used): CC0: [Forest Background](https://opengameart.org/content/forest-background), [Tall Forest](https://opengameart.org/content/sunnyland-tall-forest-environment), [Mountain at Dusk](https://opengameart.org/content/mountain-at-dusk-background), [Country Side](https://opengameart.org/content/country-side-platform-tiles), [Magic Cliffs](https://opengameart.org/content/magic-cliffs-environment), [Sunny Land](https://opengameart.org/content/sunny-land-2d-pixel-art-pack), [Warped City](https://opengameart.org/content/warped-city) (all ansimuz), [Clouds and Mountains](https://opengameart.org/content/background-clouds-and-mountains-parallax) (FabinhoSC). CC BY 4.0: [Multilayer backgrounds](https://opengameart.org/content/multilayer-scroll-backgrounds) (Vircon32). CC BY-SA 3.0: [Grassland Tileset](https://opengameart.org/content/grassland-tileset) (Clint Bellanger).

On itch.io (search): [Quantum Quasar](https://quantum-quasar-studio.itch.io/pixel-art-landscapes), [NinjaGame_Dev](https://ninjagame-dev.itch.io/15-free-128x128-handpixeled-backgrounds), [floreswa](https://floreswa.itch.io/pixel-art-backgrounds), [FantasyLandscapes](https://fantasylandscapes.itch.io/pixel-art-landscapes), [CaptainSkolot](https://captainskolot.itch.io/4-pastel-fantasy-landscapes-pixel-art-background-pack), [inking](https://inking.itch.io/4-mountain-backgrounds-assets-pixelart-pixel-art-asset-pack), [Pine Hills](https://myaumya.itch.io/pine-hills-background). Free with different conditions; each licence must be read first.

## 11. Looked for and not found

- **Dawn of War (2004):** price of the tier upgrades, average match length, official tables. Everything here is players' reports.
- **Warcraft III:** when the second tier is usually reached, how gold and lumber prices relate, its computer scripts, an article on why its interface works.
- **StarCraft:** average unspent resources by league, income by minute in professional matches, supply at minute 5 in Brood War, a picture of the 1998 main menu.
- **Why players let resources pile up:** no source answers it.
- **Interfaces:** exact sizes and positions of any real RTS interface; a talk by Blizzard or Relic only about the interface; the lobby screens of Warcraft III and Company of Heroes 3; how Company of Heroes on iPad or Warcraft Rumble place their buttons; an official Pokémon UNITE interface guide; anything on Pokémon Champions.
- **Maps:** sizes of bases and ramps in tiles from a source that could be opened; guides for Pokémon maps that could be opened.
- **Pokémon:** an official Emerald, Ruby or Red and Blue manual, pictures of PokéRogue on its own wiki.

**Sites that refuse automatic reading** (respected, not worked around): Liquipedia, TL.net, Bulbapedia, PokéCommunity, StrategyWiki, MobyGames, The Cutting Room Floor, Spriters Resource, Giant Bomb, Game UI Database, Medium, Creativepool, GameFAQs, Hive Workshop (error), PokéRogue's wiki, the 0 A.D. wiki, Eevee Expo, Envato Tuts+; RPGFan at times.

## 12. Every search

83 searches, as they were typed. The number is the topic above that uses it.

**2026-12-23**

| # | Search | Topic | What came of it |
|---|---|---|---|
| 1 | Dawn of War reinforce cost per squad member reinforcement time strategic point capture time listening post mechanics | 3 | Only Dawn of War III and IV give prices. No capture times |
| 2 | StarCraft Brood War worker mining rate minerals per minute per SCV saturation workers per patch Liquipedia | 3 | Forum tests; the Brood War page itself didn't come up |
| 3 | Warcraft III Keep Castle upgrade cost time gold lumber build time Altar hero Town Hall classic.battle.net | 3 | Two sources with very different prices for the Keep |
| 4 | deterministic lockstep RTS command delay turn length input latency "1500 archers" peer to peer WebRTC data channel best practice | 1 | Good on delay and turns; nothing on WebRTC |
| 5 | RTS AI opponent design build order attack waves army strength retreat threshold StarCraft Warcraft 3 AI scripting expansion timing | 2 | Attack waves and retreat; nothing on Warcraft III's computer |

**2026-12-24**

| # | Search | Topic | What came of it |
|---|---|---|---|
| 6 | RTS game UI design best practices command card HUD information hierarchy StarCraft II Age of Empires IV analysis | 6 | Opinions and one good article |
| 7 | Age of Empires IV villager count per resource HUD idle villager button economy UI ages explained | 6 | Idle villager button and worker counts, from forums |
| 8 | StarCraft II worker saturation display 16/16 over town hall idle worker button rally auto cast economy UI improvements | 4, 6 | Workers per base; Blizzard's reasons for its counter |
| 9 | StarCraft II main menu redesign UI home screen lobby versus co-op design navigation Blizzard | 7 | Blizzard's two articles on its menus |
| 10 | Stormgate quick macro panel top bar build units without selecting buildings UI | 6 | The plan for Stormgate's build panel |
| 11 | Northgard UI territory building resource tooltip production per worker economy interface review city builder RTS | 6 | Income beside each stock; nothing on buildings |
| 12 | procedural RTS map generation fairness symmetric StarCraft maps search-based Togelius expansions ramps chokepoints | 5 | The papers by Togelius and others |
| 13 | Age of Empires II random map script player lands clumps forests elevation cliffs design guide natural looking map | 5 | The order in which Age of Empires II builds a map |
| 14 | Red Blob Games terrain generation noise moisture elevation biomes rivers polygon map island drainage | 5 | Red Blob Games' articles |
| 15 | StarCraft map making design guide natural expansion main size choke width visual clarity negative space decoration TL.net | 5 | TL.net threads, which then refused to open |
| 16 | Pokémon Black White Platinum route map design tile mapping tips natural trees grass avoid messy Relic Castle | 5 | A few tips; the guides refused to open |
| 17 | real-time strategy touch controls iPad Company of Heroes Northgard mobile UI command wheel design lessons | 6 | The iPad paper, ROME: Total War, Apple |
| 18 | Pokémon Black White 2 title menu UI C-Gear clean interface design Pokémon Unite lobby UI analysis | 7 | Opinions on the C-Gear; nothing on UNITE |
| 19 | Anno 1800 production chain statistics UI warnings building status icons readable economy feedback design | 6 | What players miss in Anno 1800, and its designers' aims |
| 20 | Age of Empires IV HUD resource panel shows villagers gathering each resource, global build queue, production panel, tooltip counters explained | 6 | Worker counts and one shared queue |
| 21 | Beyond All Reason RTS economy UI metal energy bar income expense tooltip build menu design | 6 | Income before stock, plus and minus colours |
| 22 | Company of Heroes 3 OR Dawn of War III skirmish lobby screen player slots map preview ready button UI feedback players | 7 | Choices that open in the lobby; no lobby screens |
| 23 | Brood War building placement grid creep range indicators why new players struggle RTS onboarding economy macro readability | 6 | What is hard for beginners in Brood War |
| 24 | They Are Billions OR Stronghold OR Settlers building info panel radius workers needed production rate UI feedback logistics visible economy design | 6 | Building panels of The Settlers, Timberborn, Civilization VII |
| 25 | game terrain art direction readability composition "rule of" clustering props forests natural distribution level design environment large medium small shapes | 5 | Calm surfaces, forests in groups |
| 26 | Pokémon Unite OR "Pokémon Champions" OR "Pokémon Legends Z-A" menu UI design lobby screen game ui database | 6 | Opinions on UNITE's menus; nothing on Champions or Legends: Z-A |
| 27 | Age of Empires IV main menu home screen layout tabs single player multiplayer left column background scene screenshot description UI | 7 | No description of the menu |
| 28 | Warcraft III custom game lobby screen layout player slots left map preview right start button; Reforged menu redesign | 7 | How a custom game is made; not what the screen looks like |
| 29 | game main menu design composition focal point logo key art background menu placement lessons UI artist breakdown | 7 | General advice on menus |
| 30 | Warcraft III main menu design chains panels animated background scene glue screen UI Reforged main menu review | 7 | Players' criticism of Reforged's menu |
| 31 | Pokémon HeartGold SoulSilver Black White main menu touch screen UI design analysis title screen continue panel interface | 7 | How HeartGold's lower screen works |
| 32 | Age of Empires IV OR "Age of Empires II Definitive Edition" main menu UI design home screen redesign players feedback layout | 7 | Complaints about Age of Empires II's new menu |
| 33 | pixel art strategy game main menu UI Wargroove Advance Wars Into the Breach title screen menu interface in game screenshots | 9 | Galleries only |
| 34 | Pokémon Mystery Dungeon Explorers of Sky title screen top menu interface wood frame UI screenshots | 7, 9 | Text about the top menu, no pictures |
| 35 | OpenGameArt pixel art landscape background CC0 OR CC-BY parallax forest mountains hand drawn 16-bit | 10 | Free backgrounds and their licences |
| 36 | itch.io free pixel art background landscape pack license commercial use credit artist parallax valley field | 10 | Free backgrounds and their licences |
| 37 | Pokémon Emerald FireRed main menu screen CONTINUE NEW GAME OPTION window frame screenshot layout pret decompilation main_menu.c | 7 | Pointed to the fan-made source |
| 38 | Pokémon Black 2 White 2 main menu Continue New Game Mystery Gift Unova Link screen screenshot layout | 7 | The list of entries and Nintendo's manual |
| 39 | StarCraft Brood War main menu screenshot Single Player Multiplayer Campaign Editor layout original 1998 main menu design | 9 | Nothing on the menu of 1998 |
| 40 | why pixel art looks AI generated tells flat design game UI "looks AI" gradient outline logo artists feedback avoid | 8 | Signs of made pixel art |
| 41 | Pokémon FireRed main menu "CONTINUE" "PLAYER" "TIME" "BADGES" "MYSTERY GIFT" screenshot png | 7 | Galleries that refused to open |
| 42 | StarCraft 1998 main menu screenshot image archive.org OR wikimedia "Single Player" "Multiplayer" "Campaign Editor" "Intro" "Credits" "Exit" | 9 | One picture site; still no menu |

**2026-12-25**

| # | Search | Topic | What came of it |
|---|---|---|---|
| 43 | PokéRogue UI theme window frames legacy default theme design interface pixel font emerald window skin | 9 | Number of window frames in each game |
| 44 | pixel art game UI kit window frame button palette principles limited palette 9-slice readable pixel interface best examples | 8 | Kits to buy; no rules for readable pixels |
| 45 | Pokémon Diamond Pearl Pokétch screen digital watch green LCD screenshot apps design | 9 | The Pokétch's apps |
| 46 | Advance Wars GBA user interface screenshot unit info HUD font tags design interfaceingame OR archive | 9 | The DS manual; nothing on the first game's screens |
| 47 | best strategy game UI design praised HUD minimal readable Age of Empires IV UI design article typography gold lines Relic | 6 | Forum opinions on Age of Empires IV's look |
| 48 | Stormgate OR "Tempest Rising" OR "Battle Aces" RTS HUD redesign UI developer blog compact interface readability feedback | 11 | Nothing on the interface of these three games |
| 49 | game UI looks AI generated OR generic criticism what makes good game UI art direction distinctive typography shape language Persona 5 Hades Into the Breach | 8 | Beastieball, and matching the game's world |
| 50 | RTS game UI design principles HUD layout minimap command card selection panel resource bar StarCraft II UI designer interview | 6, 7 | The interview with StarCraft II's designers, an open plan for an interface kit |
| 51 | StarCraft II user interface design GDC talk OR postmortem Dustin Browder UI "interface" command card console design decisions | 6 | Browder's talk, which isn't about the interface |
| 52 | Age of Empires IV UI UX design Relic designer explains HUD layout bottom panel readability accessibility article | 6 | Kevin Hustler's page; the official help for players with disabilities |
| 53 | what makes AAA game UI look polished vs indie amateur UI art hierarchy materials frame texture motion consistency game UI artist | 8 | General advice for small teams |
| 54 | RTS on tablet touch interface design Company of Heroes iPad UI Feral OR "Northgard mobile" OR "Iron Marines" OR "Warcraft Rumble" command panel radial how it works | 6 | The iPad paper and a review of touch games |
| 55 | Company of Heroes 3 UI devblog HUD redesign player feedback command panel tactical map icons "user interface" Relic changes | 6 | The redone symbols of Company of Heroes 3 |
| 56 | Stormgate UI top bar quick macro panel build from anywhere HUD explained how it works buttons hotkeys Frost Giant interface feedback "quick macro" | 6 | Stormgate dropped its top bar |
| 57 | game UI artist breakdown strategy game HUD materials ornament frames Warcraft III Reforged OR "Total War" OR "Heroes of the Storm" UI art process portfolio case study | 8 | How stretchable frames are built |
| 58 | Pokémon UNITE UI design HUD main menu lobby design analysis OR breakdown; Pokémon Champions battle UI menu design | 6 | Very mixed opinions on UNITE |
| 59 | games user research strategy game interface "visual hierarchy" HUD information overload study RTS eye tracking minimap attention where players look | 6 | Studies on where players look |
| 60 | StarCraft II main menu home screen layout Versus Campaign Co-op tabs navigation bar redesign "Legacy of the Void" UI menu explained; Age of Empires IV main menu information architecture | 7 | StarCraft II's menu as it is today |
| 61 | video game UI art direction talk lessons texture ornament flat vs skeuomorphic frames "UI art" Blizzard Hearthstone OR Overwatch OR "Diablo IV" designers explain craft tactile materials | 8 | A thesis on textured and flat interfaces; no talks |
| 62 | Warcraft III interface command card 4x3 layout hero portrait inventory console explained why good UI RTS classic analysis player opinions Reforged UI criticism | 6 | One forum thread on the 4 × 3 grid; no analysis |
| 63 | game title screen main menu design analysis big budget games key art composition live 3D background menu hierarchy what makes a good strategy game main menu | 7 | Three to five choices, clear order |
| 64 | Pokémon UNITE how to play official in-game screen HUD minimap moves buttons battle screen explained screenshot | 6 | The parts of UNITE's match screen |

**2026-12-26**

| # | Search | Topic | What came of it |
|---|---|---|---|
| 65 | StarCraft Remastered screenshot Terran console HUD command card pixel interface Steam OR official screenshots | 9 | The unused HD consoles; the article with pictures |
| 66 | StarCraft 2 mineral income per minute per worker 16 workers saturation SCV payback time vespene gas income per minute Legacy of the Void numbers Liquipedia resources | 4 | Income per worker in StarCraft II |
| 67 | StarCraft Brood War mining rate minerals per minute per SCV gas 103 per trip income one base economy numbers build timing supply at 5 minutes | 4 | Income per worker and gas in Brood War |
| 68 | Dawn of War requisition per minute strategic point listening post income rate power generator cost squad cost upkeep numbers Soulstorm OR Dark Crusade economy guide | 4 | Players' numbers for points and generators |
| 69 | RTS economy balance design how to balance resource gathering cost worker payback time exponential growth pacing game design article tension macro floating resources | 4 | Paying back, sunk costs |
| 70 | Warcraft III upkeep gold income per minute per peasant 10 gold trip creeping tier 2 timing keep cost; Company of Heroes manpower upkeep per squad formula | 4 | Upkeep in Warcraft III and Company of Heroes |
| 71 | StarCraft 2 pro build order timing table minute lair spire third base timing legacy of the void income by minute "minerals per minute" average unspent resources by league spending quotient | 4 | One opening with times; nothing on income or leagues |
| 72 | Dawn of War Dark Crusade tier 2 tier 3 timing minutes requisition income competitive power cost of tier upgrade squad reinforce average game length space marine build order timing | 4 | Guides with times for a few races; no tier prices |
| 73 | Warcraft 3 1v1 average game length tier 2 timing minutes gold income per minute per base 5 peasants upkeep unit cost gold lumber ratio | 4 | Match length; nothing on tiers or price relations |

**2026-12-27**

| # | Search | Topic | What came of it |
|---|---|---|---|
| 74 | Pokémon Conquest DS screenshots battle interface menu kingdom | 9 | Galleries, praise for the interface |
| 75 | Pokémon Mystery Dungeon Explorers of Sky screenshots menu window dungeon interface nintendo press | 9 | Galleries |
| 76 | Pokémon HeartGold SoulSilver bottom screen touch menu screenshots party bag interface | 7, 9 | Text on the lower screen, no pictures |

**2026-12-28**

| # | Search | Topic | What came of it |
|---|---|---|---|
| 77 | Advance Wars GBA screenshots gallery battle map unit info CO power interface | 9 | The page whose pictures were used |
| 78 | Pokémon FireRed LeafGreen screenshots gallery party menu bag battle GBA | 9 | Galleries |
| 79 | Pokémon Emerald GBA screenshots PokéNav condition screen battle menu summary screen gallery | 9 | Serebii's pages |
| 80 | Pokémon Emerald Version instruction manual PDF Nintendo Game Boy Advance PokéNav screens | 9 | No official manual |
| 81 | PokéRogue screenshots battle UI starter select modifier shop screen | 9 | Text on the screens, no pictures |
| 82 | Pokémon Red Blue Game Boy battle menu screenshots gallery status screen | 9 | Galleries |
| 83 | PokéRogue review screenshots battle interface images | 9 | Text on the battle screen |

## 13. Every page opened

87 pages: 39 read, 13 partly read, 35 that couldn't be opened or gave nothing useful.

**2026-12-24**

| Page | |
|---|---|
| <https://um.edu.mt/library/oar/bitstream/123456789/22906/3/ControllableProceduralMapGeneration.pdf> | partly read (sections 3 to 7) |
| <https://tl.net/forum/sc2-maps/319776-map-design-understanding-choke-points> | **not opened** (browser check) |
| <https://news.blizzard.com/en-us/article/19911221/ii> | read |
| <https://news.blizzard.com/en-gb/starcraft2/10054118/heart-of-the-swarm-ui-update> | read |
| <https://www.gamedeveloper.com/design/ui-strategy-game-design-dos-and-don-ts> | read |
| <https://wildfiregames.com/forum/topic/20194-interview-let’s-talk-rts-user-interface-part-1> | partly read (the end as a summary) |
| <https://feralinteractive.com/en/news/685> | **not opened** (the site showed its news list instead) |
| <https://daily.pokecommunity.com/2017/09/14/fangame-tutorials-mapping-routes> | **not opened** (refused) |
| <https://daily.pokecommunity.com/2016/12/04/make-maps-stand> | **not opened** (refused) |
| <https://www.pokecommunity.com/threads/pok-mapping-101-and-how-to.62926> | **not opened** (refused) |
| <https://eeveeexpo.com/goto/post?id=3788> | **not opened** (browser check) |
| <https://www.redblobgames.com/maps/terrain-from-noise/> | read |
| <https://www.redblobgames.com/maps/mapgen4/> | read |
| <https://trac.wildfiregames.com/wiki/Random_Map_Generator_Internals> | **not opened** (browser check) |
| <https://docs.racket-lang.org/aoe2-rms/sections.html> | read |
| <https://docs.racket-lang.org/aoe2-rms/blocks.html> | read |
| <https://docs.racket-lang.org/aoe2-rms/attributes.html> | partly read (the start; the rest as a summary) |
| <https://code.tutsplus.com/starcraft-ii-level-design-introduction-and-melee-maps--gamedev-3304t> | **not opened** (refused) |
| <https://tl.net/forum/sc2-maps/302201-map-design-understanding-the-main-nat-third> | **not opened** (browser check) |
| <https://tl.net/forum/sc2-maps/191556-proportions> | **not opened** (browser check) |
| <https://news.blizzard.com/en-us/article/20521249/mastering-mapmaking-part-two> | read |
| <https://www.gamedeveloper.com/art/art-tips-for-building-forests> | read |
| <https://80.lv/articles/environment-design-modularity-color-composition/> | read |
| <https://simblob.blogspot.com/2010/09/polygon-map-generation-part-3.html> | partly read (the end as a summary) |
| <https://wiki.hiveworkshop.com/index.php/Making_Melee_Maps> | **not opened** (site error, tried twice) |
| <https://staredit.net/8607/> | read |
| <https://simblob.blogspot.com/2010/09/polygon-map-generation-part-2.html> | partly read (the end as a summary) |
| <https://simblob.blogspot.com/2010/09/polygon-map-generation-part-1.html> | partly read (the end as a summary) |
| <https://www.gamesradar.com/the-hidden-value-of-video-game-main-menus-and-the-design-secrets-that-compel-you-to-hit-play> | **not opened** (only the title came) |
| <https://www.gamedeveloper.com/design/setting-the-tone-main-menus-are-the-game> | read |
| <https://www.popmatters.com/182374-a-good-menu-sets-the-mood-part-5-2495654564.html> | read |
| <https://mysterydungeonwiki.com/wiki/Explorers_of_Sky:Top_Menu> | **not opened** (browser check) |
| <https://forums.ageofempires.com/t/new-main-menu-and-user-interface/108580> | partly read (first page of the thread) |
| <https://us.forums.blizzard.com/en/warcraft3/t/new-ui-sucks/24872> | read |
| <https://bulbapedia.bulbagarden.net/wiki/Title_menu> | **not opened** (refused) |
| <https://www.gamedeveloper.com/design/thematic-storytelling-through-menu-design> | read |
| <https://interfaceingame.com/games/starcraft-ii-legacy-of-the-void/> | read |
| <https://interfaceingame.com/games/northgard/> | **not opened** (loading page only; its pictures were fetched directly) |
| <https://interfaceingame.com/games/wargroove/> | read |

**2026-12-25**

| Page | |
|---|---|
| <https://www.gamedeveloper.com/art/deep-dive-developing-a-clear-and-consistent-visual-language-in-the-ui-of-beastieball> | read |
| <https://medium.com/mighty-bear-games/how-to-find-a-ui-theme-for-your-game-3dc7ce3599fb> | **not opened** (refused) |
| <https://creativepool.com/bhiorns/articles/how-to-avoid-making-creative-work-that-looks-like-ai.35166> | **not opened** (refused) |
| <https://forums.ageofempires.com/t/ui-icons-traffic-signs/134362> | partly read (first page of the thread) |
| <https://forums.ageofempires.com/t/first-look-at-the-ui/249358> | read |
| <https://kevinhustler.me/aoe4> | read |
| <https://tl.net/forum/starcraft-2/447731-starcraft-compact-ui-concept> | **not opened** (browser check) |
| <https://screenrant.com/starcraft-2-developer-interview-10th-anniversary/> | partly read (the end as a summary) |
| <https://medium.com/@donxu29/review-art-direction-for-aaa-ui-d5f82ab0005b> | **not opened** (refused) |
| <https://steamcommunity.com/app/1466860/discussions/0/4765458943363669098/> | read |
| <https://forums.ageofempires.com/t/ui-selection-panel-and-other-mindless-ui-decisions/176394> | partly read (first page of the thread) |
| <https://users.soe.ucsc.edu/~fire/resources/Holloway2011OneHandedInterfaceForMultitouchEnabledRTS.pdf> | read |
| <https://www.awn.com/blog/building-real-time-strategy-games-mobile-devices> | **not opened** (refused) |
| <https://strategygame.org/best-mobile-real-time-strategy-games-for-touch/> | read |
| <https://publications.lib.chalmers.se/records/fulltext/224247/224247.pdf> | **not opened** (184-page file, saved but never read) |
| <https://github.com/rluders/cohors/issues/401> | read |
| <https://caniplaythat.com/2023/08/25/age-of-empires-iv-on-console-adds-accessibility-with-new-controls/> | read |
| <https://liquipedia.net/starcraft2/Heads-up_display> | **not opened** (refused) |
| <https://liquipedia.net/warcraft/User_Interface> | **not opened** (refused) |
| <https://www.stormgatenexus.com/article/user-interface-breakdown> | **not opened** (gone) |
| <https://zhenyi.gibber.blog/the-user-interface-of-stormgate> | read |
| <https://link.springer.com/chapter/10.1007/978-3-031-05637-6_22> | **not opened** (site error, tried three times) |
| <https://arxiv.org/html/2607.17151v1> | partly read (the start; the rest as a summary) |
| <https://www.strategyturk.com/company-of-heroes-3te-ux-ui-genel-bakis/> | **not opened** (refused) |
| <https://retrostylegames.com/blog/analyzing-company-of-heroes-3-game-design/> | read |
| <https://medium.com/my-games-company/heads-up-an-in-depth-dissection-of-one-of-the-most-important-gaming-ui-elements-the-hud-6aa139510804> | **not opened** (refused) |
| <https://www.gamepressure.com/age-of-empires-iv/user-interface/z2f048> | read |
| <https://github.com/seanslayer7811/starcraft2-access> | **not opened** (gone) |
| <https://github.com/seanslayer7811/aoe4-access> | **not opened** (gone) |
| <https://www.gamedeveloper.com/design/the-basics-of-ui-design-in-games> | **not opened** (only a list of articles) |
| <https://developer.apple.com/design/human-interface-guidelines/designing-for-games> | **not opened** (only the title came) |
| <https://www.gameuidatabase.com/> | **not opened** (refused) |
| <https://www.creabase.de/pokemonunite_redesign> | **not opened** (gone) |
| <https://heegiyun.com/blog/pokemon-unite> | read |

**2026-12-26**

| Page | |
|---|---|
| <https://superouman.net/2021/08/the-impact-of-the-economy-in-a-real-time-strategy-game-on-its-multiplayer-level-design/> | read |
| <https://waywardstrategy.com/2017/03/03/the-balance-of-power-progression-and-equilibrium-in-real-time-strategy-games/> | partly read (the end as a summary) |
| <https://starkraftika.com/blog/brood-war-mining-rates> | read |
| <https://steamcommunity.com/app/9450/discussions/0/3202620911880728135/> | read |
| <https://steamcommunity.com/sharedfiles/filedetails/?id=507880774> | partly read (the end as a summary) |
| <https://www.gamereplays.org/starcraft2/portals.php?show=page&name=SC2-the-mechanics-of-minerals-in-starcraft-2> | read |
| <https://www.gamedev.net/forums/topic/348233-rts-economics/> | read |
| <https://tl.net/forum/starcraft-2/192072-craftonomics-optimal-saturation> | **not opened** (browser check) |
| <https://www.maguro.one/2020/10/closer-look-at-upkeep.html> | read |
| <https://steamcommunity.com/sharedfiles/filedetails/?id=1463618784> | read |
| <https://gamefaqs.gamespot.com/pc/931664-warhammer-40000-dawn-of-war-dark-crusade/faqs/50036> | **not opened** (refused) |
| <https://www.starcraft2.ai/en/build-orders/protoss> | read |
| <https://steamcommunity.com/sharedfiles/filedetails/?id=3677494697> | read |
| <https://www.illiteracyhasdownsides.com/p/on-autoqueue-for-macromanagement> | read |

**Fetched directly, mostly for pictures**

The pages whose pictures were used are linked in 9 and 10. These are the others: page source, manuals, and addresses that gave nothing.

| Date | Page | |
|---|---|---|
| 2026-12-23 | <https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/tracker.json> | read: which sprites exist |
| 2026-12-24 | <https://interfaceingame.com/games/starcraft-ii/> | no pictures of the game; the Legacy of the Void page has them |
| 2026-12-24 | <https://interfaceingame.com/games/age-of-empires-iv/> | no such page |
| 2026-12-24 | <https://github.com/pret/pokefirered/blob/master/src/main_menu.c> | read |
| 2026-12-24 | <https://github.com/pret/pokeemerald/blob/master/src/main_menu.c> | read for positions |
| 2026-12-24 | <https://csassets.nintendo.com/noaext/image/private/t_KA_PDF/DS_pokemon_white_2> | the pages on the menus |
| 2026-12-24 | <https://classicdosgames.com/game/StarCraft.html> | one picture |
| 2026-12-24 | <https://www.mobygames.com/game/378/starcraft/screenshots/> | refused |
| 2026-12-24 | <https://www.mobygames.com/game/463/starcraft-brood-war/screenshots/> | refused |
| 2026-12-24 | <https://www.gameuidatabase.com/index.php?scrn=1> | refused |
| 2026-12-24 | <https://www.spriters-resource.com/game_boy_advance/pokemonfireredleafgreen/> | refused |
| 2026-12-24 | <https://strategywiki.org/wiki/Pok%C3%A9mon_Black_and_White_2/Opening> | refused |
| 2026-12-24 | <https://tcrf.net/StarCraft_(PC)> | refused |
| 2026-12-24 | <https://tcrf.net/Pok%C3%A9mon_FireRed_and_LeafGreen/Regional_Differences> | refused |
| 2026-12-24 | <https://giantbomb.com/wiki/Games/StarCraft> | refused |
| 2026-12-24 | <https://www.rpgfan.com/gallery/pokemon-black-version-2-white-version-2-screenshots/> | refused |
| 2026-12-27 | <https://strategywiki.org/wiki/Pok%C3%A9mon_HeartGold_and_SoulSilver/Controls> | refused |
| 2026-12-27 | <https://new.tcrf.net/Proto:Pok%C3%A9mon_HeartGold_and_SoulSilver/July_24,_2008> | no answer |
| 2026-12-28 | <https://www.serebii.net/fireredleafgreen/pics.shtml> | no such page |
| 2026-12-28 | <https://www.serebii.net/rubysapphire/pics.shtml> | no such page |
| 2026-12-28 | <https://wiki.pokerogue.net/guides:new_player_guide> | refused |
| 2026-12-28 | <https://strategywiki.org/wiki/Pokemon_Blue> | refused |
| 2026-12-28 | <https://hardcoregaming101.net/pokemon/> | no such page |
| 2026-12-28 | <https://www.nintendo.co.jp/clv/manuals/en/pdf/CLV-P-NAAAE.pdf> | a manual for another game |
