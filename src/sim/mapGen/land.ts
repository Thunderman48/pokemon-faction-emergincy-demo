// Tools the map generator shapes land with: clumps, cliffs, ramps, walking distances. Pure and deterministic.
import { GameMap, Ground, Prop, type Ramp } from '../map';

export interface P { x: number; y: number }
export interface Site extends P { r: number; kind: 'base' | 'natural' | 'expansion' | 'point' | 'middle'; team: number }

export const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Groups of touching tiles that pass `f` (4 neighbours). */
export function clumps(n: number, f: (k: number) => boolean): number[][] {
  const seen = new Uint8Array(n * n), out: number[][] = [];
  for (let s = 0; s < n * n; s++) {
    if (seen[s] || !f(s)) continue;
    const c = [s]; seen[s] = 1;
    for (let q = 0; q < c.length; q++) {
      const k = c[q], i = k % n;
      for (const d of [i > 0 ? k - 1 : -1, i < n - 1 ? k + 1 : -1, k - n, k + n]) if (d >= 0 && d < n * n && !seen[d] && f(d)) { seen[d] = 1; c.push(d); }
    }
    out.push(c);
  }
  return out;
}

/** Rounds a mask: a tile follows the majority of its 3 × 3 neighbours, `times` over. */
export function soften(n: number, mask: Uint8Array, times: number) {
  for (let t = 0; t < times; t++) {
    const old = mask.slice();
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      let c = 0, all = 0;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i + a, y = j + b; if (x < 0 || y < 0 || x >= n || y >= n) continue; all++; c += old[y * n + x]; }
      mask[j * n + i] = c * 2 > all ? 1 : 0;
    }
  }
}

/** The value that a share of the (allowed) tiles lies above. */
export function cutAt(field: Float32Array, allowed: (k: number) => boolean, share: number): number {
  const v: number[] = [];
  for (let k = 0; k < field.length; k++) if (allowed(k)) v.push(field[k]);
  if (!v.length || share <= 0) return Infinity;
  v.sort((a, b) => b - a);
  return v[Math.min(v.length - 1, Math.floor(v.length * share))];
}

/** Tidy cliffs: nothing thinner than two tiles, no holes, and never two levels at once. */
export function tidyLevels(m: GameMap) {
  const n = m.n, lv = (i: number, j: number) => (m.inside(i, j) ? m.level[j * n + i] : -1);
  for (let pass = 0; pass < 14; pass++) {
    let changed = false;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, L = m.level[k];
      // (beyond the map's edge the land goes on as it is)
      const up = (a: number, b: number) => { const v = lv(a, b); return v < 0 || v >= L; };
      let steep = false;
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const v = lv(i + a, j + b); if (v >= 0 && v < L - 1) steep = true; }
      if (L > 0 && ((!up(i - 1, j) && !up(i + 1, j)) || (!up(i, j - 1) && !up(i, j + 1)) || steep)) { m.level[k] = L - 1; changed = true; continue; }
      const ring = [lv(i - 1, j), lv(i + 1, j), lv(i, j - 1), lv(i, j + 1)].filter((v) => v > L);
      if (ring.length >= 3 && !m.isWater(i, j)) { m.level[k] = L + 1; changed = true; }
    }
    if (!changed) break;
  }
}

/** A ramp on the straight stretch of cliff nearest a spot, between two levels, if there is one within `reach`. */
export function placeRamp(m: GameMap, x: number, y: number, reach: number, wide: number, stairs: boolean): Ramp | null {
  const flat = (x0: number, y0: number, x1: number, y1: number, L: number) => {
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { if (!m.inside(i, j)) return false; const k = m.idx(i, j); if (m.level[k] !== L || m.ramp[k] >= 0 || m.isWater(i, j)) return false; }
    return true;
  };
  const w = wide - 1;
  for (let r = 0; r <= reach; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const i = x + dx, j = y + dy;
    if (!m.inside(i, j)) continue;
    const high = m.level[m.idx(i, j)];
    if (!high) continue;
    let R: Ramp | null = null;
    // (one more level tile on each side of the mouth, so the ramp sits in the cliff instead of on its corner)
    if (flat(i - 1, j - 1, i + w + 1, j, high) && flat(i, j + 1, i + w, j + 4, high - 1)) R = { x0: i, x1: i + w, y0: j + 1, y1: j + 2, dir: 'S', high, low: high - 1, stairs };
    else if (flat(i - 1, j, i + w + 1, j + 1, high) && flat(i, j - 4, i + w, j - 1, high - 1)) R = { x0: i, x1: i + w, y0: j - 2, y1: j - 1, dir: 'N', high, low: high - 1, stairs };
    else if (flat(i - 1, j - 1, i, j + w + 1, high) && flat(i + 1, j, i + 4, j + w, high - 1)) R = { x0: i + 1, x1: i + 2, y0: j, y1: j + w, dir: 'E', high, low: high - 1, stairs };
    else if (flat(i, j - 1, i + 1, j + w + 1, high) && flat(i - 4, j, i - 1, j + w, high - 1)) R = { x0: i - 2, x1: i - 1, y0: j, y1: j + w, dir: 'W', high, low: high - 1, stairs };
    if (R) { m.addRamp(R); return R; }
  }
  return null;
}

/** Cheapest ways from one tile to all others. `cost(from, to, diagonal)` is the price of a step; Infinity: not possible. */
export function spread(n: number, start: number, cost: (a: number, b: number, diag: boolean) => number, stop = -1): { dist: Float64Array; from: Int32Array } {
  const dist = new Float64Array(n * n).fill(Infinity), from = new Int32Array(n * n).fill(-1);
  // a binary heap of (distance, tile); ties go to the lower tile, so every browser walks the same way
  const hd: number[] = [0], hk: number[] = [start];
  dist[start] = 0;
  const less = (a: number, b: number) => hd[a] < hd[b] || (hd[a] === hd[b] && hk[a] < hk[b]);
  const swap = (a: number, b: number) => { const d = hd[a], k = hk[a]; hd[a] = hd[b]; hk[a] = hk[b]; hd[b] = d; hk[b] = k; };
  while (hd.length) {
    const d = hd[0], k = hk[0], ld = hd.pop()!, lk = hk.pop()!;
    if (hd.length) { hd[0] = ld; hk[0] = lk; for (let p = 0; ;) { let c = p * 2 + 1; if (c >= hd.length) break; if (c + 1 < hd.length && less(c + 1, c)) c++; if (!less(c, p)) break; swap(c, p); p = c; } }
    if (d > dist[k]) continue;
    if (k === stop) break;
    const i = k % n, j = (k / n) | 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
      if (!a && !b) continue;
      const x = i + a, y = j + b;
      if (x < 0 || y < 0 || x >= n || y >= n) continue;
      const q = y * n + x, diag = a !== 0 && b !== 0, c = cost(k, q, diag);
      if (c === Infinity) continue;
      const nd = d + c * (diag ? 1.41421356 : 1);
      if (nd < dist[q] - 1e-9) {
        dist[q] = nd; from[q] = k;
        hd.push(nd); hk.push(q);
        for (let p = hd.length - 1; p > 0;) { const u = (p - 1) >> 1; if (!less(p, u)) break; swap(p, u); p = u; }
      }
    }
  }
  return { dist, from };
}

/** Real walking distances on the finished map (trees are walked through, slowly). */
export function walk(m: GameMap, x: number, y: number): Float64Array {
  const n = m.n;
  return spread(n, m.idx(Math.floor(x), Math.floor(y)), (a, b) => (m.canStep(a % n, (a / n) | 0, b % n, (b / n) | 0) ? (m.prop[b] === Prop.Tree ? 1.6 : 1) : Infinity)).dist;
}

/** Lays a straight bridge, three wide, over the water at a spot, along the shorter way across. Null: too wide. */
export function placeBridge(m: GameMap, x: number, y: number, most: number): boolean {
  const n = m.n, wet = (i: number, j: number) => m.inside(i, j) && m.isWater(i, j);
  const span = (dx: number, dy: number): [number, number] | null => {
    let a = 0, b = 0;
    for (const o of [-1, 0, 1]) {
      let p = 0, q = 0;
      while (wet(x + dx * -(p + 1) + dy * o, y + dy * -(p + 1) + dx * o)) if (++p > most) return null;
      while (wet(x + dx * (q + 1) + dy * o, y + dy * (q + 1) + dx * o)) if (++q > most) return null;
      a = Math.max(a, p); b = Math.max(b, q);
    }
    return a + b + 1 <= most ? [a, b] : null;
  };
  const h = span(1, 0), v = span(0, 1), use = h && (!v || h[0] + h[1] <= v[0] + v[1]) ? h : v;
  if (!use) return false;
  const [dx, dy] = use === h ? [1, 0] : [0, 1];
  for (let t = -use[0] - 1; t <= use[1] + 1; t++) for (const o of [-1, 0, 1]) {
    const i = x + dx * t + dy * o, j = y + dy * t + dx * o;
    if (!m.inside(i, j)) return false;
    if (m.level[j * n + i] !== 0 || m.ramp[j * n + i] >= 0) return false;
  }
  for (let t = -use[0] - 1; t <= use[1] + 1; t++) for (const o of [-1, 0, 1]) {
    const k = (y + dy * t + dx * o) * n + x + dx * t + dy * o;
    if (m.isWater(k % n, (k / n) | 0)) m.ground[k] = Ground.Bridge;
  }
  return true;
}
