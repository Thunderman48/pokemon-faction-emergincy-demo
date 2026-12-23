// The match economy: resources, workers, buildings, tiers, capture points. TEMPORARY balance numbers (the wiki has
// none yet); references are in plans/Emergency-Demo.md. Costs are [Berries, Stones, Mega Stones]; times in seconds.
import type { BuildingKind } from '../sim/map';

export type Cost3 = readonly [number, number, number];
/** Buildings a worker can build; the two Altars share one kind and differ by variant. */
export type BuildKey = Exclude<BuildingKind, 'altar'> | 'altar0' | 'altar1';

export interface BuildingStats {
  cost: Cost3;
  /** Seconds of work for one full squad of 4 (more squads build faster). */
  time: number;
  hp: number;
  armor: number;
  /** Trees' worth of wood it needs (wiki: cut on site by the builders). */
  wood: number;
  vision: number;
  /** Worker squads it shelters in an Emergency Shelter. */
  shelter: number;
  /** Command Center tier needed. */
  tier: number;
}

export const ECON = {
  /** Almost none, like StarCraft (wiki): one worker squad (50 Berries) and a little for upkeep; Stones for the first Campfire. */
  start: { res: [60, 60, 0] as Cost3, workers: 4 },
  /** Berry bushes: capacity, Berries regrown a minute, and the share an emptied bush needs before it is picked again. */
  bush: { max: 520, regrowPerMin: 26, readyShare: 0.08 },
  /** Stones in a rock by its size (small, middle, big). */
  rock: [450, 800, 1300],
  /** A full squad of 4's load and the seconds to gather it. */
  load: { berry: 15, stone: 11, mega: 9 },
  gatherSec: { berry: 6, stone: 7, mega: 11 },
  /** Squads at once per bush, rock and Mega Stone Mine (wiki). */
  crowd: { berry: 1, stone: 2, mega: 3 },
  /** Stamina out of 100 (wiki: about 20 trips a squad). */
  stamina: { max: 100, perTrip: 4.2, perTile: 0.035, perTree: 2, perBuildPct: 0.22, restCampfire: 3.4, restCenter: 9, restGround: 0.9 },
  chopSec: 2.6,
  /** Upkeep: each squad's Berries a minute (stats.ts) × (1 + step × (squads − 1)), wiki: rises a little with each squad. */
  upkeepStep: 0.015,
  /** The Reinforce button: a full heal costs this share of the squad's worth in Berries (Dawn of War: per lost model). */
  reinforceShare: 0.5,
  /** Free reinforcing near your buildings: tiles, seconds out of combat, share of max HP a second. */
  freeReinforce: { tiles: 7, calmSec: 4, perSec: 0.02 },
  /** Capture points (Dawn of War): tiles round the point, seconds to capture and to take away the enemy's flag. */
  capture: { tiles: 2.6, sec: 8 },
  /** Healing at a Pokémon Center: share of max HP a second for a squad inside. */
  centerHeal: 0.05,
  slots: { center: 2, campfire: 2, mine: 3 },
  /** Emergency Shelter: seconds to get in (wiki 15, Shelter Drills 10), Safe House places. */
  shelterSec: 15,
  shelterDrillSec: 10,
  tower: { damage: 52, range: 8, interval: 1.1, longRange: 1.5, lookoutVision: 4 },
  converter: { stones: 60, mega: 10, sec: 24, better: 1.5 },
  /** Cancelling gives back this share (StarCraft: 75 % of a building; queues give everything back). */
  cancelBuild: 0.75,
  repairPerSec: 0.012,
  repairCostShare: 0.35,
  queueMax: 5,
  /** Seconds to evolve in the field; damage taken meanwhile. */
  evolve: { sec: 5, vuln: 0.25 },
  mega: { sec: 8, cooldown: 120, tier: 3 },
  hero: { subCooldown: 150, legendCooldown: 240 },
  maxTier: 5,
};

export const BUILDINGS: Record<BuildKey, BuildingStats> = {
  command: { cost: [150, 300, 0], time: 75, hp: 7000, armor: 60, wood: 5, vision: 10, shelter: 1, tier: 1 },
  center: { cost: [60, 120, 0], time: 32, hp: 2160, armor: 40, wood: 3, vision: 8, shelter: 3, tier: 1 },
  storehouse: { cost: [0, 70, 0], time: 18, hp: 1440, armor: 40, wood: 2, vision: 7, shelter: 1, tier: 1 },
  training: { cost: [0, 110, 0], time: 30, hp: 2700, armor: 50, wood: 3, vision: 8, shelter: 1, tier: 1 },
  lab: { cost: [40, 120, 0], time: 32, hp: 2160, armor: 45, wood: 3, vision: 8, shelter: 1, tier: 1 },
  altar0: { cost: [150, 300, 100], time: 55, hp: 3960, armor: 60, wood: 4, vision: 9, shelter: 0, tier: 4 },
  altar1: { cost: [250, 400, 200], time: 65, hp: 4500, armor: 60, wood: 4, vision: 9, shelter: 0, tier: 5 },
  mine: { cost: [0, 80, 0], time: 22, hp: 2520, armor: 50, wood: 2, vision: 8, shelter: 0, tier: 1 },
  watchtower: { cost: [30, 90, 0], time: 22, hp: 1620, armor: 45, wood: 2, vision: 11, shelter: 1, tier: 1 },
  safehouse: { cost: [50, 160, 0], time: 28, hp: 4320, armor: 70, wood: 3, vision: 7, shelter: 5, tier: 2 },
  campfire: { cost: [0, 30, 0], time: 9, hp: 630, armor: 10, wood: 1, vision: 6, shelter: 0, tier: 1 },
  converter: { cost: [100, 220, 50], time: 38, hp: 1800, armor: 45, wood: 3, vision: 7, shelter: 1, tier: 4 },
};

/** Command Center upgrades: the cost and time to reach tier 2, 3, 4, 5 (Warcraft III's Keep and Castle as the guide). */
export const TIER_UP: Record<number, { cost: Cost3; time: number }> = {
  2: { cost: [200, 160, 0], time: 45 },
  3: { cost: [320, 260, 80], time: 60 },
  4: { cost: [450, 380, 180], time: 75 },
  5: { cost: [650, 550, 320], time: 90 },
};

/** Heroes (wiki/Heroes.md): the shards and Plates are made one at a time at the Altar. */
export const HEROES = {
  shard: { cost: [0, 120, 60] as Cost3, time: 28 },
  plate: { cost: [0, 30, 18] as Cost3, time: 7 },
  blankPlate: { cost: [0, 100, 60] as Cost3, time: 15 },
  regigigas: { cost: [500, 250, 200] as Cost3, time: 50 },
  /** "Comes out immediately" (wiki). */
  arceus: { cost: [900, 400, 350] as Cost3, time: 3 },
};
