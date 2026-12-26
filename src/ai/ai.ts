// The computer player (solo). It only gives commands, the same ones a player gives, and only reacts to what its own fog
// shows; the one thing it "knows" is where the other start is, as StarCraft's and Warcraft III's computers do on a 1v1
// map. Shape from RTS AI practice: a build order as a list of goals checked top to bottom, workers spread by need, waves
// that go out at an army worth, a retreat when a fight is lost, defence before everything.
import { canAttack, DATA } from '../data';
import { AI_LEVELS, AI_RESEARCH, type AiLevel } from '../data/ai';
import { BUILDINGS, TIER_UP, type BuildKey, type Cost3 } from '../data/economy';
import { SKILLS } from '../data/skills';
import { STATS } from '../data/stats';
import type { Cmd } from '../sim/commands';
import { quant } from '../sim/commands';
import { Fog } from '../sim/fog';
import { evolveTier, rectDist, type Game, type Struct } from '../sim/game';
import { Prop } from '../sim/map';
import { Rng } from '../sim/rng';
import type { Squad, World } from '../sim/world';

const T = DATA.engine.tickRate;
const worker = (s: Squad) => DATA.species[s.species].class === 'worker';
type P = { x: number; y: number };
const d2 = (a: P, b: P) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

export class Ai {
  readonly lv: AiLevel;
  private fog: Fog;
  private rng: Rng;
  private home: P;
  private foe: P;
  private mode: 'gather' | 'attack' | 'retreat' = 'gather';
  private lastWave = 0;
  private waves = 0;
  private lastPlace = -9999;
  private lastTier = 0;
  private aim: P | null = null;
  private ordered = new Map<number, string>();
  private scouts = new Set<number>();
  /** Enemy buildings it has seen (id → place), and the most the enemy army it saw was worth. */
  private seen = new Map<number, Struct>();
  /** The most the enemy army it has seen lately was worth. */
  private threatSeen = 0;
  /** For checks: what it last wanted to build. */
  wants = '';

  constructor(private w: World, readonly team: number, level: number, private issue: (c: Cmd) => void) {
    this.lv = AI_LEVELS[Math.max(0, Math.min(AI_LEVELS.length - 1, level))];
    this.fog = new Fog(w, team);
    this.rng = new Rng(77 + team * 13 + level);
    const b = w.scene.bases!;
    this.home = { x: b[team].x + 0.5, y: b[team].y + 0.5 };
    this.foe = { x: b[1 - team].x + 0.5, y: b[1 - team].y + 0.5 };
  }
  private get g(): Game { return this.w.game!; }
  private get res() { return this.w.teams[this.team].res; }
  private get tier() { return this.w.teams[this.team].tier; }
  private get sec() { return this.w.tick / T; }
  private can(c: Cost3) { const r = this.res; return r[0] >= c[0] && r[1] >= c[1] && r[2] >= c[2]; }
  private structs(kind?: string, done = true) { return this.g.structs.filter((b) => b.team === this.team && (!kind || b.key === kind) && (!done || !b.construction)); }

  /** Call once a tick, before the tick runs. */
  step() {
    const t = this.w.tick;
    if (this.g.winner >= 0) return;
    if (t % T === 0) this.fog.recalc();
    if (t % 10 === 5) this.fight();
    if (t % Math.round(this.lv.thinkSec * T) === 3) this.think();
  }

  private visible(s: P) { return this.fog.visibleAt(s.x, s.y); }
  private foes() { return this.w.squads.filter((s) => s.team !== this.team && s.members.length && this.g.fx.targetable(s) && this.visible(s)); }
  private army() { return this.w.squads.filter((s) => s.team === this.team && !worker(s) && !s.g!.until); }
  private worth(list: Squad[]) { return list.reduce((a, s) => a + (canAttack(s.species) ? s.g!.value * (0.35 + 0.65 * (s.hp / s.maxHp)) : 0), 0); }

  // ---------------------------------------------------------------- economy

  private think() {
    for (const b of this.g.structs) if (b.team !== this.team && this.fog.visibleAt(b.x + b.w / 2, b.y + b.h / 2)) this.seen.set(b.id, b);
    for (const [id, b] of this.seen) if (!this.g.struct(id) && this.fog.visibleAt(b.x + b.w / 2, b.y + b.h / 2)) this.seen.delete(id);
    this.threatSeen = Math.max(this.threatSeen * Math.pow(0.985, this.lv.thinkSec / 1.2), this.worth(this.foes()));
    const ws = this.w.squads.filter((s) => s.team === this.team && worker(s)), bases = this.structs('command');
    if (!bases.length) return;
    this.workers(ws, bases);
    this.buildings(ws, bases);
    this.production(ws, bases);
    this.upgrades();
    this.evolutions();
  }

  private workers(ws: Squad[], bases: Struct[]) {
    const mines = this.structs('mine'), jobs = (r: string) => ws.filter((s) => (s.g!.job?.k === 'gather' && s.g!.job.res === r) || (s.g!.job?.k !== 'gather' && s.g!.back?.k === 'gather' && s.g!.back.res === r)).length;
    // (Stones and Mega Stones by need: more hands when short, fewer when they lie around)
    const pile = this.res[1], wantStone = Math.max(1, Math.round(ws.length * (pile > 450 ? 0.02 : pile > 300 ? 0.07 : pile > 160 ? 0.14 : pile > 70 ? 0.22 : 0.28)));
    const wantMega = Math.min(mines.length * (this.lv.thinkSec > 2 ? 2 : 3), Math.round(ws.length * (this.res[2] > 220 ? 0.1 : this.res[2] > 90 ? 0.2 : 0.28)));
    const have = { stone: jobs('stone'), mega: jobs('mega'), berry: jobs('berry') };
    const send = (s: Squad, r: 'berry' | 'stone' | 'mega') => {
      const at = r === 'mega' && mines.length ? mines[have.mega % mines.length] : null, near = this.closest(bases, s);
      const node = at ? at.id : this.g.findNode(r, near.x + near.w / 2, near.y + near.h / 2, r === 'stone' ? 40 : 24, this.team);
      if (node < 0) return false;
      this.issue({ t: 'work', squads: [s.id], ...(r === 'mega' ? { b: node } : r === 'stone' ? { rock: node } : { bush: node }) });
      have[r]++;
      return true;
    };
    const miner = (s: Squad) => (s.g!.kit === 'bunnelby' ? 0 : s.g!.kit === 'skwovet' ? 3 : 1);
    const idle = ws.filter((s) => !s.g!.job && !s.order && !s.g!.evo && !s.g!.inside);
    for (const s of idle) if (!(have.mega < wantMega && send(s, 'mega')) && !(have.stone < wantStone && send(s, 'stone'))) if (!send(s, 'berry')) send(s, 'stone');
    // move one a thought when the split is off
    const pickers = ws.filter((s) => s.g!.job?.k === 'gather' && s.g!.job.res === 'berry' && s.g!.ph === 'go').sort((a, b) => miner(a) - miner(b) || a.id - b.id);
    if (pickers.length && have.berry > 2) { if (have.mega < wantMega) send(pickers[0], 'mega'); else if (have.stone < wantStone) send(pickers[0], 'stone'); }
    else if (have.stone > wantStone + 1) { const s = ws.find((q) => q.g!.job?.k === 'gather' && q.g!.job.res === 'stone' && q.g!.ph === 'go'); if (s) send(s, 'berry'); }
    // more hands on a slow site
    for (const b of this.g.structs) if (b.team === this.team && b.construction) {
      const on = ws.filter((s) => s.g!.job && 'b' in s.g!.job && s.g!.job.b === b.id).length, want = b.key === 'command' || b.key.startsWith('altar') ? 3 : b.key === 'campfire' ? 1 : 2;
      if (on < want) { const s = this.builder(ws, b); if (s) this.issue({ t: 'work', squads: [s.id], b: b.id }); }
    }
    // hurt buildings
    const broken = this.structs().find((b) => b.hp < b.maxHp * 0.7 && this.w.tick - b.hurtAt > 8 * T);
    if (broken && this.res[1] > 60 && !ws.some((s) => s.g!.job?.k === 'repair')) { const s = this.builder(ws, broken); if (s) this.issue({ t: 'work', squads: [s.id], b: broken.id }); }
  }
  private closest(list: Struct[], p: P) { return list.reduce((a, b) => (rectDist(p.x, p.y, b) < rectDist(p.x, p.y, a) ? b : a)); }

  private builder(ws: Squad[], at: P): Squad | null {
    let best: Squad | null = null, bk = Infinity;
    for (const s of ws) {
      const g = s.g!;
      if (g.stam < 25 || g.evo || g.inside || g.load || (g.job && (g.job.k !== 'gather' || g.ph === 'work'))) continue;
      const k = d2(s, at) - (g.kit === 'bidoof' ? 60 : 0);
      if (k < bk) { bk = k; best = s; }
    }
    return best;
  }

  /** The build order: the first goal not met yet that makes sense now. */
  private buildings(ws: Squad[], bases: Struct[]) {
    if (this.crisis()) this.saving = null;
    if (this.w.tick - this.lastPlace < 6 * T || ws.some((s) => s.g!.job?.k === 'place')) return;
    const n = (k: BuildKey) => this.structs(k, false).length, sec = this.sec, army = this.army().length;
    const goals: [BuildKey, boolean, P?][] = [
      ['campfire', n('campfire') < 1 && ws.length >= 4],
      ['training', n('training') < 1 && ws.length >= 4],
      ['mine', n('mine') < 1 && this.pointFree() !== null],
      ['lab', n('lab') < 1 && army >= 2],
      ['campfire', n('campfire') < Math.ceil(ws.length / 7)],
      // (a second base when the bushes at home are taken, a third when they thin out; not while the enemy is at the door)
      ['command', sec > this.lv.expandAt && n('command') < (sec > this.lv.expandAt + 420 ? 3 : 2) && ws.length > 9 && army >= 3 && this.threatSeen < this.worth(this.army()) * 1.6, this.expansion()],
      ['storehouse', n('storehouse') < 1 && sec > 150 && this.stonesFar(bases) !== null, this.stonesFar(bases) ?? undefined],
      ['mine', this.pointFree() !== null && n('mine') < (this.lv.thinkSec > 2 ? 2 : 5)],
      ['training', n('training') < Math.min(this.lv.trainers, 1 + Math.floor(sec / (this.lv.waveGap < 60 ? 130 : 240))) && this.res[0] > (this.lv.waveGap < 60 ? 160 : 300)],
      ['center', n('center') < 1 && sec > 330],
      ['watchtower', n('watchtower') < Math.min(4, Math.floor(sec / 240)) + (this.res[1] > 320 ? 2 : 0) + (this.threatSeen > this.worth(this.army()) * 1.15 && sec > 240 ? 1 : 0), n('watchtower') % 2 && bases.length > 1 ? { x: bases[1].x + 2, y: bases[1].y + 6 } : this.front(7)],
      ['altar0', this.tier >= 4 && n('altar0') < 1 && this.hasHero('regigigas')],
      ['altar1', this.tier >= 5 && n('altar1') < 1 && this.hasHero('arceus')],
      ['converter', this.tier >= 4 && n('converter') < 1 && this.res[1] > 700],
    ];
    const next = TIER_UP[this.tier + 1], need = new Set<BuildKey>(['campfire', 'training', 'mine', 'lab', 'command']);
    // (a tier that is due comes before anything that isn't needed to live)
    const due = !!next && this.tier < this.lv.maxTier && sec > 225 + this.lv.tierDelay && sec - this.lastTier > this.lv.tierDelay + 75 && army >= 2 && !this.g.tierProblem(this.team);
    const crisis = this.crisis();
    for (const [key, want, at] of goals) {
      if (!want || this.tier < BUILDINGS[key].tier) continue;
      if (crisis && key !== 'training' && key !== 'watchtower' && key !== 'campfire') continue;
      if (due && key !== 'campfire' && key !== 'command' && (!need.has(key) || n(key) >= (key === 'lab' ? 1 : key === 'training' && this.lv.waveGap < 60 ? 3 : 2))) { this.wants = 'tier'; this.saving = next.cost; return; }
      this.wants = key;
      const cost = BUILDINGS[key].cost;
      if (!this.can(cost)) { if (key === 'command' || key === 'mine' || key === 'campfire' || key === 'training') this.saving = cost; return; }
      const spot = key === 'mine' ? this.pointFree() : this.spot(key, at ?? this.home);
      if (!spot) continue;
      const s = this.builder(ws, spot);
      if (!s) return;
      this.saving = null;
      this.lastPlace = this.w.tick;
      this.issue({ t: 'place', squads: [s.id], key, x: spot.x, y: spot.y });
      return;
    }
    this.saving = null;
  }
  /** Keeps this much back from the army for the next building. */
  private saving: Cost3 | null = null;
  /** The enemy army seen lately is clearly stronger: everything goes into fighters and towers, nothing is saved. */
  private crisis() { return this.sec > 200 && this.threatSeen > 300 && this.threatSeen > this.worth(this.army()) * 1.35; }
  private hasHero(id: string) { return this.g.rules.parties[this.team].slots.some((s) => s.species === id); }

  private pointFree(): P | null {
    let best: P | null = null, bd = Infinity;
    this.g.points.forEach((p, k) => {
      if (p.team !== this.team || this.g.structs.some((b) => b.point === k)) return;
      if (this.foes().some((f) => canAttack(f.species) && d2(f, p) < 100)) return;
      const d = d2(p, this.home);
      if (d < bd) { bd = d; best = { x: p.x - 1, y: p.y - 1 }; }
    });
    return best;
  }
  /** Rocks being mined too far from any drop-off: where a Storehouse helps. */
  private stonesFar(bases: Struct[]): P | null {
    const drops = [...bases, ...this.structs('storehouse', false)], n = this.w.map.n;
    for (const s of this.w.squads) { const j = s.g?.job; if (s.team !== this.team || j?.k !== 'gather' || j.res === 'mega') continue; const p = { x: (j.node % n) + 0.5, y: Math.floor(j.node / n) + 0.5 }; if (drops.every((b) => rectDist(p.x, p.y, b) > 6.5)) return p; }
    const m = this.structs('mine').find((b) => drops.every((q) => rectDist(b.x + 1.5, b.y + 1.5, q) > 11));
    return m ? { x: m.x + 1.5, y: m.y + 5 } : null;
  }
  /** The next place for a base: bushes away from every base, nearest to home. */
  private expansion(): P {
    const n = this.w.map.n, bases = this.g.structs.filter((b) => b.key === 'command');
    let best: P = this.home, bd = Infinity;
    for (const k of this.g.bushes.keys()) {
      const p = { x: (k % n) + 0.5, y: Math.floor(k / n) + 0.5 };
      if (bases.some((b) => rectDist(p.x, p.y, b) < 13)) continue;
      const d = d2(p, this.home) - 0.25 * d2(p, this.foe);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }
  /** A place `t` tiles from home toward the enemy's side. */
  private front(t: number): P { const l = Math.sqrt(d2(this.home, this.foe)); return { x: this.home.x + ((this.foe.x - this.home.x) / l) * t, y: this.home.y + ((this.foe.y - this.home.y) / l) * t }; }

  /** Room for a building near a place, with a lane round it and clear of the workers' ways. */
  private spot(key: BuildKey, at: P): P | null {
    const [w, h] = this.g.foot(key), map = this.w.map, cx = Math.floor(at.x - w / 2), cy = Math.floor(at.y - h / 2);
    let best: P | null = null, bk = Infinity;
    const res = [...this.g.bushes.keys(), ...this.g.rocks.keys()].map((k) => ({ x: (k % map.n) + 0.5, y: Math.floor(k / map.n) + 0.5 })).filter((p) => d2(p, at) < 500);
    const drops = this.structs(undefined, false).filter((b) => b.key === 'command' || b.key === 'storehouse');
    for (let r = 0; r <= 17; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = cx + dx, y = cy + dy;
        if (!map.canBuild(x, y, w, h) || this.g.placeProblem(this.team, key, x, y)) continue;
        // a free lane round it
        let free = true;
        for (let j = y - 1; j <= y + h && free; j++) for (let i = x - 1; i <= x + w; i++) if ((i < x || i >= x + w || j < y || j >= y + h) && (!map.inside(i, j) || map.building[map.idx(i, j)] >= 0 || (map.prop[map.idx(i, j)] !== Prop.None && map.prop[map.idx(i, j)] !== Prop.Tree))) { free = false; break; }
        if (!free) continue;
        const c = { x: x + w / 2, y: y + h / 2 };
        let bad = 0;
        // not between a drop-off and what is gathered
        for (const p of res) {
          if (key !== 'campfire' && key !== 'storehouse' && key !== 'command' && d2(p, c) < 16) bad += 8;
          for (const b of drops) { const q = { x: b.x + b.w / 2, y: b.y + b.h / 2 }, l2 = d2(p, q); if (l2 > 170) continue; const t = Math.max(0, Math.min(1, ((c.x - q.x) * (p.x - q.x) + (c.y - q.y) * (p.y - q.y)) / l2)), m = { x: q.x + (p.x - q.x) * t, y: q.y + (p.y - q.y) * t }; if (d2(m, c) < (w / 2 + 1) ** 2) bad += 6; }
        }
        if (key === 'command') { const near = res.filter((p) => d2(p, c) < 80).length; bad -= Math.min(6, near) * 3; if (res.some((p) => d2(p, c) < 16)) bad += 12; }
        const k = Math.sqrt(d2(c, at)) + bad + this.rng.next() * 0.5;
        if (k < bk) { bk = k; best = { x, y }; }
      }
      if (best && r > bk) break;
    }
    return best;
  }

  // ---------------------------------------------------------------- production

  private spare(c: Cost3) { const s = this.saving, r = this.res; return !s || (c as readonly number[]).every((v, k) => v === 0 || r[k] - v >= s[k] || r[k] > 3 * (s[k] + v)); }

  private production(ws: Squad[], bases: Struct[]) {
    const party = this.g.rules.parties[this.team].slots, wants = Math.min(this.lv.workersMax, bases.length * this.lv.workersPerBase);
    const kinds = party.filter((p) => p.species && DATA.species[p.species].class === 'worker').map((p) => p.species!);
    let coming = ws.length + bases.reduce((a, b) => a + b.queue.filter((q) => q.t === 'unit').length, 0);
    for (const b of bases) {
      if (coming >= wants || b.queue.length >= (this.res[0] > 300 ? 2 : 1)) continue;
      const count = (sp: string) => ws.filter((s) => DATA.species[s.species].line[0] === sp).length;
      const pick = kinds.reduce((a, k) => (count(k) < count(a) ? k : a), kinds[0]);
      if (this.res[0] >= (STATS[pick].cost ?? 0)) { this.issue({ t: 'train', b: b.id, species: pick }); coming++; }
    }
    // tiers
    const cc = bases[0], next = TIER_UP[this.tier + 1];
    if (next && !this.crisis() && this.tier < this.lv.maxTier && !this.g.tierProblem(this.team) && this.structs('training').length && this.sec - this.lastTier > this.lv.tierDelay + 45 && this.sec > 200 + this.lv.tierDelay && (this.army().length >= 2 + this.tier || this.res[0] > 900)) {
      if (this.can(next.cost)) { this.issue({ t: 'tierUp', b: cc.id }); this.lastTier = this.sec; this.saving = null; }
      else if (this.army().length >= 3 + 2 * this.tier && !this.saving) this.saving = next.cost;
    }
    // fighters: a mix, tanks and healers in proportion
    const army = this.army(), fighters = party.filter((p) => p.kind === 'free' && p.species && DATA.species[p.species].class !== 'worker').map((p) => p.species!);
    const share: Record<string, number> = { tank: 1.1, bruiser: 1.5, ranged: 1.6, assassin: 0.8, supporter: 0.6, none: 1.4 };
    for (const b of this.structs('training')) {
      if (b.queue.length >= 2 || !fighters.length) continue;
      const cnt = (sp: string) => army.filter((s) => DATA.species[s.species].line[0] === sp || DATA.species[s.species].megaOf === sp || (sp === 'eevee' && DATA.species[s.species].line[0] === 'eevee')).length + this.structs('training').reduce((a, q) => a + q.queue.filter((i) => i.id === sp).length, 0);
      const best = fighters.reduce((a, k) => ((cnt(k) + 0.6) / share[DATA.species[k].class] < (cnt(a) + 0.6) / share[DATA.species[a].class] ? k : a), fighters[0]);
      const cost = this.g.trainCost(best), up = this.g.upkeep(this.team), income = this.income();
      if (this.can(cost) && this.spare(cost) && up < income * 0.55 + 40) this.issue({ t: 'train', b: b.id, species: best });
      if (!b.rally || d2(b.rally, this.muster()) > 60) { const m = this.muster(); this.issue({ t: 'rally', b: b.id, x: quant(m.x), y: quant(m.y) }); }
    }
    // heroes
    for (const b of this.structs()) if (b.kind === 'altar' && b.queue.length < 1) {
      const list = b.variant === 0 ? ['regirock', 'regice', 'registeel', 'regigigas'] : [...DATA.research.plates.map((p) => `plate:${p}`), 'arceus'];
      for (const id of list) { const i = this.g.heroInfo(this.team, id); if (!i.lock && this.can(i.cost)) { this.issue({ t: 'altar', b: b.id, id }); break; } if (!i.lock) break; }
    }
  }
  private berries: [number, number][] = [];
  /** Berries a minute over the last minute. */
  private income(): number {
    const got = this.g.tg[this.team].stats.berries;
    this.berries.push([this.sec, got]);
    while (this.berries.length > 2 && this.berries[0][0] < this.sec - 60) this.berries.shift();
    const [t0, g0] = this.berries[0];
    return this.sec - t0 < 5 ? 200 : ((got - g0) / (this.sec - t0)) * 60;
  }

  private upgrades() {
    const lab = this.structs('lab')[0], tg = this.g.tg[this.team];
    if (!lab || lab.queue.length || (this.saving && this.res[1] < 300)) return;
    const done = tg.tech.length + Object.values(tg.lv).reduce((a, v) => a + v - 1, 0);
    if (done >= this.lv.research) return;
    const lines = [...new Set(this.army().map((s) => DATA.species[DATA.species[s.species].megaOf ?? s.species].line[0]))].filter((l) => !DATA.species[l].hero);
    const count = (l: string) => this.army().filter((s) => DATA.species[s.species].line[0] === l).length;
    lines.sort((a, b) => count(b) - count(a) || (a < b ? -1 : 1));
    const skills = lines.flatMap((l) => [`skill2:${l}`, `skill3:${l}`]).filter((id) => id[5] === '2' ? true : this.tier >= 3 || DATA.species[id.slice(7)].stage === 'single');
    const general = AI_RESEARCH.slice(0, 2 + this.tier * 5), list: string[] = [];
    for (let k = 0; k < Math.max(skills.length, general.length); k++) { if (skills[k]) list.push(skills[k]); if (general[k]) list.push(general[k]); }
    for (const id of list) {
      const i = this.g.researchInfo(this.team, id);
      if (!i || i.lock) continue;
      if (this.can(i.cost)) { this.issue({ t: 'research', b: lab.id, id }); return; }
      if (i.cost[2] > this.res[2]) continue;
      return;
    }
  }

  private evolutions() {
    if (this.mode === 'retreat') return;
    const list = this.w.squads.filter((s) => s.team === this.team && !s.g!.evo && !s.engaged && !s.g!.inside && this.w.tick - s.g!.hurtAt > 3 * T);
    list.sort((a, b) => (worker(a) ? 1 : 0) - (worker(b) ? 1 : 0) || b.g!.kills - a.g!.kills || a.id - b.id);
    for (const s of list) {
      const m = this.g.megaInfo(s);
      if (!m.lock && this.can(m.cost)) { this.issue({ t: 'mega', squads: [s.id] }); return; }
      const ev = DATA.species[s.species].evolves;
      if (!ev.length || (worker(s) && (this.tier < 3 || this.res[2] < 120))) continue;
      // Eevee: whichever Eeveelution the army has least of
      const to = ev.length === 1 ? ev[0] : [...ev].sort((a, b) => this.army().filter((q) => q.species === a).length - this.army().filter((q) => q.species === b).length || ev.indexOf(a) - ev.indexOf(b))[this.rng.int(3)];
      if (evolveTier(to) > this.tier) continue;
      const i = this.g.evolveInfo(s, to);
      if (!i.lock && this.can(i.cost) && this.spare(i.cost)) { this.issue({ t: 'evolve', squads: [s.id], to }); return; }
    }
  }

  // ---------------------------------------------------------------- the army

  /** A point the whole army goes and takes (Dawn of War), when one squad alone would be lost. */
  private prize: P | null = null;
  /** Where the army waits: before the base, at a captured point if there is one that way. */
  private muster(): P {
    if (this.prize) return { x: this.prize.x + 0.5, y: this.prize.y + 0.5 };
    let best = this.front(11), bd = -Infinity;
    for (const p of this.g.points) if (p.team === this.team && this.g.structs.some((b) => b.team === this.team && b.kind === 'mine' && Math.abs(b.x - p.x) < 3 && Math.abs(b.y - p.y) < 3)) { const d = -d2(p, this.foe) - d2(p, this.home) * 0.8; if (d > bd && d2(p, this.home) < 700) { bd = d; const f = Math.sqrt(d2(p, this.foe)); best = { x: p.x + ((this.foe.x - p.x) / f) * 3, y: p.y + ((this.foe.y - p.y) / f) * 3 }; } }
    const [i, j] = this.w.nearestWalkable(Math.floor(best.x), Math.floor(best.y));
    return { x: i + 0.5, y: j + 0.5 };
  }

  private order(list: Squad[], c: { t: 'attackMove' | 'moveOnly'; squads: number[]; x: number; y: number }, key: string) {
    // (not the same order again to a squad still doing it)
    const ids = list.filter((s) => this.ordered.get(s.id) !== key || (!s.order && !s.engaged && s.g!.b === 0)).map((s) => s.id);
    if (!ids.length) return;
    for (const id of ids) this.ordered.set(id, key);
    this.issue({ ...c, squads: ids });
  }

  private fight() {
    const army = this.army().filter((s) => !s.g!.inside && s.members.length), foes = this.foes(), t = this.w.tick;
    for (const id of [...this.scouts]) if (!this.w.squadById.has(id)) this.scouts.delete(id);
    if (this.lv.usesUltimates) for (const s of army) this.ultimates(s, foes);
    // ---- defence first: enemies near any of its buildings or workers
    const mine = this.g.structs.filter((b) => b.team === this.team);
    const danger = foes.filter((f) => canAttack(f.species) && mine.some((b) => rectDist(f.x, f.y, b) < 11));
    if (danger.length) {
      const at = danger.reduce((a, f) => (d2(f, this.home) < d2(a, this.home) ? f : a)), near = army.filter((s) => this.mode !== 'attack' || d2(s, at) < d2(s, this.foe) || danger.length > 2);
      const strong = this.worth(near), threat = this.worth(danger), base = this.structs('command')[0], towers = mine.filter((b) => b.kind === 'watchtower' && !b.construction && rectDist(at.x, at.y, b) < 9).length;
      // (fight together or not at all: single squads sent into a whole army are only lost. Too weak, they gather behind the
      // Command Center, where they reinforce for free, and come out when there are enough of them or it is about to fall)
      const go = strong + towers * 150 > threat * 0.62 || !!base && base.hp < base.maxHp * 0.45;
      if (near.length && go) {
        this.order(near.filter((s) => !s.engaged), { t: 'attackMove', squads: [], x: quant(at.x), y: quant(at.y) }, `def:${Math.round(at.x / 4)}:${Math.round(at.y / 4)}`);
        if (this.mode === 'attack' && danger.length > 2) this.mode = 'gather';
        return;
      }
      if (near.length && threat > 250) {
        const h = base ? { x: base.x + base.w / 2, y: base.y + base.h / 2 } : this.home, l = Math.sqrt(d2(h, at)) || 1, [i, j] = this.w.nearestWalkable(Math.floor(h.x + ((h.x - at.x) / l) * 6), Math.floor(h.y + ((h.y - at.y) / l) * 6));
        this.order(near.filter((s) => d2(s, { x: i + 0.5, y: j + 0.5 }) > 16), { t: 'moveOnly', squads: [], x: i + 0.5, y: j + 0.5 }, `hold:${i >> 2}:${j >> 2}`);
        if (this.mode === 'attack') this.mode = 'gather';
        return;
      }
    }
    // ---- hurt squads heal up between fights
    for (const s of army) if (s.hp < s.maxHp * 0.75 && !s.engaged && t - s.g!.hurtAt > 3 * T && this.res[0] > 350 && !this.w.healing(s)) this.issue({ t: 'reinforce', squads: [s.id] });
    // ---- points: one squad goes and takes the next one
    const main = army.filter((s) => !this.scouts.has(s.id));
    const want = this.g.points.filter((p, k) => p.team !== this.team && !this.g.structs.some((b) => b.point === k) && !foes.some((f) => canAttack(f.species) && d2(f, p) < 80)).sort((a, b) => d2(a, this.home) - d2(b, this.home));
    if (want.length && army.length >= (this.sec > 200 ? 2 : 1) && this.scouts.size < (this.lv.thinkSec < 1 && army.length > 5 ? 2 : 1) && this.mode !== 'attack') {
      const p = want[this.scouts.size] ?? want[0], s = [...main].filter((q) => !q.engaged).sort((a, b) => d2(a, p) - d2(b, p))[0];
      // (alone only where no army has been seen lately, or close to home; else the whole army goes, below)
      if (s && (this.threatSeen < s.g!.value * 1.3 || d2(p, this.home) < 420)) this.scouts.add(s.id);
    }
    let k = 0;
    for (const id of [...this.scouts]) {
      const s = this.w.squadById.get(id)!, p = want[k++] ?? null;
      if (!p) { this.scouts.delete(id); continue; }
      if (d2(s, { x: p.x + 0.5, y: p.y + 0.5 }) > 3) this.order([s], { t: 'attackMove', squads: [], x: p.x + 0.5, y: p.y + 0.5 }, `cap:${p.x}:${p.y}`);
    }
    const group = army.filter((s) => !this.scouts.has(s.id)), worth = this.worth(group);
    this.prize = this.mode === 'gather' && group.length >= 3 && worth > this.threatSeen * 1.1 ? want.find((p) => d2(p, this.home) < d2(p, this.foe) * 1.6) ?? null : null;
    // ---- waves
    // (late in a long match nobody waits for ever: the bar comes down, and after four quiet minutes it goes anyway)
    const late = this.sec > 1080 ? Math.max(0.45, 1 - (this.sec - 1080) / 900) : 1, need = (this.waves ? this.lv.firstWave + this.lv.waveGrowth * (this.waves - 1) : this.lv.raid) * late, tired = this.sec > 900 && this.sec - this.lastWave > 240, m = this.muster();
    if (this.mode === 'gather') {
      this.order(group.filter((s) => d2(s, m) > 30), { t: 'attackMove', squads: [], x: quant(m.x), y: quant(m.y) }, `mus:${Math.round(m.x)}:${Math.round(m.y)}`);
      const together = group.filter((s) => d2(s, m) < 120).length >= group.length * 0.7;
      if (group.length >= 3 && together && worth >= need && (worth > this.threatSeen * 1.05 || this.res[0] > 900 || tired) && this.sec - this.lastWave > this.lv.waveGap) { this.mode = 'attack'; this.waves++; this.lastWave = this.sec; this.aim = null; }
    } else if (this.mode === 'attack') {
      if (!group.length) { this.mode = 'gather'; this.lastWave = this.sec; return; }
      const c = this.centre(group), near = foes.filter((f) => d2(f, c) < 190), towers = [...this.seen.values()].filter((b) => b.kind === 'watchtower' && !b.construction && rectDist(c.x, c.y, b) < 9).length;
      const threat = this.worth(near) + towers * 130, front = group.filter((s) => d2(s, c) < 190);
      if (threat > 0 && this.worth(front) < threat * this.lv.retreat && threat > 200) { this.mode = 'retreat'; this.lastWave = this.sec; return; }
      const aim = this.target(c);
      if (!this.aim || d2(this.aim, aim) > 9) this.aim = aim;
      // the ones ahead wait for the rest, so the wave arrives as one
      const spread = group.filter((s) => d2(s, c) > 140);
      if (!near.length && spread.length > group.length * 0.35 && d2(c, aim) > 500) { const ahead = group.filter((s) => d2(s, aim) < d2(c, aim)); this.order(ahead.filter((s) => !s.engaged), { t: 'attackMove', squads: [], x: quant(c.x), y: quant(c.y) }, `join:${Math.floor(t / 100)}`); this.order(group.filter((s) => !ahead.includes(s)), { t: 'attackMove', squads: [], x: quant(c.x), y: quant(c.y) }, `join:${Math.floor(t / 100)}`); return; }
      this.order(group.filter((s) => !s.engaged), { t: 'attackMove', squads: [], x: quant(this.aim.x), y: quant(this.aim.y) }, `atk:${Math.round(this.aim.x)}:${Math.round(this.aim.y)}`);
    } else {
      this.order(group, { t: 'moveOnly', squads: [], x: quant(m.x), y: quant(m.y) }, `ret:${this.waves}`);
      if (group.every((s) => d2(s, m) < 100) || this.sec - this.lastWave > 40) { this.mode = 'gather'; for (const s of group) this.ordered.delete(s.id); }
    }
  }
  private centre(l: Squad[]): P {
    // the middle squad, so stragglers don't pull it
    const xs = l.map((s) => s.x).sort((a, b) => a - b), ys = l.map((s) => s.y).sort((a, b) => a - b);
    return { x: xs[l.length >> 1], y: ys[l.length >> 1] };
  }
  /** What a wave goes for: the nearest enemy building it knows, Command Centers a little sooner; else the enemy's start. */
  private target(c: P): P {
    let best: P = this.foe, bd = Infinity;
    for (const b of this.seen.values()) { const p = { x: b.x + b.w / 2, y: b.y + b.h + 0.7 }, d = Math.sqrt(d2(p, c)) - (b.key === 'command' ? 7 : 0) + (b.key === 'campfire' ? 5 : 0); if (d < bd) { bd = d; best = p; } }
    // (nothing of theirs known any more and the start is empty: look at the other places a base could be)
    if (bd === Infinity && this.fog.visibleAt(this.foe.x, this.foe.y)) { const n = this.w.map.n, spots = [...this.g.bushes.keys()].map((k) => ({ x: (k % n) + 0.5, y: Math.floor(k / n) + 1.5 })).filter((p) => !this.fog.visibleAt(p.x, p.y)); if (spots.length) best = spots[Math.floor(this.sec / 25) % spots.length]; }
    const [i, j] = this.w.nearestWalkable(Math.floor(best.x), Math.floor(best.y));
    return { x: i + 0.5, y: j + 0.5 };
  }

  /** Ultimates are never cast on their own: it presses them when a big fight is on. */
  private ultimates(s: Squad, foes: Squad[]) {
    const g = s.g!;
    if (!DATA.species[s.species].hero) return;
    const near = foes.filter((f) => d2(f, s) < 100);
    if (near.length < 3) return;
    g.skills.forEach((id, k) => {
      const sk = SKILLS[id];
      if (!sk || sk.when !== 'never' || g.cd[k] > this.w.tick || g.act) return;
      const at = near.reduce((a, f) => (near.filter((q) => d2(q, f) < 20).length > near.filter((q) => d2(q, a) < 20).length ? f : a));
      this.issue({ t: 'cast', squads: [s.id], slot: k, x: quant(at.x), y: quant(at.y) });
    });
  }
}
