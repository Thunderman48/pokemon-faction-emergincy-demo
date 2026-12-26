// Skills, statuses, passives and held items in a match (wiki/Units-and-Skills.md, wiki/normal/*, wiki/Heroes.md,
// wiki/Party-and-Items.md). Skills are data (src/data/skills.ts): a list of steps this engine runs, with a few special
// steps written out below. Statuses sit on the whole squad, as HP does. "Hit ×2" is twice a normal attack of every member
// at once; an area hits a squad once (wiki). Deterministic: ticks, the match's Rng, id order.
import { canAttack, DATA } from '../data';
import { ECON } from '../data/economy';
import { ITEM_FX } from '../data/itemsFx';
import { PASSIVE_FX as P } from '../data/kits';
import { RESEARCH, VETERAN } from '../data/researchFx';
import { DEBUFFS, DOT, SKILLS, STOPS, TUNE_SKILLS as T, type Op, type Skill, type StatusKind, type To, type ZoneKind } from '../data/skills';
import { STATS } from '../data/stats';
import { dist2, len } from './fmath';
import { rectDist, stageCap, type Game, type ResKind, type Struct } from './game';
import type { HitSource, Member, Order, Squad } from './world';

const TICK = DATA.engine.tickRate, DT = 1 / TICK;
const sec = (s: number) => Math.max(1, Math.round(s * TICK));

export interface Status { k: StatusKind; v: number; until: number; src: number }
/** What a skill is aimed at while its steps run. */
export interface Ctx { id: string; aim: number; x: number; y: number; hit: number[]; mul: number }
/** Something a squad is busy doing: winding up, dashing, a flurry of blows, asleep (Rest). */
export interface Act { kind: 'wind' | 'dash' | 'flurry' | 'rest' | 'air'; left: number; total: number; ctx: Ctx; next: number; vx: number; vy: number; through: number; back: boolean; v: number }
export interface Zone { id: number; z: ZoneKind; x: number; y: number; r: number; team: number; until: number; at: number; v: number; src: number; plate: string; fired: boolean; tx: number; ty: number;
  /** Iron Plate: the squads the orbs locked onto. */
  lock?: number[] }

export class SkillFx {
  /** Work left for after this tick's hits (nothing outlives the tick). */
  private later: (() => void)[] = [];
  constructor(readonly g: Game) {}
  private get w() { return this.g.w; }

  autoDefault(id: string) { const s = SKILLS[id]; return !!s && !s.manual && s.when !== 'never'; }

  // ---------------------------------------------------------------- statuses

  has(sq: Squad, k: StatusKind): boolean { return !!sq.g && sq.g.st.some((s) => s.k === k); }
  /** The strongest of a status on a squad now (0: none). */
  val(sq: Squad, k: StatusKind): number { let v = 0; if (sq.g) for (const s of sq.g.st) if (s.k === k && s.v > v) v = s.v; return v; }
  debuffed(sq: Squad) { return !!sq.g && sq.g.st.some((s) => DEBUFFS.has(s.k)); }
  stopped(sq: Squad) { return !!sq.g && sq.g.st.some((s) => STOPS.has(s.k)); }
  item(sq: Squad): string | null { return sq.g && !this.has(sq, 'noItem') ? sq.g.item : null; }
  private big(sq: Squad) { const s = DATA.species[sq.species] as { hero?: string; megaOf?: string }; return !!s.hero || !!s.megaOf; }
  private ready(sq: Squad, key: string, every: number): boolean { const n = sq.g!.n, t = this.w.tick; if ((n[key] ?? -1) > t) return false; n[key] = t + sec(every); return true; }

  /** Puts a status on a squad, if nothing it has keeps it off. */
  add(sq: Squad, k: StatusKind, v: number, s: number, src: Squad | null, bounced = false) {
    const g = sq.g, w = this.w;
    if (!g || !w.squadById.has(sq.id)) return;
    const bad = DEBUFFS.has(k), foe = !!src && src.team !== sq.team;
    if (bad && k !== 'buildSlow') {
      const it = this.item(sq);
      if (this.has(sq, 'gone') || g.inside) return;
      if (it === 'clearAmulet' && k !== 'taunt') return;
      if (foe && it === 'covertCloak') return;
      if (this.has(sq, 'pure') || (it === 'shedShell' && k === 'root')) return;
      if (g.passive === 'innerFocus' && k === 'stun') return;
      if (g.passive === 'immunity' && (k === 'poison' || k === 'burn' || k === 'leech')) return;
      if (foe && !bounced && g.passive === 'magicBounce' && k !== 'taunt' && this.ready(sq, 'bounceCd', P.magicBounceEvery)) { this.add(src!, k, v, s, sq, true); return; }
      if (foe && !bounced && g.passive === 'synchronize' && k !== 'taunt') this.add(src!, k, v, s, sq, true);
      if (k === 'slow' && g.passive === 'quickFeet') s *= 0.5;
      if (this.aura(sq, 'hydration')) s *= 1 - P.hydration.shorter;
      if (this.big(sq) && (k === 'stun' || k === 'sleep' || k === 'freeze' || k === 'root')) s *= 0.5;
      if (foe && it === 'lumBerry' && this.ready(sq, 'lumCd', ITEM_FX.lumCd * (g.passive === 'gluttonyTank' ? ITEM_FX.gluttonyRecharge : 1))) return;
      if (foe && it === 'mentalHerb' && STOPS.has(k) && this.ready(sq, 'herbCd', ITEM_FX.herbCd)) return;
      if (foe && it === 'whiteHerb' && this.ready(sq, 'herbCd', ITEM_FX.herbCd)) return;
    }
    if (g.passive === 'simple' && k !== 'gone' && k !== 'hidden') v *= 2;
    if (!bad && src && src.team === sq.team && DATA.species[src.species].class === 'supporter') s *= 1 + this.g.tech(src.team, 'longBuffs');
    if (k === 'miss') v *= Math.max(1, sq.members.length);
    const until = w.tick + sec(s), had = g.st.find((q) => q.k === k);
    if (had) { had.v = Math.max(had.v, v); had.until = Math.max(had.until, until); had.src = src?.id ?? 0; }
    else g.st.push({ k, v, until, src: src?.id ?? 0 });
    if (STOPS.has(k) && k !== 'exposed') { if (g.act && g.act.kind !== 'dash') g.act = null; for (const m of sq.members) m.hitTick = -1; }
  }
  drop(sq: Squad, k: StatusKind) { if (sq.g) sq.g.st = sq.g.st.filter((s) => s.k !== k); }
  clear(sq: Squad, all: boolean) { if (sq.g) sq.g.st = sq.g.st.filter((s) => (all ? s.k === 'gone' || s.k === 'exposed' : !DEBUFFS.has(s.k))); }

  /** Is an ally with this aura passive near (itself included)? Its strength: 2 while Vaporeon is in Acid Armor. */
  private aura(sq: Squad, passive: string): number {
    let v = 0;
    for (const o of this.w.squads) if (o.team === sq.team && o.g?.passive === passive && !o.g.inside && dist2(o.x, o.y, sq.x, sq.y) <= T.auraTiles * T.auraTiles) v = Math.max(v, o.g.n.acid && o.g.n.acid > this.w.tick ? 2 : 1);
    return v;
  }

  // ---------------------------------------------------------------- numbers

  /** Can enemies aim at it? */
  targetable(sq: Squad): boolean { const g = sq.g; return !g || (!g.inside && !g.st.some((s) => s.k === 'gone' || s.k === 'hidden')); }

  hpBonus(species: string, team: number): number {
    const c = DATA.species[species]?.class, t = (id: string) => this.g.tech(team, id);
    let v = t('basicDrills');
    if (c === 'worker') v += t('thickCoat');
    else if (c === 'tank') v += t('enduranceTraining') + t('heavyFrame');
    else if (c === 'bruiser') v += t('championTraining');
    else if (c === 'ranged') v -= this.g.has(team, 'glassCannon') ? 0.1 : 0;
    else if (c === 'supporter') v += t('guardianSpirit');
    else if (c === 'assassin') v += t('toughFur');
    return v;
  }
  defOf(sq: Squad): number {
    const c = DATA.species[sq.species]?.class, t = (id: string) => this.g.tech(sq.team, id);
    let d = sq.def + this.val(sq, 'defUp') - this.val(sq, 'defDown');
    if (c === 'tank') d += t('guardDrills') + t('thickHide');
    else if (c === 'bruiser') d += t('ironSkin');
    if (this.item(sq) === 'assaultVest') d += ITEM_FX.assaultVest;
    return Math.max(0, d);
  }
  /** One member's normal hit before the target's Defense. */
  baseHit(sq: Squad): number {
    const c = DATA.species[sq.species]?.class, t = (id: string) => this.g.tech(sq.team, id), b = STATS[sq.species]?.base;
    const flat = c === 'bruiser' ? t('strengthTraining') : c === 'ranged' ? t('aimTraining') + t('glassCannon') + t('sharpshooter') : c === 'assassin' ? t('sharpClaws') + t('finishingFocus') : 0;
    return (sq.atk * (1 + (b ? flat / Math.max(20, b[1], b[3]) : 0))) / 5;
  }
  /** Everything that makes a squad's damage bigger or smaller. */
  power(sq: Squad, target: Squad | null, skill: string | null): number {
    const g = sq.g!, w = this.w, it = this.item(sq);
    let m = (1 + this.val(sq, 'power')) * (1 - Math.min(0.8, this.val(sq, 'weak') * (g.passive === 'scrappySound' ? 0 : 1)));
    m *= 1 + g.rank * RESEARCH.veteranSquads.v * (this.g.has(sq.team, 'veteranSquads') ? 1 : 0);
    if (g.passive === 'guts' && this.debuffed(sq)) m *= 1 + P.guts;
    if (g.passive === 'toxicBoost' && this.has(sq, 'poison')) m *= 1 + P.toxicBoost;
    if (g.passive === 'protectiveMother' && sq.hp < sq.maxHp * P.protectiveMother.below) m *= 1 + P.protectiveMother.v;
    if (g.passive === 'adaptabilityPower' && skill) m *= 1 + P.adaptabilityPower;
    if (g.passive === 'download' && target && g.n.dl === target.id && w.tick - (g.n.dlAt ?? 0) >= P.download.sec * TICK) m *= 1 + P.download.v;
    if (g.passive === 'blaze' && (g.n.blazeUntil ?? 0) > w.tick) m *= 1 + P.blaze.each * (g.n.blaze ?? 0);
    if (g.passive === 'sunAndMoon' || g.kit === 'umbreon') m *= this.sunMoon(sq) ? 1 + P.sunAndMoon : 1;
    if (g.passive === 'multitype') m *= 1 + T.plateAll;
    const hy = this.aura(sq, 'hydration');
    if (hy) m *= 1 + P.hydration.v * hy;
    if (g.passive === 'parentalBond') m *= 1 + P.parentalBond;
    if (it === 'muscleBand') m *= 1 + ITEM_FX.muscleBand;
    else if (it === 'lifeOrb') m *= 1 + ITEM_FX.lifeOrb.v;
    else if (it === 'choiceBand') m *= 1 + ITEM_FX.choiceBand;
    else if (it === 'everstone') m *= 1 + ITEM_FX.everstone;
    else if (it === 'metronome' && target && g.n.mt === target.id) m *= 1 + Math.min(ITEM_FX.metronome.most, ITEM_FX.metronome.each * (g.n.mc ?? 0));
    else if (it === 'punchingGlove' && skill && SKILLS[skill]?.punch) m *= 1 + ITEM_FX.punchingGlove;
    return m;
  }
  /** Espeon with sun-and-moon Synchronize beside an allied Umbreon: both gain. */
  private sunMoon(sq: Squad): boolean {
    const want = sq.g!.kit === 'umbreon' ? 'espeon' : 'umbreon';
    return this.w.squads.some((o) => o !== sq && o.team === sq.team && o.g?.kit === want && (want === 'umbreon' || o.g.passive === 'sunAndMoon') && dist2(o.x, o.y, sq.x, sq.y) <= T.auraTiles * T.auraTiles);
  }

  /** Ticks between two normal attacks. */
  interval(sq: Squad): number {
    const g = sq.g!, c = DATA.species[sq.species]?.class;
    let r = 1 + this.val(sq, 'atkHaste') + this.val(sq, 'swift');
    if (c === 'bruiser') r += this.g.tech(sq.team, 'combatDrills');
    if (c === 'ranged') r += this.g.tech(sq.team, 'steadyAim');
    r *= 1 - Math.min(0.7, this.val(sq, 'atkSlow'));
    if (g.passive === 'slowStart' && !this.has(sq, 'awake')) r *= 0.5;
    return Math.max(4, Math.round(TICK / DATA.combat.attacksPerSecond / r));
  }

  speed(sq: Squad): number {
    const g = sq.g!, st = STATS[sq.species], c = DATA.species[sq.species]?.class, t = (id: string) => this.g.tech(sq.team, id), w = this.w;
    let v = st ? st.move ?? Math.max(2.55, 2.5 + st.base[5] / 100) : DATA.combat.moveTilesPerSecond;
    let m = 1 + this.val(sq, 'haste') + this.val(sq, 'swift');
    if (c === 'assassin') m += t('runningTraining') + t('lightweight');
    if (c === 'worker' && (g.load || g.wood)) m += t('trailPaths');
    if (g.passive === 'quickFeet' && this.debuffed(sq)) m += P.quickFeet;
    if ((g.n.runAway ?? 0) > w.tick) m += P.runAway.v;
    if (g.kit === 'teddiursa' && (g.n.after ?? 0) > w.tick) m += P.afterSkill.v;
    const it = this.item(sq);
    if (it === 'choiceScarf') m += ITEM_FX.choiceScarf;
    if (it === 'smokeBall' && sq.order?.type === 'moveOnly' && w.tick - g.hurtAt < 5 * TICK) m += ITEM_FX.smokeBall;
    if (g.n.home) m += t('homeGround');
    if (g.n.stockpile) m -= 0.2;
    v *= m * (1 - Math.min(0.75, this.val(sq, 'slow')));
    if (g.passive === 'slowStart' && !this.has(sq, 'awake')) v *= 0.2;
    if (this.has(sq, 'root')) v *= 0.02;
    return v;
  }

  workBonus(sq: Squad, what: ResKind | 'build'): number {
    const g = sq.g!, build = what === 'build';
    let v = this.val(sq, 'work');
    if (build) v += this.val(sq, 'buildFast') - this.val(sq, 'buildSlow');
    if (g.passive === 'moody' && build) v += (this.w.tick / TICK) % (P.moody.fastSec + P.moody.slowSec) < P.moody.fastSec ? P.moody.fast : -P.moody.slow;
    if (g.passive === 'gluttonyPick' && what === 'berry') v += P.gluttonyPick;
    if (g.passive === 'technicianTails' && (build || what === 'berry')) v += P.technicianTails;
    if (g.passive === 'technicianFamily') v += P.technicianFamily;
    if (g.kit === 'bunnelby' && (what === 'stone' || what === 'mega')) v += 0.2;
    if (g.kit === 'skwovet' && what === 'berry') v += 0.1;
    if ((g.n.flail ?? 0) > this.w.tick && (what === 'stone' || what === 'mega')) v += 1 - g.stam / ECON.stamina.max;
    return v;
  }
  staminaSave(sq: Squad): number {
    let n = 0;
    for (const o of this.w.squads) if (o.team === sq.team && o.g?.passive === 'friendGuard' && dist2(o.x, o.y, sq.x, sq.y) <= P.friendGuard.r * P.friendGuard.r) n++;
    return Math.min(P.friendGuard.most, n * P.friendGuard.each);
  }

  // ---------------------------------------------------------------- hits

  /** A member's normal attack lands: its damage, or null when it misses. `t` null: a building. */
  strike(m: Member, t: Squad | null): { dmg: number; crit: boolean } | null {
    const sq = m.squad, g = sq.g!, w = this.w, n = g.n;
    const miss = g.st.find((s) => s.k === 'miss');
    if (miss) { if (--miss.v <= 0) this.drop(sq, 'miss'); return null; }
    // Confuse Ray: no randomness, its next attack hits one of its own side
    if (t && this.has(sq, 'confuse')) {
      if ((n.confused = (n.confused ?? 0) + 1) >= sq.members.length) { this.drop(sq, 'confuse'); n.confused = 0; }
      let own: Squad = sq, bd = 64;
      for (const o of w.squads) if (o !== sq && o.team === sq.team && o.members.length) { const d = dist2(o.x, o.y, sq.x, sq.y); if (d < bd) { bd = d; own = o; } }
      w.pendingHits.push({ squadId: own.id, memberId: own.members[0]?.id ?? 0, damage: (this.baseHit(sq) * 100) / (100 + this.defOf(own)), crit: false, x: own.x, y: own.y, src: null });
      return null;
    }
    n.atks = (n.atks ?? 0) + 1;
    if (t) {
      if (n.dl !== t.id) { n.dl = t.id; n.dlAt = w.tick; }
      if (n.mt === t.id) n.mc = (n.mc ?? 0) + 1 / Math.max(1, sq.members.length); else { n.mt = t.id; n.mc = 0; }
    }
    let dmg = this.baseHit(sq) * this.power(sq, t, null), crit = false;
    if ((n.volt ?? 0) >= P.voltCharges) { dmg *= 2; if ((n.voltUse = (n.voltUse ?? 0) + 1) >= sq.members.length) { n.volt = 0; n.voltUse = 0; } }
    // Swords Dance: the sword strikes once with the next attack
    const sword = g.st.find((s) => s.k === 'sword');
    if (sword && t) { dmg += this.baseHit(sq) * this.power(sq, t, 'swordsDance') * sword.v * sq.members.length; this.drop(sq, 'sword'); this.event('swordsDance', sq, 'hit', t.x, t.y, 0); }
    const chance = w.critChance + this.val(sq, 'crit');
    if (chance > 0 && w.rng.next() < chance) { dmg *= DATA.combat.critMultiplier; crit = true; }
    if (this.item(sq) === 'lifeOrb') { const lose = sq.maxHp * ITEM_FX.lifeOrb.pay / Math.max(1, sq.members.length); if (sq.hp > lose + 1) sq.hp -= lose; }
    if (this.item(sq) === 'kingsRock' && t && n.atks % (ITEM_FX.kingsRock.every * Math.max(1, sq.members.length)) === 0) this.add(t, 'stun', 1, ITEM_FX.kingsRock.s, sq);
    if (!t) return { dmg, crit };
    // wide blows and weather attacks reach more than one squad
    const splash = (r: number, share: number, most = 99) => {
      for (const o of this.near(t.x, t.y, r, 1 - sq.team, most + 1)) if (o !== t && most-- > 0) w.pendingHits.push({ squadId: o.id, memberId: o.members[0].id, damage: (dmg * share * 100) / (100 + this.defOf(o)), crit, x: o.x, y: o.y, src: this.source(sq, m, null) });
    };
    if (sq.species === 'regigigas') splash(2.6, 0.7);
    if (g.n.form && (g.n.formUntil ?? 0) > w.tick) { if (g.n.form === 1) splash(1.8, 0.5); else if (g.n.form === 2) splash(3, 0.8, 1); else this.add(t, 'slow', 0.3, 1.5, sq); }
    let def = this.defOf(t);
    if (g.passive === 'scrappy') def *= 1 - P.scrappy;
    return { dmg: (dmg * 100) / (100 + def), crit };
  }

  private source(sq: Squad, m: Member | null, skill: string | null): HitSource {
    const at = m ?? sq.members[0];
    return { id: at?.id ?? 0, species: sq.species, x: at?.x ?? sq.x, y: at?.y ?? sq.y, z: at?.z ?? 0, ranged: sq.g!.ranged && !skill, squad: sq.id, skill: skill ?? undefined };
  }

  /** What gets through to a squad's HP (called by World.damage; the damage is already after Defense). */
  incoming(sq: Squad, amount: number, src: HitSource | null): number {
    const g = sq.g;
    if (!g) return amount;
    if (g.inside || this.has(sq, 'gone')) return 0;
    const n = g.n, w = this.w, skill = !!src?.skill && !src.dot, attack = !!src && !src.skill && !src.dot, it = this.item(sq);
    if (src && !src.dot) {
      const dodge = g.st.find((s) => s.k === 'dodge');
      if (dodge && src.skill !== 'swift' && !(src.squad && w.squadById.get(src.squad) && this.has(w.squadById.get(src.squad)!, 'sure'))) { if (--dodge.v <= 0) this.drop(sq, 'dodge'); return 0; }
      if (attack && it === 'brightPowder' && (n.bp = (n.bp ?? 0) + 1) % ITEM_FX.brightPowderEvery === 0) return 0;
    }
    let m = 1 - Math.min(0.75, this.val(sq, 'guard'));
    m *= 1 + this.val(sq, 'vuln') + (g.evo ? ECON.evolve.vuln : 0);
    if (g.act?.kind === 'rest') m *= g.kit === 'bidoof' ? 1 + DOT.sleepGuardWorker : 0.8;
    if (skill && g.passive === 'thickFat') m *= 1 - P.thickFat;
    if (g.passive === 'fluffy') { if (attack && !src!.ranged) m *= 1 - P.fluffy.less; if (src?.skill === 'burn' || (src?.skill && SKILLS[src.skill]?.fx === 'fire')) m *= 1 + P.fluffy.burn; }
    if (g.passive === 'bulletproof' && ((attack && src!.ranged) || (skill && ['orb', 'bolt', 'beam', 'ring'].includes(SKILLS[src!.skill!]?.fx ?? '')))) m *= 1 - P.bulletproof;
    if (skill && g.passive === 'anticipation' && this.ready(sq, 'antic', P.anticipation.every)) m *= 1 - P.anticipation.v;
    if (it === 'eviolite' && DATA.species[sq.species].evolves.length) m *= 1 - ITEM_FX.eviolite;
    const wa = this.aura(sq, 'waterAbsorb');
    if (wa) m *= 1 - P.waterAbsorb * wa;
    if ((g.passive === 'sunAndMoon' || g.kit === 'umbreon') && this.sunMoon(sq)) m *= 1 - P.sunAndMoon;
    if (g.passive === 'leafGuard' && src && !src.dot) { if (this.foesOn(sq) <= 1) m *= 1 - P.leafGuard; }
    amount *= m;
    if (g.passive === 'slowStart' && src && !src.dot) amount = Math.max(amount * 0.25, amount - T.regigigasFlat);
    // Guard Split: a share goes to the one who linked to it
    const link = g.st.find((s) => s.k === 'half');
    if (link && src && !src.dot) { const o = w.squadById.get(link.src); if (o && o !== sq) { const part = amount * link.v; amount -= part; this.later.push(() => { if (w.squadById.has(o.id)) w.damage(o, part, 0, o.x, o.y, false, { ...src, dot: true, skill: 'guardSplit' }); }); } }
    // Wide Guard's dome, then its own shield
    if (src && !src.dot) for (const z of this.g.zones) {
      if (z.z !== 'dome' || z.team !== sq.team || z.v <= 0 || dist2(z.x, z.y, sq.x, sq.y) > z.r * z.r) continue;
      const take = Math.min(z.v, amount); z.v -= take; amount -= take;
      if (amount <= 0) return 0;
    }
    const sh = g.st.find((s) => s.k === 'shield');
    if (sh) { const take = Math.min(sh.v, amount); sh.v -= take; amount -= take; if (sh.v <= 0) this.drop(sq, 'shield'); }
    if (it === 'focusSash' && sq.hp >= sq.maxHp - 0.5 && amount >= sq.hp && this.ready(sq, 'sash', ITEM_FX.focusSashCd)) amount = sq.hp - sq.mhp * 0.5;
    return amount;
  }

  private foesOn(sq: Squad): number { let n = 0; for (const o of this.w.squads) if (o.team !== sq.team && o.engaged === sq.id) n++; return n; }

  /** After damage went through: what being hit sets off, on both sides. */
  damaged(sq: Squad, amount: number, src: HitSource | null) {
    const g = sq.g, w = this.w, t = w.tick;
    if (!g) return;
    if (t - g.hurtAt > 6 * TICK && t - g.hitAt > 6 * TICK) g.fightAt = t;
    g.hurtAt = t;
    if (!src?.dot && this.has(sq, 'sleep')) this.drop(sq, 'sleep');
    g.n.quiet = t;
    this.drop(sq, 'hidden');
    const it = this.item(sq);
    if (g.passive === 'runAway' && sq.hp < sq.maxHp * P.runAway.below) g.n.runAway = t + sec(P.runAway.s);
    if (g.passive === 'slowStart') g.n.regen = Math.min(T.regigigasRegenMax, (g.n.regen ?? 0) + T.regigigasRegenPerHit);
    if (it === 'sitrusBerry' && sq.hp > 0 && sq.hp < sq.maxHp * ITEM_FX.sitrus.below * (g.passive === 'gluttonyBerry' ? 1.3 : 1) && this.ready(sq, 'sitrus', ITEM_FX.sitrus.cd * (g.passive === 'gluttonyTank' ? ITEM_FX.gluttonyRecharge : 1))) this.later.push(() => this.heal(sq, sq.maxHp * ITEM_FX.sitrus.v, null));
    const a = src?.squad ? w.squadById.get(src.squad) : undefined;
    if (!a?.g || a === sq || !src) return;
    if (t - a.g.hitAt > 6 * TICK && t - a.g.hurtAt > 6 * TICK) a.g.fightAt = t;
    a.g.hitAt = t; a.g.n.quiet = t;
    if (src.dot) return;
    if (src.skill) { if (g.passive === 'voltAbsorb') g.n.volt = Math.min(P.voltCharges, (g.n.volt ?? 0) + 1); }
    else {
      this.drop(a, 'hidden');
      if (!src.ranged) {
        if (g.passive === 'cuteCharm') this.add(a, 'atkSlow', P.cuteCharm.v, P.cuteCharm.s, sq);
        if (g.passive === 'cuteCharmWeak') this.add(a, 'weak', P.cuteCharm.v, P.cuteCharm.s, sq);
        if (g.passive === 'flameBody') this.add(a, 'burn', 1, 3, sq);
        if (it === 'rockyHelmet' && this.item(a) !== 'punchingGlove') this.later.push(() => { if (w.squadById.has(a.id)) w.damage(a, amount * ITEM_FX.rockyHelmet, 0, a.x, a.y, false, { ...this.source(sq, null, 'rockyHelmet'), dot: true }); });
      }
      if (a.g.passive === 'pixilate') { const o = this.lowest(a, 7); if (o) this.heal(o, amount * P.pixilateHeal, a); }
    }
    let steal = 0;
    if (this.item(a) === 'shellBell') steal += ITEM_FX.shellBell;
    if (DATA.species[a.species].class === 'bruiser') steal += this.g.tech(a.team, 'lifeStealStyle');
    if (steal) this.heal(a, amount * steal, null);
    if (sq.hp <= 0 && (a.g.n.spooky ?? 0) > t && !this.big(sq)) this.later.push(() => { const s = w.addSquad(sq.species, a.team, sq.x, sq.y); s.g!.until = t + sec(10); s.g!.auto = s.g!.auto.map(() => true); });
  }

  /** One of a squad's members fainted. */
  killed(sq: Squad, src: HitSource | null) {
    const a = src?.squad ? this.w.squadById.get(src.squad) : undefined;
    if (!a?.g || a.team === sq.team) return;
    a.g.kills++; this.g.tg[a.team].stats.kills++;
    if (this.item(a) === 'amuletCoin') this.w.teams[a.team].res[0] += ITEM_FX.amuletCoin;
    a.g.rank = Math.min(VETERAN.ranks, Math.floor(a.g.kills / VETERAN.kills));
  }

  heal(sq: Squad, amount: number, by: Squad | null) {
    if (!sq.g || sq.g.inside || amount <= 0 || !this.w.squadById.has(sq.id)) return;
    if (by) {
      amount *= 1 + this.g.tech(by.team, 'firstAidTraining') + this.g.tech(by.team, 'strongHeals');
      if (this.item(by) === 'bigRoot') amount *= 1 + ITEM_FX.bigRoot;
      if (by.g!.passive === 'naturalCure' && by !== sq) this.add(sq, 'regen', P.naturalCure.v, P.naturalCure.s, by);
    } else if (this.item(sq) === 'bigRoot') amount *= 1 + ITEM_FX.bigRoot;
    const before = sq.hp;
    this.w.heal(sq, amount);
    if (sq.hp - before >= sq.maxHp * 0.02) this.w.events.push({ t: 'heal', squadId: sq.id, amount: sq.hp - before, x: sq.x, y: sq.y, z: sq.members[0]?.z ?? 0 });
  }

  // ---------------------------------------------------------------- finding squads

  /** Squads of a team (-1: any) with a member within r of a point, in id order. */
  near(x: number, y: number, r: number, team: number, most = 999): Squad[] {
    const out: Squad[] = [];
    for (const s of this.w.squads) {
      if ((team >= 0 && s.team !== team) || !s.members.length || Math.abs(s.x - x) > r + 6 || Math.abs(s.y - y) > r + 6) continue;
      if (s.members.some((m) => dist2(m.x, m.y, x, y) <= r * r)) { out.push(s); if (out.length >= most) break; }
    }
    return out;
  }
  private lowest(sq: Squad, r: number, below = 0.98): Squad | null {
    let best: Squad | null = null, bf = below;
    for (const o of this.near(sq.x, sq.y, r, sq.team)) { if (o.g!.evo) continue; const f = o.hp / o.maxHp; if (f < bf) { bf = f; best = o; } }
    return best;
  }
  /** Gap between a squad and another (nearest members). */
  gap(a: Squad, b: Squad): number { let best = Infinity; for (const m of a.members) for (const e of b.members) { const d = dist2(m.x, m.y, e.x, e.y); if (d < best) best = d; } return Math.max(0, Math.sqrt(best) - this.w.br(a.species) - this.w.br(b.species)); }

  private event(id: string, sq: Squad, ph: 'cast' | 'hit', tx: number, ty: number, r: number) {
    const map = this.w.map;
    this.w.events.push({ t: 'skill', id, squadId: sq.id, ph, x: sq.x, y: sq.y, z: map.heightAt(sq.x, sq.y), tx, ty, tz: map.heightAt(tx, ty), r });
  }

  // ---------------------------------------------------------------- using skills

  /** Why skill `slot` can't be used now ('' when it can). */
  locked(sq: Squad, slot: number): string {
    const g = sq.g!, id = g.skills[slot], hero = !!(DATA.species[sq.species] as { hero?: string }).hero;
    if (!id || !SKILLS[id]) return 'none';
    if (slot >= stageCap(sq.species)) return 'stage';
    if (!hero && slot > 0 && this.g.skillLevel(sq.team, this.line(sq)) < slot + 1) return 'research';
    const it = this.item(sq), s = SKILLS[id];
    if (it === 'choiceBand' || it === 'choiceScarf') return 'choice';
    if (it === 'assaultVest' && !s.do.some((o) => o.o === 'hit' || (o.o === 'fn' && ['flurry', 'zapCannon', 'weatherBall', 'echo', 'uproar', 'iceShard', 'superFang', 'foulPlay', 'highJumpKick', 'crushGrip', 'drainingKiss', 'sheerCold', 'judgment', 'shadowForce'].includes(o.f)) || (o.o === 'zone' && o.z === 'future'))) return 'vest';
    if (this.has(sq, 'silence')) return 'silence';
    return '';
  }
  private line(sq: Squad) { const s = DATA.species[sq.species] as { megaOf?: string; line: string[] }; return s.megaOf ? DATA.species[s.megaOf].line[0] : s.line[0]; }

  /** Uses a skill now, if it can. Range is checked by the caller. */
  cast(sq: Squad, slot: number, aim: Squad | null, x: number, y: number): boolean {
    const g = sq.g!, id = g.skills[slot], s = SKILLS[id], w = this.w, t = w.tick;
    if (!s || this.locked(sq, slot) || g.cd[slot] > t || g.act || g.evo || g.inside || this.stopped(sq)) return false;
    if (s.do.some((o) => (o.o === 'dash' && o.how !== 'back') || (o.o === 'fn' && ['bounce', 'highJumpKick', 'leap'].includes(o.f))) && this.heavy(sq)) return false;
    if (id === 'lastResort' && !g.n.usedFirst) return false;
    if (id === 'iceShard' && !(g.n.shards > 0)) return false;
    if ((id === 'stuffCheeks' || id === 'fling' || id === 'batonPass') && !g.load) return false;
    g.cd[slot] = t + sec(s.cd);
    const it = this.item(sq);
    if (slot === 0) g.n.usedFirst = 1; else if (id === 'lastResort') g.n.usedFirst = 0;
    this.drop(sq, 'hidden'); g.n.quiet = t; g.n.after = t + sec(P.afterSkill.s);
    if (g.passive === 'blaze') { g.n.blaze = (g.n.blazeUntil ?? 0) > t ? Math.min(P.blaze.most, (g.n.blaze ?? 0) + 1) : 1; g.n.blazeUntil = t + sec(P.blaze.sec); }
    // Lock-On and Helping Hand: the next damaging skill
    let mul = 1;
    if (s.do.some((o) => o.o === 'hit' || o.o === 'fn')) { const p = this.val(sq, 'nextPower') + this.val(sq, 'sure'); if (p && id !== 'lockOn') { mul += p; if (id !== 'zapCannon') this.drop(sq, 'sure'); this.drop(sq, 'nextPower'); } }
    const ctx: Ctx = { id, aim: aim?.id ?? 0, x, y, hit: [], mul };
    for (const m of sq.members) { m.atkStart = t; m.atkScale = 1; m.hitTick = -1; m.cooldown = Math.max(m.cooldown, 8); if (x !== m.x || y !== m.y) { m.fx = x - m.x; m.fy = y - m.y; } }
    this.event(id, sq, 'cast', x, y, s.area ?? 0);
    if (s.sound && it === 'throatSpray') this.add(sq, 'power', ITEM_FX.throatSpray.v, ITEM_FX.throatSpray.s, sq);
    const quick = it === 'quickClaw' && (g.n.qc = (g.n.qc ?? 0) + 1) % ITEM_FX.quickClawEvery === 0;
    if (s.wind && !quick && !(id === 'solarBlade' && this.g.zones.some((z) => z.z === 'sun' && dist2(z.x, z.y, sq.x, sq.y) <= z.r * z.r))) g.act = { kind: 'wind', left: sec(s.wind), total: sec(s.wind), ctx, next: 0, vx: 0, vy: 0, through: 0, back: false, v: 0 };
    else this.run(sq, ctx, 0);
    return true;
  }

  /** Runs a skill's steps from `from`; a dash or a flurry pauses them until it is done. */
  private run(sq: Squad, ctx: Ctx, from: number) {
    const s: Skill = SKILLS[ctx.id], w = this.w;
    for (let k = from; k < s.do.length; k++) {
      if (!w.squadById.has(sq.id)) return;
      const o = s.do[k], aim = w.squadById.get(ctx.aim) ?? null;
      switch (o.o) {
        case 'hit': this.hit(sq, ctx, o); break;
        case 'st': for (const q of this.who(sq, ctx, o.to, (o.r ?? 5) * (DEBUFFS.has(o.k) ? 1 : this.care(sq)))) if (!(o.k === 'taunt' && q.g!.evo)) this.add(q, o.k, o.v ?? 1, o.s, sq); if (o.k === 'gone' && ctx.id === 'acidArmor') sq.g!.n.acid = w.tick + sec(o.s); break;
        case 'heal': { const wide = this.care(sq); for (const q of o.to === 'lowest' ? [this.lowest(sq, 7) ?? sq] : this.who(sq, ctx, o.to, (o.r ?? 5) * wide)) this.heal(q, q.maxHp * o.v * (this.val(sq, 'power') && sq.g!.kit === 'sylveon' ? 1.3 : 1) * (this.big(q) ? 0.6 : 1), sq); break; }
        case 'clear': for (const q of this.who(sq, ctx, o.to, o.r ?? 5)) this.clear(q, o.what === 'all'); break;
        case 'pay': { const lose = Math.min(sq.hp - 1, sq.maxHp * o.v); if (lose > 0) { sq.hp -= lose; while (sq.members.length > Math.max(1, Math.ceil(sq.hp / sq.mhp - 1e-9))) w.faint(sq.members[sq.members.length - 1]); } break; }
        case 'zone': {
          const wide = ['wish', 'aqua', 'misty', 'trick'].includes(o.z) ? this.care(sq) : 1, delay = o.delay ? sec(o.delay) : 0;
          this.g.zones.push({ id: w.nextId++, z: o.z, x: ctx.x, y: ctx.y, r: o.r * wide, team: sq.team, until: w.tick + delay + sec(o.s), at: delay ? w.tick + delay : 0, v: o.v ?? 0, src: sq.id, plate: '', fired: false, tx: 0, ty: 0 });
          if (['sun', 'rain', 'snow'].includes(o.z)) { sq.g!.n.form = o.z === 'sun' ? 1 : o.z === 'rain' ? 2 : 3; sq.g!.n.formUntil = w.tick + sec(10); }
          break;
        }
        case 'dash': { if (this.dash(sq, ctx, o, aim, k + 1)) return; break; }
        case 'fn': if (this.special(sq, ctx, o, aim, k + 1)) return; break;
      }
    }
    this.event(ctx.id, sq, 'hit', ctx.x, ctx.y, s.area ?? 0);
  }

  /** Wide Care: supporters' heals and buffs reach wider. */
  private care(sq: Squad) { return DATA.species[sq.species].class === 'supporter' ? 1 + this.g.tech(sq.team, 'wideCare') : 1; }

  private who(sq: Squad, ctx: Ctx, to: To, r: number): Squad[] {
    const w = this.w, q = (id: number) => w.squadById.get(id);
    switch (to) {
      case 'self': return [sq];
      case 'aim': { const a = q(ctx.aim); return a ? [a] : []; }
      case 'hit': return ctx.hit.map(q).filter((s): s is Squad => !!s);
      case 'allies': return this.near(sq.x, sq.y, r, sq.team);
      case 'enemies': return this.near(sq.x, sq.y, r, 1 - sq.team).filter((s) => this.targetable(s));
      case 'alliesAt': return this.near(ctx.x, ctx.y, r, sq.team);
      case 'enemiesAt': return this.near(ctx.x, ctx.y, r, 1 - sq.team);
    }
  }

  /** Damage of one skill hit on one squad: ×x of a normal attack of every member. */
  strikeSkill(sq: Squad, t: Squad, ctx: Ctx, x: number, crit = 0): number {
    const w = this.w, g = sq.g!, dead = DATA.species[sq.species].class === 'worker';
    if (dead) return 0;
    let dmg = this.baseHit(sq) * sq.members.length * x * this.power(sq, t, ctx.id) * ctx.mul, c = false;
    const chance = crit + this.val(sq, 'crit') + w.critChance;
    if (chance > 0 && w.rng.next() < chance) { dmg *= DATA.combat.critMultiplier; c = true; }
    let def = this.defOf(t);
    if (g.passive === 'scrappy') def *= 1 - P.scrappy;
    if (SKILLS[ctx.id]?.sound && t.g?.passive === 'soundproof') return 0;
    if (this.has(t, 'gone')) return 0;
    const before = t.hp, m = this.nearest(t, sq.x, sq.y);
    if (!ctx.hit.includes(t.id)) ctx.hit.push(t.id);
    if (!x) return 0; // (a skill that only reaches them: its statuses follow)
    w.damage(t, (dmg * 100) / (100 + def), m?.id ?? 0, t.x, t.y, c, this.source(sq, null, ctx.id));
    return before - Math.max(0, t.hp);
  }
  private nearest(t: Squad, x: number, y: number): Member | null { let b: Member | null = null, bd = Infinity; for (const m of t.members) { const d = dist2(m.x, m.y, x, y); if (d < bd) { bd = d; b = m; } } return b; }

  private hit(sq: Squad, ctx: Ctx, o: Extract<Op, { o: 'hit' }>) {
    const w = this.w, foe = 1 - sq.team, aim = w.squadById.get(ctx.aim);
    let list: Squad[] = [];
    const ux = ctx.x - sq.x, uy = ctx.y - sq.y, ul = len(ux, uy) || 1;
    if (o.around) list = this.near(sq.x, sq.y, o.around, o.all ? -1 : foe);
    else if (o.cone) list = this.near(sq.x, sq.y, o.cone, foe).filter((s) => s.members.some((m) => { const dx = m.x - sq.x, dy = m.y - sq.y, d = len(dx, dy); return d < 0.8 || (dx * ux + dy * uy) / (d * ul) >= T.coneCos; }));
    else if (o.line) list = this.near(sq.x, sq.y, o.line, foe).filter((s) => s.members.some((m) => { const dx = m.x - sq.x, dy = m.y - sq.y, f = (dx * ux + dy * uy) / ul; return f > -0.5 && f < o.line! && Math.abs(dx * uy - dy * ux) / ul <= T.lineWidth + 0.4; }));
    else if (o.r) list = this.near(ctx.x, ctx.y, o.r, foe);
    else if (aim && aim.team !== sq.team) list = [aim];
    if (o.all && sq.g!.passive !== 'soundproof' && !list.includes(sq)) list.push(sq);
    let x = o.x;
    for (const t of list) {
      if (!w.squadById.has(t.id)) continue;
      let k = x;
      if (o.ifAtk && (t.engaged || t.g!.act)) { k = o.ifAtk; for (const m of t.members) { m.hitTick = -1; m.cooldown = Math.max(m.cooldown, 10); } if (t.g!.act?.kind === 'wind') t.g!.act = null; }
      let times = 1;
      if (o.hits) times = this.item(sq) === 'loadedDice' ? o.hits[1] : o.hits[0] + w.rng.int(o.hits[1] - o.hits[0] + 1);
      let done = 0;
      for (let q = 0; q < times && w.squadById.has(t.id); q++) done += this.strikeSkill(sq, t, ctx, k, o.crit ?? 0);
      if (o.drain && done > 0) this.heal(sq, done * o.drain, sq);
      if (o.push && w.squadById.has(t.id)) this.push(t, sq.x, sq.y, o.push);
    }
    // areas and plain hits hurt buildings too (half as much)
    if (o.r || o.around || o.cone) {
      const cx = o.r ? ctx.x : sq.x, cy = o.r ? ctx.y : sq.y, r = o.r ?? o.around ?? o.cone!;
      for (const b of [...this.g.structs]) if (b.team === foe && x && rectDist(cx, cy, b) <= r * 0.8) this.g.hitStruct(b, this.baseHit(sq) * sq.members.length * x * 0.5, b.x + b.w / 2, b.y + b.h / 2, sq.team, this.source(sq, null, ctx.id));
    }
  }

  /** Knocks a squad back from a point (not heroes, Megas, or one that can't be pushed). */
  push(t: Squad, x: number, y: number, tiles: number) {
    if (this.big(t) || this.has(t, 'noPush')) return;
    for (const m of t.members) {
      const dx = m.x - x, dy = m.y - y, d = len(dx, dy) || 1;
      for (let s = 0; s < 8; s++) this.w.tryMove(m, ((dx / d) * tiles) / 8, ((dy / d) * tiles) / 8);
      m.gx = m.x; m.gy = m.y; m.hitTick = -1; m.z = this.w.map.heightAt(m.x, m.y);
    }
  }

  /** Gravity: nobody inside can dash or jump (the Arceus that called it can). */
  private heavy(sq: Squad) { return this.g.zones.some((z) => z.z === 'gravity' && z.src !== sq.id && dist2(z.x, z.y, sq.x, sq.y) <= z.r * z.r); }

  private dash(sq: Squad, ctx: Ctx, o: Extract<Op, { o: 'dash' }>, aim: Squad | null, next: number): boolean {
    let dx: number, dy: number, dist: number, speed = T.dashSpeed;
    if (o.how === 'back') {
      // away from the enemies near (Volt Switch: toward the side with the fewest)
      let ex = 0, ey = 0, n = 0;
      for (const e of this.near(sq.x, sq.y, 6, 1 - sq.team)) { ex += e.x; ey += e.y; n++; }
      if (!n) return false;
      dx = sq.x - ex / n; dy = sq.y - ey / n; dist = o.len ?? 3; speed = T.backSpeed;
    } else if (o.how === 'line') { dx = ctx.x - sq.x; dy = ctx.y - sq.y; dist = o.len ?? 6; }
    else {
      const tx = aim ? aim.x : ctx.x, ty = aim ? aim.y : ctx.y;
      dx = tx - sq.x; dy = ty - sq.y;
      dist = Math.max(0, len(dx, dy) - (aim ? this.w.br(sq.species) + this.w.br(aim.species) + 0.35 : 0));
    }
    const l = len(dx, dy);
    if (l < 1e-6 || dist < 0.15) return false;
    if (this.heavy(sq)) return false;
    const left = Math.max(1, Math.round((dist / speed) * TICK));
    sq.g!.act = { kind: 'dash', left, total: left, ctx, next, vx: (dx / l) * speed, vy: (dy / l) * speed, through: o.through ?? 0, back: o.how === 'back', v: 0 };
    return true;
  }

  // ---------------------------------------------------------------- the special steps

  /** Returns true when the squad got busy (the steps after it run when it is done). */
  private special(sq: Squad, ctx: Ctx, o: Extract<Op, { o: 'fn' }>, aim: Squad | null, next: number): boolean {
    const g = sq.g!, w = this.w, G = this.g, t = w.tick, v = o.v ?? 0, map = w.map;
    const busy = (kind: Act['kind'], s: number, val = 0) => { g.act = { kind, left: sec(s), total: sec(s), ctx, next, vx: 0, vy: 0, through: 0, back: false, v: val }; return true; };
    const steal = (from: number) => { const r = w.teams[from].res, n = Math.min(v * 1.5, r[0]); r[0] -= n; w.teams[sq.team].res[0] += n; w.events.push({ t: 'deposit', team: sq.team, res: 0, n: Math.round(n), x: sq.x, y: sq.y, z: sq.members[0]?.z ?? 0 }); };
    switch (o.f) {
      // ---- workers
      case 'flee': {
        const e = this.near(sq.x, sq.y, 8, 1 - sq.team).filter((q) => canAttack(q.species));
        const d = G.dropOff(sq);
        if (!e.length) return false;
        let ax = 0, ay = 0; for (const q of e) { ax += q.x; ay += q.y; }
        ax = sq.x - ax / e.length; ay = sq.y - ay / e.length;
        const al = len(ax, ay) || 1;
        // toward home if that leads away from them, else straight away
        let tx = sq.x + (ax / al) * 7, ty = sq.y + (ay / al) * 7;
        if (d) { const hx = d.x + d.w / 2 - sq.x, hy = d.y + d.h + 1 - sq.y; if (hx * ax + hy * ay > 0) { tx = d.x + d.w / 2; ty = d.y + d.h + 1; } }
        const job = g.job, back = g.back, [fx, fy] = G.freeNear(tx, ty, sq);
        if (!job) w.orderMoveOnly([sq], fx, fy);
        else { g.back = back; w.pathTo([sq], fx, fy, () => {}, true); if (g.ph === 'work') { g.ph = 'go'; } g.t = 1; }
        return false;
      }
      case 'nap': return busy('rest', o.s ?? 6, -v);
      case 'superpower': { const b = g.job?.k === 'build' ? G.struct(g.job.b) : undefined; if (b) G.build(b, v); return false; }
      case 'cut': { if (g.job?.k !== 'build') return false; g.n.cut = 1; if (g.ph === 'chop') { g.t = 1; g.n.cut = 0; } return false; } // (the next tree falls in one chop; its wood is carried as always)
      case 'stockpile': g.n.stockpile = 1; return false;
      case 'stuffCheeks': if (g.load) { g.load.n = Math.ceil(g.load.n * 0.5); this.heal(sq, sq.maxHp * v, null); g.stam = Math.min(ECON.stamina.max, g.stam + v * ECON.stamina.max); } return false;
      case 'push': for (const e of this.near(sq.x, sq.y, o.r ?? 3, 1 - sq.team)) this.push(e, sq.x, sq.y, v); return false;
      case 'bulletSeed': { let best = -1, low = 0.5; for (const [k, amt] of G.bushes) if (G.tileD2(k, sq.x, sq.y) < 36 && amt / ECON.bush.max < low) { low = amt / ECON.bush.max; best = k; } if (best >= 0) { G.bushes.set(best, Math.min(ECON.bush.max, G.bushes.get(best)! + ECON.bush.max * 0.3)); G.changed.push(best); } return false; }
      case 'batonPass': {
        if (!g.load) return false;
        const o2 = this.near(sq.x, sq.y, o.r ?? 6, sq.team).find((q) => q !== sq && q.g!.job?.k === 'gather' && q.g!.ph === 'back' && q.g!.load?.res === g.load!.res && q.g!.load!.n <= G.tripOf(q, q.g!.load!.res).n);
        if (!o2) return false;
        o2.g!.load!.n += g.load.n; g.load = null;
        if (g.job?.k === 'gather') G.setJob(sq, g.job);
        return false;
      }
      case 'leap': {
        // over a building to its other side, or straight away from danger
        const e = this.near(sq.x, sq.y, 8, 1 - sq.team)[0], ax = e ? sq.x - e.x : 0, ay = e ? sq.y - e.y : 1, al = len(ax, ay) || 1;
        const [fx, fy] = G.freeNear(sq.x + (ax / al) * v, sq.y + (ay / al) * v, sq), dx = fx - sq.x, dy = fy - sq.y;
        for (const m of sq.members) { const [i, j] = map.tileAt(m.x + dx, m.y + dy); if (map.inside(i, j) && map.walkable(i, j)) { m.x += dx; m.y += dy; } else { m.x = fx; m.y = fy; } m.gx = m.x; m.gy = m.y; m.z = map.heightAt(m.x, m.y); }
        sq.x = fx; sq.y = fy; if (g.job) g.t = 1;
        return false;
      }
      case 'fling': { const d = G.dropOff(sq); if (g.load && d && rectDist(sq.x, sq.y, d) <= (o.r ?? 14)) { G.deposit(sq, d); if (g.job?.k === 'gather') G.setJob(sq, g.job); } return false; }
      case 'tired': G.tire(sq, v); return false;
      case 'flail': g.n.flail = t + sec(o.s ?? 8); return false;
      case 'fillLoad': if (g.job?.k === 'gather' && g.ph === 'work' && g.job.res !== 'mega') g.t = Math.min(g.t, 1); else if (g.ph === 'chop') g.t = 1; return false;
      case 'quakeLoads': for (const q of this.near(sq.x, sq.y, o.r ?? 8, sq.team)) if (q.g!.job?.k === 'gather' && q.g!.job.res === 'stone' && q.g!.ph === 'work') q.g!.t = Math.max(1, Math.round(q.g!.t * (1 - v * 2))); return false;
      case 'extraMembers': { const n = G.sizeOf(sq.species) + v; if (sq.slots.length < n) { w.resize(sq, n); g.n.extra = t + sec(o.s ?? 15); } return false; }
      // ---- fighters
      case 'restSelf': return busy('rest', o.s ?? 3, v);
      case 'guardSplit': if (aim && aim !== sq) this.add(aim, 'half', v, o.s ?? 6, sq); return false;
      case 'stackPower': { g.n.pup = (g.n.pupUntil ?? 0) > t ? Math.min(3, (g.n.pup ?? 0) + 1) : 1; g.n.pupUntil = t + sec(o.s ?? 12); this.drop(sq, 'power'); this.add(sq, 'power', v * g.n.pup, o.s ?? 12, sq); return false; }
      case 'echo': { g.n.echo = (g.n.echoUntil ?? 0) > t ? Math.min(3, (g.n.echo ?? 0) + 1) : 0; g.n.echoUntil = t + sec(14); this.hit(sq, ctx, { o: 'hit', x: 1.5 * (1 + 0.25 * g.n.echo), cone: 4 }); return false; }
      case 'uproar': g.act = { kind: 'flurry', left: sec(o.s ?? 3), total: sec(o.s ?? 3), ctx, next, vx: 0, vy: 0, through: 0, back: false, v }; g.n.coneFlurry = 1; return true;
      case 'flurry': g.n.coneFlurry = 0; return busy('flurry', o.s ?? 1.5, v);
      case 'hopOutLater': g.act = null; this.add(sq, 'defDown', 30, 3, sq); return this.dash(sq, ctx, { o: 'dash', how: 'back', len: v }, aim, next);
      case 'helpingHand': { const buff = (q: Squad) => this.add(q, 'nextPower', v, o.s ?? 12, sq); if (sq.species === 'audinoMega') { for (const q of this.near(aim?.x ?? sq.x, aim?.y ?? sq.y, 4, sq.team)) if (q !== sq) buff(q); } else if (aim) buff(aim); return false; }
      case 'triAttack': { const k = (g.n.tri = ((g.n.tri ?? 0) + 1) % 3); if (aim && w.squadById.has(aim.id)) this.add(aim, (['stun', 'burn', 'slow'] as const)[k], k === 2 ? 0.35 : 1, k === 0 ? 0.8 : 3, sq); return false; }
      case 'zapCannon': { const sure = this.has(sq, 'sure'); this.drop(sq, 'sure'); G.zones.push({ id: w.nextId++, z: 'rift', x: sq.x, y: sq.y, r: 0.9, team: sq.team, until: t + sec(2.2), at: 0, v, src: sq.id, plate: sure ? 'sure' : 'zap', fired: false, tx: sure ? ctx.aim : ctx.x, ty: ctx.y }); (G.zones[G.zones.length - 1] as Zone & { mul: number }).mul = ctx.mul; return false; }
      case 'weatherBall': { const on = (g.n.formUntil ?? 0) > t; if (on) this.hit(sq, { ...ctx, x: aim?.x ?? ctx.x, y: aim?.y ?? ctx.y }, { o: 'hit', x: 3, r: 1.8 }); else this.hit(sq, ctx, { o: 'hit', x: 2 }); return false; }
      case 'bounce': this.add(sq, 'gone', 1, o.s ?? 1, sq); if (aim) { const d = this.dash(sq, ctx, { o: 'dash', how: 'to' }, aim, next); if (d && g.act) { const a = g.act as Act, k = a.left / sec(o.s ?? 1); a.vx *= k; a.vy *= k; a.left = a.total = sec(o.s ?? 1); a.kind = 'dash'; return true; } } return busy('air', o.s ?? 1);
      case 'highJumpKick': {
        if (aim && this.targetable(aim) && this.gap(sq, aim) <= 5) { ctx.hit = []; if (!g.n.hjk) { g.n.hjk = 1; if (this.dash(sq, ctx, { o: 'dash', how: 'to' }, aim, next - 1)) return true; } g.n.hjk = 0; this.strikeSkill(sq, aim, ctx, v); }
        else { g.n.hjk = 0; w.damage(sq, sq.maxHp * 0.15, 0, sq.x, sq.y, false, null); }
        return false;
      }
      case 'thief': { const it = aim?.g?.item; if (aim && it && w.squadById.has(aim.id)) { this.add(aim, 'noItem', 1, o.s ?? 8, sq); if (!g.n.stolen) { g.n.stolen = t + sec(o.s ?? 8); g.n.hadItem = g.item ? 1 : 0; (g as { own?: string | null }).own = g.item; g.item = it; } } return false; }
      case 'covet': if (!aim) {
        const b = G.structs.find((q) => q.team !== sq.team && rectDist(ctx.x, ctx.y, q) < 0.6);
        if (b) { G.hitStruct(b, this.baseHit(sq) * sq.members.length * 1.5 * this.power(sq, null, ctx.id) * ctx.mul, ctx.x, ctx.y, sq.team, this.source(sq, null, ctx.id)); steal(b.team); }
      } else if (aim && DATA.species[aim.species].class === 'worker') steal(aim.team); return false;
      case 'superFang': if (aim) { const part = Math.min(aim.hp * v, this.big(aim) ? 250 : Infinity); ctx.hit.push(aim.id); w.damage(aim, part, 0, aim.x, aim.y, false, this.source(sq, null, ctx.id)); } return false;
      case 'lastResort': return false;
      case 'drainingKiss': if (aim) { const d = this.strikeSkill(sq, aim, ctx, v), q = this.lowest(sq, 8); if (q && d > 0) this.heal(q, d, sq); } return false;
      case 'ribbonLink': if (aim) this.add(aim, 'regen', v, o.s ?? 8, sq); return false;
      case 'foulPlay': if (aim) { const own = sq.atk; sq.atk = Math.max(own * 0.6, aim.atk * (aim.members.length / Math.max(1, sq.members.length))); this.strikeSkill(sq, aim, ctx, v); sq.atk = own; } return false;
      case 'iceShard': if (aim) { const n = g.n.shards ?? 0; g.n.shards = 0; this.strikeSkill(sq, aim, ctx, n); } return false;
      case 'sheerCold': if (aim && !this.big(aim) && aim.hp <= aim.maxHp * v) { ctx.hit.push(aim.id); w.damage(aim, aim.hp + 1, 0, aim.x, aim.y, true, this.source(sq, null, ctx.id)); } return false;
      // ---- heroes
      case 'crushGrip': if (aim) this.strikeSkill(sq, aim, ctx, 2 + 4 * (aim.hp / aim.maxHp)); return false;
      case 'makeRegi': { const sp = ['regirock', 'regice', 'registeel'][v], [x, y] = G.freeNear(sq.x + 2, sq.y + 2, sq), s = w.addSquad(sp, sq.team, x, y); s.g!.until = t + sec(o.s ?? 30); for (const m of s.members) w.events.push({ t: 'sendOut', squadId: s.id, memberId: m.id }); return false; }
      case 'judgment': {
        const plate = this.plateOf(sq), near = plate === 'earth', r = (o.r ?? 3) * (plate === 'flame' || plate === 'stone' ? 1.4 : plate === 'fist' ? 0.6 : near ? 1.8 : 1);
        G.zones.push({ id: w.nextId++, z: 'judge', x: near ? sq.x : ctx.x, y: near ? sq.y : ctx.y, r, team: sq.team, until: t + sec(plate === 'stone' ? 2.6 : 1.5), at: t + sec(plate === 'stone' ? 2 : 1.1), v: v * (plate === 'draco' ? 2 : plate === 'stone' || near ? 1.5 : plate === 'insect' ? 0.75 : 1), src: sq.id, plate, fired: false, tx: ctx.aim, ty: 0, ...(plate === 'iron' ? { lock: this.near(ctx.x, ctx.y, r, 1 - sq.team).map((q) => q.id) } : {}) });
        // Insect Plate: the orbs split into smaller shots that keep raining over a wider scatter
        if (plate === 'insect') { const z = G.zones[G.zones.length - 1]; z.v = v * T.insect.each; for (let k = 1; k < T.insect.shots; k++) { const [ox, oy] = T.insect.at[k % T.insect.at.length]; G.zones.push({ ...z, id: w.nextId++, x: z.x + ox * r * 0.5, y: z.y + oy * r * 0.5, at: z.at + sec(k * T.insect.gap), until: z.until + sec(k * T.insect.gap) }); } }
        if (plate === 'blank') { const s = g.skills.indexOf('judgment'); if (s >= 0) g.cd[s] = t + sec(SKILLS.judgment.cd / 2); }
        return false;
      }
      case 'rift': { const l = len(ctx.x - sq.x, ctx.y - sq.y) || 1; G.zones.push({ id: w.nextId++, z: 'rift', x: sq.x, y: sq.y, r: 1, team: sq.team, until: t + sec(o.s ?? 5), at: 0, v: 0, src: sq.id, plate: '', fired: false, tx: sq.x + ((ctx.x - sq.x) / l) * 11, ty: sq.y + ((ctx.y - sq.y) / l) * 11 }); return false; }
      case 'shadowForce': this.add(sq, 'gone', 1, o.s ?? 2, sq); return busy('air', o.s ?? 2, v);
      default: return false;
    }
  }

  /** How far a skill reaches for this squad (the Sky Plate's Judgment reaches farther). */
  rangeOf(sq: Squad, id: string): number { const r = SKILLS[id]?.range ?? 0; return id === 'judgment' && this.plateOf(sq) === 'sky' ? r * T.skyRange : r; }

  plateOf(sq: Squad): string { const k = sq.g!.n.plate ?? 0; return k > 0 ? DATA.research.plates[k - 1] : 'blank'; }
  changePlate(sq: Squad, plate: string) {
    const g = sq.g, k = DATA.research.plates.indexOf(plate);
    if (!g || g.passive !== 'multitype' || k < 0 || (g.n.plateCd ?? 0) > this.w.tick) return;
    g.n.plate = k + 1; g.n.plateCd = this.w.tick + sec(T.plateCd);
    this.event('changePlate', sq, 'cast', sq.x, sq.y, 0);
  }

  // ---------------------------------------------------------------- being busy

  private stepAct(sq: Squad) {
    const g = sq.g!, a = g.act!, w = this.w, aim = w.squadById.get(a.ctx.aim);
    a.left--;
    if (a.kind === 'dash') {
      if (a.through) for (const e of this.near(sq.x, sq.y, T.lineWidth, 1 - sq.team)) if (!a.ctx.hit.includes(e.id)) this.strikeSkill(sq, e, a.ctx, a.through);
    } else if (a.kind === 'flurry') {
      if (a.left % 6 === 0) {
        const cone = !!g.n.coneFlurry, parts = Math.max(1, Math.floor(a.total / 6));
        if (cone) { this.hit(sq, { ...a.ctx, hit: [] }, { o: 'hit', x: a.v * 6 / TICK, cone: 4 }); for (const e of this.near(sq.x, sq.y, 4, -1)) this.drop(e, 'sleep'); }
        else if (aim && this.gap(sq, aim) < 4) this.strikeSkill(sq, aim, a.ctx, a.v / parts);
        for (const m of sq.members) { m.atkStart = w.tick; m.hitTick = -1; if (aim) { m.fx = aim.x - m.x; m.fy = aim.y - m.y; } }
      }
    } else if (a.kind === 'rest') {
      if (a.v < 0) g.stam = Math.min(ECON.stamina.max, g.stam + (ECON.stamina.max * -a.v) / a.total);
      else if (a.left % 10 === 0) this.heal(sq, (sq.maxHp * a.v * 10) / a.total, null);
    }
    if (a.left > 0) return;
    g.act = null;
    if (a.kind === 'dash') {
      this.recentre(sq);
      w.goalsHere(sq);
    }
    if (a.ctx.id === 'shadowForce') {
      const [x, y] = this.g.freeNear(a.ctx.x, a.ctx.y, sq);
      for (const m of sq.members) { m.x = m.px = m.gx = x; m.y = m.py = m.gy = y; m.z = m.pz = w.map.heightAt(x, y); }
      sq.x = x; sq.y = y;
      this.hit(sq, { ...a.ctx, x, y }, { o: 'hit', x: a.v, r: 3.5 });
    } else if (a.ctx.id === 'closeCombat') this.add(sq, 'defDown', 30, 3, sq);
    this.run(sq, a.ctx, a.next);
    if (!g.act && w.squadById.has(sq.id)) this.resume(sq);
  }
  /** Carries on with the order it had. */
  private resume(sq: Squad) {
    const o = sq.order, w = this.w;
    if (sq.g!.job) { sq.g!.t = 1; return; }
    if (o && 'x' in o && o.type !== 'cast' && !sq.engaged) w.pathTo([sq], o.x, o.y, () => {}, o.type !== 'attackMove');
  }
  private recentre(sq: Squad) {
    let x = 0, y = 0;
    for (const m of sq.members) { x += m.x; y += m.y; }
    if (!sq.members.length) return;
    x /= sq.members.length; y /= sq.members.length;
    const [i, j] = this.w.map.tileAt(x, y);
    if (this.w.map.walkable(i, j)) { sq.x = x; sq.y = y; } else { sq.x = sq.members[0].x; sq.y = sq.members[0].y; }
  }

  /** A member of a busy or stopped squad. */
  member(m: Member) {
    const a = m.squad.g!.act, w = this.w;
    if (a?.kind === 'dash') {
      const r = w.tryMove(m, a.vx * DT, a.vy * DT);
      m.vx = r.x / DT; m.vy = r.y / DT; m.z = w.map.heightAt(m.x, m.y);
      if (!a.back) { m.fx = a.vx; m.fy = a.vy; }
      m.gx = m.x; m.gy = m.y; m.atk = false; m.waitT = 0;
      w.motion.set(m.id, { walking: true, busy: true, hold: false, fight: true, mx: r.x, my: r.y });
      return;
    }
    if (m.hitTick >= 0 && this.stopped(m.squad)) m.hitTick = -1;
    this.hold(m, !!a);
  }
  hold(m: Member, busy: boolean) {
    m.vx = 0; m.vy = 0; m.atk = busy; m.waitT = 0;
    this.w.motion.set(m.id, { walking: false, busy, hold: true, fight: busy, mx: 0, my: 0 });
  }

  /** Taunted: it must go for the one who taunted it. Null: free to choose. */
  forcedTarget(sq: Squad): number | null {
    const s = sq.g!.st.find((q) => q.k === 'taunt');
    if (s && this.w.squadById.has(s.src)) return s.src;
    return null;
  }

  /** The cast order: walks into range, uses the skill, then goes back to what it was doing. */
  stepCast(sq: Squad, o: Extract<Order, { type: 'cast' }>): boolean {
    const w = this.w, g = sq.g!, s = SKILLS[g.skills[o.slot]], aim = o.target ? w.squadById.get(o.target) : undefined;
    const end = () => { sq.order = o.prev; if (!sq.order) { sq.path = []; if (!g.act) w.goalsHere(sq); } };
    if (!s || (o.target && !aim) || this.locked(sq, o.slot) || g.cd[o.slot] > w.tick) { end(); return !!g.act; }
    const x = aim ? aim.x : o.x, y = aim ? aim.y : o.y, reach = this.rangeOf(sq, g.skills[o.slot]), range = reach + (reach < 2 ? 0.4 : 0);
    const d = aim && aim !== sq ? this.gap(sq, aim) : len(x - sq.x, y - sq.y);
    if (s.t === 'self' || d <= range || aim === sq) { sq.engaged = 0; end(); this.cast(sq, o.slot, aim ?? null, x, y); if (!g.act) this.resume(sq); return true; }
    sq.engaged = 0;
    if ((w.tick + sq.id) % 10 === 0 || !sq.path.length) w.pathTo([sq], x, y, () => {}, true);
    w.lab2.squadStep(sq);
    return true;
  }

  // ---------------------------------------------------------------- each tick

  tick(sq: Squad) {
    const g = sq.g!, w = this.w, t = w.tick, n = g.n;
    if (g.st.length) for (let k = g.st.length - 1; k >= 0; k--) {
      const s = g.st[k];
      if (s.until > t) continue;
      g.st.splice(k, 1);
      if (s.k === 'drowsy') this.add(sq, 'sleep', 1, 2, w.squadById.get(s.src) ?? null, true); // Yawn: asleep after its delay
    }
    if (n.stolen && n.stolen <= t) { g.item = (g as { own?: string | null }).own ?? null; delete n.stolen; }
    if (n.extra && n.extra <= t) { delete n.extra; w.resize(sq, this.g.sizeOf(sq.species)); }
    if (g.act && !this.stopped(sq)) this.stepAct(sq);
    if (!w.squadById.has(sq.id)) return;
    sq.speed = this.speed(sq);
    // Rainy Castform's attacks reach farther
    if (g.kit === 'castform') { const rain = g.n.form === 2 && (g.n.formUntil ?? 0) > t ? 1 : 0; if (rain !== (n.rain ?? 0)) { sq.range *= rain ? T.rainRange : 1 / T.rainRange; n.rain = rain; } }
    if (this.has(sq, 'atkOff')) for (const m of sq.members) m.cooldown = Math.max(m.cooldown, 4);
    if ((t + sq.id) % TICK === 0) this.second(sq);
    if (!w.squadById.has(sq.id) || g.inside || g.evo || g.act || this.stopped(sq)) return;
    if ((t + sq.id) % TICK === 7) this.defaultHeal(sq);
    if ((t + sq.id) % 5 === 0 && sq.order?.type !== 'cast') this.auto(sq);
  }

  private second(sq: Squad) {
    const g = sq.g!, w = this.w, t = w.tick, n = g.n, it = this.item(sq), calm = t - Math.max(g.hurtAt, g.hitAt);
    n.home = this.g.has(sq.team, 'homeGround') && (this.g.nearHome(sq, 9)) ? 1 : 0;
    // damage over time (a status keeps who put it there)
    if (it === 'flameOrb') this.add(sq, 'burn', 1, 2.5, null); else if (it === 'toxicOrb') this.add(sq, 'poison', 1, 2.5, null);
    const own = g.passive === 'guts' && (it === 'flameOrb' || it === 'toxicOrb') || g.passive === 'toxicBoost' && it === 'toxicOrb';
    for (const [k, share] of [['burn', DOT.burn], ['poison', DOT.poison], ['leech', this.val(sq, 'leech')]] as const) {
      const s = g.st.find((q) => q.k === k);
      if (!s || own) continue;
      const src = w.squadById.get(s.src), hurt = sq.maxHp * share * (this.big(sq) ? 0.4 : 1);
      if (src === undefined && sq.hp <= hurt + 1) continue; // (its own Orb never finishes it off)
      w.damage(sq, hurt, 0, sq.x, sq.y, false, src ? { ...this.source(src, null, k), dot: true } : { id: 0, species: '', x: sq.x, y: sq.y, z: 0, ranged: false, dot: true, skill: k });
      if (k === 'leech' && src) this.heal(src, hurt, null);
      if (!w.squadById.has(sq.id)) return;
    }
    let regen = this.val(sq, 'regen');
    if (it === 'leftovers') regen += ITEM_FX.leftovers;
    if (g.kit === 'munchlax') regen += 0.004; // "High regeneration is built in"
    if (g.passive === 'regenerator' && calm > P.regenerator.calm * TICK) regen += P.regenerator.v;
    if (g.passive === 'chlorophyll' && calm < 3 * TICK && this.foesOn(sq) === 1) regen += P.chlorophyll;
    if (g.passive === 'slowStart') { regen += n.regen ?? 0; if (calm > 3 * TICK && n.regen) n.regen = Math.max(0, n.regen - 0.001); }
    let flat = 0;
    if (DATA.species[sq.species].class === 'tank') flat = this.g.tech(sq.team, 'regenDiet') * sq.members.length;
    if (regen || flat) w.heal(sq, sq.maxHp * regen + flat);
    if (g.passive === 'healer' && (n.cure = (n.cure ?? 0) + 1) >= P.healerEvery) { n.cure = 0; for (const o of this.near(sq.x, sq.y, T.auraTiles, sq.team)) { const k = o.g!.st.findIndex((s) => DEBUFFS.has(s.k)); if (k >= 0) { o.g!.st.splice(k, 1); break; } } }
    if (g.passive === 'snowCloak' && t - (n.quiet ?? 0) > P.snowCloakSec * TICK && t > P.snowCloakSec * TICK) this.add(sq, 'hidden', 1, 1.6, sq);
    if (g.kit === 'glaceon' && (n.shardT = (n.shardT ?? 0) + 1) >= T.iceShardEvery) { n.shardT = 0; n.shards = Math.min(T.iceShardMax, (n.shards ?? 0) + 1); }
    // Regigigas's creations help on their own
    if (sq.species === 'regirock' && t % (3 * TICK) < TICK) for (const e of this.near(sq.x, sq.y, 5, 1 - sq.team)) this.add(e, 'taunt', 1, 2, sq);
    if (sq.species === 'regice') for (const e of this.near(sq.x, sq.y, 5, 1 - sq.team)) this.add(e, 'slow', 0.4, 1.5, sq);
    if (sq.species === 'registeel' && t % (6 * TICK) < TICK) for (const o of this.near(sq.x, sq.y, 5, sq.team)) this.add(o, 'shield', o.maxHp * 0.08, 6, sq);
  }

  /** Healers heal the lowest-HP ally near instead of attacking when someone is hurt (wiki). */
  private defaultHeal(sq: Squad) {
    if (!STATS[sq.species]?.healer || this.has(sq, 'atkOff') || sq.g!.passive === 'pixilate') return;
    const o = this.lowest(sq, sq.range + 2, 0.97);
    if (!o) return;
    this.heal(o, this.baseHit(sq) * sq.members.length * 1.1 * (STATS[sq.species].healMul ?? 1) * (this.big(o) ? 0.6 : 1), sq);
    for (const m of sq.members) { m.cooldown = Math.max(m.cooldown, 16); if (m.atkStart < this.w.tick - 14) { m.atkStart = this.w.tick; m.hitTick = -1; m.atkScale = 1; if (o !== sq) { m.fx = o.x - m.x; m.fy = o.y - m.y; } } }
  }

  deposited(sq: Squad, res: ResKind) {
    const g = sq.g!, n = g.n, at = { x: sq.x, y: sq.y, z: sq.members[0]?.z ?? 0 };
    if (res === 'berry' && g.passive === 'cheekPouch') { g.stam = Math.min(ECON.stamina.max, g.stam + P.cheekPouch.stamina); this.add(sq, 'haste', P.cheekPouch.speed, P.cheekPouch.sec, sq); }
    if (res === 'berry' && g.passive === 'pickupBerry' && (n.pick = (n.pick ?? 0) + 1) % P.pickupEvery === 0) { this.w.teams[sq.team].res[1] += P.pickupStones; this.w.events.push({ t: 'deposit', team: sq.team, res: 1, n: P.pickupStones, ...at }); }
    if (res === 'stone' && g.passive === 'pickupStone' && (n.pick = (n.pick ?? 0) + 1) % P.pickupEvery === 0) { this.w.teams[sq.team].res[2] += 1; this.w.events.push({ t: 'deposit', team: sq.team, res: 2, n: 1, ...at }); }
  }

  // ---------------------------------------------------------------- auto-cast

  private auto(sq: Squad) {
    const g = sq.g!, w = this.w, t = w.tick;
    for (let k = 0; k < g.skills.length; k++) {
      if (!g.auto[k] || g.cd[k] > t || this.locked(sq, k)) continue;
      const s = SKILLS[g.skills[k]], a = this.autoAim(sq, s, g.skills[k]);
      if (a && this.cast(sq, k, a.aim, a.x, a.y)) return;
    }
  }

  private autoAim(sq: Squad, s: Skill, id: string): { aim: Squad | null; x: number; y: number } | null {
    const g = sq.g!, w = this.w, t = w.tick, me = { aim: null as Squad | null, x: sq.x, y: sq.y };
    const foe = w.squadById.get(sq.engaged), near = foe && this.targetable(foe) ? this.gap(sq, foe) : Infinity, range = this.rangeOf(sq, id);
    // what is right beside it, when it isn't the one it goes for
    const at = (q: Squad) => ({ aim: s.t === 'enemy' ? q : null, x: q.x, y: q.y });
    const frac = sq.hp / sq.maxHp, fighting = !!foe && near < Math.max(range, 5) + 1;
    const lowAlly = (below: number) => this.lowest(sq, Math.max(range, 6), below);
    switch (s.when) {
      case 'never': return null;
      case 'fight': if (s.t === 'self') return fighting && near < 6 ? me : null; if (!foe || near > range + 0.3) return null; if (id === 'sandAttack' || id === 'babyDollEyes' || id === 'charm') { if (!canAttack(foe.species)) return null; } if (s.do[0].o === 'st' && s.t === 'enemy' && this.has(foe, (s.do[0] as { k: StatusKind }).k)) return null; return at(foe);
      case 'raid': if (!foe && g.b) { const b = this.g.struct(g.b); if (b) { const x = Math.max(b.x, Math.min(b.x + b.w, sq.x)), y = Math.max(b.y, Math.min(b.y + b.h, sq.y)); if (len(x - sq.x, y - sq.y) <= range + 1) return { aim: null, x, y }; } } return foe && near <= range + 0.3 ? at(foe) : null;
      case 'close': return foe && near < Math.max(2.5, range * 0.7) ? (s.t === 'self' ? me : at(foe)) : null;
      case 'many': { const n = this.near(sq.x, sq.y, 3.5, 1 - sq.team).filter((q) => canAttack(q.species)).length; return n >= 2 || (n && foe && this.big(foe)) ? me : null; }
      case 'hurt': return frac < 0.65 && t - g.hurtAt < 4 * TICK || (frac < 0.65 && ['honeyLick', 'synthesis', 'moonlight'].includes(id)) ? me : null;
      case 'low': return frac < 0.45 && t - g.hurtAt < 5 * TICK ? me : null;
      case 'allyHurt': { const o = lowAlly(0.72); return o ? { aim: s.t === 'ally' ? o : null, x: o.x, y: o.y } : null; }
      case 'allyFight': {
        let best: Squad | null = null, bs = 0;
        for (const o of this.near(sq.x, sq.y, Math.max(range, 6), sq.team)) { if (o === sq && s.t === 'ally') continue; const e = o.engaged ? w.squadById.get(o.engaged) : undefined; if (!e || t - Math.max(o.g!.hurtAt, o.g!.hitAt) > 2 * TICK) continue; const v = o.g!.value + (1 - o.hp / o.maxHp) * 100; if (v > bs) { bs = v; best = o; } }
        return best ? { aim: s.t === 'ally' ? best : null, x: best.x, y: best.y } : null;
      }
      case 'enter': return foe && near <= range && t - g.fightAt < 4 * TICK ? at(foe) : null;
      case 'finish': return foe && near <= range && foe.hp <= foe.maxHp * 0.2 && !this.big(foe) ? at(foe) : null;
      case 'debuffed': { const o = this.near(sq.x, sq.y, 6, sq.team).filter((q) => this.debuffed(q)); return o.length >= 2 ? { aim: null, x: o[0].x, y: o[0].y } : null; }
      case 'build': return g.ph === 'hammer' || (id === 'cut' && g.job?.k === 'build' && g.ph === 'tree') ? (s.t === 'worker' ? { aim: this.near(sq.x, sq.y, range, sq.team).find((q) => q !== sq && q.g!.ph === 'hammer') ?? sq, x: sq.x, y: sq.y } : me) : null;
      case 'work': return g.ph === 'work' || g.ph === 'hammer' || g.ph === 'chop' ? me : null;
      case 'gather': return g.job?.k === 'gather' && g.ph === 'go' && g.job.res === 'berry' && !g.n.stockpile ? me : null;
      case 'berry': { if (g.job?.k !== 'gather' || g.job.res !== 'berry') return null; for (const [k, amt] of this.g.bushes) if (amt < ECON.bush.max * 0.2 && this.g.tileD2(k, sq.x, sq.y) < 36) return me; return null; }
      case 'stone': return g.job?.k === 'gather' && g.job.res !== 'berry' && g.ph === 'work' && (id !== 'rockSmash' || g.job.res === 'stone') ? me : null;
      case 'carry': { if (!g.load || g.ph !== 'back') return null; const d = this.g.dropOff(sq); return d && rectDist(sq.x, sq.y, d) > 3.5 ? me : null; }
      case 'danger': return t - g.hurtAt < TICK ? me : null;
      case 'tired': return g.stam < ECON.stamina.max * 0.3 && (g.ph === 'work' || g.ph === 'hammer') ? me : null;
    }
  }

  // ---------------------------------------------------------------- zones

  stepZones() {
    const G = this.g, w = this.w, t = w.tick;
    for (const z of [...G.zones]) {
      const src = w.squadById.get(z.src);
      if (z.z === 'dome') { if (!src || z.v <= 0) { z.until = 0; } else { z.x = src.x; z.y = src.y; } }
      if (z.at && !z.fired && t >= z.at) { z.fired = true; this.fire(z, src); }
      if (z.z === 'rift' && (z.plate === 'zap' || z.plate === 'sure')) this.zapBall(z as Zone & { mul: number }, src);
      if (t >= z.until) { G.zones.splice(G.zones.indexOf(z), 1); continue; }
      if ((t + z.id) % 10 !== 0) continue;
      const foes = () => this.near(z.x, z.y, z.r, 1 - z.team), own = () => this.near(z.x, z.y, z.r, z.team);
      switch (z.z) {
        case 'trick': for (const o of own()) this.add(o, 'haste', z.v, 0.7, src ?? null); for (const e of foes()) this.add(e, 'slow', z.v, 0.7, src ?? null); break;
        case 'misty': for (const o of own()) { this.clear(o, false); this.add(o, 'pure', 1, 0.7, null); } break;
        case 'aqua': for (const o of own()) this.heal(o, (o.maxHp * z.v) / 16, src ?? null); break;
        case 'gravity': for (const e of this.near(z.x, z.y, z.r, -1)) if (e !== src && e.g!.act?.kind === 'dash') e.g!.act = null; break;
        case 'fire': case 'scorch': for (const e of foes()) { this.add(e, 'burn', 1, 1.5, src ?? null); if (z.z === 'fire') this.add(e, 'slow', 0.3, 0.7, src ?? null); else if (src) this.strikeSkill(src, e, { id: 'judgment', aim: 0, x: z.x, y: z.y, hit: [], mul: 1 }, 0.15); } break;
        case 'toxic': z.r *= 1.045; for (const e of foes()) if (src) { this.strikeSkill(src, e, { id: 'judgment', aim: 0, x: z.x, y: z.y, hit: [], mul: 1 }, 0.2); this.add(e, 'poison', 1, 1.5, src); } break;
        case 'rift': if (!z.plate) for (const s of w.squads) {
          // nobody walks across the rip: those touching it are stopped at its edge
          const l = len(z.tx - z.x, z.ty - z.y) || 1, ux = (z.tx - z.x) / l, uy = (z.ty - z.y) / l;
          if (s.team === z.team) continue;
          if (s.members.some((m) => { const f = (m.x - z.x) * ux + (m.y - z.y) * uy, q = Math.abs((m.x - z.x) * uy - (m.y - z.y) * ux); return f > 0 && f < l && q < 0.7; })) this.add(s, 'root', 1, 0.6, null);
        } break;
        default: break;
      }
    }
  }

  /** A slow ball that hits the first enemy it touches: walk away and it misses, unless locked on. */
  private zapBall(z: Zone & { mul: number }, src: Squad | undefined) {
    if (!src || z.fired) return;
    const aim = z.plate === 'sure' ? this.w.squadById.get(z.tx) : undefined, tx = aim ? aim.x : z.plate === 'sure' ? z.x : z.tx, ty = aim ? aim.y : z.ty;
    const dx = tx - z.x, dy = ty - z.y, d = len(dx, dy), step = T.zapSpeed * DT;
    const e = this.near(z.x, z.y, 0.8, 1 - z.team)[0];
    if (e) { z.fired = true; z.until = 0; const ctx: Ctx = { id: 'zapCannon', aim: e.id, x: z.x, y: z.y, hit: [], mul: z.mul }; this.strikeSkill(src, e, ctx, z.v); this.add(e, 'stun', 1, 2, src); this.event('zapCannon', src, 'hit', z.x, z.y, 1); return; }
    if (d <= step) { z.until = 0; return; }
    z.x += (dx / d) * step; z.y += (dy / d) * step;
  }

  /** A delayed zone goes off: Wish, Future Sight, Perish Song, Judgment. */
  private fire(z: Zone, src: Squad | undefined) {
    const w = this.w, G = this.g;
    if (z.z === 'wish') { for (const o of this.near(z.x, z.y, z.r, z.team)) this.heal(o, o.maxHp * z.v * (this.big(o) ? 0.6 : 1), src ?? null); return; }
    if (z.z === 'perish') { for (const s of this.near(z.x, z.y, z.r, -1)) { if (s === src || s.g!.passive === 'soundproof') continue; w.damage(s, s.maxHp * z.v, 0, s.x, s.y, false, src ? { ...this.source(src, null, 'perishSong') } : null); } return; }
    if (!src) return;
    const ctx: Ctx = { id: z.z === 'judge' ? 'judgment' : 'futureSight', aim: 0, x: z.x, y: z.y, hit: [], mul: 1 };
    if (z.z !== 'judge') { this.hit(src, ctx, { o: 'hit', x: z.v, r: z.r }); this.event('futureSight', src, 'hit', z.x, z.y, z.r); return; }
    const p = z.plate;
    const foes = this.near(z.x, z.y, z.r + (p === 'splash' ? 3 : 0), 1 - z.team);
    // Iron Plate: the orbs follow the squads that stood there when it was called, wherever they went
    for (const id of z.lock ?? []) { const a = w.squadById.get(id); if (a && !foes.includes(a)) { foes.push(a); this.event('judgment', src, 'hit', a.x, a.y, 1); } }
    if (p === 'splash') for (const e of foes) if (!this.big(e)) for (const m of e.members) { const dx = z.x - m.x, dy = z.y - m.y; for (let k = 0; k < 6; k++) w.tryMove(m, dx * 0.12, dy * 0.12); m.gx = m.x; m.gy = m.y; }
    if (p === 'spooky') src.g!.n.spooky = w.tick + sec(6);
    let sum = 0;
    for (const e of foes) {
      if (!w.squadById.has(e.id)) continue;
      sum += this.strikeSkill(src, e, ctx, z.v * (p === 'fist' && this.big(e) ? 1.3 : 1));
      if (!w.squadById.has(e.id)) continue;
      if (p === 'icicle') this.add(e, 'freeze', 1, 1, src);
      if (p === 'pixie') this.add(e, 'silence', 1, 3, src);
    }
    if (p === 'mind') G.zones.push({ ...z, id: w.nextId++, plate: 'echo', r: z.r * 0.7, v: z.v * 0.5, at: w.tick + sec(2), until: w.tick + sec(2.2), fired: false });
    for (const b of [...G.structs]) if (b.team !== z.team && rectDist(z.x, z.y, b as Struct) <= z.r) G.hitStruct(b, this.baseHit(src) * z.v, z.x, z.y, z.team, this.source(src, null, 'judgment'));
    if (p === 'meadow') this.heal(src, sum * 0.3, null);
    if (p === 'zap') { let k = 5; for (const e of this.near(z.x, z.y, z.r + 6, 1 - z.team)) if (!ctx.hit.includes(e.id) && k-- > 0) this.strikeSkill(src, e, ctx, 2); }
    if (p === 'flame') G.zones.push({ ...z, id: w.nextId++, z: 'scorch', at: 0, until: w.tick + sec(5) });
    if (p === 'toxic') G.zones.push({ ...z, id: w.nextId++, z: 'toxic', at: 0, until: w.tick + sec(8) });
    if (p === 'draco') this.add(src, 'weak', 0.4, 20, null);
    this.event('judgment', src, 'hit', z.x, z.y, z.r);
  }

  after() { const l = this.later; this.later = []; for (const f of l) f(); }
}
