# Research for the polish round (2026-12-24)

What real RTS games, developers, mapmakers and studies say about menus, economy screens, controls and map generation, and what the game takes from each. "Read" means the page was read; "search" means only a search summary of it was seen, so treat it as weaker.

## Menus

| What it says | Where | What we do |
|---|---|---|
| Players spend about a third of their time in menus. Any main screen should be one click away; duplicate screens were cut. | Blizzard, [Heart of the Swarm UI update](https://news.blizzard.com/en-gb/starcraft2/10054118/heart-of-the-swarm-ui-update) (read) | Every mode is one click from home. Display options left the ready screen, because Settings already has them. |
| Navigation moved to the top to free space; each screen got a living 3D scene; joining details show on the same screen instead of a panel. | Blizzard, [Legacy of the Void UI](https://news.blizzard.com/en-us/article/19911221/ii) (read) | The home screen has a living scene. The room code, map and both players are on one screen. |
| In-lobby choices should open in place, not on another screen. | [Company of Heroes 3 patch 2.5.0](https://patchbot.io/games/company-of-heroes-3/articles/968-250-update-patch-notes) (search) | Difficulty and map size are chosen in place. |
| Pokémon Unite's menus were criticised as confusing. | Digital Trends review (search) | Few words, few buttons, no nested menus. |

## In the match

| What it says | Where | What we do |
|---|---|---|
| Don't split commands, resources and orders over three places. Every hotkey also needs a visible button. Idle workers, attacks and finished buildings must announce themselves. | Game Developer, [UI Strategy Game Design Dos and Don'ts](https://www.gamedeveloper.com/design/ui-strategy-game-design-dos-and-don-ts) (read) | Economy information sits together in the top bar, commands in the bottom card, and alerts can be clicked. |
| "Improvements for the hardcore are almost always in opposition to improvements for the casual"; the answer is consistency and options. | Dave Pottinger (Age of Empires, Halo Wars), [interview](https://wildfiregames.com/forum/topic/20194-interview-let’s-talk-rts-user-interface-part-1) (read, end summarised) | Quick build is an extra. The classic way still works. |
| Workers per resource and idle workers belong on the resource bar. | [Age of Empires wiki](https://ageofempires.fandom.com/wiki/User_interface), Age of Empires forums (search) | Each resource shows how many squads work on it. |
| Income and spending first, stock second; green plus, red minus. | [Zero-K](https://zero-k.info/Forum/Post/110418), Spring and Northgard communities (search) | Each resource shows its income a minute. |
| Build options in one place without selecting a worker; a list of what is being made, to jump to or cancel. | Frost Giant on [Stormgate](https://devtrackers.gg/stormgate/p/7106946a-macro-or-micro) (search) | The Build button and the production strip. |
| An information window in the middle hides the place you are building on. | [Timberborn feedback](https://timberborn.featureupvote.com/suggestions/223669/comment/459477) (search) | Building hints follow the building, off to its side. |
| On a tablet: taps, holds and swipes only; hold for information. | Feral, ROME: Total War on iPad (search) | Hold shows what hovering shows. |

## Maps

| What it says | Where | What we do |
|---|---|---|
| Always in this order: players' land, elevation, cliffs, terrain, connections, objects. Hills and cliffs keep fixed distances from starts. Forests are made as clumps. | [Age of Empires II random map scripts](https://docs.racket-lang.org/aoe2-rms/sections.html) (read) | The same order; each step keeps its distance from the ones before. |
| Measure base space, distance between bases, equal distance to resources, safe resources and choke points with real paths; throw away maps where something can't be reached. | Togelius et al. 2013, [Controllable procedural map generation](https://um.edu.mt/library/oar/bitstream/123456789/22906/3/ControllableProceduralMapGeneration.pdf) (sections 3–7 read) | `check()` measures nine things by walking distance and tries again when they differ too much. |
| Symmetric maps are fair but predictable. | The same paper | The owner chose different sides, checked fair. |
| Rivers start in the hills, run downhill, join and never split again. | Red Blob Games, [polygon maps, part 2](https://simblob.blogspot.com/2010/09/polygon-map-generation-part-2.html) (partly read) | Streams run from the edge to the river or lake. |
| Noise alone can't promise "a river from here to there". Low, wide noise makes regions; ridged noise makes mountain chains. | Red Blob Games, [terrain from noise](https://www.redblobgames.com/maps/terrain-from-noise/) (read) | Noise only shapes hills and woods; water, ways and places are laid deliberately. |
| Lay water first and build the forest round it. Cluster trees and leave other areas almost bare. | Game Developer, [Art tips for building forests](https://www.gamedeveloper.com/art/art-tips-for-building-forests) (read) | Woods are solid masses of one kind of tree; a few lone trees stand near them. |
| "30% of the space should contain 70% of the detail." | [80.lv interview](https://80.lv/articles/environment-design-modularity-color-composition/) (read) | Large calm meadows; decoration gathers in woods and at cliffs. |
| Equal ways to the ramps, room for a base at each expansion, nothing trapped behind resources. | StarEdit, [melee mapping guide](https://staredit.net/8607/) (read); Blizzard, [Mastering Mapmaking 2](https://news.blizzard.com/en-us/article/20521249/mastering-mapmaking-part-two) (read) | Expansions have cleared room; groves have gaps to walk through. |

## Couldn't be read

TL.net's mapmaking threads, PokéCommunity's and Eevee Expo's mapping guides, the 0 A.D. generator notes, Hive Workshop and Envato Tuts+ refused automated reading. Nothing here is taken from them.

## Screens studied for the layout

Pictures on Interface In Game, looked at for structure only (nothing copied):

- StarCraft II: Legacy of the Void: menu column on the left edge with the sub-screen beside it; tabs, portrait grid and one orange READY button.
- Northgard: build list in named rows, with the explanation beside it.
- Against the Storm: a small panel on a resource with what is left and who works there.

## Home screens (2026-12-24)

The owner rejected two rounds: first web-like pages over the game, then six painted scenes that looked AI-made (stock scenes, effects on everything, scenery made from noise, one template six times). From now on: no scenery drawn by code, no decoration by habit, and sizes measured on real menus.

**FireRed main menu** (positions from the fan-made source, [pret/pokefirered main_menu.c](https://github.com/pret/pokefirered/blob/master/src/main_menu.c)). Screen 240 × 160.

- Three windows of the same width, stacked with nothing between them. Inside 192 wide, with an 8-pixel frame: 208 outside, 87 % of the screen, centred.
- Inside heights: Continue 80, New Game 16, Mystery Gift 16. Text starts 2 pixels in from the top left; lines are 16 apart; the values in Continue start at 62.
- The chosen window stays as it is. Everything else is darkened by 7/16 (44 %). There is no arrow and no colour change.

**Black 2 / White 2 main menu** (measured on the small picture in [Nintendo's manual](https://csassets.nintendo.com/noaext/image/private/t_KA_PDF/DS_pokemon_white_2), page "Main Menu", so within a pixel or two of the DS's 256 × 192).

- Six equal bars, about 72 % of the width, starting about 13 % from the left. Each is about 11.5 % of the height, with a gap of about 2 %.
- Dark grey bars with white capitals at the left. The chosen one is a lighter blue-grey with a thin turquoise edge.
- White background with one large flat shape in pink and grey, partly off the screen, and two thin lines.

**StarCraft main menu:** no real picture could be opened (MobyGames, StrategyWiki, TCRF and others refuse automated reading). Nothing is built until there is one.

## UI style (2026-12-25)

The owner wants the interface style chosen before any screen. Real window tiles studied for how they are built (24 × 24 pixels, stretched from the corners); none are used in the game.

- **PokéRogue** ([assets](https://github.com/pagefaultgames/pokerogue-assets), non-commercial licence): windows 1 to 4 are the same tile in red, teal, grey and gold. A 1-pixel near-black outline, a 3-pixel frame, a dark purple-grey body, and two or three in-between shades inside. Window 5 is grey with two cut corners. The extra thin version has a 1-pixel frame.
- **FireRed and Emerald** ([pret](https://github.com/pret/pokefirered)): white body, light grey inner line, a coloured frame that is lighter at the top left and darker at the bottom right. FireRed has the same tile in slate, red, green and blue. Emerald also has decorated ones (flowers, candy, stone).
- **Wargroove** (Interface In Game): cream windows with one thin dark outline; list rows are flat tan plates; the chosen row turns brown with light words. Nothing else changes.
- **StarCraft** (a match picture): dark console panels with cut corners and thin lines. Ours is flat, without its metal.
- **Mystery Dungeon and Diamond/Pearl:** no real picture could be opened, so designs 7 (see-through) and 5 (square) are our own in that spirit, not copies.

## UI styles, second try (2026-12-25)

The owner found the first 51 styles to be "just color palettes", so these twelve differ in shape, material, lettering, lists, buttons, HP bars, portraits and arrangement (`src/ui/style/kits/`, Dev Mode → STYLES). They are drawn for this game; the sources were studied for how they are built.

| Style | Studied | What it takes from there |
|---|---|---|
| Battle plates | FireRed and Emerald battle graphics ([pret](https://github.com/pret/pokefirered)) | Cream plate on a dark base with a tail, orange HP tag, words left and commands right |
| Touch buttons | Nintendo's manuals for Diamond and HeartGold | One huge key with a ring round it, three coloured keys below, balls in a row |
| Slant | Nintendo's manual for Black | Thin black bars top and bottom, pointed party plates, cut tiles, free-standing sprites |
| Compact frame | PokéRogue | Small framed windows pushed together, tiny letters, bare icons |
| Storybook | Nintendo's manual for Explorers of Sky | Round black windows with a blue band, portrait beside them, coloured names, map on the ground |
| Pokédex | Emerald's Pokédex graphics, and the device | Green stripes, orange keys with words, hinge, lamps |
| Pokétch | Nintendo's manual for Diamond | Black bezel, blue case, red button, four greens, figures of bars |
| Trainer card | Trainer cards of Emerald, FireRed and Diamond | Striped card, ball mark, ruled lines, badges |
| PC Box | Emerald's and Black's storage screens | Wallpaper, title sign with arrows, Pokémon without frames, six-sided slots |
| War room | Nintendo's manual for Advance Wars: Dual Strike | White sheet with red and blue edges, black brackets, fat leaning letters, labels |
| Console | A StarCraft match picture | One metal piece with sunken wells. The menu is our own: no real picture of StarCraft's menu could be opened |
| Game Boy | Red and Blue graphics ([pret](https://github.com/pret/pokered)) | Double line with ball corners, HP sleeve, four shades |

Check used: all twelve in grey and small. Each can still be told apart by shape.

## UI styles without the pixel rule (2026-12-25)

The owner: it doesn't have to be pixel, Nintendo or Pokémon; the best UI style possible. Screens looked at on Interface In Game: StarCraft II, Northgard, Against the Storm, Company of Heroes 2, Total War: Warhammer II, Endless Space 2, Frostpunk, Bad North, Into the Breach, Hades, Mini Metro.

What the good ones share:

- **One signature shape, everywhere.** Beastieball's developer builds the whole interface from parallelograms with one fixed tilt ([Game Developer](https://www.gamedeveloper.com/art/deep-dive-developing-a-clear-and-consistent-visual-language-in-the-ui-of-beastieball)).
- **Few colours, and one that means "act here"** (Into the Breach's, Bad North's yellow).
- **Real pictures of units.** Players called Age of Empires IV's plain symbols "traffic signs" and asked for portraits ([forum](https://forums.ageofempires.com/t/ui-icons-traffic-signs/134362)). Our portraits are the strongest pictures we have, so every style leads with them.
- **Map in the middle, controls at the edges.** Resources belong at the top: players disliked them at the bottom left in Age of Mythology: Retold ([forum](https://forums.ageofempires.com/t/first-look-at-the-ui/249358)).

| Style | Signature shape | Closest real games | Typeface |
|---|---|---|---|
| A Banner | swallow-tailed flag | Bad North | Alegreya Sans SC |
| B Tactic | notched panel | Into the Breach | Barlow Semi Condensed |
| C Cards | card | Total War, Against the Storm | Spectral |
| D Lean | parallelogram | Beastieball, sport graphics | Archivo |
| E Line | circle on a line | Mini Metro | Overpass |
| F Quiet | one column of thin lines | Endless Space 2, Northgard | Source Sans 3 |

**All later interface research is in [Game-UI.md](Game-UI.md).**
