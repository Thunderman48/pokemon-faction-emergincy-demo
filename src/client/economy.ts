// Help for the player's orders, for the screen only (never sent to the simulation): which worker should build, and what
// keeps a building off a spot.
import { DATA } from '../data';
import { Ground, Prop } from '../sim/map';
import type { Squad, World } from '../sim/world';

export const isWorkerSquad = (s: Squad) => DATA.species[s.species]?.class === 'worker';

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
