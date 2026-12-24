// Every player action is a command, applied by the simulation on a given tick. Players, the AI and the
// network all go through here, so a match can be replayed (and checked) from its command list alone.
// Coordinates are rounded to 1/256 tile when a command is made, so they survive any serialization exactly.
import { DATA } from '../data';
import type { BuildKey } from '../data/economy';
import { SKILLS } from '../data/skills';
import type { DevKey, Queued, World } from './world';

export type Cmd =
  // (queue: given with Shift, the order waits until the ones before it are done; owner, 2026-12-23)
  | { t: 'move'; squads: number[]; x: number; y: number; queue?: true }
  | { t: 'moveOnly'; squads: number[]; x: number; y: number; queue?: true }
  | { t: 'attack'; squads: number[]; target: number; queue?: true }
  | { t: 'attackMove'; squads: number[]; x: number; y: number; queue?: true }
  | { t: 'patrol'; squads: number[]; x: number; y: number; queue?: true }
  | { t: 'hold'; squads: number[]; queue?: true }
  | { t: 'attackList'; squads: number[]; targets: number[]; queue?: true }
  | { t: 'stop'; squads: number[] }
  | { t: 'reinforce'; squads: number[] }
  | { t: 'reinforceToggle'; squads: number[] }
  | { t: 'spawnMany'; count: number }
  // sandbox tools (any player may use them, on either side)
  | { t: 'sbSpawn'; species: string; team: number; x: number; y: number }
  | { t: 'sbHeal'; squad: number; fraction: number }
  | { t: 'sbDamage'; squad: number; fraction: number }
  | { t: 'sbBlast'; x: number; y: number }
  | { t: 'sbSetRes'; team: number; res: [number, number, number] }
  | { t: 'sbSetTier'; team: number; tier: number }
  /** Dev Mode trials (owner, 2026-12-11): squad sizes, revive wait, chase limit, and the army movement trials. */
  | { t: 'sbSetDev'; key: DevKey; value: number | string }
  /** Movement lab (Dev Mode, owner 2026-12-13): a squad that lasts in a test fight (a very large HP pool). */
  | { t: 'sbTough'; squad: number }
  | { t: 'sbReset' }
  // matches (src/sim/game.ts)
  /** Smart orders on a thing: gather at a bush or rock (tile), work with a building (build, repair, mine, rest, heal, attack). */
  | { t: 'work'; squads: number[]; bush?: number; rock?: number; b?: number }
  | { t: 'attackB'; squads: number[]; b: number; queue?: true }
  | { t: 'returnCargo'; squads: number[] }
  | { t: 'place'; squads: number[]; key: BuildKey; x: number; y: number }
  | { t: 'cancelBuild'; b: number }
  | { t: 'train'; b: number; species: string }
  | { t: 'cancelItem'; b: number; k: number }
  | { t: 'tierUp'; b: number }
  | { t: 'research'; b: number; id: string }
  | { t: 'altar'; b: number; id: string }
  | { t: 'rally'; b: number; x: number; y: number; node?: number }
  | { t: 'toggleB'; b: number }
  | { t: 'release'; b: number }
  | { t: 'shelter' }
  | { t: 'evolve'; squads: number[]; to: string }
  | { t: 'mega'; squads: number[] }
  | { t: 'cast'; squads: number[]; slot: number; x: number; y: number; target?: number }
  | { t: 'auto'; squads: number[]; slot: number; on: boolean }
  | { t: 'plate'; squads: number[]; plate: string }
  | { t: 'surrender' }
  | { t: 'sbBuild'; key: BuildKey; team: number; x: number; y: number };

export interface Command {
  /** The tick the command is applied on (before that tick's movement). */
  tick: number;
  /** Which player gave it (= their team for now). */
  player: number;
  /** Per-player counter, so commands on the same tick have a fixed order. */
  seq: number;
  c: Cmd;
}

/** Rounds a world coordinate to 1/256 tile. */
export const quant = (v: number) => Math.round(v * 256) / 256;

/** Fixed order for commands on the same tick: by player, then by the player's own order. */
export const byOrder = (a: Command, b: Command) => a.player - b.player || a.seq - b.seq;

/** The queue entry a unit order makes (null for commands that don't queue). */
function queuedOf(c: Cmd): Queued | null {
  switch (c.t) {
    case 'move': case 'moveOnly': case 'attackMove': return { t: c.t, x: c.x, y: c.y };
    case 'patrol': return { t: 'patrol', pts: [{ x: c.x, y: c.y }] };
    case 'attack': return { t: 'attack', target: c.target };
    case 'attackList': return { t: 'attackList', targets: [...c.targets] };
    case 'hold': return { t: 'hold' };
    case 'attackB': return { t: 'attackB', b: c.b };
    default: return null;
  }
}

/** Applies one command. Unit commands only touch the giving player's own, living squads. */
export function applyCommand(world: World, cmd: Command) {
  const c = cmd.c;
  const own = (ids: number[]) => ids.map((id) => world.squadById.get(id)).filter((s) => s && s.team === cmd.player) as NonNullable<ReturnType<World['squadById']['get']>>[];
  const sq = (id: number) => world.squadById.get(id);
  // Shift-queue: a queued order waits behind the squad's own; any other unit order drops what was queued
  const queued = queuedOf(c);
  if (queued && 'squads' in c) {
    if ('queue' in c && c.queue === true && !own(c.squads).some((s) => s.g?.job)) { world.queueOrder(own(c.squads), queued); return; }
    world.clearQueue(own(c.squads));
    world.game?.clearJob(own(c.squads));
  }
  if (c.t === 'stop') { world.clearQueue(own(c.squads)); world.game?.clearJob(own(c.squads)); }
  if (world.game && matchCommand(world, cmd, own)) return;
  switch (c.t) {
    case 'move': world.orderMove(own(c.squads), c.x, c.y); break;
    case 'moveOnly': world.orderMoveOnly(own(c.squads), c.x, c.y); break;
    case 'attack': world.orderAttack(own(c.squads), c.target); break;
    case 'attackMove': world.orderAttackMove(own(c.squads), c.x, c.y); break;
    case 'patrol': world.orderPatrol(own(c.squads), c.x, c.y); break;
    case 'hold': world.orderHold(own(c.squads)); break;
    case 'attackList': world.orderAttackList(own(c.squads), c.targets); break;
    case 'stop': world.stop(own(c.squads)); break;
    case 'reinforce': world.reinforce(own(c.squads)); break;
    case 'reinforceToggle': world.reinforceToggle(own(c.squads)); break;
    case 'spawnMany': world.spawnMany(c.count); break;
    case 'sbSpawn': world.spawnAt(c.species, c.team, c.x, c.y); break;
    case 'sbHeal': { const s = sq(c.squad); if (s && DATA.sandbox.healFractions.includes(c.fraction)) world.heal(s, s.maxHp * c.fraction); break; }
    case 'sbDamage': {
      const s = sq(c.squad);
      if (s && DATA.sandbox.damageFractions.includes(c.fraction)) world.damage(s, s.maxHp * c.fraction, s.members[0]?.id ?? 0, s.x, s.y);
      break;
    }
    case 'sbBlast': world.blast(c.x, c.y, DATA.sandbox.blast.radiusTiles, DATA.sandbox.blast.hp); break;
    case 'sbSetRes': if (world.teams[c.team]) world.teams[c.team].res = [c.res[0], c.res[1], c.res[2]]; break;
    case 'sbSetTier': if (world.teams[c.team] && c.tier >= 1 && c.tier <= 6) world.teams[c.team].tier = c.tier; break;
    case 'sbSetDev': world.setDev(c.key, c.value); break;
    case 'sbTough': { const s = sq(c.squad); if (s) { s.maxHp = s.hp = DATA.sandbox.labToughHp; } break; }
    case 'sbReset': world.reset(); break;
  }
}

/** The commands only a match has. A player only ever moves their own squads and buildings. True when handled. */
function matchCommand(world: World, cmd: Command, own: (ids: number[]) => NonNullable<ReturnType<World['squadById']['get']>>[]): boolean {
  const g = world.game!, c = cmd.c, team = cmd.player;
  const mine = (id: number) => { const b = g.struct(id); return b && b.team === team ? b : undefined; };
  switch (c.t) {
    case 'work': g.smartWork(own(c.squads), c); return true;
    case 'attackB': g.orderAttackB(own(c.squads), c.b); return true;
    case 'returnCargo': g.returnCargo(own(c.squads)); return true;
    case 'place': for (const s of own(c.squads)) if (DATA.species[s.species].class === 'worker') g.setJob(s, { k: 'place', key: c.key, x: c.x, y: c.y }); return true;
    case 'cancelBuild': { const b = mine(c.b); if (b?.construction) { g.give(team, g.costOf(b.key), 0.75); g.removeStruct(b, 'cancelled'); } return true; }
    case 'train': { const b = mine(c.b); if (b) g.train(b, c.species); return true; }
    case 'cancelItem': { const b = mine(c.b); if (b) g.cancelItem(b, c.k); return true; }
    case 'tierUp': { const b = mine(c.b); if (b) g.tierUp(b); return true; }
    case 'research': { const b = mine(c.b); if (b) g.research(b, c.id); return true; }
    case 'altar': { const b = mine(c.b); if (b) g.altar(b, c.id); return true; }
    case 'rally': { const b = mine(c.b); if (b) b.rally = c.node !== undefined ? { x: c.x, y: c.y, node: c.node } : { x: c.x, y: c.y }; return true; }
    case 'toggleB': { const b = mine(c.b); if (b) b.on = !b.on; return true; }
    case 'release': { const b = mine(c.b); if (b) for (const s of [...world.squads]) if (s.g?.inside === b.id || (s.g?.job && 'b' in s.g.job && s.g.job.b === b.id && s.g.ph === 'resting')) g.clearJob([s]); return true; }
    case 'shelter': g.toggleShelter(team); return true;
    case 'evolve': for (const s of own(c.squads)) g.evolve(s, c.to); return true;
    case 'mega': for (const s of own(c.squads)) { if (g.megaInfo(s).lock) continue; g.mega(s); break; } return true;
    case 'cast': {
      const aim = c.target ? world.squadById.get(c.target) : undefined;
      for (const s of own(c.squads)) {
        const sk = SKILLS[s.g?.skills[c.slot] ?? ''];
        if (!sk || s.g!.inside || g.fx.locked(s, c.slot) || s.g!.cd[c.slot] > world.tick) continue;
        if (sk.t === 'self') { g.fx.cast(s, c.slot, null, s.x, s.y); continue; }
        const onB = !aim && s.g!.skills[c.slot] === 'covet'; // (Covet works on a building too: aimed at its wall)
        if ((sk.t === 'enemy' && !onB && (!aim || aim.team === s.team)) || ((sk.t === 'ally' || sk.t === 'worker') && (!aim || aim.team !== s.team))) continue;
        const prev = s.order?.type === 'cast' ? s.order.prev : s.order;
        s.order = { type: 'cast', slot: c.slot, x: c.x, y: c.y, target: sk.t === 'point' || onB ? 0 : aim!.id, prev };
        s.g!.b = 0; s.path = [];
        // an instant answer: one squad is enough for a single-target skill that isn't damage (StarCraft II's smart cast)
        if (sk.when !== 'fight' && sk.t !== 'enemy') break;
      }
      return true;
    }
    case 'auto': for (const s of own(c.squads)) if (s.g && c.slot >= 0 && c.slot < s.g.auto.length) s.g.auto[c.slot] = c.on; return true;
    case 'plate': for (const s of own(c.squads)) g.fx.changePlate(s, c.plate); return true;
    case 'surrender': g.lose(team); return true;
    case 'sbBuild': if (g.canPlaceFree(c.key, c.x, c.y)) g.addStruct(c.key, c.x, c.y, c.team, true); return true;
    default: return false;
  }
}
