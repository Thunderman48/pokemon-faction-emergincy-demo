// A fixed 1v1 map for the unit tests (the emergency demo's "Twin Rivers"; matches use src/sim/mapGen now): 97 × 97 (odd, so the middle point is one tile), point-symmetric, so both sides have exactly the same ground
// while each half still looks grown rather than laid out (wiki/Match-and-Map.md, Economy.md: resources placed by terrain,
// the same basic set close to each Command Center). Shape from StarCraft and Warcraft III 1v1 maps: a home plateau's worth
// of room in a corner, a natural expansion near by, a contested river in the middle, side paths, and five capture points
// (one near each home, one on each flank, one in the middle). One half is designed and turned by 180° for the other.
import { fbm, hash2 } from '../src/render/util';
import { embedInBoundary } from '../src/sim/boundary';
import { len, sin } from '../src/sim/fmath';
import { placeDecor } from '../src/sim/groundDetail';
import { GameMap, Ground, Prop, TreeKind, type Ramp } from '../src/sim/map';
import type { Match } from '../src/sim/match';
import { mulberry32 } from '../src/sim/rng';
import type { MatchRules } from '../src/sim/game';
import type { SceneDef } from '../src/sim/scene';

export const DUEL_SIZE = 97;
/** Tiles of the first side's half (the other side's are turned round): its Command Center and capture points. */
const BASE = { x: 19, y: 74 };
const POINTS = [{ x: 37, y: 84 }, { x: 14, y: 34 }];
const MIDDLE = { x: 48, y: 48 };

export function buildDuel(rules: MatchRules, seed = 5): SceneDef {
  const n = DUEL_SIZE, m = new GameMap(n), rnd = mulberry32(seed * 7919 + n), s = seed * 31;
  const flip = (i: number, j: number): [number, number] => [n - 1 - i, n - 1 - j];
  /** Runs for every tile of the first half and its turned twin. */
  const half = (f: (i: number, j: number, k: number, k2: number) => void) => {
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const [a, b] = flip(i, j); if (j * n + i >= b * n + a) continue; f(i, j, m.idx(i, j), m.idx(a, b)); }
  };
  half((_i, _j, k, k2) => { m.variant[k] = Math.floor(rnd() * 256); m.variant[k2] = Math.floor(rnd() * 256); });
  const d = (i: number, j: number, p: { x: number; y: number }) => len(i + 0.5 - p.x - 0.5, j + 0.5 - p.y - 0.5);

  // ---- heights: a western ridge (with the flank's point on its top), hills in the first side's south, a middle mesa
  const blob = (i: number, j: number, x: number, y: number, rx: number, ry: number) => {
    const u = (i + 0.5 - x) / rx, v = (j + 0.5 - y) / ry;
    return 1 - Math.sqrt(u * u + v * v) + (fbm(i / 7, j / 7, 2, s + 3) - 0.5) * 0.35;
  };
  half((i, j, k, k2) => {
    let L = 0;
    if (blob(i, j, 14.5, 34.5, 10.5, 8.5) > 0) L = 1;
    if (blob(i, j, 5, 26, 6.5, 6) > 0) L = Math.max(L, blob(i, j, 5, 26, 5, 5) > 0 ? 2 : 1);
    if (blob(i, j, 55, 86, 8.5, 7) > 0) L = Math.max(L, 1);
    if (blob(i, j, 48.5, 48.5, 7.5, 7.5) > 0.02) L = Math.max(L, 1);
    m.level[k] = m.level[k2] = L;
  });
  // tidy cliffs: nothing thinner than two tiles, no holes
  const lv = (i: number, j: number) => (m.inside(i, j) ? m.level[m.idx(i, j)] : 0);
  for (let pass = 0; pass < 8; pass++) {
    let changed = false;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = m.idx(i, j), L = m.level[k], up = (a: number, b: number) => lv(a, b) >= L;
      if (L > 0 && ((!up(i - 1, j) && !up(i + 1, j)) || (!up(i, j - 1) && !up(i, j + 1)) || [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => lv(i + a, j + b) < L - 1)))) { m.level[k] = L - 1; changed = true; }
      else { const ring = [lv(i - 1, j), lv(i + 1, j), lv(i, j - 1), lv(i, j + 1)].filter((v) => v > L); if (ring.length >= 3) { m.level[k] = Math.min(...ring); changed = true; } }
    }
    if (!changed) break;
  }
  const OPP = { N: 'S', S: 'N', E: 'W', W: 'E' } as const;
  /** A ramp at the cliff nearest a wanted spot, going down in one direction, and its twin. */
  const ramp = (x: number, y: number, dir: Ramp['dir'], high: number, stairs: boolean, wide = 3) => {
    const flat = (x0: number, y0: number, x1: number, y1: number, L: number) => { for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) if (!m.inside(i, j) || m.level[m.idx(i, j)] !== L || m.ramp[m.idx(i, j)] >= 0) return false; return true; };
    for (let r = 0; r < 12; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
      const i = x + dx, j = y + dy, w = wide - 1;
      let R: Ramp | null = null;
      if (dir === 'S' && flat(i, j, i + w, j, high) && flat(i, j + 1, i + w, j + 3, high - 1)) R = { x0: i, x1: i + w, y0: j + 1, y1: j + 2, dir, high, low: high - 1, stairs };
      if (dir === 'N' && flat(i, j, i + w, j, high) && flat(i, j - 3, i + w, j - 1, high - 1)) R = { x0: i, x1: i + w, y0: j - 2, y1: j - 1, dir, high, low: high - 1, stairs };
      if (dir === 'E' && flat(i, j, i, j + w, high) && flat(i + 1, j, i + 3, j + w, high - 1)) R = { x0: i + 1, x1: i + 2, y0: j, y1: j + w, dir, high, low: high - 1, stairs };
      if (dir === 'W' && flat(i, j, i, j + w, high) && flat(i - 3, j, i - 1, j + w, high - 1)) R = { x0: i - 2, x1: i - 1, y0: j, y1: j + w, dir, high, low: high - 1, stairs };
      if (!R) continue;
      m.addRamp(R);
      m.addRamp({ ...R, x0: n - 1 - R.x1, x1: n - 1 - R.x0, y0: n - 1 - R.y1, y1: n - 1 - R.y0, dir: OPP[dir] });
      return;
    }
  };
  ramp(15, 42, 'S', 1, false);
  ramp(24, 34, 'E', 1, true);
  ramp(8, 29, 'S', 2, true, 2);
  ramp(48, 84, 'W', 1, false);
  ramp(56, 79, 'N', 1, false);
  ramp(41, 47, 'W', 1, true);
  ramp(48, 55, 'S', 1, false);

  // ---- two arms of a river between the halves, crossed at the middle, by two bridges and two fords
  const cx = (y: number) => 31 + 2.4 * sin(y / 7.5) + 1.2 * sin(y / 3.7 + 1);
  half((i, j, k, k2) => {
    if (m.level[k] !== 0 || m.ramp[k] >= 0 || j < 3 || j > 66) return;
    // the first side's arm: down the west side of the middle, then east under it
    const u = j < 50 ? Math.abs(i + 0.5 - cx(j)) : len(i + 0.5 - cx(50) - Math.min(14, Math.max(0, i + 0.5 - cx(50))), j + 0.5 - 50 - (i + 0.5 - cx(50)) * 0.75);
    if (j >= 50 && i > 46) return;
    const ford = (j >= 14 && j <= 18) || (j >= 58 && j <= 62 && i >= 38), bridge = j >= 36 && j <= 38;
    const put = (g: Ground) => { m.ground[k] = g; m.ground[k2] = g; };
    if (u < 1.7) put(bridge ? Ground.Bridge : ford ? Ground.Shallow : Ground.Water);
    else if (u < 2.7) put(bridge ? Ground.Bridge : Ground.Shallow);
    else if (u < 3.6 + (m.variant[k] % 3) * 0.3) put(bridge ? Ground.Paved : Ground.Sand);
  });

  // ---- ground: a trodden way from each home to its crossings, tall grass, flowers
  const path = (pts: [number, number][], w: number) => {
    for (let q = 1; q < pts.length; q++) {
      const [ax, ay] = pts[q - 1], [bx, by] = pts[q], l = len(bx - ax, by - ay);
      for (let t = 0; t <= l; t += 0.4) {
        const x = ax + ((bx - ax) * t) / l + (fbm(t / 6 + q * 9, 1, 2, s) - 0.5) * 3, y = ay + ((by - ay) * t) / l + (fbm(t / 6 + q * 9, 7, 2, s) - 0.5) * 3;
        for (let j = Math.floor(y - w); j <= y + w; j++) for (let i = Math.floor(x - w); i <= x + w; i++) {
          if (!m.inside(i, j) || len(i + 0.5 - x, j + 0.5 - y) > w) continue;
          const [a, b] = flip(i, j);
          for (const k of [m.idx(i, j), m.idx(a, b)]) if (m.ground[k] === Ground.Grass && m.ramp[k] < 0) m.ground[k] = Ground.Dirt;
        }
      }
    }
  };
  path([[22, 72], [27, 58], [24, 46], [28, 38]], 0.9);
  path([[24, 76], [34, 80], [44, 80]], 0.9);
  path([[27, 60], [36, 62], [44, 60]], 0.8);
  const clear = (i: number, j: number) => d(i, j, BASE) < 8.5 || POINTS.some((p) => d(i, j, p) < 4) || d(i, j, MIDDLE) < 4;
  const open = (k: number) => (m.ground[k] === Ground.Grass || m.ground[k] === Ground.Flowers) && m.prop[k] === Prop.None && m.ramp[k] < 0;
  half((i, j, k, k2) => {
    if (m.ground[k] !== Ground.Grass || m.ramp[k] >= 0) return;
    if (fbm(i / 6, j / 6, 2, s + 9) > 0.69 && !clear(i, j)) m.ground[k] = m.ground[k2] = Ground.TallGrass;
    else if (fbm(i / 5, j / 5, 2, s + 13) > 0.7) m.ground[k] = m.ground[k2] = Ground.Flowers;
  });

  // ---- resources: groves in the grass by the woods and water, rocks under the hills and on them (wiki/Economy.md)
  const put = (i: number, j: number, p: Prop, sub: number) => {
    const [a, b] = flip(i, j), k = m.idx(i, j), k2 = m.idx(a, b);
    if (m.isWater(i, j) || m.ramp[k] >= 0 || m.ground[k] === Ground.Bridge) return;
    for (const q of [k, k2]) { m.prop[q] = p; m.sub[q] = sub; if (m.ground[q] === Ground.TallGrass) m.ground[q] = Ground.Grass; }
  };
  const grove = (pts: [number, number][], color: number) => pts.forEach(([i, j]) => put(i, j, Prop.Bush, color));
  const rocks = (pts: [number, number, number][]) => pts.forEach(([i, j, z]) => put(i, j, Prop.Rock, z));
  // home: two groves and two outcrops, the same for both sides
  grove([[10, 72], [9, 74], [10, 76], [11, 78], [12, 70]], 0);
  grove([[16, 83], [18, 84], [20, 84], [22, 83], [24, 82]], 1);
  rocks([[25, 67, 1], [26, 68, 2], [11, 66, 1], [12, 65, 2]]);
  // the natural by the south hill, the flank, the river, the middle
  grove([[39, 77], [41, 76], [42, 78], [40, 90], [42, 90]], 2);
  rocks([[46, 88, 2], [47, 89, 1], [58, 84, 2], [59, 85, 2]]);
  grove([[8, 52], [9, 54], [11, 55], [7, 50]], 3);
  rocks([[18, 30, 2], [19, 31, 1], [9, 37, 2], [4, 25, 2], [5, 24, 2]]);
  grove([[25, 24], [26, 26], [24, 27], [23, 10], [21, 11], [22, 13]], 4);
  rocks([[37, 52, 1], [38, 53, 2], [12, 12, 2], [13, 11, 1]]);

  // ---- woods: thick in places, thin elsewhere, never on the homes, the ways or the points
  half((i, j, k, k2) => {
    if (!open(k) || clear(i, j)) return;
    let near = false;
    for (let b = -1; b <= 1 && !near; b++) for (let a = -1; a <= 1; a++) if (m.inside(i + a, j + b)) { const q = m.idx(i + a, j + b); if (m.ramp[q] >= 0 || m.prop[q] === Prop.Bush || m.prop[q] === Prop.Rock || m.ground[q] === Ground.Bridge || (m.ground[q] === Ground.Dirt && a === 0 && b === 0)) { near = true; break; } }
    if (near) return;
    const f = fbm(i / 9, j / 9, 3, s + 5) + (d(i, j, BASE) < 17 && d(i, j, BASE) > 11 ? 0.1 : 0) + (Math.min(i, j, n - 1 - j) < 3 ? 0.12 : 0);
    if ((f > 0.57 && rnd() < 0.5) || rnd() < 0.012) {
      const kind = fbm(i / 21, j / 21, 2, s + 21), sub = m.level[k] >= 1 && kind < 0.5 ? TreeKind.Pine : kind < 0.4 ? TreeKind.Pine : kind > 0.62 ? TreeKind.Autumn : TreeKind.Round;
      m.prop[k] = m.prop[k2] = Prop.Tree; m.sub[k] = m.sub[k2] = sub;
    }
  });
  // the capture points: an old paved ring each
  for (const p of [...POINTS, ...POINTS.map((q) => { const [x, y] = flip(q.x, q.y); return { x, y }; }), MIDDLE]) {
    for (let j = p.y - 2; j <= p.y + 2; j++) for (let i = p.x - 2; i <= p.x + 2; i++) {
      const k = m.idx(i, j);
      if (m.ramp[k] >= 0) continue;
      m.prop[k] = Prop.None;
      const [fi, fj] = flip(i, j), first = j * n + i <= fj * n + fi;
      if (len(i - p.x, j - p.y) <= 2.3) m.ground[k] = hash2(first ? i : fi, first ? j : fj, 3) < 0.8 || (Math.abs(i - p.x) < 2 && Math.abs(j - p.y) < 2) ? Ground.Paved : m.ground[k];
    }
  }
  placeDecor(m, rnd);
  const world = embedInBoundary(m, rnd), R = world.play.x0;
  const at = (p: { x: number; y: number }) => ({ x: p.x + R, y: p.y + R });
  const twin = (p: { x: number; y: number }) => { const [x, y] = flip(p.x, p.y); return { x, y }; };
  return {
    name: 'duel', map: world, squads: [], start: at({ x: BASE.x + 0.5, y: BASE.y + 1 }), rules,
    bases: [at(BASE), at(twin(BASE))],
    points: [POINTS[0], twin(POINTS[0]), POINTS[1], twin(POINTS[1]), MIDDLE].map(at),
    stress: { player: { x: 30, y: 70 }, enemy: { x: 66, y: 26 } },
  };
}

/** The four worker squads a side that tests start with (matches start with none since 2026-12-24), already picking. */
export function giveWorkers(m: Match, count = 4): Match {
  const w = m.world, G = w.game!;
  w.scene.bases!.forEach((b, team) => {
    const near = [...G.bushes.keys()].sort((p, q) => G.tileD2(p, b.x, b.y) - G.tileD2(q, b.x, b.y) || p - q);
    for (let k = 0; k < count; k++) { const t = near[k * 2], [i, j] = w.nearestWalkable(b.x + 4, b.y + 4); G.smartWork([w.addSquad('bidoof', team, i + 0.5, j + 0.5)], { bush: t }); }
  });
  return m;
}
