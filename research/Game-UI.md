# Game UI research

All research about the interface, in one place (owner, 2026-12-25: "All the research you did from now on should go in a separate doc so you don't forget"). Read this before changing any screen, and add to it. Older notes about menus, maps and the economy bar are in [RTS-Polish.md](RTS-Polish.md).

## What the owner wants

- "Practical and easy to use", with **all** the features. A real RTS structure (`wiki/UI-and-Art.md`: StarCraft and Warcraft).
- The feeling of a successful big game, not of AI, a small project or a fan game.
- It needn't be pixel, Nintendo or Pokémon. The icons were temporary too.
- Feeling to aim for (their answers): **Northgard / Age of Empires IV**; **Pokémon UNITE / Legends**; and **pixel art with shading**.
- Arrangement: compare a full console with separate corners. Title screen: a live battle, nothing drawn by me.

**Already rejected, don't repeat:** painted scenes drawn by code, outlined 3D logos, the same layout in different colours, odd shapes for their own sake, posters with one Pokémon and four buttons, big empty panels.

## The skeleton every big RTS shares

| Part | StarCraft II | Northgard | Age of Empires IV | Total War |
|---|---|---|---|---|
| Resources | top right, numbers only | thin bar across the top, income beside each | stacked, close to the commands | not in battle |
| Minimap | bottom left, big | bottom left | bottom corner | top right |
| Selected | bottom centre, 8 × 3 grid with health colours, pages | bottom centre: picture, stats, one line of text | bottom | a card for every regiment: health, number, current action |
| Commands | bottom right grid with keys | round buttons on the unit panel | bottom grid, buildings of every age shown together | a row under the cards |
| Army access | group tabs over the selection, army and idle worker on the minimap | army and workers always listed with counts | idle villager, workers per resource | the cards |
| Building | worker's menu | one Build button; every building in named groups, unavailable ones grey | all ages visible at once | none |

**The same everywhere:** resources at the top, map in a corner, selection in the middle, commands on the right, and nothing in the middle of the screen. Players know these places without looking. StarCraft's console skins may look different, but "follow a strict standard on where elements are located and how they behave".

## Why it is like that

- **Fewer choices are faster.** Age of Empires IV's UX designer aimed for a smaller footprint and few decorations, "to visually show more of the game world". ([kevinhustler.me/aoe4](https://kevinhustler.me/aoe4))
- **Price next to stock.** Resources sit as close as possible to what is being bought: comparing the two needs the shortest eye movement. (same)
- **No hidden sub-menus for building.** The old ones hid what the next age unlocks, and new players never found them. Showing all buildings at once fixed it. (same)
- **Worker counts are buttons.** They show how many are on a resource, and pressing them goes through those workers. (same)
- **On must look on.** Toggles without a clear "on" were misread, so they were redrawn as physical switches. (same)
- **Where players look:** in one RTS eye-tracking study the minimap drew the most looks, and time pressure raised attention on it and on unit information ([Springer](https://link.springer.com/chapter/10.1007/978-3-031-05637-6_22), read only as a search summary). Another paper reports that better StarCraft players look more at the areas for progress and production ([arXiv](https://arxiv.org/html/2607.17151v1), citing Jeong et al.).
- **Simple for beginners:** StarCraft II added simpler command cards and a select-all-army button after watching new players struggle. ([Screen Rant](https://screenrant.com/starcraft-2-developer-interview-10th-anniversary/))

## What players praise and hate

- **Hate:** selected units merged into one icon without their own health; production queues spreading over the screen; having to hover to learn basics; oversized banners; dead space ([Age forum](https://forums.ageofempires.com/t/ui-selection-panel-and-other-mindless-ui-decisions/176394)). Everything in the same two colours ([Steam](https://steamcommunity.com/app/1466860/discussions/0/4765458943363669098/)). Symbols like traffic signs ([Age forum](https://forums.ageofempires.com/t/ui-icons-traffic-signs/134362)).
- **Praise:** unit portraits; worker counts; groups with count and average health; one icon with a number for a queue of the same unit; a choice of layout and size.
- **Company of Heroes 3** had over 100 icons redone. The first were "too sanitized", too alike, and blended into the panels. Players asked for painted icons with hard borders. ([RetroStyle Games](https://retrostylegames.com/blog/analyzing-company-of-heroes-3-game-design/), the studio that made them)
- **Pokémon UNITE** mixes too many shapes and colours (a designer's criticism), and hides which item a Pokémon holds ([study](https://heegiyun.com/blog/pokemon-unite)). Show the held item on the unit.
- **Stormgate:** "a good UI should show less by default" ([blog](https://zhenyi.gibber.blog/the-user-interface-of-stormgate)). The same post says the result bored beginners, so less isn't enough by itself.

## Touch

- UC Santa Cruz tested an iPad RTS interface with ten players: people preferred moving the map with two fingers and selecting with one; pressing a mode button before selecting was disliked; a visible way to cancel mattered. ([paper](https://users.soe.ucsc.edu/~fire/resources/Holloway2011OneHandedInterfaceForMultitouchEnabledRTS.pdf))
- Desktop layouts carried over to touch fail through small buttons and cramped panels ([review](https://strategygame.org/best-mobile-real-time-strategy-games-for-touch/)). At least 44 px for anything pressed.

## What makes it look like a big studio made it

From studying the screens themselves, not from an article:

1. **Dark, quiet panels, colourful content.** The panel disappears and the units stand out. Ours were white and empty.
2. **Edges made of several fine lines** with one worked corner, the same on every panel.
3. **Every picture sits in a framed slot** with clear states: ready, pressed, on, too expensive, locked, cooling down.
4. **One strict grid.** Panels share edges and heights, and nothing floats at its own spacing.
5. **Full of useful information,** in a clear order: number, then name, then note. Three or four text sizes, not ten.
6. **One colour means "act here".** Health, danger and team colours are never used as decoration.
7. **Pictures of the real thing** (faces, buildings), and symbols only for orders.
8. **Menus are ordinary:** strong picture, a compact list at one side, details beside it. The quality is in the finish, not in an unusual layout.

## Notes on the three looks

**Strategy** (Northgard, Age of Empires IV): slate-blue panels, almost opaque; double line border with a small cut corner; white bold numbers, grey-blue notes; amber for one or two things only; small grey capitals as section titles with a tiny symbol; building pictures on a green ground; unavailable ones grey.

**Modern Pokémon** (official pictures of Legends: Z-A on [legends.pokemon.com](https://legends.pokemon.com/en-us/); UNITE's site shows almost no interface): smoky see-through dark panels; condensed white lettering; cyan for yours and pink-red for the enemy; the level as a small coloured tag over the name; a thick green health bar with numbers at its end; the party as square portraits with a health line under each; moves as diamonds in their type's colour; news with a portrait and a coloured left edge; round minimap.

**Shaded pixel** (Sea of Stars, Songs of Conquest, Triangle Strategy, Octopath Traveler II, from their Steam pages): the interface is calm and dark although the world is rich. Songs of Conquest: violet-black panels with grey carved stone corners, thin resource bar, unit pictures with a number under them. Sea of Stars: navy plates with an exact one-pixel light edge and dark outline, pixel lettering in capitals, warm health bars. Triangle Strategy: header strips, thin lines, the chosen row filled with light.

## The eight pixel styles (2026-12-26)

The owner: "Let's just do the style as a pixel style, make many pixel styles for me to choose from." Same structure in all; each after a real pixel game. Seen on their Steam pages, except StarCraft (six original and remastered pictures in [Mic](https://mic.com/articles/172288/star-craft-remastered-see-how-the-remaster-compares-to-the-original-in-6-screenshots)) and Black/White (pictures in Nintendo's manual).

| Style | Game | What it really does, and what I took |
|---|---|---|
| Carved stone | Songs of Conquest | violet-black panels, grey stone corners, number under each unit |
| Navy plate | Sea of Stars | one exact light line on navy, capitals, thin health bar with the number above it |
| Wood and paper | Stardew Valley | orange planks with jointed, nailed corners round tan paper; dark brown words; name on a plaque |
| Black and gold | Blasphemous | hair-thin gold lines, chased corners, old-style letters for names only, deep red |
| War machine | StarCraft: Brood War | bolted steel round black screens, **all symbols in one yellow**, green names and numbers, health in small blocks |
| Battle banner | Wargroove | chipped pale stone with a heavy outline, cream inside, plum ribbon with the name, health in tenths |
| Tactics grid | Into the Breach | flat blue-black with one slate line, name on a slate tab, one corner cut, health in blocks, amber for what is chosen |
| Black and White | Pokémon Black / White | black plates with a cut corner on white squared paper, slanted ends, red |

**What makes them different:** material, corner, lettering, how the name is presented, the health bar and how symbols are shaded. In grey and at half size all eight can still be told apart.

**Learned while building:** thin pixel letters need a second pixel of width on dark grounds; light panels need their own darker warning and money colours; a white symbol needs a deep button behind it.

## The remake (2026-12-27)

The owner: "Remake the UI, the base will be a pixel style, and the structure will be based (not is) on the one before you started making the emergency demo." Their answers: both old arrangements, three new pixel styles to compare, the match first, then every other screen; the old title flow with a live battle behind it. Code: `src/ui/match/`.

**The old structure** (commit `3bc2aa5`, run and photographed): StarCraft bar = minimap, selection, big picture, 4 × 3 commands on one bar, group tabs above it. Party Bar = ten party slots as rows on the left, minimap top right, loose panels below. Clear, but the panels were large, white and empty when nothing was selected.

**Kept and improved:** the same places. The picture box became a living portrait (the Pokémon's own sprite, idling and attacking on a battle platform). With nothing selected: the army and workers by kind, and the Command Center in the picture box (press: select it). Party rows show health and what is in training.

**The three styles,** each from real screens of a pixel Pokémon game:

| Style | Game and source | What it really does, and what I took |
|---|---|---|
| A Explorer's guild | Mystery Dungeon: Explorers of Sky ([RPGFan](https://www.rpgfan.com/gallery/pokemon-mystery-dungeon-explorers-of-sky-screenshots/), [Serebii](https://www.serebii.net/dungeonsky/pics.shtml)) | near-black glass in a bright round frame (dark, colour, white, colour, dark); names in light blue, a white rule under a heading, orange HP, a flat health line, framed faces |
| B War council | Pokémon Conquest ([RPGFan](https://www.rpgfan.com/gallery/pokemon-conquest-screenshots/), [Serebii](https://serebii.net/nobunaga/pics.shtml)) | paper with a lattice and gold flecks; slanted navy banners between gold lines, crimson for the enemy; violet keys with a thick shadow and a white key cap; units in blue frames, chosen ones yellow, numbers in yellow on a slanted dark tag; pale tiles in lists |
| C Trainer's gear | HeartGold / SoulSilver (pictures in Nintendo's manual) | keys in two flat tones split across the middle, colour by meaning (FIGHT red, BAG orange, POKéMON green, RUN blue); green party plates on teal stripes; orange HP tag on a dark capsule; blue header; white message box |

**Learned:** the game's own small pictures of Berries, Stones and Mega Stones read better than symbols, because they look like the things on the map. Buildings need a pale tile behind them. Pixel letters stay sharp only at the sizes they were drawn for (Galmuri: 12, 15, 24 px).

## Back to the old interface (2026-12-27)

The owner: "first revert the UIs all back to the version before the emergency demo." None of the new styles was chosen. The game has the interface of `3bc2aa5` again (title with PRESS START, ▶ menu, lobby, StarCraft bar and Party Bar, Gen 4 and Gen 5 looks), plus only what is needed to play: prices, cooldowns, training queue, short messages, party screen, room codes, map size, results. The Build menu, income and worker counts, production strip, news list, guide and map labels went too (owner's choice). Everything removed is in the history: the three styles A to C and the eight before them at `db2674e` (`src/ui/match/`, `src/ui/theme/`).

## Twelve pixel designs on the old structure (2026-12-28)

**Outcome:** the owner kept the game's normal look ("please keep the retro ish? Pixel style of right now"), so the twelve were removed. They are in the history: commit `7db1a8a`, folder `src/ui/designs/`. Three small changes to what is shown came out of them and wait for the owner's pick in Dev Mode → DEV.

The owner: "when I meant use real RTS as reference it was for the structure, and for designs, use pixel games or pixel art. Make one of them in the style of the title." Twelve designs in three rounds of four, on the two old layouts, in the match, the menu and the lobby. They could be tried in Dev Mode.

**Ground rules from the references**
- One art pixel is the same size everywhere (two screen pixels): frames, symbols, lettering. Mixing sizes is what makes pixel interfaces look home-made.
- A look is its construction, not its colours: how many lines an edge has, what the corners do, where the light falls, what the shadow does, how a name is written, how health is counted.
- Symbols are the game's own drawings at twice the detail, lit and outlined each design's own way.

**Round 1**

| Design | Reference | What it really does, and what I took |
|---|---|---|
| Title | our own logo (`src/ui/wordmark.ts`) | white over light blue with a hard step, navy outline, red rim, hard shadow. Names are written with the logo's own recipe; keys, boxes and health bars are built like its letters |
| FireRed / LeafGreen | [RPGFan gallery](https://www.rpgfan.com/gallery/pokemon-firered-leafgreen-screenshots/) | battle screen: cream data boxes with a dark outline and a shadow leaning right, orange HP tag, white bar rim, green striped ground, grass patch under a Pokémon; white menu in a violet frame; message box in navy with a gold edge; help text on plain blue |
| Advance Wars | [Hardcore Gaming 101](https://hardcoregaming101.net/advance-wars/) | striped lilac panels (peach for the other side), black outline, hard shadow; headings in outlined capitals on the edge of their box; health as yellow cells in a team-coloured casing; coloured square badges with white symbols (here red fights, blue moves, green is the team, orange builds) |
| Moonlighter | screenshots on its Steam page | a merchant's notebook: stacked cream pages with nibbled edges and no black outlines, emerald bookmarks, zig-zag stitching, items on flat tan squares with the number in the corner, the chosen one held by four corners, a heart badge on the health bar |

**Round 2**

| Design | Reference | What it really does, and what I took |
|---|---|---|
| Emerald | PokéNav and contest screens ([Serebii](https://www.serebii.net/rubysapphire/pokenav.shtml)), [Emerald pictures](https://www.serebii.net/emerald/pics.shtml) | the PokéNav: orange strips with light lines, a ground of lilac dots with a dial behind it, headings and menu entries as coloured slabs that run off the edge (no outline, light line on top, dark foot), capitals with a hard shadow, cream help box; the party screen's blue bars; a Poké Ball for every member |
| Fire Emblem (GBA) | screenshots of The Blazing Blade and The Sacred Stones | the unit sheet: blue window woven in stripes with a tan and gold edge, ‹ heading ›, yellow labels and pale numbers, picture in a wide tan frame, green marble below, health as a comb of fine teeth, red for the other side, silver wavy plates, the pointing glove |
| Shovel Knight | screenshots on its Steam page | black panels in white filigree, eight-bit capitals, labels between dashes, key words in one hard colour, life as a row of bubbles, items in thin coloured frames |
| Chained Echoes | screenshots on its Steam page | near-black blue panels in one thin gold line that curls at the corners, the name in gold on a red ribbon over the edge, thin bars, orange numbers, the chosen entry in brown, the order of turns in diamonds (here: the control groups) |

**Round 3**

| Design | Reference | What it really does, and what I took |
|---|---|---|
| Ranger | [Serebii pictures](https://www.serebii.net/ranger/pics.shtml) | the Styler: red plastic, a glass eye in a gold ring beside cells of energy, white cards in grey metal, names in white capsules with metal clips, the green striped list, the orange clock |
| PokéRogue | screenshots in [Retro Dodo's article](https://retrododo.com/pokerogue-is-an-unmissable-pokemon-roguelite-and-its-free-to-play-in-your-browser) | plum-dark windows in a red frame that glows inwards, names on slanted grey tabs, six-sided battle plates, a white strip with HP in green letters, symbols free on a grey dotted board (locked: only their shadow), black squared ground with teal wires |
| Loop Hero | screenshots on its Steam page | cracked grey stone with rust round dark red cloth, a knotted line under headings, items on flat blue, orange and sand squares, wide bars in black grooves, heavy capitals |
| Game Boy | Pokémon Red and Blue ([Cubed3](https://www.cubed3.com/games/reviews/game-boy/pokemon-red-blue)) | four shades and nothing else, pictures included; double-lined text box with a knob in each corner, the rail of little squares, the bracket with an arrow under the HP bar, 8 × 8 letters. The enemy's box is reversed. The minimap keeps its colours, because team colours are needed there |

**Replaced:** Eastward (round 1) and Owlboy (round 3): their screens show almost no interface (hearts, a speech bubble), so there is nothing to build an RTS from. Moonlighter and Loop Hero are from the same group (rich modern pixel art) and are nearly all interface.

**Checked for all twelve:** told apart in grey at half size; every button at least 44 px on an iPad in both layouts; a match played in each by mouse or touch.

**Learned:** a panel that is drawn anew several times a second loses slow clicks, because the pressed button is replaced: count the press on the window instead (`tap` in `src/ui/hud.ts`). White marks on a coloured symbol (the bar in a stop sign) must keep their own colour when a symbol is drawn in one colour, or it becomes a blob. Lettering drawn as a picture must be kept after the first time, or it flickers when the panel is written anew.

## Everything the interface must hold

Taken from the code and the wiki. Nothing may be missing.

| Area | Must show or do |
|---|---|
| Top | Berries, Stones, Mega Stones: stock, income, workers on each (press: select them); idle, resting and building workers; capture points; tier; clock; menu; settings for testing; help |
| Minimap | land, fog, units, buildings, resources, alerts, camera frame; press to look, right press to order |
| Army | groups 1 to 9 with face, count and health; whole army; idle worker; Party Bar's ten slots |
| Nothing selected | the army and workers at a glance |
| One squad | face, name, class, HP, living members, attack, defence, speed, defeats, what it's doing, held item, passive, stamina (workers), evolution progress, enemy mark |
| Many squads | each with face, members and own HP; press to pick one, Shift to drop one |
| Building | picture, name, tier, HP, construction and wood, queue with progress and cancel, who is inside, workers delivering |
| Commands | 12 slots: symbol, name, key, price, too expensive, locked with the reason, cooldown, auto-cast, on, being aimed; pages for Evolve, research lines, Plates |
| Build menu | every building in groups, price, what is missing, description |
| Base | everything being made; news that goes to its place; short messages; beginner's guide; order hint; cancel for touch; tooltips |
| Outside a match | title, ready screen, multiplayer room, party, settings, loading, results, credits; room for locked Pokémon and skills |

## Couldn't be read

Refused or empty: the PokéRogue wiki, StrategyWiki, Bulbapedia, RPGFan (later on), Liquipedia (StarCraft II, Warcraft), TL.net's compact UI thread, Medium articles (AAA UI art direction, HUD dissection), Game UI Database, Apple's games guidelines, Strategyturk's Company of Heroes 3 article, the Chalmers thesis. Searches found **no** talk by Blizzard or Relic about how the StarCraft II command console was designed, so nothing here claims to know their reasons beyond the interviews above.
