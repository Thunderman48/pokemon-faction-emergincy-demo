// The player's economy in numbers, for the screen only (never sent to the simulation): income, who works on what, which
// worker should build, and what a building spot is worth. src/ui/ecoBar.ts and src/ui/fieldInfo.ts show it.
import { DATA } from '../data';
import { ECON, type BuildKey } from '../data/economy';
import { rectDist, type Game, type ResKind, type Struct } from '../sim/game';
import { Ground, Prop } from '../sim/map';
import type { Squad, World } from '../sim/world';

export const isWorkerSquad = (s: Squad) => DATA.species[s.species]?.class === 'worker';
export const RES: ResKind[] = ['berry', 'stone', 'mega'];

export interface Workforce { all: Squad[]; on: Record<ResKind, Squad[]>; building: Squad[]; resting: Squad[]; idle: Squad[]; /** Worn out with nowhere to rest but the ground. */ onGround: Squad[] }
export function workforce(w: World, team: number): Workforce {
  const out: Workforce = { all: [], on: { berry: [], stone: [], mega: [] }, building: [], resting: [], idle: [], onGround: [] };
  for (const s of w.squads) {
    const g = s.g;
    if (s.team !== team || !g || !isWorkerSquad(s)) continue;
    out.all.push(s);
    const j = g.job;
    if (j?.k === 'rest' || j?.k === 'heal') { out.resting.push(s); if (g.ph === 'ground') out.onGround.push(s); }
    else if (j?.k === 'gather') out.on[j.res].push(s);
    else if (j) out.building.push(s);
    else if (!s.order && !g.evo && !g.inside) out.idle.push(s);
  }
  return out;
}

/** Income a minute, measured over the last while (a load comes in lumps, so a short window jumps about). */
export class IncomeWatch {
  private at: { t: number; got: number[] }[] = [];
  private world: World | null = null;
  read(w: World, team: number): { got: number[]; upkeep: number } {
    const G = w.game!, st = G.tg[team].stats, t = w.tick / 20;
    if (w !== this.world || (this.at.length && this.at[this.at.length - 1].t > t)) { this.world = w; this.at = []; }
    const last = this.at[this.at.length - 1];
    if (!last || t - last.t >= 1) this.at.push({ t, got: [st.berries, st.stones, st.mega] });
    while (this.at.length > 2 && t - this.at[1].t > 45) this.at.shift();
    const a = this.at[0], span = Math.max(20, t - a.t);
    return { got: [st.berries, st.stones, st.mega].map((v, k) => ((v - a.got[k]) / span) * 60), upkeep: G.upkeep(team) };
  }
}

const jobRect = (G: Game, s: Squad) => { const j = s.g!.job; if (j?.k !== 'gather') return null; if (j.res === 'mega') { const b = G.struct(j.node); return b ? { x: b.x + b.w / 2, y: b.y + b.h / 2 } : null; } const n = G.w.map.n; return { x: (j.node % n) + 0.5, y: Math.floor(j.node / n) + 0.5 }; };
/** How far these squads carry each load, on average (straight tiles from where they work to the nearest drop-off). */
export function averageCarry(G: Game, squads: Squad[], team: number): number {
  const drops = dropOffs(G, team);
  let sum = 0, n = 0;
  for (const s of squads) { const p = jobRect(G, s); if (!p) continue; let d = Infinity; for (const b of drops) d = Math.min(d, rectDist(p.x, p.y, b)); if (d < Infinity) { sum += d; n++; } }
  return n ? sum / n : 0;
}
export const dropOffs = (G: Game, team: number) => G.structs.filter((b) => b.team === team && !b.construction && (b.kind === 'command' || b.kind === 'storehouse'));

/** The worker squad to send to a building spot: free ones first, then the nearest; builders by kind a little ahead, worn
 *  out ones and those already building last (StarCraft's nearest-worker rule, with this game's stamina). */
export function pickBuilder(w: World, team: number, x: number, y: number, among?: Squad[]): Squad | null {
  let best: Squad | null = null, bv = Infinity;
  for (const s of among ?? w.squads) {
    const g = s.g;
    if (s.team !== team || !g || !isWorkerSquad(s) || g.inside || g.evo || !s.members.length) continue;
    let v = Math.hypot(s.x - x, s.y - y);
    if (g.job?.k === 'place' || g.job?.k === 'build') v += 400;
    else if (g.job?.k === 'rest') v += 60;
    else if (g.job?.k === 'gather') v += 6 + (g.load ? 5 : 0) + (g.job.res === 'mega' ? 8 : 0);
    v += g.stam < 25 ? 30 : g.stam < 50 ? 6 : 0;
    if (g.kit === 'bidoof' || g.kit === 'aipom') v -= 5; // (the wiki's builders)
    if (v < bv) { bv = v; best = s; }
  }
  return best;
}

export interface SpotInfo { trees: number; /** Tiles to the nearest tree. */ tree: number; berries: number; stones: number; /** Tiles a load is carried less with a drop-off here. */ saves: number; /** Working squads whose place is near, and how far on average. */ workers: number; workerDist: number; covers: number; builder: Squad | null; builderDist: number }
/** What a building would get from standing here. */
export function spotInfo(w: World, team: number, key: BuildKey, x: number, y: number, seen: (i: number, j: number) => boolean, among?: Squad[]): SpotInfo {
  const G = w.game!, m = w.map, n = m.n, [bw, bh] = G.foot(key), cx = x + bw / 2, cy = y + bh / 2, rect = { x, y, w: bw, h: bh }, drops = dropOffs(G, team);
  let trees = 0, tree = Infinity, berries = 0, stones = 0, save = 0;
  for (let j = Math.max(0, Math.floor(cy) - 16); j <= Math.min(n - 1, cy + 16); j++) for (let i = Math.max(0, Math.floor(cx) - 16); i <= Math.min(n - 1, cx + 16); i++) {
    const p = m.prop[j * n + i];
    if ((p !== Prop.Tree && p !== Prop.Bush && p !== Prop.Rock) || !m.inPlay(i, j) || !seen(i, j)) continue;
    const d = rectDist(i + 0.5, j + 0.5, rect);
    if (p === Prop.Tree) { if (d < 9) trees++; if (d < tree) tree = d; continue; }
    if (d > 8) continue;
    if (p === Prop.Bush) berries++; else stones++;
    let old = Infinity;
    for (const b of drops) old = Math.min(old, rectDist(i + 0.5, j + 0.5, b));
    save += Math.max(0, old - d);
  }
  const f = workforce(w, team), at = [...f.on.berry, ...f.on.stone, ...f.on.mega].map((s) => jobRect(G, s)).filter((p): p is { x: number; y: number } => !!p).map((p) => rectDist(p.x, p.y, rect)), close = at.filter((d) => d < 14);
  const range = ECON.tower.range + (G.has(team, 'longRangeTowers') ? ECON.tower.longRange : 0), builder = pickBuilder(w, team, cx, cy, among);
  return { trees, tree, berries, stones, saves: berries + stones ? save / (berries + stones) : 0, workers: close.length, workerDist: close.length ? close.reduce((a, b) => a + b, 0) / close.length : 0,
    covers: G.structs.filter((b) => b.team === team && rectDist(cx, cy, b) <= range).length, builder, builderDist: builder ? Math.hypot(builder.x - cx, builder.y - cy) : 0 };
}

/** What a construction site waits for: wood, somebody to build it, or nothing. */
export function siteWaits(w: World, b: Struct): 'wood' | 'builder' | null {
  const crew = w.squads.some((s) => s.team === b.team && s.g?.job?.k === 'build' && s.g.job.b === b.id);
  if (!crew) return 'builder';
  return b.wood < b.woodNeed ? 'wood' : null;
}

export type InTheWay = 'bush' | 'rock' | 'tree' | 'building' | 'water' | 'slope' | 'point' | 'unseen' | 'edge';
/** What keeps a building off one tile of its spot (`level`: the height it would stand on), or null. */
export function inTheWay(w: World, i: number, j: number, level: number, seen: (i: number, j: number) => boolean): InTheWay | null {
  const m = w.map;
  if (!m.inside(i, j) || !m.inPlay(i, j)) return 'edge';
  const k = m.idx(i, j), p = m.prop[k];
  // (land the player hasn't seen keeps its secrets)
  if (!seen(i, j)) return m.canBuild(i, j, 1, 1) && m.level[k] === level ? null : 'unseen';
  if (m.building[k] >= 0) return 'building';
  if (w.game?.points.some((q) => q.x + 2.5 > i && q.x - 1.5 < i + 1 && q.y + 2.5 > j && q.y - 1.5 < j + 1)) return 'point';
  if (m.isWater(i, j) || m.ground[k] === Ground.Bridge) return 'water';
  if (p === Prop.Bush) return 'bush';
  if (p === Prop.Rock) return 'rock';
  if (p !== Prop.None) return 'tree';
  return m.level[k] !== level || !m.canBuild(i, j, 1, 1) ? 'slope' : null;
}
/** The first thing in the way of the whole building. */
export function whatBlocks(w: World, key: BuildKey, x: number, y: number, seen: (i: number, j: number) => boolean): InTheWay | null {
  const [bw, bh] = w.game!.foot(key), m = w.map, level = m.inside(x, y) ? m.level[m.idx(x, y)] : 0;
  for (let j = y; j < y + bh; j++) for (let i = x; i < x + bw; i++) { const q = inTheWay(w, i, j, level, seen); if (q) return q; }
  return null;
}
