// The match on top of the movement simulation: economy, workers, buildings, production, research, evolution, capture
// points, upkeep and winning (skills, statuses, passives and items are in src/sim/skills.ts). Only scenes with
// `rules` have one. Deterministic like the rest of src/sim: fixed ticks, the match's one Rng, id order everywhere.
// Design: wiki/Economy.md, Buildings-and-Tiers.md, Research-and-Upgrades.md, Heroes.md, Mega-Evolution.md; numbers in
// src/data/economy.ts, stats.ts, researchFx.ts; what I decided alone: plans/Emergency-Demo.md.
import { canAttack, DATA } from '../data';
import { BUILDINGS, ECON, HEROES, TIER_UP, type BuildKey, type Cost3 } from '../data/economy';
import { ITEM_FX, MEGA_OF } from '../data/itemsFx';
import { KITS, PASSIVE_FX } from '../data/kits';
import { RESEARCH, SKILL_RESEARCH } from '../data/researchFx';
import { STAGE_POWER, STATS, WORKER_UPKEEP } from '../data/stats';
import { dist2, len } from './fmath';
import { Prop, type Building, type BuildingKind } from './map';
import { lineWalkable, nearestReachable, reachableCached } from './path';
import { spriteRadius } from './collide';
import { SkillFx, type Act, type Status, type Zone } from './skills';
import type { HitSource, Member, Projectile, Squad, World } from './world';

const TICK = DATA.engine.tickRate, DT = 1 / TICK;
const sec = (s: number) => Math.max(1, Math.round(s * TICK));

export interface PartyPick { kind: 'worker' | 'free' | 'sub' | 'legend'; species: string | null; item: string | null }
/** A player's party (wiki/Party-and-Items.md): 10 slots, one held item each, and per kit the option picked for the
 *  passive and each skill slot: [passive, skill 1, skill 2, skill 3, ultimate]. */
export interface Party { slots: PartyPick[]; picks: Record<string, number[]> }
export interface MatchRules { parties: Party[] }

export type ResKind = 'berry' | 'stone' | 'mega';
export type Job =
  /** node: a bush's or rock's tile, or a Mega Stone Mine's building id. */
  | { k: 'gather'; res: ResKind; node: number }
  | { k: 'place'; key: BuildKey; x: number; y: number }
  | { k: 'build'; b: number }
  | { k: 'repair'; b: number }
  | { k: 'rest'; b: number }
  | { k: 'heal'; b: number };

export interface SquadGame {
  slot: number;
  item: string | null;
  kit: string;
  passive: string;
  skills: string[];
  /** Tick each skill is ready again; auto-cast per skill. */
  cd: number[];
  auto: boolean[];
  ranged: boolean;
  st: Status[];
  act: Act | null;
  /** Ticks of the last hit given or taken, and when this fight began. */
  hurtAt: number;
  hitAt: number;
  fightAt: number;
  /** Building it is attacking on its own or by order (0: none). */
  b: number;
  // workers
  job: Job | null;
  /** The gathering it goes back to after building, resting or sheltering. */
  back: Job | null;
  ph: string;
  t: number;
  load: { res: ResKind; n: number } | null;
  stam: number;
  trips: number;
  wood: boolean;
  tree: number;
  ghost: boolean;
  lx: number;
  ly: number;
  /** The building it is inside of (0: outside). */
  inside: number;
  evo: { to: string; left: number; total: number; mega: boolean } | null;
  kills: number;
  rank: number;
  /** The tick a summoned squad leaves (0: stays). */
  until: number;
  /** What it cost in Berries (reinforcing costs a share of it). */
  value: number;
  /** Counters of passives, items and skills, by name. */
  n: Record<string, number>;
}

export type QueueItem = { t: 'unit' | 'tier' | 'research' | 'shard' | 'plate' | 'hero'; id: string; left: number; total: number; cost: Cost3 };

export interface Struct extends Building {
  key: BuildKey;
  hp: number;
  maxHp: number;
  armor: number;
  /** 0–1 while under construction. */
  progress: number;
  woodNeed: number;
  wood: number;
  queue: QueueItem[];
  rally: { x: number; y: number; node?: number } | null;
  cd: number;
  target: number;
  /** Capture point it stands on (mines), or -1. */
  point: number;
  on: boolean;
  acc: number;
  hurtAt: number;
}

export interface CapturePoint { x: number; y: number; team: number; prog: number; by: number }

export interface TeamGame {
  tech: string[];
  /** Skills unlocked per line (1–3), by first form. */
  lv: Record<string, number>;
  shards: string[];
  plates: string[];
  megaReady: number;
  subReady: number;
  legendReady: number;
  shelter: boolean;
  shelterAt: number;
  lost: boolean;
  /** For the results screen. */
  stats: { berries: number; stones: number; mega: number; trained: number; lost: number; kills: number; built: number; razed: number };
  acc: number;
}

export const RES_INDEX: Record<ResKind, 0 | 1 | 2> = { berry: 0, stone: 1, mega: 2 };
export const keyOf = (b: { kind: BuildingKind; variant: number }): BuildKey => (b.kind === 'altar' ? (b.variant ? 'altar1' : 'altar0') : b.kind);
/** Distance from a point to a footprint's edge (0 inside). */
export const rectDist = (x: number, y: number, r: { x: number; y: number; w: number; h: number }) =>
  len(Math.max(r.x - x, 0, x - r.x - r.w), Math.max(r.y - y, 0, y - r.y - r.h));
export const firstForm = (species: string) => {
  const s = DATA.species[species] as { line: string[]; megaOf?: string } | undefined;
  if (s?.megaOf) return DATA.species[s.megaOf].line[0];
  return s?.line[0] ?? species;
};
/** The Command Center tier a form needs to be evolved into (wiki/Buildings-and-Tiers.md). */
export const evolveTier = (to: string) => { const s = DATA.species[to]; return s.stage === 'middle' ? 2 : s.line.length > 2 ? 3 : 2; };
/** Which kit a form uses: its line's, an Eeveelution's own. */
export const kitOf = (species: string) => {
  const f = firstForm(species);
  return KITS[species] ? species : KITS[f] ? f : '';
};
/** Skills a stage may use (wiki: stage caps). Heroes use all four. */
export function stageCap(species: string): number {
  const s = DATA.species[species];
  if (!s) return 0;
  if (s.hero) return 4;
  if (s.stage === 'single') return 3;
  if (s.line.length > 2) return s.line.indexOf(species) + 1;
  return s.stage === 'first' ? 2 : 3;
}
const isWorker = (species: string) => DATA.species[species]?.class === 'worker';

export class Game {
  readonly fx: SkillFx;
  structs: Struct[] = [];
  points: CapturePoint[] = [];
  tg: TeamGame[] = [];
  bushes = new Map<number, number>();
  rocks = new Map<number, number>();
  zones: Zone[] = [];
  /** The winning team once the match is decided (-1: still playing), and when. */
  winner = -1;
  endTick = 0;
  private byId = new Map<number, Struct>();
  private prop0: Uint8Array;
  private sub0: Uint8Array;
  /** Bumped when the map's bushes, rocks or trees change, for the view: tiles changed since the view last looked. */
  changed: number[] = [];

  constructor(readonly w: World, readonly rules: MatchRules) {
    this.fx = new SkillFx(this);
    this.prop0 = w.map.prop.slice();
    this.sub0 = w.map.sub.slice();
    w.map.nextBuilding = Math.max(1, w.map.nextBuilding); // (0 means "none" in a squad's fields)
    this.fresh();
  }

  private fresh() {
    this.tg = [0, 1].map(() => ({
      tech: [], lv: {}, shards: [], plates: [], megaReady: 0, subReady: 0, legendReady: 0, shelter: false, shelterAt: 0, lost: false,
      stats: { berries: 0, stones: 0, mega: 0, trained: 0, lost: 0, kills: 0, built: 0, razed: 0 }, acc: 0,
    }));
    this.points = (this.w.scene.points ?? []).map((p) => ({ x: p.x, y: p.y, team: -1, prog: 0, by: -1 }));
    this.bushes.clear(); this.rocks.clear();
    const map = this.w.map;
    for (let k = 0; k < map.prop.length; k++) {
      if (!map.inPlay(k % map.n, Math.floor(k / map.n))) continue;
      if (map.prop[k] === Prop.Bush) this.bushes.set(k, ECON.bush.max);
      else if (map.prop[k] === Prop.Rock) this.rocks.set(k, ECON.rock[Math.min(2, map.sub[k])]);
    }
    this.zones = []; this.winner = -1; this.endTick = 0;
  }

  /** Sandbox Reset: the map as it was. */
  reset() {
    const map = this.w.map;
    for (const b of [...this.structs]) map.removeBuilding(b.id);
    this.structs = []; this.byId.clear();
    for (let k = 0; k < map.prop.length; k++) if (map.prop[k] !== this.prop0[k]) { map.prop[k] = this.prop0[k]; map.sub[k] = this.sub0[k]; this.changed.push(k); }
    this.fresh();
    this.w.mapChanged(0, 0, map.n, map.n, true);
  }

  /** The start of the match: each side's Command Center, workers and starting resources (almost none, like StarCraft). */
  begin() {
    const bases = this.w.scene.bases ?? [];
    bases.forEach((at, team) => {
      const f = DATA.buildings.footprint.command;
      const b = this.addStruct('command', at.x - 2, at.y - 2, team, true);
      const res = this.w.teams[team].res;
      for (let k = 0; k < 3; k++) res[k] = ECON.start.res[k];
      const worker = this.rules.parties[team].slots.find((s) => s.species && isWorker(s.species))?.species ?? 'bidoof';
      const bushes = [...this.bushes.keys()].sort((p, q) => this.tileD2(p, at.x, at.y) - this.tileD2(q, at.x, at.y) || p - q);
      for (let k = 0; k < ECON.start.workers; k++) {
        const t = bushes[k * 2] ?? bushes[0];
        const bx = t === undefined ? at.x : (t % this.w.map.n) + 0.5, by = t === undefined ? at.y + 9 : Math.floor(t / this.w.map.n) + 0.5;
        const l = len(bx - at.x, by - at.y) || 1, px = at.x + 0.5 + ((bx - at.x) / l) * (f[0] / 2 + 1.6), py = at.y + 0.5 + ((by - at.y) / l) * (f[1] / 2 + 1.6);
        const [i, j] = this.w.nearestWalkable(Math.floor(px), Math.floor(py));
        const sq = this.w.addSquad(worker, team, i + 0.5, j + 0.5);
        if (t !== undefined) this.setJob(sq, { k: 'gather', res: 'berry', node: t });
      }
      void b;
    });
  }

  // ---------------------------------------------------------------- squads

  sizeOf(species: string): number {
    const s = DATA.species[species] as { megaOf?: string; hero?: string; summon?: boolean };
    if (!s || s.megaOf || s.hero || s.summon) return 1;
    const t = DATA.combat.squadSize;
    return t[DATA.species[species].stage];
  }
  private power(species: string) {
    const s = DATA.species[species] as { megaOf?: string; hero?: string; summon?: boolean; stage: 'first' | 'middle' | 'final' | 'single' };
    return s.megaOf ? STAGE_POWER.mega : s.hero === 'sub' ? STAGE_POWER.sub : s.hero ? STAGE_POWER.legend : s.summon ? STAGE_POWER.summon : STAGE_POWER[s.stage];
  }
  memberHp(species: string, team: number): number {
    const st = STATS[species];
    if (!st) return DATA.combat.memberHp;
    let hp = st.base[0] * 3 * this.power(species).hp * (st.hpMul ?? 1);
    hp *= 1 + this.fx.hpBonus(species, team);
    return Math.round(hp);
  }

  /** The match numbers of a squad for its species (when it is made, evolves, or a research changes them). */
  setup(sq: Squad) {
    const old0 = sq.g;
    const st = STATS[sq.species], sp = DATA.species[sq.species];
    const p = this.power(sq.species);
    sq.mhp = this.memberHp(sq.species, sq.team);
    if (st) {
      const [, a, d, sa, sd, spe] = st.base;
      sq.atk = Math.max(a, sa) * p.atk * (st.atkMul ?? 1);
      sq.def = (d + sd) / 2;
      sq.speed = st.move ?? Math.max(2.55, 2.5 + spe / 100);
    }
    if (old0?.n.rain) old0.n.rain = 0; // (its range is worked out again below)
    const party = this.rules.parties[sq.team], first = firstForm(sq.species);
    const slot = party ? party.slots.findIndex((s) => s.species === first) : -1;
    const kit = kitOf(sq.species), def = KITS[kit], pick = party?.picks[kit] ?? [];
    const mega = (sp as { megaOf?: string }).megaOf;
    const old = sq.g;
    const skills = def ? def.skills.slice(0, sp.hero ? 4 : 3).map((o, k) => o[pick[k + 1] ?? 0] ?? o[0] ?? '') : [];
    const g: SquadGame = old ?? {
      slot, item: slot >= 0 ? party.slots[slot].item : null, kit, passive: '', skills: [], cd: [0, 0, 0, 0], auto: [], ranged: false, st: [], act: null,
      hurtAt: -9999, hitAt: -9999, fightAt: -9999, b: 0, job: null, back: null, ph: '', t: 0, load: null, stam: ECON.stamina.max, trips: 0, wood: false, tree: -1,
      ghost: false, lx: sq.x, ly: sq.y, inside: 0, evo: null, kills: 0, rank: 0, until: 0, value: this.worth(sq.species), n: {},
    };
    const newKit = !old || old.kit !== kit;
    g.kit = kit;
    g.passive = def ? (mega && def.mega ? def.mega : def.passives[pick[0] ?? 0] ?? def.passives[0]) : '';
    g.skills = skills;
    if (newKit) { g.cd = [0, 0, 0, 0]; g.auto = skills.map((id) => this.fx.autoDefault(id)); }
    g.ranged = sp?.attack === 'ranged' || g.passive === 'pixilate';
    sq.g = g;
    sq.range = g.ranged ? (st?.range ?? DATA.combat.rangeRangedTiles) * (sp?.class === 'ranged' ? 1 + this.tech(sq.team, 'longShot') : 1) : DATA.combat.rangeMeleeTiles;
  }

  /** What a squad has cost in Berries (its first form's price and every evolution). */
  worth(species: string): number {
    const sp = DATA.species[species] as { line: string[]; megaOf?: string; hero?: string };
    if (!sp || !STATS[species]) return 0;
    if (sp.hero) return sp.hero === 'sub' ? HEROES.regigigas.cost[0] : HEROES.arceus.cost[0];
    if (sp.megaOf) return this.worth(sp.megaOf) + (STATS[species].evo?.[0] ?? 0);
    let v = 0;
    for (const f of sp.line) { v += STATS[f].cost ?? STATS[f].evo?.[0] ?? 0; if (f === species) break; }
    return v;
  }

  /** The whole side's numbers again (a research that changes HP). Damage taken stays as a percentage. */
  private refreshTeam(team: number) {
    for (const sq of this.w.squads) {
      if (sq.team !== team) continue;
      const frac = sq.hp / sq.maxHp, count = sq.slots.length;
      this.setup(sq);
      sq.maxHp = sq.mhp * count; sq.hp = sq.maxHp * frac;
    }
    for (const b of this.structs) if (b.team === team) {
      const max = this.structHp(b.key, team), frac = b.hp / b.maxHp;
      b.maxHp = Math.round(max * (b.acc && b.key !== 'converter' ? 1 + b.acc : 1)); b.hp = b.maxHp * frac;
    }
  }

  gone(sq: Squad) {
    const g = sq.g;
    if (!g) return;
    if (g.until === 0) this.tg[sq.team].stats.lost++;
    const sp = DATA.species[sq.species] as { megaOf?: string; hero?: string };
    const t = this.w.tick, tg = this.tg[sq.team];
    if (sp.megaOf) tg.megaReady = t + sec(ECON.mega.cooldown);
    if (sp.hero === 'sub') tg.subReady = t + sec(ECON.hero.subCooldown);
    if (sp.hero === 'legend') tg.legendReady = t + sec(ECON.hero.legendCooldown);
    this.w.events.push({ t: 'note', team: sq.team, key: sp.hero || sp.megaOf ? 'heroFell' : 'squadFell', arg: sq.species, x: sq.x, y: sq.y });
  }

  // ---------------------------------------------------------------- helpers

  tileD2(k: number, x: number, y: number) { const n = this.w.map.n; return dist2((k % n) + 0.5, Math.floor(k / n) + 0.5, x, y); }
  struct(id: number): Struct | undefined { return this.byId.get(id); }
  has(team: number, id: string) { return team >= 0 && team < 2 && this.tg[team].tech.includes(id); }
  /** A research's number, or 0 when the side doesn't have it. */
  /** How far a building sees (a site under construction only sees its own surroundings, as in Warcraft III). */
  visionOf(b: Struct): number { return b.construction ? Math.max(b.w, b.h) / 2 + 1.5 : BUILDINGS[b.key].vision + (b.kind === 'watchtower' && this.has(b.team, 'lookoutTraining') ? ECON.tower.lookoutVision : 0); }

  tech(team: number, id: string): number { return this.has(team, id) ? RESEARCH[id].v : 0; }
  note(team: number, key: string, arg?: string, x?: number, y?: number) { this.w.events.push({ t: 'note', team, key, arg, x, y }); }

  can(team: number, c: Cost3): boolean { const r = this.w.teams[team].res; return r[0] >= c[0] && r[1] >= c[1] && r[2] >= c[2]; }
  /** Pays a cost, or says what is missing. */
  pay(team: number, c: Cost3): boolean {
    const r = this.w.teams[team].res;
    for (let k = 0; k < 3; k++) if (r[k] < c[k]) { this.note(team, ['needBerries', 'needStones', 'needMega'][k]); return false; }
    for (let k = 0; k < 3; k++) r[k] -= c[k];
    return true;
  }
  give(team: number, c: Cost3, share = 1) { const r = this.w.teams[team].res; for (let k = 0; k < 3; k++) r[k] += Math.floor(c[k] * share); }

  /** Sends a squad's members to stand round a footprint, `gap` tiles from its edge, on the side nearest to them; each
   *  has its own point, none that another squad already stands on. False when it can't be reached. */
  around(sq: Squad, r: { x: number; y: number; w: number; h: number }, gap: number): boolean {
    const w = this.w, map = w.map, rad = spriteRadius(sq.species);
    if (!sq.members.length) return false;
    const [ci, cj] = map.tileAt(sq.x, sq.y);
    const from = map.walkable(ci, cj) ? [ci, cj] : map.tileAt(sq.members[0].x, sq.members[0].y);
    const mask = reachableCached(map, from[0], from[1]);
    const taken: Member[] = [];
    if (!sq.g?.ghost) for (const o of w.members) if (o.squad !== sq && o.goal && !o.squad.g?.ghost && o.squad.team === sq.team && rectDist(o.gx, o.gy, r) < gap + 3) taken.push(o);
    const pts: [number, number, number][] = [];
    for (let ring = 0; ring < 4 && pts.length < sq.members.length; ring++) {
      const d = gap + rad + ring * (2 * rad + 0.05), x0 = r.x - d, y0 = r.y - d, W = r.w + 2 * d, H = r.h + 2 * d;
      const per = 2 * (W + H), step = Math.max(0.3, rad * 1.1), count = Math.max(4, Math.floor(per / step));
      for (let k = 0; k < count; k++) {
        let s = (k / count) * per, x: number, y: number;
        if (s < W) { x = x0 + s; y = y0; } else if ((s -= W) < H) { x = x0 + W; y = y0 + s; } else if ((s -= H) < W) { x = x0 + W - s; y = y0 + H; } else { s -= W; x = x0; y = y0 + H - s; }
        const [i, j] = map.tileAt(x, y);
        if (!map.inside(i, j) || !map.walkable(i, j) || !mask[j * map.n + i]) continue;
        if (taken.some((o) => dist2(o.gx, o.gy, x, y) < (rad + spriteRadius(o.squad.species)) * (rad + spriteRadius(o.squad.species)) * 0.7)) continue;
        pts.push([x, y, dist2(x, y, sq.x, sq.y) + ring * 100]);
      }
    }
    if (!pts.length) return false;
    pts.sort((a, b) => a[2] - b[2] || a[0] - b[0] || a[1] - b[1]);
    const first = pts[0], picked: [number, number][] = [];
    const near = [...pts].sort((a, b) => dist2(a[0], a[1], first[0], first[1]) + (a[2] >= 100 ? 50 : 0) - dist2(b[0], b[1], first[0], first[1]) - (b[2] >= 100 ? 50 : 0) || a[0] - b[0] || a[1] - b[1]);
    const sep = rad * 1.7;
    for (const q of near) { if (picked.length >= sq.members.length) break; if (picked.every((o) => dist2(o[0], o[1], q[0], q[1]) >= sep * sep)) picked.push([q[0], q[1]]); }
    let straight = true;
    const left = [...picked];
    for (const m of sq.members) {
      let best = 0, bd = Infinity;
      left.forEach((q, k) => { const d = dist2(m.x, m.y, q[0], q[1]); if (d < bd) { bd = d; best = k; } });
      const q = left.length ? left.splice(best, 1)[0] : picked[0];
      m.gx = q[0]; m.gy = q[1]; m.goal = true; m.stopped = false; m.ox = 0; m.oy = 0;
      if (straight && !lineWalkable(map, m.x, m.y, q[0], q[1], Math.max(0.1, rad * 0.8))) straight = false;
    }
    sq.gx = first[0]; sq.gy = first[1]; sq.path = [{ x: first[0], y: first[1] }]; sq.flow = 0;
    if (!straight) w.lab2.order([sq], 10);
    return true;
  }

  /** Have enough of the squad reached the footprint? */
  at(sq: Squad, r: { x: number; y: number; w: number; h: number }, d: number): boolean {
    let n = 0;
    for (const m of sq.members) if (rectDist(m.x, m.y, r) <= d) n++;
    return n * 2 >= sq.members.length && n > 0;
  }
  private tileRect(k: number) { const n = this.w.map.n; return { x: k % n, y: Math.floor(k / n), w: 1, h: 1 }; }

  // ---------------------------------------------------------------- buildings

  private structHp(key: BuildKey, team: number) {
    let hp = BUILDINGS[key].hp * (1 + this.tech(team, 'thickWalls'));
    if (key === 'mine') hp *= 1 + this.tech(team, 'fortifiedPoints');
    return hp;
  }

  addStruct(key: BuildKey, x: number, y: number, team: number, done: boolean): Struct {
    const map = this.w.map, kind = (key.startsWith('altar') ? 'altar' : key) as BuildingKind;
    const [w, h] = DATA.buildings.footprint[kind] as [number, number], S = BUILDINGS[key];
    const maxHp = Math.round(this.structHp(key, team));
    const b = map.addBuilding({ kind, x, y, w, h, team, level: map.level[map.idx(x, y)], tier: 1, construction: !done, variant: key === 'altar1' ? 1 : 0 }) as Struct;
    Object.assign(b, {
      key, hp: done ? maxHp : Math.round(maxHp * 0.1), maxHp, armor: S.armor, progress: done ? 1 : 0, woodNeed: S.wood, wood: done ? S.wood : 0, queue: [], rally: null,
      cd: 0, target: 0, point: kind === 'mine' ? this.points.findIndex((p) => p.x >= x && p.x < x + w && p.y >= y && p.y < y + h) : -1, on: true, acc: 0, hurtAt: -9999,
    });
    this.structs.push(b);
    this.byId.set(b.id, b);
    this.w.mapChanged(x, y, x + w, y + h, true);
    // anyone standing there steps out
    for (const m of this.w.members) {
      if (m.x < x - 0.1 || m.y < y - 0.1 || m.x > x + w + 0.1 || m.y > y + h + 0.1) continue;
      this.stepOut(m, b);
    }
    for (const sq of this.w.squads) {
      const [i, j] = map.tileAt(sq.x, sq.y);
      if (!map.walkable(i, j) && sq.members.length) { sq.x = sq.members[0].x; sq.y = sq.members[0].y; }
    }
    this.w.events.push({ t: 'build', b: b.id, what: done ? 'done' : 'placed', kind: key, x, y, w, h, team });
    return b;
  }

  /** Moves a member to the nearest walkable tile beside a footprint. */
  private stepOut(m: Member, r: { x: number; y: number; w: number; h: number }) {
    const map = this.w.map;
    let best = Infinity, bx = m.x, by = m.y;
    for (let ring = 1; ring <= 4 && best === Infinity; ring++)
      for (let j = r.y - ring; j < r.y + r.h + ring; j++)
        for (let i = r.x - ring; i < r.x + r.w + ring; i++) {
          if (!map.inside(i, j) || !map.walkable(i, j)) continue;
          const d = dist2(i + 0.5, j + 0.5, m.x, m.y);
          if (d < best) { best = d; bx = i + 0.5; by = j + 0.5; }
        }
    m.x = m.gx = bx; m.y = m.gy = by; m.z = map.heightAt(bx, by); m.stopped = true;
    m.px = m.x; m.py = m.y; m.pz = m.z;
  }

  hitStruct(b: Struct, dmg: number, x: number, y: number, team: number, src: HitSource | null = null) {
    if (!this.byId.has(b.id) || dmg <= 0) return;
    let armor = b.armor;
    if (b.kind === 'mine') armor *= 1 + this.tech(b.team, 'fortifiedPoints');
    dmg = (dmg * 100) / (100 + armor) * (1 - this.tech(b.team, 'reinforcedWalls'));
    b.hp -= dmg; b.hurtAt = this.w.tick;
    this.w.events.push({ t: 'hitB', b: b.id, damage: dmg, x, y, z: b.level, team: b.team });
    if (src?.squad) { const s = this.w.squadById.get(src.squad); if (s?.g) s.g.hitAt = this.w.tick; }
    if (b.hp <= 0) { if (this.tg[team]) this.tg[team].stats.razed++; this.removeStruct(b, 'destroyed'); }
  }

  removeStruct(b: Struct, what: 'destroyed' | 'cancelled') {
    for (const sq of this.w.squads) {
      const g = sq.g!;
      if (g.inside === b.id) this.leave(sq, true);
      if (g.job && 'b' in g.job && g.job.b === b.id) this.endJob(sq);
      else if (g.job?.k === 'gather' && g.job.res === 'mega' && g.job.node === b.id) this.clearJob([sq]);
      if (g.b === b.id) g.b = 0;
    }
    if (what === 'destroyed') { for (const q of b.queue) this.give(b.team, q.cost); }
    this.structs.splice(this.structs.indexOf(b), 1);
    this.byId.delete(b.id);
    this.w.map.removeBuilding(b.id);
    this.w.mapChanged(b.x, b.y, b.x + b.w, b.y + b.h, true);
    if (b.point >= 0 && what === 'destroyed') { const p = this.points[b.point]; p.team = -1; p.prog = 0; p.by = -1; }
    this.w.events.push({ t: 'build', b: b.id, what, kind: b.key, x: b.x, y: b.y, w: b.w, h: b.h, team: b.team });
    this.checkWin();
  }

  checkWin() {
    if (this.winner >= 0 || !this.w.scene.bases) return;
    for (const team of [0, 1]) {
      if (this.tg[team].lost) continue;
      // every finished Command Center gone (wiki); one still going up doesn't save a side
      if (!this.structs.some((b) => b.team === team && b.kind === 'command' && !b.construction)) this.lose(team);
    }
  }
  lose(team: number) { this.tg[team].lost = true; if (this.winner < 0) { this.winner = 1 - team; this.endTick = this.w.tick; } }

  /** Why a building can't go here now: '' when it can. */
  placeProblem(team: number, key: BuildKey, x: number, y: number): string {
    const kind = (key.startsWith('altar') ? 'altar' : key) as BuildingKind, [w, h] = DATA.buildings.footprint[kind] as [number, number];
    if (this.w.teams[team].tier < BUILDINGS[key].tier) return 'needTier';
    if (kind === 'mine') {
      const p = this.points.find((q) => q.x === x + 1 && q.y === y + 1);
      if (!p) return 'needPoint';
      if (p.team !== team) return 'needCapture';
    } else for (const p of this.points) if (p.x + 2.5 > x && p.x - 1.5 < x + w && p.y + 2.5 > y && p.y - 1.5 < y + h) return 'blocked';
    return this.w.map.canBuild(x, y, w, h) ? '' : 'blocked';
  }

  costOf(key: BuildKey): Cost3 { return BUILDINGS[key].cost; }
  /** Sandbox: a finished building anywhere it fits (a mine still needs its point). */
  canPlaceFree(key: BuildKey, x: number, y: number): boolean {
    const [w, h] = this.foot(key);
    if (key === 'mine' && !this.points.some((q) => q.x === x + 1 && q.y === y + 1)) return false;
    return this.w.map.canBuild(x, y, w, h);
  }

  // ---------------------------------------------------------------- jobs

  setJob(sq: Squad, job: Job, phase = 'go') {
    const g = sq.g!;
    if (g.inside) this.leave(sq);
    if (g.job?.k === 'gather' && job.k !== 'gather') g.back = g.job;
    else if (job.k === 'gather') g.back = null;
    if (g.load && job.k === 'gather' && g.load.res !== job.res) g.load = null; // (Warcraft III: the old load is dropped)
    g.job = job; g.ph = phase; g.t = 0; g.b = 0; g.tree = -1;
    g.ghost = isWorker(sq.species);
    sq.order = null; sq.queue = []; this.w.clearFight(sq);
    if (g.load && job.k === 'gather' && phase === 'go') { g.ph = 'back'; }
    this.startPhase(sq);
  }

  /** A plain order: whatever job a squad had is over. */
  clearJob(squads: Squad[]) {
    for (const sq of squads) {
      const g = sq.g;
      if (!g) continue;
      if (g.inside) this.leave(sq);
      g.job = null; g.back = null; g.ph = ''; g.t = 0; g.b = 0; g.ghost = false; g.tree = -1;
      if (g.act && g.act.kind !== 'dash') g.act = null;
    }
  }

  /** The job is done or can't be: back to the gathering it had, else idle. */
  private endJob(sq: Squad) {
    const g = sq.g!, back = g.back;
    g.back = null; g.job = null; g.ph = ''; g.wood = false; g.ghost = false;
    if (g.inside) this.leave(sq);
    if (back && isWorker(sq.species)) { this.setJob(sq, back); return; }
    sq.path = []; sq.flow = 0;
    this.w.goalsHere(sq);
  }

  /** Walks for the phase just begun. */
  private startPhase(sq: Squad) {
    const g = sq.g!, j = g.job;
    if (!j || g.evo) return;
    const go = (r: { x: number; y: number; w: number; h: number }, gap = 0.12) => { if (!this.around(sq, r, gap)) this.unreachable(sq); };
    switch (g.ph) {
      case 'go':
        if (j.k === 'gather') {
          if (j.res === 'mega') { const b = this.struct(j.node); if (!b || b.construction || b.team !== sq.team) return this.endJob(sq); go(b); }
          else go(this.tileRect(j.node));
        } else if (j.k === 'place') { const [w, h] = this.foot(j.key); go({ x: j.x, y: j.y, w, h }, 0.05); }
        else if (j.k === 'build' || j.k === 'repair' || j.k === 'rest' || j.k === 'heal') { const b = this.struct(j.b); if (!b) return this.endJob(sq); go(b, j.k === 'rest' && b.kind === 'campfire' ? 0.25 : 0.12); }
        break;
      case 'back': { const d = this.dropOff(sq); if (d) go(d); else { g.ph = 'wait'; g.t = sec(1); } break; }
      case 'tree': go(this.tileRect(g.tree), -0.25); break;
      case 'haul': { const b = j.k === 'build' ? this.struct(j.b) : null; if (!b) return this.endJob(sq); go(b); break; }
      default: break;
    }
  }

  private unreachable(sq: Squad) { const g = sq.g!; this.note(sq.team, 'cantReach', undefined, sq.x, sq.y); g.back = null; this.endJob(sq); }

  foot(key: BuildKey): [number, number] { return DATA.buildings.footprint[(key.startsWith('altar') ? 'altar' : key) as BuildingKind] as [number, number]; }

  /** The nearest finished Command Center or Storehouse. */
  dropOff(sq: Squad): Struct | null {
    let best: Struct | null = null, bd = Infinity;
    for (const b of this.structs) {
      if (b.team !== sq.team || b.construction || (b.kind !== 'command' && b.kind !== 'storehouse')) continue;
      const d = rectDist(sq.x, sq.y, b);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }

  /** Squads working (or about to) at a bush, rock or mine. */
  workersAt(node: number, res: ResKind, working: boolean, team = -1): number {
    let n = 0;
    for (const s of this.w.squads) { const j = s.g?.job; if (j?.k === 'gather' && j.node === node && j.res === res && (team < 0 || s.team === team) && (!working || s.g!.ph === 'work')) n++; }
    return n;
  }

  /** The best node of a kind near a place: fewest squads for its room, then nearest; -1 if none within `reach` tiles. */
  findNode(res: ResKind, x: number, y: number, reach: number, team: number, skip = -1): number {
    let best = -1, bk = Infinity;
    const consider = (node: number, d: number) => {
      if (node === skip || d > reach) return;
      const busy = this.workersAt(node, res, false), room = ECON.crowd[res];
      const k = d + (busy >= room ? 6 + 5 * (busy - room) : 0);
      if (k < bk) { bk = k; best = node; }
    };
    if (res === 'mega') { for (const b of this.structs) if (b.kind === 'mine' && b.team === team && !b.construction) consider(b.id, rectDist(x, y, b)); }
    else if (res === 'berry') { for (const [k, amt] of this.bushes) if (amt >= ECON.bush.max * ECON.bush.readyShare) consider(k, Math.sqrt(this.tileD2(k, x, y))); }
    else for (const k of this.rocks.keys()) consider(k, Math.sqrt(this.tileD2(k, x, y)));
    return best;
  }

  /** Load and seconds of one gathering trip for this squad now. */
  tripOf(sq: Squad, res: ResKind): { n: number; ticks: number } {
    // (inside a mine nobody is on the field: the squad's HP says how many it is)
    const g = sq.g!, count = g.inside ? Math.ceil(sq.hp / sq.mhp - 1e-9) : sq.members.length;
    const share = count / Math.max(1, this.sizeOf(sq.species)), stage = DATA.species[sq.species].stage === 'first' ? 1 : 1.35;
    let load = ECON.load[res] * share * stage * (1 + this.tech(sq.team, 'biggerBaskets')), speed = Math.max(0.35, share) * (stage > 1 ? 1.15 : 1);
    speed *= 1 + this.tech(sq.team, 'workGloves') + this.tech(sq.team, 'fastHands') + this.fx.workBonus(sq, res);
    if (res === 'berry' && g.passive === 'cheekPouch') load *= 1 - PASSIVE_FX.cheekPouch.less;
    if (res === 'stone') { if (g.passive === 'hugePower') load *= 2; load *= 1 + this.tech(sq.team, 'stoneStockpile'); }
    if (res === 'mega') { load *= 1 + this.tech(sq.team, 'deepMining'); if (g.kit === 'bunnelby') load *= 1.3; }
    if (res === 'berry' && g.kit === 'skwovet') load *= 1.3;
    if (g.n.stockpile) load *= 2;
    return { n: Math.max(1, Math.round(load)), ticks: sec(ECON.gatherSec[res] / speed) };
  }

  /** Builders' speed: seconds of the building's work done per second by this squad. */
  buildSpeed(sq: Squad): number {
    const g = sq.g!, share = sq.members.length / Math.max(1, this.sizeOf(sq.species)), stage = DATA.species[sq.species].stage === 'first' ? 1 : 1.3;
    const specialist = g.kit === 'bidoof' ? 1.4 : g.kit === 'aipom' ? 1.15 : 1;
    return share * stage * specialist * (1 + this.tech(sq.team, 'quickConstruction') + this.tech(sq.team, 'buildersKnowHow') + this.fx.workBonus(sq, 'build'));
  }

  private stepJob(sq: Squad) {
    const g = sq.g!, j = g.job!, w = this.w;
    if (g.evo) return;
    // stamina: a little for walking (Economy.md)
    if (isWorker(sq.species) && !g.inside) {
      const d = len(sq.x - g.lx, sq.y - g.ly);
      if (d < 2 && d > 0) this.tire(sq, d * ECON.stamina.perTile);
    }
    g.lx = sq.x; g.ly = sq.y;
    // blocked or lost on the way: try again now and then
    if (['go', 'back', 'tree', 'haul'].includes(g.ph)) { g.t++; if (g.t % sec(4) === 0 || (!sq.path.length && g.t % sec(1) === 0)) { this.startPhase(sq); if (sq.g!.job !== j) return; } }
    // no strength left: it rests on its own (never mid-load: the load is brought home first)
    if (isWorker(sq.species) && g.stam <= 0 && j.k !== 'rest' && (g.ph === 'go' || g.ph === 'work' || g.ph === 'hammer' || g.ph === 'tree') && !g.load) { this.goRest(sq); return; }

    if (j.k === 'gather') {
      if (g.ph === 'go') {
        const r = j.res === 'mega' ? this.struct(j.node) : this.tileRect(j.node);
        if (!r) { this.endJob(sq); return; }
        if (j.res === 'berry' && (this.bushes.get(j.node) ?? 0) < 1 || j.res === 'stone' && !this.rocks.has(j.node)) { this.nextNode(sq); return; }
        if (!this.at(sq, r, 1.05)) return;
        if (this.workersAt(j.node, j.res, true) >= ECON.crowd[j.res]) {
          // full: another free spot near, else wait its turn
          if (g.n.waited === undefined) g.n.waited = 0;
          if (++g.n.waited > sec(2) && j.res !== 'mega') { g.n.waited = 0; const o = this.findNode(j.res, sq.x, sq.y, 9, sq.team, j.node); if (o >= 0 && this.workersAt(o, j.res, false) < this.workersAt(j.node, j.res, false)) { g.job = { ...j, node: o }; this.startPhase(sq); } }
          return;
        }
        const trip = this.tripOf(sq, j.res);
        g.ph = 'work'; g.t = trip.ticks; g.n.waited = 0;
        if (j.res === 'mega') this.enter(sq, j.node);
        else this.faceWork(sq, r, true);
      } else if (g.ph === 'work') {
        g.t--;
        if (j.res !== 'mega' && g.t % 14 === 0) this.faceWork(sq, this.tileRect(j.node), true);
        if (g.t > 0) return;
        this.fillLoad(sq);
        g.ph = 'back'; g.t = 0;
        if (g.inside) this.leave(sq);
        this.startPhase(sq);
      } else if (g.ph === 'back') {
        const d = this.dropOff(sq);
        if (!d) return;
        if (!this.at(sq, d, 1.0)) return;
        this.deposit(sq, d);
        if (g.stam <= 0) { this.goRest(sq); return; }
        g.ph = 'go'; g.t = 0;
        if (j.res === 'berry' && (this.bushes.get(j.node) ?? 0) < ECON.bush.max * ECON.bush.readyShare || j.res === 'stone' && !this.rocks.has(j.node)) this.nextNode(sq);
        else this.startPhase(sq);
      } else if (g.ph === 'wait' && --g.t <= 0) { g.ph = g.load ? 'back' : 'go'; g.t = 0; if (!g.load) this.nextNode(sq); else this.startPhase(sq); }
      return;
    }
    if (j.k === 'place') {
      const [bw, bh] = this.foot(j.key), r = { x: j.x, y: j.y, w: bw, h: bh };
      if (!this.at(sq, r, 1.3)) return;
      const bad = this.placeProblem(sq.team, j.key, j.x, j.y);
      if (bad) {
        // someone put it there already: help build it
        const same = this.structs.find((b) => b.key === j.key && b.x === j.x && b.y === j.y && b.team === sq.team);
        if (same) { this.setJob(sq, { k: 'build', b: same.id }); return; }
        this.note(sq.team, bad, j.key, sq.x, sq.y); this.endJob(sq); return;
      }
      if (!this.pay(sq.team, BUILDINGS[j.key].cost)) { this.endJob(sq); return; }
      const b = this.addStruct(j.key, j.x, j.y, sq.team, false);
      for (const s of w.squads) { const q = s.g?.job; if (s.team === sq.team && q?.k === 'place' && q.x === j.x && q.y === j.y && q.key === j.key) this.setJob(s, { k: 'build', b: b.id }); }
      return;
    }
    if (j.k === 'build') { this.stepBuilder(sq, j.b); return; }
    if (j.k === 'repair') {
      const b = this.struct(j.b);
      if (!b || b.construction || b.hp >= b.maxHp) { this.endJob(sq); return; }
      if (!this.at(sq, b, 1.1)) return;
      if (g.ph === 'go') { g.ph = 'hammer'; g.t = 0; }
      if (g.t++ % 14 === 0) this.faceWork(sq, b, true);
      if (g.t % TICK === 0) {
        const part = ECON.repairPerSec * this.buildSpeed(sq), cost = BUILDINGS[b.key].cost[1] * ECON.repairCostShare * part, res = w.teams[sq.team].res;
        if (res[1] < cost) { this.note(sq.team, 'needStones'); this.endJob(sq); return; }
        res[1] -= cost; b.hp = Math.min(b.maxHp, b.hp + b.maxHp * part);
        this.tire(sq, 0.4);
      }
      return;
    }
    if (j.k === 'rest' || j.k === 'heal') {
      const b = this.struct(j.b);
      if (g.ph === 'ground') {
        g.stam = Math.min(ECON.stamina.max, g.stam + ECON.stamina.restGround * DT);
        if (g.t++ % sec(5) === 0) { const f = this.freeRest(sq); if (f) { g.job = { k: 'rest', b: f.id }; g.ph = 'go'; g.t = 0; this.startPhase(sq); return; } }
        if (g.stam >= ECON.stamina.max * 0.5) this.endJob(sq);
        return;
      }
      if (!b || b.construction) { this.endJob(sq); return; }
      if (g.ph === 'go') {
        if (!this.at(sq, b, 1.2)) return;
        const slots = b.kind === 'center' ? ECON.slots.center : ECON.slots.campfire;
        if (this.guests(b) >= slots) { const f = this.freeRest(sq, b.id); if (f && j.k === 'rest') { g.job = { k: 'rest', b: f.id }; this.startPhase(sq); } return; }
        g.ph = 'resting'; g.t = 0;
        if (b.kind === 'center') this.enter(sq, b.id); else this.faceWork(sq, b, false);
      } else if (g.ph === 'resting') {
        const rate = b.kind === 'center' ? ECON.stamina.restCenter : ECON.stamina.restCampfire;
        g.stam = Math.min(ECON.stamina.max, g.stam + rate * DT);
        if (b.kind === 'center' && sq.hp < sq.maxHp) sq.hp = Math.min(sq.maxHp, sq.hp + sq.maxHp * ECON.centerHeal * DT);
        if (g.stam >= ECON.stamina.max && (b.kind !== 'center' || sq.hp >= sq.maxHp)) this.endJob(sq);
      }
    }
  }

  tire(sq: Squad, v: number) { const g = sq.g!; g.stam = Math.max(0, g.stam - v * (1 - this.fx.staminaSave(sq))); }

  /** What one trip brings: taken from the bush or rock, stamina spent. */
  fillLoad(sq: Squad) {
    const g = sq.g!, j = g.job;
    if (j?.k !== 'gather') return;
    let { n } = this.tripOf(sq, j.res);
    if (j.res === 'berry') { const have = this.bushes.get(j.node) ?? 0; n = Math.min(n, Math.floor(have)); this.bushes.set(j.node, have - n); this.changed.push(j.node); }
    else if (j.res === 'stone') {
      const have = this.rocks.get(j.node) ?? 0; n = Math.min(n, have);
      if (have - n <= 0) this.rockGone(j.node); else { this.rocks.set(j.node, have - n); this.changed.push(j.node); }
    }
    g.n.stockpile && delete g.n.stockpile;
    if (n > 0) g.load = { res: j.res, n };
    this.tire(sq, ECON.stamina.perTrip * (1 + (g.n.extraTired ?? 0)));
  }

  private rockGone(k: number) {
    const map = this.w.map, i = k % map.n, j = Math.floor(k / map.n);
    this.rocks.delete(k);
    map.prop[k] = Prop.None;
    this.changed.push(k);
    this.w.mapChanged(i, j, i, j, true);
  }

  deposit(sq: Squad, at: { x: number; y: number; w: number; h: number }) {
    const g = sq.g!, l = g.load;
    if (!l) return;
    const r = RES_INDEX[l.res], st = this.tg[sq.team].stats;
    this.w.teams[sq.team].res[r] += l.n;
    if (r === 0) st.berries += l.n; else if (r === 1) st.stones += l.n; else st.mega += l.n;
    g.load = null; g.trips++;
    this.w.events.push({ t: 'deposit', team: sq.team, res: r, n: l.n, x: at.x + at.w / 2, y: at.y + at.h / 2, z: 0 });
    this.fx.deposited(sq, l.res);
  }

  private nextNode(sq: Squad) {
    const g = sq.g!, j = g.job;
    if (j?.k !== 'gather') return;
    const n = this.w.map.n, x = j.res === 'mega' ? sq.x : (j.node % n) + 0.5, y = j.res === 'mega' ? sq.y : Math.floor(j.node / n) + 0.5;
    const o = this.findNode(j.res, x, y, 14, sq.team, j.node);
    if (o < 0) {
      // bushes regrow: it waits by its own; a side out of rocks nearby is told
      if (j.res === 'berry') { g.ph = 'wait'; g.t = sec(4); return; }
      this.note(sq.team, 'noMore', j.res, sq.x, sq.y); g.back = null; this.endJob(sq); return;
    }
    g.job = { ...j, node: o }; g.ph = 'go'; g.t = 0;
    this.startPhase(sq);
  }

  /** Members turn to their work and swing at it (the Attack animation, no hit). */
  faceWork(sq: Squad, r: { x: number; y: number; w: number; h: number }, swing: boolean) {
    for (const m of sq.members) {
      m.fx = Math.max(r.x, Math.min(r.x + r.w, m.x)) - m.x || r.x + r.w / 2 - m.x; m.fy = Math.max(r.y, Math.min(r.y + r.h, m.y)) - m.y || r.y + r.h / 2 - m.y;
      if (swing && (m.id + this.w.tick) % 3 !== 0) { m.atkStart = this.w.tick; m.atkScale = 1; m.hitTick = -1; }
    }
  }

  // ---- resting ----

  /** Squads inside or round a resting place. */
  guests(b: Struct): number { let n = 0; for (const s of this.w.squads) if (s.g?.ph === 'resting' && s.g.job && 'b' in s.g.job && s.g.job.b === b.id) n++; return n; }

  private freeRest(sq: Squad, skip = 0): Struct | null {
    let best: Struct | null = null, bd = Infinity;
    for (const b of this.structs) {
      if (b.team !== sq.team || b.construction || b.id === skip || (b.kind !== 'center' && b.kind !== 'campfire')) continue;
      let booked = 0;
      for (const s of this.w.squads) if (s !== sq && s.g?.job && (s.g.job.k === 'rest' || s.g.job.k === 'heal') && s.g.job.b === b.id && s.g.ph !== 'ground') booked++;
      if (booked >= ECON.slots[b.kind as 'center' | 'campfire']) continue;
      const d = rectDist(sq.x, sq.y, b) * (b.kind === 'center' ? 0.7 : 1);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }

  goRest(sq: Squad, at?: Struct) {
    const g = sq.g!, b = at ?? this.freeRest(sq);
    const keep = g.job && (g.job.k === 'gather' || g.job.k === 'build') ? g.job : g.back;
    if (g.inside) this.leave(sq);
    if (b) this.setJob(sq, { k: 'rest', b: b.id });
    else { this.setJob(sq, { k: 'rest', b: 0 }, 'ground'); sq.path = []; sq.flow = 0; this.w.goalsHere(sq); this.note(sq.team, 'tired', undefined, sq.x, sq.y); }
    g.back = keep ?? null;
  }

  /** Into a building: off the field, but still a squad. */
  enter(sq: Squad, b: number) {
    const g = sq.g!;
    g.inside = b;
    for (const m of [...sq.members]) this.w.takeOut(m);
    sq.away = []; sq.path = []; sq.flow = 0;
    const s = this.struct(b);
    if (s) { sq.x = s.x + s.w / 2; sq.y = s.y + s.h / 2; }
    this.w.sightFields.delete(sq.id);
  }

  /** Back out, beside the building (on the side toward where the squad is going, or its front). */
  leave(sq: Squad, collapse = false) {
    const g = sq.g!, b = this.struct(g.inside), map = this.w.map;
    g.inside = 0;
    if (b) {
      const d = this.dropOff(sq), tx = d && !collapse ? d.x + d.w / 2 : b.x + b.w / 2, ty = d && !collapse ? d.y + d.h / 2 : b.y + b.h + 2;
      let best = Infinity, bi = b.x, bj = b.y + b.h;
      for (let ring = 1; ring <= 5 && best === Infinity; ring++)
        for (let j = b.y - ring; j < b.y + b.h + ring; j++)
          for (let i = b.x - ring; i < b.x + b.w + ring; i++) {
            if (!map.inside(i, j) || !map.walkable(i, j)) continue;
            const q = dist2(i + 0.5, j + 0.5, tx, ty);
            if (q < best) { best = q; bi = i; bj = j; }
          }
      sq.x = bi + 0.5; sq.y = bj + 0.5;
    }
    g.lx = sq.x; g.ly = sq.y;
    const count = Math.min(sq.slots.length, Math.ceil(sq.hp / sq.mhp - 1e-9));
    for (let k = sq.members.length; k < count; k++) this.w.addMember(sq, k, sq.x + sq.slots[k].ox, sq.y + sq.slots[k].oy);
    this.w.goalsHere(sq);
    this.w.sightFields.delete(sq.id);
  }

  // ---- building ----

  /** Trees no builder could get to. */
  private badTrees = new Set<number>();

  private stepBuilder(sq: Squad, id: number) {
    const g = sq.g!, b = this.struct(id), map = this.w.map;
    if (!b || !b.construction) { this.endJob(sq); return; }
    if (g.ph === 'go') {
      if (g.wood) { g.ph = 'haul'; g.t = 0; this.startPhase(sq); return; }
      // wood first, as long as the site needs more than is on its way
      let coming = 0;
      for (const s of this.w.squads) if (s !== sq && s.g?.job?.k === 'build' && s.g.job.b === id && (s.g.wood || s.g.ph === 'tree' || s.g.ph === 'chop')) coming++;
      if (b.wood + coming < b.woodNeed) {
        const t = this.nearTree(b, sq);
        if (t >= 0) { g.tree = t; g.ph = 'tree'; g.t = 0; this.startPhase(sq); return; }
        if (b.wood + coming === b.wood) b.woodNeed = b.wood; // (no tree it can reach: it goes up without)
      }
      if (this.at(sq, b, 1.15)) { g.ph = 'hammer'; g.t = 0; }
      return;
    }
    if (g.ph === 'tree') {
      if (!map.isTree(g.tree % map.n, Math.floor(g.tree / map.n))) { g.ph = 'go'; g.t = 0; this.startPhase(sq); return; }
      if (!this.at(sq, this.tileRect(g.tree), 1)) {
        // (standing at a gap its body doesn't fit through: that tree is left alone, or the building would wait forever)
        if (g.t > sec(16)) { this.badTrees.add(g.tree); g.tree = -1; g.ph = 'go'; g.t = 0; }
        return;
      }
      g.ph = 'chop'; g.t = g.n.cut ? 1 : sec(ECON.chopSec / Math.max(0.4, this.buildSpeed(sq))); g.n.cut = 0;
      this.faceWork(sq, this.tileRect(g.tree), true);
    } else if (g.ph === 'chop') {
      if (--g.t % 14 === 0) this.faceWork(sq, this.tileRect(g.tree), true);
      if (g.t > 0) return;
      this.fell(g.tree);
      g.tree = -1; g.wood = true; g.ph = 'haul'; g.t = 0;
      this.tire(sq, ECON.stamina.perTree);
      this.startPhase(sq);
    } else if (g.ph === 'haul') {
      if (!this.at(sq, b, 1.15)) return;
      g.wood = false; b.wood = Math.min(b.woodNeed, b.wood + (g.passive === 'hugePower' ? 2 : 1));
      g.ph = 'go'; g.t = 0;
      if (b.wood >= b.woodNeed) this.startPhase(sq);
    } else if (g.ph === 'hammer') {
      if (!this.at(sq, b, 1.6)) { g.ph = 'go'; this.startPhase(sq); return; }
      if (b.wood < b.woodNeed && b.progress >= b.wood / b.woodNeed - 1e-9) { g.ph = 'go'; g.t = 0; return; }
      if (g.t++ % 14 === 0) this.faceWork(sq, b, true);
      const part = (this.buildSpeed(sq) * DT) / BUILDINGS[b.key].time;
      this.build(b, part);
      this.tire(sq, part * 100 * ECON.stamina.perBuildPct);
      if (g.passive && this.has(sq.team, 'masterCraft')) b.acc = RESEARCH.masterCraft.v;
    }
  }

  /** Adds progress (its HP grows with it); done at 100 %, never before its wood is in. */
  build(b: Struct, part: number) {
    if (!b.construction) return;
    const cap = b.woodNeed > 0 && b.wood < b.woodNeed ? Math.min(0.95, Math.max(b.progress, b.wood / b.woodNeed)) : 1;
    const to = Math.min(cap, b.progress + part);
    b.hp = Math.min(b.maxHp, b.hp + (to - b.progress) * b.maxHp * 0.9);
    b.progress = to;
    if (to < 1 - 1e-9) return;
    b.progress = 1; b.construction = false;
    if (b.acc) { const m = Math.round(b.maxHp * (1 + b.acc)); b.hp += m - b.maxHp; b.maxHp = m; }
    this.tg[b.team].stats.built++;
    this.w.events.push({ t: 'build', b: b.id, what: 'done', kind: b.key, x: b.x, y: b.y, w: b.w, h: b.h, team: b.team });
    // its builders: miners into a new mine; the rest back to their gathering
    for (const s of this.w.squads) if (s.g?.job?.k === 'build' && s.g.job.b === b.id) {
      s.g.wood = false;
      if (b.kind === 'mine') { s.g.back = null; this.setJob(s, { k: 'gather', res: 'mega', node: b.id }); } else this.endJob(s);
    }
  }

  private nearTree(b: Struct, sq: Squad): number {
    const map = this.w.map, n = map.n, cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    const taken = new Set<number>();
    for (const s of this.w.squads) if (s !== sq && s.g && s.g.tree >= 0) taken.add(s.g.tree);
    const [si, sj] = map.tileAt(sq.x, sq.y);
    if (!map.walkable(si, sj)) return -1;
    const mask = reachableCached(map, si, sj);
    for (let r = 1; r < 34; r++) {
      let best = -1, bd = Infinity;
      for (let j = Math.floor(cy) - r; j <= Math.floor(cy) + r; j++)
        for (let i = Math.floor(cx) - r; i <= Math.floor(cx) + r; i++) {
          if (Math.max(Math.abs(i - Math.floor(cx)), Math.abs(j - Math.floor(cy))) !== r || !map.isTree(i, j) || !map.inPlay(i, j)) continue;
          const k = j * n + i;
          if (taken.has(k) || this.badTrees.has(k) || !mask[k]) continue;
          const d = dist2(i + 0.5, j + 0.5, cx, cy) + 0.3 * dist2(i + 0.5, j + 0.5, sq.x, sq.y);
          if (d < bd) { bd = d; best = k; }
        }
      if (best >= 0) return best;
    }
    return -1;
  }

  /** A tree falls: gone for the match (wiki: cut trees stay gone). */
  fell(k: number) {
    const map = this.w.map, i = k % map.n, j = Math.floor(k / map.n);
    if (map.prop[k] !== Prop.Tree) return;
    map.prop[k] = Prop.None;
    this.changed.push(k);
    this.w.mapChanged(i, j, i, j, false);
    this.w.events.push({ t: 'tree', x: i + 0.5, y: j + 0.5, z: map.heightAt(i + 0.5, j + 0.5) });
  }

  // ---------------------------------------------------------------- Emergency Shelter

  toggleShelter(team: number) {
    const t = this.tg[team];
    if (!this.has(team, 'shelter')) return;
    t.shelter = !t.shelter; t.shelterAt = this.w.tick;
    if (!t.shelter) {
      for (const sq of this.w.squads) if (sq.team === team && sq.g && (sq.g.ph === 'sheltered' || sq.g.ph === 'toShelter')) { const back = sq.g.back; if (sq.g.inside) this.leave(sq); sq.g.job = null; sq.g.ph = ''; sq.g.back = null; if (back) this.setJob(sq, back); }
      return;
    }
    const room = new Map<number, number>();
    for (const b of this.structs) if (b.team === team && !b.construction) room.set(b.id, BUILDINGS[b.key].shelter);
    for (const sq of this.w.squads) {
      if (sq.team !== team || !isWorker(sq.species) || sq.g!.inside) continue;
      let best: Struct | null = null, bd = Infinity;
      for (const b of this.structs) { if ((room.get(b.id) ?? 0) <= 0) continue; const d = rectDist(sq.x, sq.y, b); if (d < bd) { bd = d; best = b; } }
      if (!best) continue;
      room.set(best.id, room.get(best.id)! - 1);
      const g = sq.g!, keep = g.job?.k === 'gather' || g.job?.k === 'build' ? g.job : g.back;
      this.setJob(sq, { k: 'heal', b: best.id });
      g.back = keep; g.ph = 'toShelter';
      this.around(sq, best, 0.1);
    }
  }

  private stepShelter(sq: Squad) {
    const g = sq.g!, j = g.job;
    if (j?.k !== 'heal') return;
    const b = this.struct(j.b);
    if (!b) { this.endJob(sq); return; }
    if (g.ph !== 'toShelter') return;
    if (!sq.path.length && this.w.tick % sec(1) === 0 && !this.at(sq, b, 1.2)) this.around(sq, b, 0.1);
    const need = sec(this.has(sq.team, 'shelterDrills') ? ECON.shelterDrillSec : ECON.shelterSec);
    if (this.at(sq, b, 1.2) && this.w.tick - this.tg[sq.team].shelterAt >= need * 0.4 && ++g.t >= need * 0.4) { this.enter(sq, b.id); g.ph = 'sheltered'; }
  }

  // ---------------------------------------------------------------- production

  trainCost(species: string): Cost3 { return [STATS[species]?.cost ?? 0, 0, 0]; }
  /** Which building trains this party Pokémon. */
  trainsAt(species: string): BuildingKind { return isWorker(species) ? 'command' : 'training'; }

  queue(b: Struct, q: { t: QueueItem['t']; id: string; cost: Cost3; time: number }): boolean {
    if (b.construction) return false;
    if (b.queue.length >= ECON.queueMax) { this.note(b.team, 'queueFull'); return false; }
    if (!this.pay(b.team, q.cost)) return false;
    const total = sec(q.time);
    b.queue.push({ t: q.t, id: q.id, left: total, total, cost: q.cost });
    return true;
  }

  cancelItem(b: Struct, k: number) { const q = b.queue[k]; if (!q) return; b.queue.splice(k, 1); this.give(b.team, q.cost); }

  train(b: Struct, species: string) {
    const slot = this.rules.parties[b.team].slots.find((s) => s.species === species);
    if (!slot || !STATS[species]?.cost || b.kind !== this.trainsAt(species)) return;
    this.queue(b, { t: 'unit', id: species, cost: this.trainCost(species), time: (STATS[species].time ?? 20) * (1 - this.tech(b.team, 'quickRecruitment')) });
  }

  tierProblem(team: number): string {
    const t = this.w.teams[team].tier;
    if (t >= ECON.maxTier) return 'maxTier';
    return this.structs.some((b) => b.team === team && b.queue.some((q) => q.t === 'tier')) ? 'busy' : '';
  }
  tierUp(b: Struct) {
    if (b.kind !== 'command' || this.tierProblem(b.team)) return;
    const next = this.w.teams[b.team].tier + 1, d = TIER_UP[next];
    if (this.queue(b, { t: 'tier', id: `${next}`, cost: d.cost, time: d.time })) b.queue.unshift(b.queue.pop()!);
  }

  /** Cost, time and what keeps a research locked ('' when it can be started). */
  researchInfo(team: number, id: string): { cost: Cost3; time: number; lock: string; arg?: string } | null {
    const busy = this.structs.some((b) => b.team === team && b.queue.some((q) => q.t === 'research' && q.id === id));
    if (id.startsWith('skill')) {
      const lv = Number(id[5]), line = id.slice(7), worker = isWorker(line), have = this.skillLevel(team, line);
      const d = SKILL_RESEARCH[`${worker ? 'worker' : 'fighter'}${lv}` as keyof typeof SKILL_RESEARCH];
      if (!d) return null;
      return { ...d, lock: have >= lv ? 'done' : busy ? 'busy' : have < lv - 1 ? 'needs' : '', arg: `skill2:${line}` };
    }
    const r = RESEARCH[id];
    if (!r) return null;
    let lock = '', arg: string | undefined;
    if (this.has(team, id)) lock = 'done';
    else if (busy) lock = 'busy';
    else if (r.excludes && (this.has(team, r.excludes) || this.structs.some((b) => b.team === team && b.queue.some((q) => q.id === r.excludes)))) { lock = 'excluded'; arg = r.excludes; }
    else if ((r.tier ?? 1) > this.w.teams[team].tier) { lock = 'needTier'; arg = `${r.tier}`; }
    else for (const n of r.needs ?? []) if (!n.split('|').some((x) => this.has(team, x))) { lock = 'needs'; arg = n.split('|')[0]; break; }
    return { cost: r.cost, time: r.time, lock, arg };
  }
  skillLevel(team: number, line: string): number { return this.tg[team]?.lv[line] ?? 1; }
  research(b: Struct, id: string) {
    const i = this.researchInfo(b.team, id);
    if (b.kind !== 'lab' || !i || i.lock) return;
    this.queue(b, { t: 'research', id, cost: i.cost, time: i.time });
  }

  /** Heroes at their Altars (wiki/Heroes.md). */
  heroInfo(team: number, id: string): { cost: Cost3; time: number; lock: string; arg?: string } {
    const t = this.tg[team], tier = this.w.teams[team].tier, queued = (x: string) => this.structs.some((b) => b.team === team && b.queue.some((q) => q.id === x));
    const alive = (sp: string) => this.w.squads.find((s) => s.team === team && s.species === sp);
    if (['regirock', 'regice', 'registeel'].includes(id)) return { ...HEROES.shard, lock: t.shards.includes(id) ? 'done' : queued(id) ? 'busy' : tier < 4 ? 'needTier' : '', arg: '4' };
    if (id.startsWith('plate:')) {
      const p = id.slice(6), d = p === 'blank' ? HEROES.blankPlate : HEROES.plate;
      return { ...d, lock: t.plates.includes(p) ? 'done' : queued(id) ? 'busy' : p === 'blank' && !alive('regigigas') ? 'needSacrifice' : '' };
    }
    const sub = id === 'regigigas', d = sub ? HEROES.regigigas : HEROES.arceus, ready = sub ? t.subReady : t.legendReady;
    const inParty = this.rules.parties[team].slots.some((s) => s.species === id);
    let lock = '', arg: string | undefined;
    if (!inParty) lock = 'party';
    else if (alive(id)) lock = 'oneHero';
    else if (queued(id)) lock = 'busy';
    else if (tier < (sub ? 4 : 5)) { lock = 'needTier'; arg = sub ? '4' : '5'; }
    else if (sub && t.shards.length < 3) lock = 'needShards';
    else if (!sub && t.plates.length < DATA.research.plates.length) { lock = 'needPlates'; arg = `${t.plates.length}`; }
    else if (ready > this.w.tick) { lock = 'cooldown'; arg = `${Math.ceil((ready - this.w.tick) / TICK)}`; }
    return { ...d, lock, arg };
  }
  altar(b: Struct, id: string) {
    const i = this.heroInfo(b.team, id), shard = ['regirock', 'regice', 'registeel'].includes(id);
    if (b.kind !== 'altar' || i.lock || (b.variant === 0) !== (shard || id === 'regigigas')) return;
    if (!this.queue(b, { t: shard ? 'shard' : id.startsWith('plate:') ? 'plate' : 'hero', id, cost: i.cost, time: i.time })) return;
    if (id === 'plate:blank') {
      // Regigigas is sacrificed for the Blank Plate (wiki): it returns to its ball for good
      const r = this.w.squads.find((s) => s.team === b.team && s.species === 'regigigas');
      if (r) { r.hp = 0; this.w.removeSquad(r); }
    }
  }

  private finishItem(b: Struct, q: QueueItem) {
    const team = b.team, t = this.tg[team], w = this.w;
    if (q.t === 'unit' || q.t === 'hero') {
      const sq = this.spawnFrom(b, q.id);
      t.stats.trained++;
      this.note(team, q.t === 'hero' ? 'heroReady' : 'trained', q.id, sq.x, sq.y);
    } else if (q.t === 'tier') {
      const n = Number(q.id);
      w.teams[team].tier = Math.max(w.teams[team].tier, n); b.tier = n;
      w.events.push({ t: 'build', b: b.id, what: 'tier', kind: b.key, x: b.x, y: b.y, w: b.w, h: b.h, team });
      this.note(team, 'tierDone', q.id, b.x, b.y);
    } else if (q.t === 'research') {
      if (q.id.startsWith('skill')) t.lv[q.id.slice(7)] = Number(q.id[5]);
      else t.tech.push(q.id);
      this.refreshTeam(team);
      this.note(team, 'researched', q.id, b.x, b.y);
    } else if (q.t === 'shard') { t.shards.push(q.id); this.note(team, 'shardDone', q.id, b.x, b.y); }
    else if (q.t === 'plate') { t.plates.push(q.id.slice(6)); this.note(team, 'plateDone', q.id.slice(6), b.x, b.y); }
  }

  /** A new squad beside its building, on the side of the rally point, and on its way there. */
  spawnFrom(b: Struct, species: string): Squad {
    const map = this.w.map, r = b.rally, tx = r ? r.x : b.x + b.w / 2, ty = r ? r.y : b.y + b.h + 3;
    let best = Infinity, bi = b.x, bj = b.y + b.h;
    for (let ring = 1; ring <= 6 && best === Infinity; ring++)
      for (let j = b.y - ring; j < b.y + b.h + ring; j++)
        for (let i = b.x - ring; i < b.x + b.w + ring; i++) {
          if (!map.inside(i, j) || !map.walkable(i, j)) continue;
          const d = dist2(i + 0.5, j + 0.5, tx, ty);
          if (d < best) { best = d; bi = i; bj = j; }
        }
    const sq = this.w.addSquad(species, b.team, bi + 0.5, bj + 0.5);
    for (const m of sq.members) this.w.events.push({ t: 'sendOut', squadId: sq.id, memberId: m.id });
    if (isWorker(species)) {
      // onto the rally point's resource, else the emptiest bush near (the least busywork; StarCraft II's worker rally)
      const node = r?.node;
      if (node !== undefined && this.bushes.has(node)) this.setJob(sq, { k: 'gather', res: 'berry', node });
      else if (node !== undefined && this.rocks.has(node)) this.setJob(sq, { k: 'gather', res: 'stone', node });
      else if (node !== undefined && this.struct(node)?.kind === 'mine') this.setJob(sq, { k: 'gather', res: 'mega', node });
      else if (!r) { const k = this.findNode('berry', b.x + b.w / 2, b.y + b.h / 2, 16, b.team); if (k >= 0) this.setJob(sq, { k: 'gather', res: 'berry', node: k }); }
      else this.w.orderMove([sq], r.x, r.y);
    } else if (r) this.w.orderMove([sq], r.x, r.y);
    return sq;
  }

  // ---------------------------------------------------------------- evolution

  evolveInfo(sq: Squad, to: string): { cost: Cost3; lock: string; arg?: string } {
    const st = STATS[to], g = sq.g!, party = this.rules.parties[sq.team];
    const slotItem = g.item ?? party?.slots[g.slot]?.item;
    let off = 0;
    if (g.passive === 'adaptability') off += PASSIVE_FX.adaptability;
    if (slotItem === 'luckyEgg') off += ITEM_FX.luckyEgg;
    const cost: Cost3 = [Math.round((st.evo?.[0] ?? 0) * (1 - off)), 0, Math.round((st.evo?.[1] ?? 0) * (1 - off))];
    const need = evolveTier(to);
    if (slotItem === 'everstone') return { cost, lock: 'everstone' };
    if (g.evo) return { cost, lock: 'busy' };
    if (this.w.teams[sq.team].tier < need) return { cost, lock: 'needTier', arg: `${need}` };
    return { cost, lock: '' };
  }
  evolve(sq: Squad, to: string) {
    if (!sq.g || !DATA.species[sq.species].evolves.includes(to)) return;
    const i = this.evolveInfo(sq, to);
    if (i.lock || !this.pay(sq.team, i.cost)) return;
    this.startEvo(sq, to, ECON.evolve.sec, false);
  }
  megaInfo(sq: Squad): { cost: Cost3; lock: string; arg?: string } {
    const m = MEGA_OF[sq.species], g = sq.g!, t = this.tg[sq.team];
    if (!m) return { cost: [0, 0, 0], lock: 'noMega' };
    const st = STATS[m.to], cost: Cost3 = [st.evo![0], 0, st.evo![1]];
    if (g.item !== m.item) return { cost, lock: 'megaItem' };
    if (this.w.teams[sq.team].tier < ECON.mega.tier) return { cost, lock: 'needTier', arg: `${ECON.mega.tier}` };
    if (this.w.squads.some((s) => s.team === sq.team && ((DATA.species[s.species] as { megaOf?: string }).megaOf || s.g?.evo?.mega))) return { cost, lock: 'oneMega' };
    if (t.megaReady > this.w.tick) return { cost, lock: 'cooldown', arg: `${Math.ceil((t.megaReady - this.w.tick) / TICK)}` };
    return { cost, lock: g.evo ? 'busy' : '' };
  }
  mega(sq: Squad) {
    const i = this.megaInfo(sq);
    if (i.lock || !this.pay(sq.team, i.cost)) return;
    this.startEvo(sq, MEGA_OF[sq.species].to, ECON.mega.sec, true);
  }
  private startEvo(sq: Squad, to: string, s: number, mega: boolean) {
    const g = sq.g!;
    if (g.inside) this.leave(sq);
    g.evo = { to, left: sec(s), total: sec(s), mega };
    if (g.job) { sq.path = []; sq.flow = 0; }
    this.w.goalsHere(sq);
    this.w.clearFight(sq);
    this.w.events.push({ t: 'evolve', squadId: sq.id, x: sq.x, y: sq.y, z: 0, mega });
  }
  private stepEvo(sq: Squad) {
    const g = sq.g!, e = g.evo!;
    if (--e.left > 0) return;
    g.evo = null;
    this.become(sq, e.to);
    this.note(sq.team, e.mega ? 'megaDone' : 'evolved', e.to, sq.x, sq.y);
    this.w.events.push({ t: 'evolve', squadId: sq.id, x: sq.x, y: sq.y, z: 1, mega: e.mega });
    if (g.job) this.startPhase(sq);
    else if (sq.order && 'x' in sq.order && sq.order.type !== 'cast') { const o = sq.order; this.w.pathTo([sq], o.x, o.y, () => {}); }
  }
  become(sq: Squad, to: string) {
    const g = sq.g!, w = this.w, frac = sq.hp / sq.maxHp;
    // (members of a Pokémon that merges or shrinks its squad go back to their balls with the old form's look)
    const count = this.sizeOf(to), alive = Math.max(1, Math.ceil(count * frac - 1e-9));
    while (sq.members.length > alive) w.takeOut(sq.members[sq.members.length - 1]);
    sq.species = to;
    this.setup(sq);
    g.value = this.worth(to);
    if (g.inside) return;
    sq.maxHp = sq.hp = 1; // (resize keeps the share)
    sq.hp = frac; sq.maxHp = 1;
    w.resize(sq, count);
    w.goalsHere(sq);
  }

  // ---------------------------------------------------------------- one tick

  step() {
    const w = this.w, t = w.tick;
    for (const sq of [...w.squads]) {
      const g = sq.g!;
      if (g.until && t >= g.until) { sq.hp = 0; w.removeSquad(sq); continue; }
      if (g.evo) this.stepEvo(sq);
      this.fx.tick(sq);
      if (!w.squadById.has(sq.id)) continue;
      if (g.job) { if (g.ph === 'toShelter' || g.ph === 'sheltered') this.stepShelter(sq); else if (!this.fx.stopped(sq)) this.stepJob(sq); }
    }
    this.fx.stepZones();
    for (const b of [...this.structs]) if (this.byId.has(b.id)) this.stepStruct(b);
    if (t % 5 === 0) this.stepPoints();
    if (t % TICK === 0) this.second();
  }

  /** After hits have landed this tick. */
  after() { this.fx.after(); if (this.w.tick % 10 === 0) this.checkWin(); }

  /** Does the match handle this squad's order this tick (so the plain one must not)? */
  stepOrder(sq: Squad): boolean {
    const g = sq.g!, w = this.w;
    if (g.inside || !sq.members.length) return true;
    if (g.act || g.evo || this.fx.stopped(sq)) { return true; }
    const o = sq.order;
    if (o?.type === 'cast') return this.fx.stepCast(sq, o);
    if (o?.type === 'attackB') {
      const b = this.struct(o.b);
      if (!b || b.team === sq.team) { sq.order = null; g.b = 0; sq.path = []; w.goalsHere(sq); return false; }
      sq.engaged = 0;
      if (g.b !== b.id) { g.b = b.id; this.around(sq, b, this.reachB(sq) * 0.6); }
      else if (!sq.path.length && (w.tick + sq.id) % 40 === 0 && !sq.members.some((m) => m.atk)) this.around(sq, b, this.reachB(sq) * 0.6);
      w.lab2.squadStep(sq);
      return true;
    }
    if (g.b) {
      // hitting a building on its own: an enemy squad comes first (StarCraft's target priority)
      const b = this.struct(g.b), enemy = (w.tick + sq.id) % 5 === 0 ? w.acquire(sq, false) : null;
      if (!b || enemy || o?.type === 'move' || o?.type === 'moveOnly') {
        g.b = 0;
        if (!enemy && o && 'x' in o) w.pathTo([sq], o.x, o.y, () => {});
        else if (!enemy && o?.type === 'patrol') w.pathTo([sq], o.pts[o.leg].x, o.pts[o.leg].y, () => {});
        else if (!enemy) { sq.path = []; w.goalsHere(sq); }
        return false;
      }
      sq.engaged = 0;
      w.lab2.squadStep(sq);
      return true;
    }
    // attack-move, patrol or idle with nobody to fight: the nearest enemy building close by
    if (!sq.engaged && !g.job && canAttack(sq.species) && (w.tick + sq.id) % 10 === 0 && (!o || o.type === 'attackMove' || o.type === 'patrol')) {
      const reach = this.reachB(sq) + (o ? 5 : 3.5);
      let best: Struct | null = null, bd = Infinity;
      for (const b of this.structs) {
        if (b.team === sq.team) continue;
        const d = rectDist(sq.x, sq.y, b) - (b.kind === 'watchtower' && !b.construction ? 2 : 0);
        if (d <= reach && d < bd) { bd = d; best = b; }
      }
      if (best && !w.acquire(sq, false)) { g.b = best.id; if (!this.around(sq, best, this.reachB(sq) * 0.6)) g.b = 0; else return true; }
    }
    return false;
  }
  private reachB(sq: Squad) { return sq.g!.ranged ? sq.range : 0.3; }

  /** One member's tick when it isn't plain movement: acting a skill, stopped by a status, or hitting a building. */
  stepMember(m: Member): boolean {
    const sq = m.squad, g = sq.g!, w = this.w;
    if (g.act || g.evo || this.fx.stopped(sq)) { this.fx.member(m); return true; }
    if (!g.b || sq.engaged) return false;
    const b = this.struct(g.b);
    if (!b) return false;
    const d = rectDist(m.x, m.y, b) - spriteRadius(sq.species), reach = g.ranged ? sq.range : m.stopped ? 1.5 : 0.75;
    const swinging = m.atkStart >= 0 && w.tick < m.atkStart + w.swingTicks(m);
    if (d > reach && !swinging) return false;
    if (m.cooldown > 0) m.cooldown--;
    if (m.hitTick === w.tick) w.release(m);
    m.fx = Math.max(b.x, Math.min(b.x + b.w, m.x)) - m.x || b.x + b.w / 2 - m.x; m.fy = Math.max(b.y, Math.min(b.y + b.h, m.y)) - m.y || b.y + b.h / 2 - m.y;
    if (m.cooldown <= 0 && m.hitTick < w.tick && !this.fx.has(sq, 'atkOff')) w.startAttack(m, null, b.id);
    this.fx.hold(m, true);
    return true;
  }

  /** An attack on a building lands (melee) or leaves (ranged). */
  releaseAtBuilding(m: Member, id: number) {
    const b = this.struct(id), w = this.w, sq = m.squad;
    if (!b) return;
    const a = this.fx.strike(m, null);
    if (!a) return;
    const tx = Math.max(b.x, Math.min(b.x + b.w, m.x)), ty = Math.max(b.y, Math.min(b.y + b.h, m.y));
    const src: HitSource = { id: m.id, species: sq.species, x: m.x, y: m.y, z: m.z, ranged: sq.g!.ranged, squad: sq.id };
    if (sq.g!.ranged && DATA.species[sq.species].rangedKind !== 'beam') {
      const pid = w.nextId++;
      const cx = (tx + b.x + b.w / 2) / 2, cy = (ty + b.y + b.h / 2) / 2;
      w.projectiles.push({ id: pid, team: sq.team, x: m.x, y: m.y, z: m.z, px: m.x, py: m.y, pz: m.z, targetId: 0, squadId: 0, damage: a.dmg, crit: a.crit, srcId: m.id, species: sq.species, b: id, srcSquad: sq.id, tx: cx, ty: cy } as Projectile);
      w.events.push({ t: 'fire', projectileId: pid, memberId: m.id, species: sq.species, x: m.x, y: m.y, z: m.z, fx: m.fx, fy: m.fy });
      return;
    }
    if (sq.g!.ranged) w.events.push({ t: 'beam', memberId: m.id, species: sq.species, x: m.x, y: m.y, z: m.z, fx: m.fx, fy: m.fy, targetId: 0, tx, ty, tz: b.level + 0.5 });
    this.hitStruct(b, a.dmg, tx, ty, sq.team, src);
  }

  flyAtBuilding(p: Projectile, step: number): boolean {
    const b = this.struct(p.b!), q = p as Projectile & { tx: number; ty: number };
    if (!b) return true;
    const dx = q.tx - p.x, dy = q.ty - p.y, d = len(dx, dy);
    if (d <= step) { this.hitStruct(b, p.damage, q.tx, q.ty, p.team, { id: p.srcId, species: p.species, x: p.x, y: p.y, z: p.z, ranged: true, squad: p.srcSquad }); return true; }
    p.x += (dx / d) * step; p.y += (dy / d) * step;
    return false;
  }

  orderAttackB(squads: Squad[], id: number) {
    const b = this.struct(id);
    if (!b) return;
    for (const sq of squads) if (sq.g && sq.team !== b.team && canAttack(sq.species)) { sq.order = { type: 'attackB', b: id }; sq.engaged = 0; sq.g.b = 0; this.w.clearFight(sq); }
  }

  private stepStruct(b: Struct) {
    const w = this.w, team = b.team;
    if (b.construction) return;
    const q = b.queue[0];
    if (q) {
      if (--q.left <= 0) { b.queue.shift(); this.finishItem(b, q); }
    }
    if (b.kind === 'watchtower') {
      if (b.cd > 0) b.cd--;
      const range = ECON.tower.range + (this.has(team, 'longRangeTowers') ? ECON.tower.longRange : 0), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      if (b.cd <= 0 && b.on) {
        let e = w.memberById.get(b.target);
        const ok = (m: Member | undefined) => !!m && m.squad.team !== team && dist2(m.x, m.y, cx, cy) <= range * range && (this.fx.targetable(m.squad) || (this.has(team, 'lookoutTraining') && !this.fx.has(m.squad, 'gone')));
        if (!ok(e)) {
          e = undefined; let bd = Infinity;
          for (const m of w.members) { if (!ok(m)) continue; const d = dist2(m.x, m.y, cx, cy) + (canAttack(m.squad.species) ? 0 : 400); if (d < bd) { bd = d; e = m; } }
        }
        b.target = e ? e.id : 0;
        if (e) {
          b.cd = sec(ECON.tower.interval);
          const z = b.level + 1.6, dmg = (ECON.tower.damage * 100) / (100 + this.fx.defOf(e.squad));
          const pid = w.nextId++;
          w.projectiles.push({ id: pid, team, x: cx, y: cy, z, px: cx, py: cy, pz: z, targetId: e.id, squadId: e.squad.id, damage: dmg, crit: false, srcId: 0, species: 'watchtower', srcSquad: 0 });
        } else b.cd = 5;
      }
    } else if (b.kind === 'converter' && b.on) {
      if (b.cd <= 0) { if (w.teams[team].res[1] >= ECON.converter.stones) { w.teams[team].res[1] -= ECON.converter.stones; b.cd = sec(ECON.converter.sec); } }
      else if (--b.cd <= 0) { const n = Math.round(ECON.converter.mega * (this.has(team, 'betterConverter') ? ECON.converter.better : 1)); w.teams[team].res[2] += n; this.tg[team].stats.mega += n; w.events.push({ t: 'deposit', team, res: 2, n, x: b.x + b.w / 2, y: b.y + b.h / 2, z: b.level }); }
    }
  }

  private stepPoints() {
    const C = ECON.capture, need = C.sec * TICK;
    this.points.forEach((p, k) => {
      if (this.structs.some((b) => b.point === k)) return; // a mine on it: locked (Dawn of War's Listening Post)
      const on = [false, false];
      for (const m of this.w.members) if (dist2(m.x, m.y, p.x + 0.5, p.y + 0.5) <= C.tiles * C.tiles && !m.squad.g!.until) on[m.squad.team] = true;
      if (on[0] === on[1]) { if (!on[0] && p.prog > 0 && p.team < 0) p.prog = Math.max(0, p.prog - 2.5); return; }
      const team = on[0] ? 0 : 1;
      if (p.team === team) { p.prog = need; return; }
      if (p.team >= 0 || (p.by >= 0 && p.by !== team && p.prog > 0)) {
        // first the other side's flag (or half-raised one) comes down
        p.prog -= 5;
        if (p.prog <= 0) { if (p.team >= 0) { this.note(p.team, 'pointLost', undefined, p.x, p.y); this.w.events.push({ t: 'point', k, team: -1, x: p.x, y: p.y }); } p.team = -1; p.prog = 0; p.by = team; }
        return;
      }
      p.by = team; p.prog += 5;
      if (p.prog >= need) { p.team = team; p.prog = need; this.note(team, 'pointTaken', undefined, p.x, p.y); this.w.events.push({ t: 'point', k, team, x: p.x, y: p.y }); }
    });
  }

  upkeepOf(sq: Squad): number { return sq.g?.until ? 0 : isWorker(sq.species) ? WORKER_UPKEEP : this.power(sq.species).upkeep; }
  /** A side's upkeep in Berries a minute. */
  upkeep(team: number): number {
    let sum = 0, n = 0;
    for (const sq of this.w.squads) if (sq.team === team && !sq.g!.until) { sum += this.upkeepOf(sq); n++; }
    return sum * (1 + ECON.upkeepStep * Math.max(0, n - 1)) * (1 - this.tech(team, 'lighterUpkeep'));
  }

  /** Reinforcing near your buildings, free (Economy.md, Units-and-Skills.md). */
  nearHome(sq: Squad, tiles: number): boolean { return this.structs.some((b) => b.team === sq.team && !b.construction && rectDist(sq.x, sq.y, b) <= tiles); }

  /** Once a second. */
  private second() {
    const w = this.w, t = w.tick;
    for (const team of [0, 1]) { const r = w.teams[team].res; r[0] = Math.max(0, r[0] - this.upkeep(team) / 60); }
    // bushes grow back slowly
    for (const [k, amt] of this.bushes) {
      if (amt >= ECON.bush.max) continue;
      const team = this.bushSide(k), v = Math.min(ECON.bush.max, amt + (ECON.bush.regrowPerMin / 60) * (1 + (team >= 0 ? this.tech(team, 'orchardCare') : 0)));
      this.bushes.set(k, v);
      if (Math.floor((v / ECON.bush.max) * 4) !== Math.floor((amt / ECON.bush.max) * 4)) this.changed.push(k);
    }
    for (const sq of [...w.squads]) {
      const g = sq.g!, R = ECON.freeReinforce;
      if (g.inside || sq.hp >= sq.maxHp || g.evo) continue;
      const calm = t - Math.max(g.hurtAt, g.hitAt) >= R.calmSec * TICK, cap = !!(DATA.species[sq.species] as { hero?: string }).hero || !!(DATA.species[sq.species] as { megaOf?: string }).megaOf;
      const near = this.nearHome(sq, R.tiles);
      if (near && calm) w.heal(sq, sq.maxHp * R.perSec * (1 + this.tech(sq.team, 'rapidReinforcement')) * (cap ? 0.4 : 1));
      else if (near && this.has(sq.team, 'fieldHospital')) w.heal(sq, sq.maxHp * RESEARCH.fieldHospital.v);
      // the Reinforce button: pays as it heals
      if (w.healing(sq)) {
        const part = Math.min((DATA.combat.reinforceHealFraction / DATA.combat.reinforceSeconds) * 2 * (1 + this.tech(sq.team, 'rapidReinforcement')), 1 - sq.hp / sq.maxHp);
        const cost = part * g.value * ECON.reinforceShare * (1 - this.tech(sq.team, 'cheaperReinforcing')), res = w.teams[sq.team].res;
        if (res[0] >= cost) { res[0] -= cost; w.heal(sq, sq.maxHp * part); } else { this.note(sq.team, 'needBerries'); sq.healUntil = -1; sq.reinforceToggle = false; }
      }
    }
    // Backup Repair Team: buildings mend themselves up to half (or three quarters)
    for (const b of this.structs) {
      const v = this.tech(b.team, 'fastRepairs') || this.tech(b.team, 'backupRepair');
      if (v && !b.construction && b.hp < b.maxHp * v && t - b.hurtAt > 5 * TICK) b.hp = Math.min(b.maxHp * v, b.hp + b.maxHp * 0.01);
    }
  }
  /** The side whose drop-off is nearest a bush (Orchard Care works on that side's bushes). */
  private bushSide(k: number): number {
    if (!this.has(0, 'orchardCare') && !this.has(1, 'orchardCare')) return -1;
    let best = -1, bd = 400;
    for (const b of this.structs) if (b.kind === 'command' || b.kind === 'storehouse') { const d = this.tileD2(k, b.x + b.w / 2, b.y + b.h / 2); if (d < bd) { bd = d; best = b.team; } }
    return best;
  }

  /** A right click on something: what these squads should do there (smart orders, StarCraft). */
  smartWork(squads: Squad[], what: { bush?: number; rock?: number; b?: number }) {
    for (const sq of squads) {
      if (!sq.g) continue;
      const worker = isWorker(sq.species);
      if (what.bush !== undefined && worker) this.setJob(sq, { k: 'gather', res: 'berry', node: this.spread('berry', what.bush, sq) });
      else if (what.rock !== undefined && worker) this.setJob(sq, { k: 'gather', res: 'stone', node: this.spread('stone', what.rock, sq) });
      else if (what.b !== undefined) {
        const b = this.struct(what.b);
        if (!b) continue;
        if (b.team !== sq.team) { this.clearJob([sq]); this.orderAttackB([sq], b.id); continue; }
        if (worker && b.construction) this.setJob(sq, { k: 'build', b: b.id });
        else if (worker && b.kind === 'mine') this.setJob(sq, { k: 'gather', res: 'mega', node: b.id });
        else if (worker && sq.g.load && (b.kind === 'command' || b.kind === 'storehouse')) this.returnCargo([sq]);
        else if (b.kind === 'center' && (sq.hp < sq.maxHp || sq.g.stam < ECON.stamina.max * 0.98)) this.setJob(sq, { k: worker ? 'rest' : 'heal', b: b.id });
        else if (worker && b.kind === 'campfire' && sq.g.stam < ECON.stamina.max * 0.98) this.goRest(sq, b);
        else if (worker && b.hp < b.maxHp - 1) this.setJob(sq, { k: 'repair', b: b.id });
        else { this.clearJob([sq]); this.w.orderMove([sq], b.x + b.w / 2, b.y + b.h + 1.2); }
      }
    }
  }
  /** The clicked node, or a free one beside it when it is full. */
  private spread(res: ResKind, node: number, sq: Squad): number {
    if (this.workersAt(node, res, false) < ECON.crowd[res]) return node;
    const n = this.w.map.n, o = this.findNode(res, (node % n) + 0.5, Math.floor(node / n) + 0.5, 6, sq.team, -1);
    return o >= 0 ? o : node;
  }
  returnCargo(squads: Squad[]) {
    for (const sq of squads) {
      const g = sq.g;
      if (!g?.load) continue;
      const node = g.job?.k === 'gather' ? g.job.node : this.findNode(g.load.res, sq.x, sq.y, 14, sq.team);
      if (node >= 0) this.setJob(sq, { k: 'gather', res: g.load.res, node }, 'back');
    }
  }

  /** Nearest place a squad could walk to beside a point (used for summons). */
  freeNear(x: number, y: number, sq: Squad): [number, number] {
    const map = this.w.map, [i, j] = map.tileAt(sq.x, sq.y), mask = reachableCached(map, i, j), d = nearestReachable(map, mask, x, y);
    return d ? [d.i + 0.5, d.j + 0.5] : [sq.x, sq.y];
  }

  /** Everything here that decides the match, for the state hash. */
  dump() {
    return {
      structs: this.structs.map((b) => ({ ...b, queue: b.queue.map((q) => ({ ...q })) })),
      points: this.points.map((p) => ({ ...p })), tg: JSON.parse(JSON.stringify(this.tg)),
      bushes: [...this.bushes], rocks: [...this.rocks], zones: JSON.parse(JSON.stringify(this.zones)), winner: this.winner,
    };
  }
}
