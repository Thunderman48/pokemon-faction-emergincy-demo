// Bakes all static art for one (scene, art pack, tile size): terrain chunks, water,
// cliff occluders, prop sprites and building sprites. Runs in a Web Worker (see bake.worker.ts).
import { CONFIG } from '../config';
import { buildingModel, buildingHeight } from '../models/buildings';
import { getPixelPack } from '../packs';
import type { BuildingSpec, PackId, PixelPack, Sprite2D } from '../packs/types';
import { Decor, GameMap, Ground, Prop, type Building, type MapData } from '../sim/map';
import { packAtlas, type AtlasFrame, type Img } from './atlas';
import { ShadowGrids, type Caster } from './shadows';
import { buildEdges, layerAt } from './edges';
import { buildGroundDetail } from '../sim/groundDetail';
import { bakeChunk, makeProj, terrainPolys, tileInfo, type Chunk, type OccluderPiece } from './terrain';
import { traceSprite, type Prim } from './trace';
import { M } from './materials';

export interface BakeRequest {
  pack: PackId;
  T: number;
  map: MapData;
  /** Matches: buildings come and go, so they aren't painted here (only their shadows): the view asks for them one by one
   *  (`traceThing`), and `patch` repaints the ground where something changed. */
  dyn?: boolean;
}

/** What changed on a match's map since the last paint: trees felled, rocks used up, and the buildings standing now. */
export interface PatchRequest { fell: number[]; gone: number[]; buildings: Building[] }
/** One thing to draw on its own: a building, a Berry bush at a fill stage, a rock of a size. */
export type TraceRequest = { t: 'building'; spec: BuildingSpec } | { t: 'bush'; color: number; v: number; stage: number } | { t: 'rock'; size: number; v: number };
export interface TracedThing { w: number; h: number; ax: number; ay: number; data: Uint8ClampedArray }

export type InstKind = 'tree' | 'grass' | 'prop' | 'rail' | 'flame';

export interface Inst {
  kind: InstKind;
  /** Atlas frame index (or first frame of an animation). */
  frame: number;
  frames?: number[];
  /** Ground point in global px (at zoom 1). */
  px: number;
  py: number;
  /** Anchor within the frame, in frame px (sway pivot). */
  ax: number;
  ay: number;
  /** Display scale (sprites of the smooth pack are rendered larger). */
  scale: number;
  key: number;
  tile: number;
  /** The chunk it belongs to (the view loads and unloads it with that chunk). */
  cell: number;
}

export interface BakeResult {
  T: number;
  chunks: Chunk[];
  propPages: Img[];
  propFrames: AtlasFrame[];
  instances: Inst[];
  occPages: Img[];
  /** Occluder pieces; each chunk's pieces are packed on their own atlas pages, so they load with the chunk. */
  occluders: { frame: AtlasFrame; x: number; y: number; key: number; tile: number; cell: number }[];
  /** Chunk grid: chunk index = row * cols + col (chunks may skip fully empty ones; see Chunk.cell). */
  cols: number;
  rows: number;
  buildings: { id: number; x: number; y: number; w: number; h: number; data: Uint8ClampedArray; key: number; scale: number }[];
  minimap: Uint8ClampedArray;
  ms: number;
}

/** Progress of the painting: `step` is a key of TEXT.bakeSteps (the worker has no text of its own). */
export type Progress = (fraction: number, step: string) => void;

export const CHUNK = 1024;

export function bake(req: BakeRequest, progress: Progress): BakeResult {
  const t0 = performance.now();
  const map = GameMap.fromData(req.map);
  map.freezeCuts();
  const pack = getPixelPack(req.pack);
  const T = req.T;
  const H = T * CONFIG.cliffHeightTiles;
  const proj = makeProj(T, H);
  const n = map.n;
  const S = 1; // sprite render scale (all packs are pixel, drawn at 1:1)
  const traceOpt = { T, H, scale: S };

  // ---------------- props ----------------
  progress(0.02, 'props');
  const spriteImgs: (Img & { ax: number; ay: number })[] = [];
  const spriteKey = new Map<string, number>();
  const sprite = (key: string, make: () => Img & { ax: number; ay: number }) => {
    let i = spriteKey.get(key);
    if (i === undefined) { i = spriteImgs.length; spriteImgs.push(make()); spriteKey.set(key, i); }
    return i;
  };
  const traced = (key: string, prims: () => Prim[]) => sprite(key, () => traceSprite(prims(), pack, traceOpt));
  const from2d = (s: Sprite2D) => ({ w: s.w, h: s.h, data: s.data, ax: s.ax, ay: s.ay });

  const edges = buildEdges(map);
  const instances: Inst[] = [];
  const casters: Caster[] = [];
  const addInst = (kind: InstKind, frame: number, wx: number, wy: number, wz: number, key: number, tile: number, frames?: number[]) => {
    const img = spriteImgs[frame];
    const [sx, sy] = proj.p(wx, wy, wz);
    instances.push({ kind, frame, frames, px: Math.round(sx * S) / S, py: Math.round(sy * S) / S, ax: img.ax, ay: img.ay, scale: 1 / S, key, tile, cell: -1 });
  };

  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = map.idx(i, j);
      const pr = map.prop[k];
      const z = map.heightAt(i + 0.5, j + 0.5);
      const v = map.variant[k] % 4, sub = map.sub[k];
      const cx = i + 0.5, cy = j + 0.5;
      const key = cx + cy + z;
      switch (pr) {
        case Prop.Tree: {
          const f = traced(`tree:${sub}:${v}`, () => pack.props.tree(sub, v));
          addInst('tree', f, cx, cy, z, key, k);
          casters.push({ kind: 'blob', x: cx, y: cy, base: z, height: sub === 1 ? 1.3 : 1.45, r: sub === 1 ? 0.45 : 0.62, trunk: 0.07 });
          break;
        }
        case Prop.Rock: {
          const f = traced(`rock:${sub}:${v % 2}`, () => pack.props.rock(sub, v % 2));
          addInst('prop', f, cx, cy, z, key, k);
          casters.push({ kind: 'blob', x: cx, y: cy, base: z, height: 0.15 + sub * 0.12, r: 0.25 + sub * 0.12, trunk: 0 });
          break;
        }
        case Prop.Bush: {
          const f = traced(`bush:${sub}:${v % 2}`, () => pack.props.bush(sub, v % 2));
          addInst('prop', f, cx, cy, z, key, k);
          casters.push({ kind: 'blob', x: cx, y: cy, base: z, height: 0.3, r: 0.36, trunk: 0 });
          break;
        }
        case Prop.Pillar: {
          const f = traced(`pillar:${sub}`, () => pack.props.pillar(sub));
          addInst('prop', f, cx, cy, z, key, k);
          casters.push({ kind: 'rect', x0: cx - 0.2, y0: cy - 0.2, x1: cx + 0.2, y1: cy + 0.2, base: z, height: sub ? 0.9 : 1.7 });
          break;
        }
        case Prop.RuinWall: {
          const f = traced(`wall:${sub}`, () => pack.props.ruinWall(sub));
          addInst('prop', f, cx, cy, z, key, k);
          casters.push({ kind: 'rect', x0: cx - 0.45, y0: cy - 0.15, x1: cx + 0.45, y1: cy + 0.15, base: z, height: 0.7 });
          break;
        }
        case Prop.Statue: {
          const f = traced('statue', () => pack.props.statue());
          addInst('prop', f, cx, cy, z, key, k);
          casters.push({ kind: 'rect', x0: cx - 0.3, y0: cy - 0.3, x1: cx + 0.3, y1: cy + 0.3, base: z, height: 1.6 });
          break;
        }
      }
      // tall grass: back and front halves so Pokémon standing in it are half hidden
      const gm = pr === Prop.None && map.building[k] < 0 && !edges.fixed[k] ? tallMask(edges, k, i, j) : 0;
      if (gm) {
        const gv = map.variant[k] % 3;
        const fb = sprite(`grass:b:${gv}:${gm}`, () => from2d(pack.tallGrass(T * S, gv, false, gm)));
        const ff = sprite(`grass:f:${gv}:${gm}`, () => from2d(pack.tallGrass(T * S, gv, true, gm)));
        addInst('grass', fb, cx, cy, z, key - 0.45, k);
        addInst('grass', ff, cx, cy, z, key + 0.45, k);
      }
      // bridge railings on edges next to water
      if (map.ground[k] === Ground.Bridge) {
        const water = (a: number, b: number) => map.inside(a, b) && map.isWater(a, b);
        if (water(i, j - 1)) { const f = traced('rail:x', () => pack.props.bridgeRail('x')); addInst('rail', f, i, j, 0, i + j + 0.05, k); }
        if (water(i, j + 1)) { const f = traced('rail:x', () => pack.props.bridgeRail('x')); addInst('rail', f, i, j + 0.88, 0, i + j + 1.9, k); }
        if (water(i - 1, j)) { const f = traced('rail:y', () => pack.props.bridgeRail('y')); addInst('rail', f, i, j, 0, i + j + 0.05, k); }
        if (water(i + 1, j)) { const f = traced('rail:y', () => pack.props.bridgeRail('y')); addInst('rail', f, i + 0.88, j, 0, i + j + 1.9, k); }
      }
    }

  // ---------------- buildings ----------------
  progress(0.1, 'buildings');
  const buildings: BakeResult['buildings'] = [];
  if (!req.dyn) for (const b of map.buildings) {
    const spec = { kind: b.kind, w: b.w, h: b.h, tier: b.tier, construction: b.construction, variant: b.variant, team: b.team };
    const prims = buildingModel(spec);
    const spr = traceSprite(prims, pack, traceOpt);
    const [sx, sy] = proj.p(b.x, b.y, b.level);
    buildings.push({ id: b.id, x: Math.round(sx * S - spr.ax) / S, y: Math.round(sy * S - spr.ay) / S, w: spr.w, h: spr.h, data: spr.data, key: b.x + b.y + (b.w + b.h) / 2 + b.level, scale: 1 / S });
    casters.push({ kind: 'rect', x0: b.x + 0.1, y0: b.y + 0.1, x1: b.x + b.w - 0.1, y1: b.y + b.h - 0.1, base: b.level, height: buildingHeight(spec) });
    if (b.kind === 'campfire' && !b.construction) {
      const frames = [0, 1, 2, 3].map((f) => sprite(`flame:${f}`, () => from2d(pack.flame(T * S, f))));
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      addInst('flame', frames[0], cx, cy, b.level + 0.12, cx + cy + b.level + 0.2, map.idx(b.x, b.y), frames);
    }
  }

  const propCasters = req.dyn ? casters.slice() : casters;
  if (req.dyn) for (const b of map.buildings) casters.push(buildingCaster(b));

  // ---------------- shadows ----------------
  progress(0.16, 'shadows');
  const shadows = new ShadowGrids(map, casters, pack.shadow);

  // ---------------- terrain ----------------
  const polys = terrainPolys(map, proj);
  const info = tileInfo(map);
  const decor = new Map<string, Sprite2D | null>();
  for (const d of [Decor.Stones, Decor.Mushrooms, Decor.Stump, Decor.Leaves, Decor.Rubble, Decor.Scree, Decor.Reeds, Decor.LilyPads, Decor.Log, Decor.Clover])
    for (let v = 0; v < 3; v++) decor.set(`${d}:${v}`, pack.decor(d, T, v));

  // occluders: raised tiles that can hide something lower behind them
  const occluderTiles = new Set<number>();
  const occ = new Map<number, OccluderPiece>();
  const tileBounds = new Map<number, [number, number, number, number]>();
  for (const q of polys) {
    const b = tileBounds.get(q.owner);
    if (!b) tileBounds.set(q.owner, [q.bx0, q.by0, q.bx1, q.by1]);
    else { b[0] = Math.min(b[0], q.bx0); b[1] = Math.min(b[1], q.by0); b[2] = Math.max(b[2], q.bx1); b[3] = Math.max(b[3], q.by1); }
  }
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      if (!map.raised(i, j)) continue;
      const k = map.idx(i, j);
      const h = info.top[k];
      let hides = false;
      for (let dj = -3; dj <= 1 && !hides; dj++)
        for (let di = -3; di <= 1; di++) {
          const ni = i + di, nj = j + dj;
          if (!map.inside(ni, nj)) continue;
          if (info.top[map.idx(ni, nj)] < h - 0.3) { hides = true; break; }
        }
      if (!hides) continue;
      occluderTiles.add(k);
      const b = tileBounds.get(k)!;
      const x = Math.floor(b[0]) - 1, y = Math.floor(b[1]) - 1;
      const w = Math.ceil(b[2]) - x + 2, hh = Math.ceil(b[3]) - y + 2;
      occ.set(k, { tile: k, key: i + j + h, x, y, w, h: hh, data: new Uint8ClampedArray(w * hh * 4) });
    }

  let gx0 = Infinity, gy0 = Infinity, gx1 = -Infinity, gy1 = -Infinity;
  for (const q of polys) { gx0 = Math.min(gx0, q.bx0); gy0 = Math.min(gy0, q.by0); gx1 = Math.max(gx1, q.bx1); gy1 = Math.max(gy1, q.by1); }
  gx0 = Math.floor(gx0); gy0 = Math.floor(gy0); gx1 = Math.ceil(gx1); gy1 = Math.ceil(gy1);
  const chunks: Chunk[] = [];
  const cols = Math.ceil((gx1 - gx0) / CHUNK), rows = Math.ceil((gy1 - gy0) / CHUNK);
  // speed-up: which polygons and decor stamps can touch each chunk (1 px border; ascending order is kept)
  const polyBuckets: number[][] = Array.from({ length: rows * cols }, () => []);
  const bucketRange = (x0: number, y0: number, x1: number, y1: number, add: (b: number) => void) => {
    const c0 = Math.max(0, Math.floor((x0 - gx0 - 2) / CHUNK)), c1 = Math.min(cols - 1, Math.floor((x1 - gx0 + 2) / CHUNK));
    const r0 = Math.max(0, Math.floor((y0 - gy0 - 2) / CHUNK)), r1 = Math.min(rows - 1, Math.floor((y1 - gy0 + 2) / CHUNK));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) add(r * cols + c);
  };
  polys.forEach((q, qi) => bucketRange(q.bx0, q.by0, q.bx1, q.by1, (b) => polyBuckets[b].push(qi)));
  const decorBuckets: number[][] = Array.from({ length: rows * cols }, () => []);
  for (let k = 0; k < n * n; k++) {
    const d = map.decor[k];
    if (d === Decor.None) continue;
    const spr = decor.get(`${d}:${map.variant[k] % 3}`);
    if (!spr) continue;
    const i = k % n, j = (k - i) / n;
    const [sx, sy] = proj.p(i + 0.5, j + 0.5, map.heightAt(i + 0.5, j + 0.5));
    const left = Math.round(sx - spr.ax), top = Math.round(sy - spr.ay);
    bucketRange(left, top, left + spr.w, top + spr.h, (b) => decorBuckets[b].push(k));
  }
  const base = { map, pack, proj, polys, info, shadows, decor, occluderTiles, edges, ground: buildGroundDetail(map) };
  let done = 0;
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const cx = gx0 + c * CHUNK, cy = gy0 + r * CHUNK;
      const cw = Math.min(CHUNK, gx1 - cx), ch = Math.min(CHUNK, gy1 - cy);
      const inp = { ...base, polyIds: polyBuckets[r * cols + c], decorTiles: decorBuckets[r * cols + c] };
      chunks.push({ ...bakeChunk(inp, cx, cy, cw, ch, occ), cell: r * cols + c });
      done++;
      progress(0.2 + (0.75 * done) / (rows * cols), 'painting');
    }

  if (req.dyn) pristine = { prop: map.prop.slice(), decor: map.decor.slice(), buildings: map.buildings.slice(), casters: propCasters, decorN: decorBuckets.map((l) => l.length) };
  if (req.dyn) live = { map, pack, proj, base, polyBuckets, decorBuckets, decor, gx0, gy0, gx1, gy1, cols, rows, occ, casters: propCasters, T, H };

  // ---------------- atlases ----------------
  progress(0.96, 'packing');
  const propAtlas = packAtlas(spriteImgs);
  const cellOf = (x: number, y: number) => {
    const c = Math.max(0, Math.min(cols - 1, Math.floor((x - gx0) / CHUNK)));
    const r = Math.max(0, Math.min(rows - 1, Math.floor((y - gy0) / CHUNK)));
    return r * cols + c;
  };
  for (const inst of instances) inst.cell = cellOf(inst.px, inst.py);
  const occList = [...occ.values()].filter((p) => {
    for (let i = 3; i < p.data.length; i += 4) if (p.data[i]) return true;
    return false;
  });
  // pack each chunk's occluders on their own pages
  const occByCell = new Map<number, OccluderPiece[]>();
  for (const p of occList) {
    const c = cellOf(p.x, p.y);
    let l = occByCell.get(c);
    if (!l) occByCell.set(c, (l = []));
    l.push(p);
  }
  const occPages: Img[] = [];
  const occluders: BakeResult['occluders'] = [];
  for (const [cell, pieces] of [...occByCell].sort((a, b) => a[0] - b[0])) {
    const atlas = packAtlas(pieces);
    const base = occPages.length;
    occPages.push(...atlas.pages);
    pieces.forEach((p, i) => occluders.push({ frame: { ...atlas.frames[i], page: atlas.frames[i].page + base }, x: p.x, y: p.y, key: p.key, tile: p.tile, cell }));
  }
  const minimap = minimapOf(map, pack);
  return {
    T,
    chunks,
    propPages: propAtlas.pages,
    propFrames: propAtlas.frames,
    instances,
    occPages,
    occluders,
    cols,
    rows,
    buildings,
    minimap,
    ms: performance.now() - t0,
  };
}

function minimapOf(map: GameMap, pack: PixelPack): Uint8ClampedArray {
  const n = map.n;
  const minimap = new Uint8ClampedArray(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const c = pack.minimap(map, i, j);
      const o = (j * n + i) * 4;
      minimap[o] = c[0]; minimap[o + 1] = c[1]; minimap[o + 2] = c[2]; minimap[o + 3] = 255;
    }
  return minimap;
}

/** All transferable buffers in a result (so the worker hands them over without copying). */
export function transferables(r: BakeResult): ArrayBuffer[] {
  const out: ArrayBuffer[] = [];
  const add = (a: Uint8ClampedArray) => { if (a.byteLength) out.push(a.buffer as ArrayBuffer); };
  for (const c of r.chunks) { add(c.data); if (c.water) add(c.water); }
  for (const p of r.propPages) add(p.data);
  for (const p of r.occPages) add(p.data);
  for (const b of r.buildings) out.push(b.data.buffer as ArrayBuffer);
  out.push(r.minimap.buffer as ArrayBuffer);
  return out;
}

export type { PixelPack };

/** Which of a tile's 3×3 grass clumps stand on tall grass (follows the organic border). */
function tallMask(edges: ReturnType<typeof buildEdges>, k: number, i: number, j: number): number {
  if (!edges.near[k]) return edges.prio[k] === 2 ? 511 : 0;
  let m = 0;
  for (let a = 0; a < 3; a++)
    for (let c = 0; c < 3; c++) if (layerAt(edges, k, i + (a + 0.5) / 3, j + (c + 0.5) / 3) === 2) m |= 1 << (a * 3 + c);
  return m;
}

const buildingCaster = (b: Building): Caster => ({
  kind: 'rect', x0: b.x + 0.1, y0: b.y + 0.1, x1: b.x + b.w - 0.1, y1: b.y + b.h - 0.1, base: b.level,
  height: b.construction ? 0.8 : buildingHeight({ kind: b.kind, w: b.w, h: b.h, tier: b.tier, construction: false, variant: b.variant, team: b.team }),
});

/** The last match map painted here, kept so parts of it can be painted again. */
let live: {
  map: GameMap; pack: PixelPack; proj: ReturnType<typeof makeProj>; base: Record<string, unknown>; polyBuckets: number[][]; decorBuckets: number[][]; decor: Map<string, Sprite2D | null>;
  gx0: number; gy0: number; gx1: number; gy1: number; cols: number; rows: number; occ: Map<number, OccluderPiece>; casters: Caster[]; T: number; H: number;
} | null = null;

let pristine: { prop: Uint8Array; decor: Uint8Array; buildings: Building[]; casters: Caster[]; decorN: number[] } | null = null;
/** The match map as it was first painted (a new match on the same map). */
export function resetLive() {
  if (!live || !pristine) return;
  live.map.prop.set(pristine.prop); live.map.decor.set(pristine.decor);
  live.map.buildings.splice(0, live.map.buildings.length, ...pristine.buildings);
  live.casters = pristine.casters;
  live.decorBuckets.forEach((l, k) => { l.length = pristine!.decorN[k]; });
}

/** Paints the chunks again where trees fell or buildings went up or came down (their shadows, the worn ground). */
export function patch(req: PatchRequest): Chunk[] {
  if (!live) return [];
  const L = live, { map } = L, n = map.n;
  const areas: [number, number, number, number][] = [];
  const reachB = 6, reachT = 2.6;
  for (const k of [...req.fell, ...req.gone]) {
    if (map.prop[k] === Prop.None) continue;
    const i = k % n, j = (k - i) / n;
    map.prop[k] = Prop.None;
    areas.push([i - reachT, j - reachT, i + 1 + reachT, j + 1 + reachT]);
    L.casters = L.casters.filter((c) => !(c.kind === 'blob' && Math.floor(c.x) === i && Math.floor(c.y) === j));
  }
  for (const k of req.fell) {
    // a stump stays where a tree stood
    if (map.decor[k] !== Decor.None) continue;
    map.decor[k] = Decor.Stump;
    const spr = L.decor.get(`${Decor.Stump}:${map.variant[k] % 3}`);
    if (!spr) continue;
    const i = k % n, j = (k - i) / n, [sx, sy] = L.proj.p(i + 0.5, j + 0.5, map.heightAt(i + 0.5, j + 0.5));
    for (const c of cellsOf(L, sx - spr.ax, sy - spr.ay, sx - spr.ax + spr.w, sy - spr.ay + spr.h)) L.decorBuckets[c].push(k);
  }
  const sig = (b: Building) => `${b.id}:${b.tier}:${b.construction}`;
  const had = new Set(map.buildings.map(sig)), has = new Set(req.buildings.map(sig));
  for (const b of [...map.buildings.filter((q) => !has.has(sig(q))), ...req.buildings.filter((q) => !had.has(sig(q)))]) areas.push([b.x - reachB, b.y - reachB, b.x + b.w + reachB, b.y + b.h + reachB]);
  if (!areas.length) return [];
  map.buildings.splice(0, map.buildings.length, ...req.buildings);
  map.building.fill(-1);
  for (const b of map.buildings) for (let j = b.y; j < b.y + b.h; j++) for (let i = b.x; i < b.x + b.w; i++) map.building[map.idx(i, j)] = b.id;
  const base = { ...L.base, shadows: new ShadowGrids(map, [...L.casters, ...map.buildings.map(buildingCaster)], L.pack.shadow), ground: buildGroundDetail(map) };
  L.base = base;
  const cells = new Set<number>();
  for (const [x0, y0, x1, y1] of areas) {
    const c = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => L.proj.p(x, y, 0));
    for (const q of cellsOf(L, Math.min(...c.map((p) => p[0])), Math.min(...c.map((p) => p[1])) - 2 * L.H, Math.max(...c.map((p) => p[0])), Math.max(...c.map((p) => p[1])))) cells.add(q);
  }
  return [...cells].sort((a, b) => a - b).map((cell) => {
    const c = cell % L.cols, r = (cell - c) / L.cols, cx = L.gx0 + c * CHUNK, cy = L.gy0 + r * CHUNK;
    const inp = { ...base, polyIds: L.polyBuckets[cell], decorTiles: L.decorBuckets[cell] } as unknown as Parameters<typeof bakeChunk>[0];
    return { ...bakeChunk(inp, cx, cy, Math.min(CHUNK, L.gx1 - cx), Math.min(CHUNK, L.gy1 - cy), new Map()), cell };
  });
}
function cellsOf(L: { gx0: number; gy0: number; cols: number; rows: number }, x0: number, y0: number, x1: number, y1: number): number[] {
  const out: number[] = [];
  for (let r = Math.max(0, Math.floor((y0 - L.gy0 - 2) / CHUNK)); r <= Math.min(L.rows - 1, Math.floor((y1 - L.gy0 + 2) / CHUNK)); r++)
    for (let c = Math.max(0, Math.floor((x0 - L.gx0 - 2) / CHUNK)); c <= Math.min(L.cols - 1, Math.floor((x1 - L.gx0 + 2) / CHUNK)); c++) out.push(r * L.cols + c);
  return out;
}

/** Draws one thing in a pixel style. */
export function traceThing(packId: PackId, T: number, q: TraceRequest): TracedThing {
  const pack = getPixelPack(packId), opt = { T, H: T * CONFIG.cliffHeightTiles, scale: 1 };
  if (q.t === 'building') return traceSprite(buildingModel(q.spec), pack, opt);
  if (q.t === 'rock') return traceSprite(pack.props.rock(q.size, q.v), pack, opt);
  // a bush: full, thinning out, nearly picked, bare
  let parts = pack.props.bush(q.stage === 0 ? 4 : q.color, q.v);
  if (q.stage > 0 && q.stage < 3) { let left = q.stage === 2 ? 4 : 2; parts = parts.filter((p) => p.mat !== M.Berry || left-- > 0); }
  return traceSprite(parts, pack, opt);
}
