// Real stats for matches (wiki/Combat.md, formula N1: from the games' real base stats). TEMPORARY balance numbers.
// base: HP, Atk, Def, SpA, SpD, Speed. Attack = the higher of Atk and SpA; Defense = the average of Def and SpD;
// one member's HP = base HP × 3 × the stage's share below. The stage shares are mine (emergency demo): with the plain
// formula an evolved squad of 2 was weaker than the squad of 4 it came from, and the wiki wants evolving to be the
// biggest upgrade. Move speed = 2.5 + base Speed / 100 tiles a second, unless `move` says otherwise.

export interface UnitStats {
  base: [number, number, number, number, number, number];
  /** Berries to train a squad (first forms and Pokémon that don't evolve) and seconds to train it. */
  cost?: number;
  time?: number;
  /** Berries and Mega Stones to evolve INTO this form. */
  evo?: [number, number];
  /** Attack range in tiles (edge to edge) for ranged Pokémon. */
  range?: number;
  move?: number;
  /** Own share on the stage's HP / attack (default 1). */
  hpMul?: number;
  atkMul?: number;
  /** Heals the lowest-HP ally near instead of attacking when someone is hurt (wiki: "Its default heal"). */
  healer?: true;
  /** Own share on that default heal (default 1); its skills heal what the wiki says. */
  healMul?: number;
}

export const STAGE_POWER = {
  first: { hp: 1, atk: 1, upkeep: 5 },
  middle: { hp: 1.6, atk: 1.45, upkeep: 7 },
  final: { hp: 2.4, atk: 2, upkeep: 10 },
  single: { hp: 1.8, atk: 1.55, upkeep: 10 },
  mega: { hp: 8, atk: 5, upkeep: 40 },
  sub: { hp: 13, atk: 6, upkeep: 60 },
  legend: { hp: 13, atk: 6, upkeep: 90 },
  summon: { hp: 4, atk: 2.5, upkeep: 0 },
} as const;
/** Upkeep of a worker squad (Berries a minute), whatever its stage. */
export const WORKER_UPKEEP = 2;

export const STATS: Record<string, UnitStats> = {
  // workers
  bidoof: { base: [59, 45, 40, 35, 40, 31], cost: 50, time: 12, move: 3 },
  bibarel: { base: [79, 85, 60, 55, 60, 71], evo: [60, 15], move: 3.1 },
  skwovet: { base: [70, 55, 55, 35, 35, 25], cost: 50, time: 12, move: 3.2 },
  greedent: { base: [120, 95, 95, 55, 75, 20], evo: [60, 15], move: 3.5 },
  aipom: { base: [55, 70, 55, 40, 55, 85], cost: 55, time: 12 },
  ambipom: { base: [75, 100, 66, 60, 66, 115], evo: [70, 15], move: 3.4 },
  bunnelby: { base: [38, 36, 38, 32, 36, 57], cost: 50, time: 12 },
  diggersby: { base: [85, 56, 77, 50, 77, 78], evo: [60, 15], move: 3.1 },
  tandemaus: { base: [50, 50, 45, 40, 45, 75], cost: 45, time: 11 },
  maushold: { base: [74, 75, 70, 65, 75, 111], evo: [50, 10], move: 3.3 },
  // tanks
  munchlax: { base: [135, 85, 40, 40, 85, 5], cost: 220, time: 22 },
  snorlax: { base: [160, 110, 65, 65, 110, 30], evo: [140, 45] },
  wooloo: { base: [42, 40, 55, 40, 45, 48], cost: 70, time: 16, hpMul: 1.6 },
  dubwool: { base: [72, 80, 100, 60, 90, 88], evo: [80, 25], hpMul: 1.4, move: 3.1 },
  // bruisers
  teddiursa: { base: [60, 80, 50, 50, 50, 40], cost: 95, time: 18 },
  ursaring: { base: [90, 130, 75, 75, 75, 55], evo: [55, 15] },
  ursaluna: { base: [130, 140, 105, 45, 80, 50], evo: [210, 70], hpMul: 1.65, atkMul: 1.4 },
  kangaskhan: { base: [105, 95, 80, 40, 80, 90], cost: 200, time: 32 },
  kangaskhanMega: { base: [105, 125, 100, 60, 100, 100], evo: [250, 130] },
  whismur: { base: [64, 51, 23, 51, 23, 28], cost: 95, time: 16, range: 2.5 },
  loudred: { base: [84, 71, 43, 71, 43, 48], evo: [45, 10], range: 2.5 },
  exploud: { base: [104, 91, 63, 91, 73, 68], evo: [60, 20], range: 3, hpMul: 1.15, atkMul: 1.05 },
  zangoose: { base: [73, 115, 60, 60, 60, 90], cost: 145, time: 25 },
  // supporters
  happiny: { base: [100, 5, 5, 15, 65, 30], cost: 150, time: 18, range: 4, hpMul: 0.6, atkMul: 2, healer: true },
  chansey: { base: [250, 5, 5, 35, 105, 50], evo: [90, 30], range: 4, hpMul: 0.45, atkMul: 1.4, healer: true, healMul: 0.7 },
  blissey: { base: [255, 10, 10, 75, 135, 55], evo: [170, 70], range: 5, hpMul: 0.5, healer: true, healMul: 0.6 },
  audino: { base: [103, 60, 86, 60, 86, 50], cost: 240, time: 25, range: 4, healer: true, healMul: 0.35 },
  audinoMega: { base: [103, 60, 126, 80, 126, 50], evo: [180, 90], range: 5, healer: true, healMul: 0.4 },
  // ranged dealers
  porygon: { base: [65, 60, 70, 85, 75, 40], cost: 135, time: 20, range: 5, hpMul: 0.75 },
  porygon2: { base: [85, 80, 90, 105, 95, 60], evo: [50, 15], range: 5.5, hpMul: 0.75 },
  porygonZ: { base: [85, 80, 70, 135, 75, 90], evo: [60, 25], range: 6, hpMul: 0.7, atkMul: 1.3 },
  castform: { base: [70, 70, 70, 70, 70, 70], cost: 120, time: 20, range: 5, hpMul: 0.85 },
  // assassins
  zigzagoon: { base: [38, 30, 41, 30, 41, 60], cost: 55, time: 13, hpMul: 1.1, atkMul: 1.35, move: 3.4 },
  linoone: { base: [78, 70, 61, 50, 61, 100], evo: [65, 20], move: 4 },
  buneary: { base: [55, 66, 44, 44, 56, 85], cost: 90, time: 16 },
  lopunny: { base: [65, 76, 84, 54, 96, 105], evo: [60, 20], move: 3.7, atkMul: 1.25 },
  lopunnyMega: { base: [65, 136, 94, 54, 96, 135], evo: [220, 110], move: 4 },
  rattata: { base: [30, 56, 35, 25, 35, 72], cost: 50, time: 9, move: 3.4 },
  raticate: { base: [55, 81, 60, 50, 70, 97], evo: [65, 15], move: 3.7 },
  // Eevee and the Eeveelutions
  eevee: { base: [55, 55, 50, 45, 65, 55], cost: 115, time: 18, hpMul: 1.25, atkMul: 1.2 },
  vaporeon: { base: [130, 65, 60, 110, 95, 65], evo: [110, 45], range: 4, atkMul: 0.75 },
  jolteon: { base: [65, 65, 60, 110, 95, 130], evo: [65, 25], move: 4 },
  flareon: { base: [65, 130, 60, 95, 110, 65], evo: [85, 35], hpMul: 1.2 },
  espeon: { base: [65, 65, 60, 130, 95, 110], evo: [70, 30], range: 5.5, move: 3.2 },
  umbreon: { base: [95, 65, 110, 60, 130, 65], evo: [70, 25], hpMul: 1.3 },
  leafeon: { base: [65, 110, 130, 60, 65, 95], evo: [80, 35], hpMul: 1.15 },
  glaceon: { base: [65, 60, 110, 130, 95, 65], evo: [75, 30], range: 6, hpMul: 0.9 },
  sylveon: { base: [95, 65, 65, 110, 130, 60], evo: [85, 35], range: 5, atkMul: 0.75, healer: true },
  // heroes and Regigigas's creations
  regigigas: { base: [110, 160, 110, 80, 110, 100] },
  arceus: { base: [120, 120, 120, 120, 120, 120], range: 7 },
  regirock: { base: [80, 100, 200, 50, 100, 50] },
  regice: { base: [80, 50, 100, 100, 200, 50] },
  registeel: { base: [80, 75, 150, 75, 150, 50] },
};
