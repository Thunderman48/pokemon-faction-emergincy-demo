// Random 1v1 maps (owner, 2026-12-24): a new land every match, built around one big idea (a river valley, highlands, a
// lake, a deep forest), so it reads as a place and not as scattered tiles. The two sides are different land, checked for
// fairness by real walking distances. Both browsers of a multiplayer match build the same map from the seed.
// How it works follows Age of Empires II's random map scripts (the players' land first, then heights, cliffs, water,
// ground, ways, things, each keeping its distance from what is there), Togelius et al. 2013 (score a map's base space,
// distances and fairness, throw bad ones away) and Red Blob Games (water runs downhill and joins); see
// research/RTS-Polish.md.
import { FAIR, KINDS, LAYOUT, MAP_KINDS, MAP_RULES, MAP_SIZES, type MapKind, type MapSize } from '../../data/mapGen';
import { fbm } from '../../render/util';
import { embedInBoundary } from '../boundary';
import { cos, len, PI, sin } from '../fmath';
import type { MatchRules } from '../game';
import { placeDecor } from '../groundDetail';
import { GameMap, Ground, Prop, TreeKind } from '../map';
import { mulberry32 } from '../rng';
import type { SceneDef } from '../scene';
import { clumps, cutAt, placeBridge, placeRamp, smooth, soften, spread, tidyLevels, walk, type P, type Site } from './land';

export interface MatchMap { kind: MapKind; size: MapSize; seed: number }
/** What the fairness check found: per measure how far apart the sides are (0 equal), and the total over the limits. */
export interface MapReport { diff: Record<string, number>; over: number; tries: number; rush: number; space: number[] }

export const mapId = (o: MatchMap) => `${o.kind}-${o.size}-${o.seed}`;
/** The kind a seed gives (always random: owner, 2026-12-24). */
export const kindOf = (seed: number): MapKind => MAP_KINDS[Math.floor(mulberry32(seed ^ 0x5bd1e995)() * MAP_KINDS.length)];

export function buildMatchMap(rules: MatchRules, o: MatchMap): SceneDef & { info: MatchMap; report: MapReport } {
  let best: { land: Land; report: MapReport } | null = null;
  for (let t = 0; t < MAP_RULES.tries || (!best && t < 200); t++) {
    const land = new Land(o, t);
    if (!land.build()) continue;
    const report = land.check(t + 1);
    if (!report) continue;
    if (!best || report.over < best.report.over) best = { land, report };
    if (report.over === 0) break;
  }
  if (!best) throw new Error(`No map for ${o.kind} ${o.size} ${o.seed}`);
  const { land, report } = best;
  land.dress();
  const world = embedInBoundary(land.m, land.rnd), R = world.play.x0;
  const at = (p: P) => ({ x: Math.floor(p.x) + R, y: Math.floor(p.y) + R });
  const bases = land.of('base').map(at), n = land.n;
  // who gets which spot is the seed's coin flip: whatever small edge a spot has, it is nobody's for good
  if (land.rnd() < 0.5) bases.reverse();
  return {
    name: 'duel', map: world, squads: [], rules, bases, points: [...land.of('point'), ...land.of('middle')].map(at),
    start: { x: bases[0].x + 0.5, y: bases[0].y + 1 },
    stress: { player: { x: Math.round(n * 0.3), y: Math.round(n * 0.5) }, enemy: { x: Math.round(n * 0.7), y: Math.round(n * 0.5) } },
    info: o, report, mapId: mapId(o),
  };
}

const FLAT = Infinity;

class Land {
  readonly n: number;
  readonly m: GameMap;
  readonly rnd: () => number;
  /** Noise seed. */
  private s: number;
  private K;
  private sites: Site[] = [];
  /** From one Command Center toward the other, and across. */
  private u: P = { x: 1, y: 0 };
  private v: P = { x: 0, y: 1 };
  /** Tiles from the river or the lake's shore line (negative: inside the lake). */
  private wet: Float32Array;
  private road: Uint8Array;
  /** Tiles kept free of trees and rocks: ways, ramps, room round resources. */
  private keep: Uint8Array;
  private wood: Uint8Array;
  private groves: { x: number; y: number; team: number; kind: 'berry' | 'stone' }[] = [];

  constructor(private o: MatchMap, attempt: number) {
    this.n = MAP_SIZES[o.size];
    this.m = new GameMap(this.n);
    const seed = (Math.imul(o.seed | 0, 48271) + attempt * 7919 + this.n) | 0;
    this.rnd = mulberry32(seed);
    this.s = (seed % 100003) + 17;
    this.K = KINDS[o.kind];
    const c = this.n * this.n;
    this.wet = new Float32Array(c).fill(99); this.road = new Uint8Array(c); this.keep = new Uint8Array(c); this.wood = new Uint8Array(c); this.roomy = new Float32Array(c); this.rough = new Float32Array(c);
  }

  of(kind: Site['kind']) { return this.sites.filter((q) => q.kind === kind); }
  private r(a: number, b: number) { return a + (b - a) * this.rnd(); }
  private noise(i: number, j: number, scale: number, salt: number, oct = 2) { return fbm(i / scale, j / scale, oct, this.s + salt * 101); }
  private each(f: (i: number, j: number, k: number) => void) { for (let j = 0, k = 0; j < this.n; j++) for (let i = 0; i < this.n; i++, k++) f(i, j, k); }
  /** How far a tile is outside the nearest place's room (negative: inside), worked out once for all places. */
  private roomy: Float32Array;
  /** How hard each tile is to walk on, as a way winds through the land. */
  private rough: Float32Array;
  private room(i: number, j: number, kinds?: Site['kind'][]) { return kinds ? this.roomOf(i, j, kinds) : this.roomy[Math.max(0, Math.min(this.n - 1, Math.floor(j))) * this.n + Math.max(0, Math.min(this.n - 1, Math.floor(i)))]; }
  private roomOf(i: number, j: number, kinds?: Site['kind'][]) {
    let d = 99;
    for (const q of this.sites) if (!kinds || kinds.includes(q.kind)) d = Math.min(d, len(i + 0.5 - q.x, j + 0.5 - q.y) - q.r);
    return d;
  }
  private disc(x: number, y: number, r: number, f: (k: number, d: number) => void) {
    for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) { const d = len(i + 0.5 - x, j + 0.5 - y); if (d <= r && this.m.inside(i, j)) f(j * this.n + i, d); }
  }

  /** The land, its ways and its resources. False: this try didn't work out. */
  build(): boolean {
    const m = this.m;
    for (let k = 0; k < this.n * this.n; k++) m.variant[k] = Math.floor(this.rnd() * 256);
    this.homes();
    this.bigWater();
    if (!this.places()) return false;
    this.each((i, j, k) => { this.roomy[k] = this.roomOf(i, j); this.rough[k] = 1 + 1.1 * this.noise(i, j, 8, 61, 1); });
    this.water();
    this.heights();
    if (!this.ways()) return false;
    if (!this.resources()) return false;
    this.woods();
    return true;
  }

  // ---------------------------------------------------------------- 1. where things are

  /** The two homes and the middle. */
  private homes() {
    const n = this.n, c = n / 2, L = LAYOUT, turn = this.r(0, 2 * PI), off = (this.r(-L.baseTurn, L.baseTurn) * PI) / 180;
    const at = (a: number): P => { const x = cos(a), y = sin(a), d = Math.min(n * 0.45, (c - L.edge) / Math.max(Math.abs(x), Math.abs(y))) * this.r(0.95, 1); return { x: c + x * d, y: c + y * d }; };
    const A = at(turn), B = at(turn + PI + off), l = len(B.x - A.x, B.y - A.y);
    this.sites.push({ ...A, r: L.room.base, kind: 'base', team: 0 }, { ...B, r: L.room.base, kind: 'base', team: 1 });
    this.u = { x: (B.x - A.x) / l, y: (B.y - A.y) / l }; this.v = { x: -this.u.y, y: this.u.x };
    const mid = { x: (A.x + B.x) / 2 + this.r(-2, 2), y: (A.y + B.y) / 2 + this.r(-2, 2) };
    this.sites.push({ ...mid, r: L.room.middle, kind: 'middle', team: -1 });
  }

  /** Everything else, round the big water. */
  private places(): boolean {
    const n = this.n, L = LAYOUT, mid = this.of('middle')[0];
    /** Tries random spots until one is inside the map, clear of the other places, and nearer its own side. */
    const put = (kind: Site['kind'], team: number, r: number, spot: () => P, gap = 1): boolean => {
      for (let t = 0; t < 90; t++) {
        const p = spot(), e = r + 1.5;
        if (p.x < e || p.y < e || p.x > n - e || p.y > n - e) continue;
        if (this.wet[Math.floor(p.y) * n + Math.floor(p.x)] < r + (kind === 'point' ? -0.5 : 1)) continue;
        if (this.sites.some((q) => len(q.x - p.x, q.y - p.y) < q.r + r + gap)) continue;
        if (team >= 0) { const own = this.sites[team], foe = this.sites[1 - team]; if (len(p.x - own.x, p.y - own.y) * 1.25 > len(p.x - foe.x, p.y - foe.y)) continue; }
        this.sites.push({ ...p, r, kind, team });
        return true;
      }
      return false;
    };
    const side = [L.flankPoint[0], L.flankPoint[1]], f = this.r(side[0], side[1]), bank = this.rnd() < 0.5 ? 1 : -1; // (one nearer each home)
    for (const z of [1, -1]) if (!put('point', -1, L.room.point, () => { const d = f * n + this.r(-2.5, 2.5), a = z * bank * this.r(this.o.kind === 'river' ? 2 : 0, 9); return { x: mid.x + this.v.x * d * z + this.u.x * a, y: mid.y + this.v.y * d * z + this.u.y * a }; })) return false;
    const ring = (team: number, d: number, spreadDeg: number) => () => { const own = this.sites[team], z = team ? -1 : 1, a = (this.r(-spreadDeg, spreadDeg) * PI) / 180, x = this.u.x * z, y = this.u.y * z, q = d + this.r(-1, 1); return { x: own.x + (x * cos(a) - y * sin(a)) * q, y: own.y + (x * sin(a) + y * cos(a)) * q }; };
    const rings: [Site['kind'], number, number, number, number][] = [
      ['natural', L.room.natural, L.natural[0], L.natural[1], 105], ['point', L.room.point, L.homePoint[0], L.homePoint[1], 130], ['expansion', L.room.expansion, L.third[0], L.third[1], 110],
    ];
    if (L.expansions[this.o.size] > 2) rings.push(['expansion', L.room.expansion, L.fourth[0], L.fourth[1], 110]);
    for (const [kind, r, a, b, deg] of rings) { const d = this.r(a, b); for (const team of [0, 1]) if (!put(kind, team, r, ring(team, d, deg))) return false; }
    return true;
  }

  // ---------------------------------------------------------------- 2. water: one body that makes the land

  private bigWater() {
    const n = this.n, mid = this.of('middle')[0], kind = this.o.kind, wet = this.wet;
    const trace = (pts: P[], wide: (t: number) => number) => pts.forEach((p, q) => this.disc(p.x, p.y, 13, (k, d) => { const w = d - wide(q / pts.length); if (w < wet[k]) wet[k] = w; }));
    if (kind === 'river') {
      // the river comes between the two homes, winding wide, and splits round an island in the middle
      const a1 = n * this.r(0.05, 0.085), a2 = n * this.r(0.018, 0.03), f1 = this.r(1.5, 2.1) * PI / n * 1.6, f2 = f1 * 2.4, p1 = this.r(0, 6), p2 = this.r(0, 6);
      const bend = (t: number) => a1 * sin(t * f1 + p1) + a2 * sin(t * f2 + p2), b0 = bend(0), pts: P[] = [];
      for (let t = -n; t <= n; t += 0.7) { const b = bend(t) - b0; pts.push({ x: mid.x + this.v.x * t + this.u.x * b, y: mid.y + this.v.y * t + this.u.y * b }); }
      const w = this.r(2.1, 2.7);
      trace(pts, (t) => w + (fbm(t * 9, 3, 2, this.s) - 0.5) * 1.6);
      // (long with the stream, as river islands are)
      const lean = this.r(0.72, 0.9);
      this.disc(mid.x, mid.y, 15, (k) => { const X = (k % n) + 0.5 - mid.x, Y = ((k / n) | 0) + 0.5 - mid.y, d = len((X * this.v.x + Y * this.v.y) * lean, (X * this.u.x + Y * this.u.y) * 1.12); const wob = (this.noise(k % n, (k / n) | 0, 5, 46) - 0.5) * 3.4, ringed = Math.abs(d + wob - mid.r - 2) - 1.8; wet[k] = Math.min(d < mid.r + 1.6 ? 99 : wet[k], ringed); if (d + wob < mid.r - 0.2) wet[k] = Math.max(0.55, mid.r - d); });
    } else if (kind === 'lake') {
      const rx = n * this.r(0.2, 0.24), ry = n * this.r(0.12, 0.145);
      this.each((i, j, k) => {
        const x = i + 0.5 - mid.x, y = j + 0.5 - mid.y, a = (x * this.v.x + y * this.v.y) / rx, b = (x * this.u.x + y * this.u.y) / ry;
        const e = Math.sqrt(a * a + b * b) - 1 + (this.noise(i, j, 11, 41) - 0.5) * 0.75;
        wet[k] = Math.max(e * ry, mid.r + (this.noise(i, j, 5, 42) - 0.5) * 2 - len(x, y));
      });
    }
  }

  private water() {
    const n = this.n, wet = this.wet, deep = this.o.kind === 'river' ? 0.45 : 1.2;
    if (this.o.kind === 'river') this.streams(1 + Math.floor(this.r(0, 1.99)));
    if (this.o.kind === 'lake') this.streams(2);
    for (let q = 0; q < this.K.ponds * (n > 100 ? 2 : 1); q++) {
      for (let t = 0; t < 60; t++) {
        const x = this.r(6, n - 6), y = this.r(6, n - 6), r = this.r(2.6, 4.4);
        if (this.room(x, y) < r + 3 || wet[Math.floor(y) * n + Math.floor(x)] < r + 8) continue;
        this.disc(x, y, r + 8, (k, d) => { const w = d - r + (this.noise(k % n, (k / n) | 0, 4, 43) - 0.5) * 3; if (w < wet[k]) wet[k] = w; });
        break;
      }
    }
    // no water in the places themselves
    const m = this.m;
    this.each((i, j, k) => {
      const q = this.room(i, j, ['base', 'natural', 'expansion', 'point']);
      if (q < 2.5 && wet[k] < 3) wet[k] = Math.max(wet[k], q < 1.2 ? 2 : 0.5);
      if (wet[k] < -deep) m.ground[k] = Ground.Water; else if (wet[k] < 0.5) m.ground[k] = Ground.Shallow;
    });
    // banks: sand where the water is slow (the inside of bends, bays), grass right down to it elsewhere
    this.each((i, j, k) => { if (m.ground[k] === Ground.Grass && wet[k] < 0.7 + 2.6 * smooth(0.42, 0.66, this.noise(i, j, 9, 44))) m.ground[k] = Ground.Sand; });
    // no specks: a pool or a dry spot of a few tiles goes the way of what is round it
    for (const c of clumps(n, (k) => m.isWater(k % n, (k / n) | 0))) if (c.length < 14) for (const k of c) { m.ground[k] = Ground.Grass; wet[k] = 9; }
    for (const c of clumps(n, (k) => m.ground[k] === Ground.Water)) if (c.length < 6) for (const k of c) m.ground[k] = Ground.Shallow;
    for (const c of clumps(n, (k) => !m.isWater(k % n, (k / n) | 0))) if (c.length < 9) for (const k of c) m.ground[k] = Ground.Shallow;
  }

  /** Small streams, shallow enough to wade, running from the edge of the land down to the big water. */
  private streams(count: number) {
    const n = this.n, wet = this.wet;
    for (let q = 0; q < count; q++) for (let t = 0; t < 30; t++) {
      const e = this.r(0, n - 1), s = Math.floor(this.r(0, 4)), x = Math.floor(s === 0 ? 0 : s === 1 ? n - 1 : e), y = Math.floor(s === 2 ? 0 : s === 3 ? n - 1 : e), k0 = y * n + x;
      if (this.room(x, y) < 5 || wet[k0] < n * 0.2) continue;
      const ways = spread(n, k0, (_a, b) => { const i = b % n, j = (b / n) | 0, d = this.room(i, j); return d < 1 ? Infinity : 1 + 6 * this.noise(i, j, 7, 45) + (d < 4 ? 4 : 0); });
      let end = -1;
      for (let k = 0; k < n * n; k++) if (wet[k] < 0 && ways.dist[k] < Infinity && (end < 0 || ways.dist[k] < ways.dist[end])) end = k;
      if (end < 0) continue;
      const pts: P[] = [];
      for (let k = end; k >= 0; k = ways.from[k]) pts.push({ x: (k % n) + 0.5, y: ((k / n) | 0) + 0.5 });
      if (pts.length > n * 0.62) continue;
      for (const p of ease(pts, 4)) this.disc(p.x, p.y, 6, (k, d) => { const w = Math.max(-0.4, d - 1.05); if (w < wet[k]) wet[k] = w; });
      break;
    }
  }

  // ---------------------------------------------------------------- 3. heights: a few big shapes

  private heights() {
    const n = this.n, m = this.m, K = this.K, h = new Float32Array(n * n), mid = this.of('middle')[0], kind = this.o.kind;
    this.each((i, j, k) => {
      const x = i + 0.5 - mid.x, y = j + 0.5 - mid.y, across = Math.abs(x * this.u.x + y * this.u.y) / n;
      const wx = (this.noise(i, j, 13, 51) - 0.5) * 9, wy = (this.noise(i, j, 13, 52) - 0.5) * 9; // (bends straight noise edges)
      let v = this.noise(i + wx, j + wy, n / 5.2, 53);
      if (kind === 'highlands') v = v * 0.65 + 0.35 * (1 - Math.abs(2 * this.noise(i + wx, j + wy, n / 3.4, 54) - 1)); // long ridges
      if (kind === 'river') v += 0.5 * smooth(0.12, 0.42, across); // the valley's sides rise away from the river
      if (kind === 'lake') v += 0.35 * smooth(0.18, 0.45, len(x, y) / n);
      h[k] = v;
    });
    const free = (k: number) => this.wet[k] > 3 && this.room(k % n, (k / n) | 0) > 1.5;
    const c1 = cutAt(h, free, K.hills), c2 = cutAt(h, free, K.high);
    const one = new Uint8Array(n * n), two = new Uint8Array(n * n);
    for (let k = 0; k < n * n; k++) { one[k] = h[k] > c1 && this.wet[k] > 3 ? 1 : 0; two[k] = h[k] > c2 && this.wet[k] > 3 ? 1 : 0; }
    // the places: level ground at the height the land has there; the homes alike
    soften(n, one, 2);
    for (const q of this.sites) {
      let up = 0, all = 0;
      this.disc(q.x, q.y, q.r, (k) => { all++; up += one[k]; });
      const L = q.kind === 'base' ? (K.baseHigh ? 1 : 0) : q.kind === 'middle' && kind !== 'highlands' ? 0 : up * 2 > all ? 1 : 0;
      this.disc(q.x, q.y, q.r + 4, (k, d) => {
        const edge = q.r + (L ? 1.6 : 0.8) + (this.noise(k % n, (k / n) | 0, 5, 55) - 0.5) * 3;
        if (d > edge || (L && this.wet[k] < 2.5)) return;
        one[k] = L; two[k] = 0;
      });
    }
    soften(n, one, 3); soften(n, two, 3);
    for (const [mask, few] of [[one, 46], [two, 34]] as const) {
      for (const c of clumps(n, (k) => mask[k] === 1)) if (c.length < few) for (const k of c) mask[k] = 0;
      for (const c of clumps(n, (k) => mask[k] === 0)) if (c.length < few) for (const k of c) if (!m.isWater(k % n, (k / n) | 0)) mask[k] = 1;
    }
    for (let k = 0; k < n * n; k++) m.level[k] = m.isWater(k % n, (k / n) | 0) ? 0 : one[k] + (one[k] && two[k] ? 1 : 0);
    tidyLevels(m);
    // sand belongs to the shore, not to the top of a cliff
    this.each((_i, _j, k) => { if (m.level[k] > 0 && m.ground[k] === Ground.Sand) m.ground[k] = Ground.Grass; });
  }

  // ---------------------------------------------------------------- 4. ways: ramps, bridges and fords where people would walk

  private ways(): boolean {
    const n = this.n, m = this.m, [A, B] = this.of('base'), mid = this.of('middle')[0], flanks = this.of('point').filter((q) => q.team < 0);
    const tile = (p: P) => Math.floor(p.y) * n + Math.floor(p.x), used = new Uint8Array(n * n);
    const own = (team: number, kind: Site['kind']) => this.sites.filter((q) => q.kind === kind && q.team === team);
    // [from, to, how wide the road is (0: only a way, no road)]
    const legs: [Site, Site, number][] = [[A, mid, 0.85], [B, mid, 0.85]];
    for (const t of [0, 1]) {
      const home = t ? B : A;
      legs.push([home, own(t, 'natural')[0], 0.7], [home, own(t, 'point')[0], 0]);
      for (const f of flanks) legs.push([home, f, 0]);
      let last = own(t, 'natural')[0];
      for (const e of own(t, 'expansion')) { legs.push([last, e, 0]); last = e; }
    }
    const step = (dig: boolean) => (a: number, b: number, diag: boolean) => {
      const g = m.ground[b], level = m.conn(a % n, (a / n) | 0) & m.conn(b % n, (b / n) | 0);
      let c = (used[b] ? 0.55 : 1) * this.rough[b];
      if (g === Ground.Shallow) c += 1.4;
      if (!level) { if (!dig || diag || m.ramp[a] >= 0 || m.ramp[b] >= 0 || Math.abs(m.level[a] - m.level[b]) !== 1) return FLAT; c += 13; }
      if (g === Ground.Water) { if (!dig) return FLAT; c += 3.2; }
      if (dig ? false : !m.canStep(a % n, (a / n) | 0, b % n, (b / n) | 0)) return FLAT;
      return c;
    };
    const route = (a: P, b: P, dig: boolean) => { const to = tile(b), w = spread(n, tile(a), step(dig), to), out: number[] = []; if (w.dist[to] === Infinity) return null; for (let k = to; k >= 0; k = w.from[k]) out.push(k); return out.reverse(); };
    let bridges = this.o.kind === 'river' ? 2 : 4;
    for (const [a, b, wide] of legs) {
      const p = route(a, b, true);
      if (!p) return false;
      for (let q = 1; q < p.length; q++) {
        const x = p[q - 1], y = p[q];
        if (m.level[x] !== m.level[y] && !(m.conn(x % n, (x / n) | 0) & m.conn(y % n, (y / n) | 0)) && m.ramp[x] < 0 && m.ramp[y] < 0) {
          const top = m.level[x] > m.level[y] ? x : y;
          if (!placeRamp(m, top % n, (top / n) | 0, 9, wide > 0.8 ? 4 : 3, a.kind === 'base' && wide > 0.8)) return false;
        }
      }
      // deep water on the way: the first big crossings get a bridge, the others a ford
      for (let q = 0; q < p.length; q++) {
        if (m.ground[p[q]] !== Ground.Water) continue;
        let e = q; while (e + 1 < p.length && m.ground[p[e + 1]] === Ground.Water) e++;
        const c = p[(q + e) >> 1];
        if (wide > 0.8 && bridges > 0 && placeBridge(m, c % n, (c / n) | 0, 13)) bridges--;
        else for (let z = q; z <= e; z++) this.disc((p[z] % n) + 0.5, ((p[z] / n) | 0) + 0.5, 2.6, (k) => { if (m.ground[k] === Ground.Water) m.ground[k] = Ground.Shallow; });
        q = e;
      }
      for (const k of p) used[k] = 1;
    }
    // the ramps and bridges are there: now the roads people really wear
    used.fill(0);
    m.freezeCuts();
    for (const [a, b, wide] of legs) {
      const p = route(a, b, false);
      if (!p) return false;
      for (const k of p) { used[k] = 1; this.disc((k % n) + 0.5, ((k / n) | 0) + 0.5, 2, (q) => { this.keep[q] = 1; }); }
      if (!wide) continue;
      const line = ease(p.map((k) => ({ x: (k % n) + 0.5, y: ((k / n) | 0) + 0.5 })), 5);
      line.forEach((q, at) => {
        // worn wide near home, a thin track toward its end
        const left = (line.length - at) / line.length, w = wide * (0.62 + 0.38 * smooth(0, 0.45, left)) + (this.noise(q.x, q.y, 4, 62) - 0.5) * 0.7;
        this.disc(q.x, q.y, Math.max(0.72, w), (k) => { this.road[k] = 1; if (m.ground[k] === Ground.Grass && m.ramp[k] < 0) m.ground[k] = Ground.Dirt; });
      });
    }
    for (const r of m.ramps) for (let j = r.y0 - 3; j <= r.y1 + 3; j++) for (let i = r.x0 - 2; i <= r.x1 + 2; i++) if (m.inside(i, j)) this.keep[j * n + i] = 1;
    for (const c of clumps(n, (k) => m.ground[k] === Ground.Dirt)) if (c.length < 10) for (const k of c) m.ground[k] = Ground.Grass;
    return true;
  }

  // ---------------------------------------------------------------- 5. resources: what each place offers, the same for both sides

  private resources(): boolean {
    const n = this.n, m = this.m;
    const ok = (i: number, j: number, L: number) => { if (i < 2 || j < 2 || i > n - 3 || j > n - 3) return false; const k = j * n + i; return m.level[k] === L && m.ramp[k] < 0 && !m.isWater(i, j) && m.ground[k] !== Ground.Bridge && m.prop[k] === Prop.None && !this.road[k]; };
    /** Grown together, not laid out: spots a step apart round a middle. */
    const bunch = (x: number, y: number, count: number, gap: number, r: number, L: number): number[] | null => {
      const got: P[] = [];
      for (let t = 0; t < 70 && got.length < count; t++) {
        const a = this.r(0, 2 * PI), d = r * Math.sqrt(this.rnd()), i = Math.floor(x + cos(a) * d), j = Math.floor(y + sin(a) * d);
        if (got.some((q) => len(q.x - i, q.y - j) < gap) || !ok(i, j, L)) continue;
        got.push({ x: i, y: j });
      }
      return got.length === count ? got.map((q) => q.y * n + q.x) : null;
    };
    const place = (q: Site, dist: number, count: number, what: 'berry' | 'stone', sizes: number[], taken: number[]): boolean => {
      const L = m.level[m.idx(Math.floor(q.x), Math.floor(q.y))], foe = q.team >= 0 ? this.sites[1 - q.team] : null;
      let best: { a: number; tiles: number[]; v: number; x: number; y: number } | null = null;
      const turn = this.r(0, 1);
      for (let t = 0; t < 20; t++) {
        const a = ((t + turn) / 20) * 2 * PI, x = q.x + cos(a) * dist, y = q.y + sin(a) * dist;
        if (taken.some((b) => { const z = Math.abs(a - b) % (2 * PI); return Math.min(z, 2 * PI - z) < (q.kind === 'base' ? 0.72 : 1.1); })) continue;
        const tiles = bunch(x, y, count, what === 'berry' ? 1.45 : 1, what === 'berry' ? 2.2 : 1.6, L);
        if (!tiles) continue;
        // groves like water and the side away from the enemy; rocks like the foot of a cliff
        let v = this.r(0, 0.5) + (foe ? ((q.x - foe.x) * cos(a) + (q.y - foe.y) * sin(a)) / len(q.x - foe.x, q.y - foe.y) * 0.7 : 0);
        this.disc(x, y, 4.5, (k) => { if (what === 'stone' ? m.level[k] > L : m.isWater(k % n, (k / n) | 0)) v += 0.06; });
        if (!best || v > best.v) best = { a, tiles, v, x, y };
      }
      if (!best) return false;
      taken.push(best.a);
      const color = Math.floor(this.rnd() * 4);
      best.tiles.forEach((k, z) => { m.prop[k] = what === 'berry' ? Prop.Bush : Prop.Rock; m.sub[k] = what === 'berry' ? color : sizes[z % sizes.length]; if (m.ground[k] !== Ground.Sand) m.ground[k] = Ground.Grass; });
      this.disc(best.x, best.y, what === 'berry' ? 3.6 : 2.6, (k) => { this.keep[k] = 1; });
      this.groves.push({ x: best.x, y: best.y, team: q.team, kind: what });
      return true;
    };
    for (const q of this.sites) {
      const taken: number[] = [];
      if (q.kind === 'base') { if (!place(q, LAYOUT.homeGrove, 5, 'berry', [], taken) || !place(q, LAYOUT.homeGrove, 5, 'berry', [], taken) || !place(q, LAYOUT.homeRocks, 2, 'stone', [1, 2], taken) || !place(q, LAYOUT.homeRocks, 2, 'stone', [1, 2], taken)) return false; }
      else if (q.kind === 'natural' || q.kind === 'expansion') { if (!place(q, 6.2, 5, 'berry', [], taken) || !place(q, 6, 3, 'stone', [2, 1, 2], taken)) return false; }
    }
    // a little out in the wild on each side: worth a walk, not a base
    for (const team of [0, 1]) for (const what of ['berry', 'stone', 'stone'] as const) for (let t = 0; t < 50; t++) {
      const x = this.r(5, n - 5), y = this.r(5, n - 5), own = this.sites[team], foe = this.sites[1 - team], d = len(x - own.x, y - own.y), k = Math.floor(y) * n + Math.floor(x);
      if (d < 26 || d > n * 0.55 || d * 1.15 > len(x - foe.x, y - foe.y) || this.room(x, y) < 3 || this.groves.some((g) => len(g.x - x, g.y - y) < 9)) continue;
      if (place({ x, y, r: 0, kind: 'expansion', team: -1 }, 0.1, what === 'berry' ? 4 : 2, what, [2, 2], []) || m.prop[k]) break;
    }
    return true;
  }

  // ---------------------------------------------------------------- 6. woods in masses, and open country kept open

  private woods() {
    const n = this.n, m = this.m, K = this.K, f = new Float32Array(n * n), bases = this.of('base');
    this.each((i, j, k) => {
      const wx = (this.noise(i, j, 7, 71) - 0.5) * 5, wy = (this.noise(i, j, 7, 72) - 0.5) * 5, edge = Math.min(i, j, n - 1 - i, n - 1 - j);
      let v = this.noise(i + wx, j + wy, n / 7.5, 73) + 0.14 * (1 - smooth(0, 9, edge));
      // every home has its wood at its back
      for (const q of bases) { const foe = bases[1 - q.team], d = len(i - q.x, j - q.y), back = ((i - q.x) * (q.x - foe.x) + (j - q.y) * (q.y - foe.y)) / (d * len(q.x - foe.x, q.y - foe.y) + 0.01); if (d < 21) v += 0.22 * smooth(-0.1, 0.7, back) * (1 - smooth(16, 21, d)); }
      f[k] = v;
    });
    const free = (k: number) => {
      const i = k % n, j = (k / n) | 0, g = m.ground[k];
      return (g === Ground.Grass) && !this.keep[k] && !this.road[k] && m.ramp[k] < 0 && m.prop[k] === Prop.None && this.room(i, j) > 0.4 + 1.6 * this.noise(i, j, 4, 74, 1);
    };
    const cut = cutAt(f, free, K.woods), wood = this.wood;
    for (let k = 0; k < n * n; k++) wood[k] = f[k] > cut ? 1 : 0;
    soften(n, wood, 2);
    for (let k = 0; k < n * n; k++) if (wood[k] && !free(k)) wood[k] = 0;
    for (const c of clumps(n, (k) => wood[k] === 1)) if (c.length < 16) for (const k of c) wood[k] = 0;
    this.each((i, j, k) => {
      if (!wood[k]) return;
      let round = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (!m.inside(i + a, j + b) || wood[(j + b) * n + i + a]) round++;
      if (this.rnd() > (round >= 9 ? 0.74 : round >= 6 ? 0.56 : 0.36)) return;
      this.tree(i, j, k);
    });
    // a few trees standing alone near the woods, none out in the open country
    for (let t = 0, left = Math.round(n / 9); t < 500 && left > 0; t++) {
      const i = Math.floor(this.r(1, n - 1)), j = Math.floor(this.r(1, n - 1)), k = j * n + i;
      if (!free(k) || wood[k]) continue;
      let near = 99;
      this.disc(i + 0.5, j + 0.5, 6, (q, d) => { if (wood[q]) near = Math.min(near, d); });
      if (near < 2.5 || near > 5) continue;
      this.tree(i, j, k); left--;
    }
  }
  private tree(i: number, j: number, k: number) {
    const m = this.m, K = this.K;
    // each wood is one kind of tree, with a stranger here and there
    const kind = this.noise(i, j, this.n / 5, 75, 1) + (m.level[k] > 0 ? -0.12 : 0) + (this.rnd() < 0.06 ? this.r(-0.4, 0.4) : 0);
    m.prop[k] = Prop.Tree;
    m.sub[k] = kind < K.pine ? TreeKind.Pine : kind > K.autumn ? TreeKind.Autumn : TreeKind.Round;
  }

  // ---------------------------------------------------------------- 7. is it fair?

  check(tries: number): MapReport | null {
    const m = this.m, n = this.n, bases = this.of('base');
    m.freezeCuts();
    if (bases.some((q) => !m.canBuild(Math.floor(q.x) - 4, Math.floor(q.y) - 4, 9, 9))) return null;
    const far = bases.map((q) => walk(m, q.x, q.y)), to = (t: number, p: P) => far[t][Math.floor(p.y) * n + Math.floor(p.x)];
    const rush = to(0, bases[1]);
    if (rush < n * MAP_RULES.rush[0] || rush > n * MAP_RULES.rush[1]) return null;
    if (this.sites.some((q) => to(0, q) === Infinity)) return null;
    const apart = (a: number, b: number) => (Math.max(a, b) ? Math.abs(a - b) / Math.max(a, b) : 0), sum = (v: number[]) => v.reduce((a, b) => a + b, 0);
    /** Walking to within reach of a grove or an outcrop (its own tile can't be stood on). */
    const near = (t: number, p: P) => { let d = Infinity; this.disc(p.x, p.y, 4, (k) => { d = Math.min(d, far[t][k]); }); return d; };
    const res = (t: number, kind: string) => sum(this.groves.filter((g) => g.team === t && g.kind === kind).map((g) => near(t, g)));
    const own = (t: number, kind: Site['kind']) => sum(this.sites.filter((q) => q.kind === kind && q.team === t).map((q) => to(t, q)));
    if (this.groves.some((g) => g.team >= 0 && near(g.team, g) === Infinity)) return null;
    const space = bases.map((q) => { let c = 0; this.disc(q.x, q.y, 14, (k) => { if (m.canBuild(k % n, (k / n) | 0, 1, 1) && far[q.team][k] < 24) c++; }); return c; });
    if (Math.min(...space) < MAP_RULES.minSpace) return null;
    const woods = bases.map((q) => { let c = 0; this.disc(q.x, q.y, 18, (k) => { if (m.prop[k] === Prop.Tree) c++; }); return c; });
    if (Math.min(...woods) < 18) return null;
    const flanks = this.of('point').filter((q) => q.team < 0), mid = this.of('middle')[0];
    const diff: Record<string, number> = {
      berries: apart(res(0, 'berry'), res(1, 'berry')), stones: apart(res(0, 'stone'), res(1, 'stone')), natural: apart(own(0, 'natural'), own(1, 'natural')),
      expansions: apart(own(0, 'expansion'), own(1, 'expansion')), homePoint: apart(own(0, 'point'), own(1, 'point')),
      flank: apart(sum(flanks.map((q) => to(0, q))), sum(flanks.map((q) => to(1, q)))), middle: apart(to(0, mid), to(1, mid)), space: apart(space[0], space[1]), wood: apart(woods[0], woods[1]),
    };
    let over = 0;
    for (const [k, v] of Object.entries(diff)) if (v > FAIR[k].most) over += ((v - FAIR[k].most) / FAIR[k].most) * FAIR[k].weight;
    return { diff, over, tries, rush, space };
  }

  // ---------------------------------------------------------------- 8. looks: meadows, tall grass, old stones at the points

  dress() {
    const n = this.n, m = this.m, K = this.K, big = n > 100 ? 1.6 : 1;
    const calm = (k: number) => m.ground[k] === Ground.Grass && m.prop[k] === Prop.None && m.ramp[k] < 0;
    /** One patch with a soft edge. */
    const patch = (x: number, y: number, r: number, g: Ground) => this.disc(x, y, r + 2, (k, d) => { if (d < r + (this.noise(k % n, (k / n) | 0, 3.5, 81) - 0.5) * 4 && (calm(k) || (g === Ground.TallGrass && m.ground[k] === Ground.Grass && m.prop[k] === Prop.Tree && false))) m.ground[k] = g; });
    const spots = (count: number, g: Ground, r0: number, r1: number, want: (x: number, y: number) => boolean) => {
      const at: P[] = [];
      for (let t = 0; t < 400 && at.length < count; t++) {
        const x = this.r(4, n - 4), y = this.r(4, n - 4), r = this.r(r0, r1);
        if (!calm(Math.floor(y) * n + Math.floor(x)) || at.some((q) => len(q.x - x, q.y - y) < 15) || !want(x, y)) continue;
        at.push({ x, y }); patch(x, y, r, g);
      }
    };
    const nearWood = (x: number, y: number) => { let c = 0; this.disc(x, y, 4, (k) => { c += this.wood[k]; }); return c; };
    spots(Math.round(K.tall * big), Ground.TallGrass, 2.4, 4.6, (x, y) => this.room(x, y, ['base', 'point', 'middle']) > 1 && nearWood(x, y) > 5);
    spots(Math.round(K.flowers * big), Ground.Flowers, 2, 3.4, (x, y) => this.room(x, y, ['base']) > -4 && nearWood(x, y) < 6);
    for (const g of [Ground.TallGrass, Ground.Flowers]) for (const c of clumps(n, (k) => m.ground[k] === g)) if (c.length < 7) for (const k of c) m.ground[k] = Ground.Grass;
    // the capture points: an old paved ring each, and ruins round the one in the middle
    for (const q of [...this.of('point'), ...this.of('middle')]) {
      const x = Math.floor(q.x), y = Math.floor(q.y), r = q.kind === 'middle' ? 3.1 : 2.3;
      for (let j = y - 3; j <= y + 3; j++) for (let i = x - 3; i <= x + 3; i++) {
        const k = j * n + i, d = len(i - x, j - y);
        if (d > r || m.ramp[k] >= 0 || m.isWater(i, j)) continue;
        if (Math.max(Math.abs(i - x), Math.abs(j - y)) < 2 || this.rnd() < 0.82) m.ground[k] = Ground.Paved;
      }
      const stones = q.kind === 'middle' ? [[-3, -3], [3, -3], [-3, 3], [3, 3]] : [[-3, -2], [3, 2]];
      for (const [a, b] of stones) { const k = (y + b) * n + x + a; if (m.inside(x + a, y + b) && !m.isWater(x + a, y + b) && m.ramp[k] < 0 && m.level[k] === m.level[y * n + x] && !this.road[k] && m.prop[k] === Prop.None) { m.prop[k] = q.kind === 'middle' || this.rnd() < 0.7 ? Prop.Pillar : Prop.Statue; m.sub[k] = this.rnd() < 0.5 ? 1 : 0; m.ground[k] = m.ground[k] === Ground.Paved ? Ground.Paved : Ground.Grass; } }
    }
    placeDecor(m, this.rnd, (i, j) => this.wood[j * n + i] === 1 || this.noise(i, j, 6, 82) > 0.56);
  }
}

/** A path with its corners rounded off (each point the average of those round it). */
function ease(p: P[], r: number): P[] {
  return p.map((q, k) => {
    const w = Math.min(r, k, p.length - 1 - k);
    if (!w) return q;
    let x = 0, y = 0;
    for (let z = k - w; z <= k + w; z++) { x += p[z].x; y += p[z].y; }
    return { x: x / (2 * w + 1), y: y / (2 * w + 1) };
  });
}
