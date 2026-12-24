// Random 1v1 maps (src/sim/mapGen/): sizes, what each kind of land is made of, and how equal the two sides must be.
// TEMPORARY numbers for playtests. Distances are tiles; walking costs count a forest tile as slower ground.

export type MapKind = 'river' | 'highlands' | 'lake' | 'forest';
export type MapSize = 'small' | 'large';
export const MAP_KINDS: MapKind[] = ['river', 'highlands', 'lake', 'forest'];
export const MAP_SIZES: Record<MapSize, number> = { small: 96, large: 128 };

/** Where things go, as tiles or as a share of the map's side. */
export const LAYOUT = {
  /** From the middle of the map to each Command Center (share of the side). */
  base: 0.36,
  /** The two Command Centers don't lie exactly opposite: up to this many degrees off, and this share nearer or farther. */
  baseTurn: 13,
  edge: 13,
  /** Open ground round each place (tiles). */
  room: { base: 11, natural: 8, expansion: 7.5, point: 4.5, middle: 6 },
  /** Distance from the own Command Center (tiles): the first expansion, the farther ones, the point near home. */
  natural: [21, 24], third: [33, 37], fourth: [44, 48], homePoint: [15.5, 18], flankPoint: [0.27, 0.36],
  expansions: { small: 2, large: 3 },
  /** Home resources: rings round the Command Center (wiki: 2 groves, 1–2 outcrops, forest). */
  homeGrove: 9, homeRocks: 10,
};

/** What each kind of land is made of. `hills`: share of the free land raised; `woods`: share of the free land wooded. */
export const KINDS: Record<MapKind, { hills: number; high: number; woods: number; ponds: number; tall: number; flowers: number; pine: number; autumn: number; baseHigh: boolean }> = {
  river: { hills: 0.24, high: 0.05, woods: 0.36, ponds: 0, tall: 6, flowers: 4, pine: 0.34, autumn: 0.72, baseHigh: false },
  highlands: { hills: 0.46, high: 0.15, woods: 0.3, ponds: 1, tall: 4, flowers: 3, pine: 0.6, autumn: 0.86, baseHigh: true },
  lake: { hills: 0.16, high: 0, woods: 0.34, ponds: 1, tall: 6, flowers: 4, pine: 0.3, autumn: 0.8, baseHigh: false },
  forest: { hills: 0.12, high: 0, woods: 0.74, ponds: 2, tall: 4, flowers: 3, pine: 0.45, autumn: 0.66, baseHigh: false },
};

/** How different the two sides may be (share of the larger one), and how much each counts when no try is good enough. */
export const FAIR: Record<string, { most: number; weight: number }> = {
  /** Walking to the nearest things of its own: groves, rocks, the first expansion, the other expansions, the near point. */
  berries: { most: 0.14, weight: 3 },
  stones: { most: 0.14, weight: 3 },
  natural: { most: 0.15, weight: 3 },
  expansions: { most: 0.17, weight: 2 },
  homePoint: { most: 0.18, weight: 2 },
  /** Each side's nearer flank point, and the one in the middle. */
  flank: { most: 0.18, weight: 1.5 },
  middle: { most: 0.1, weight: 2 },
  /** Room to build within reach of the Command Center, and trees near enough to cut. */
  space: { most: 0.18, weight: 2 },
  wood: { most: 0.45, weight: 0.5 },
};
export const MAP_RULES = {
  /** Tries before the fairest one so far is taken. */
  tries: 40,
  /** Walking distance between the Command Centers, as a share of the map's side (no rush maps, no mazes). */
  rush: [0.72, 1.55],
  /** Free building tiles near a Command Center, at least. */
  minSpace: 260,
};
