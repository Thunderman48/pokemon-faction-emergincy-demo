// Every skill of the Normal faction as data: what it aims at, its cooldown and its steps, from the wiki's kit pages
// (wiki/normal/*, wiki/Heroes.md). ×N, seconds and percentages are the wiki's; cooldowns the wiki doesn't give, ranges
// and radii are mine (TEMPORARY). The engine that runs the steps is src/sim/skills.ts.

export type Target = 'enemy' | 'ally' | 'self' | 'point' | 'worker' | 'spot';
/** When auto-cast uses it. */
export type When = 'fight' | 'close' | 'many' | 'hurt' | 'allyHurt' | 'allyFight' | 'work' | 'build' | 'gather' | 'berry' | 'stone' | 'danger' | 'enter' | 'low' | 'finish' | 'raid' | 'carry' | 'tired' | 'never' | 'debuffed';
/** Who a step lands on: the target squad, squads the last hit touched, the caster, allies / enemies near the caster, or
 *  allies / enemies near the aimed point. */
export type To = 'aim' | 'hit' | 'self' | 'allies' | 'enemies' | 'alliesAt' | 'enemiesAt';

export type StatusKind =
  | 'slow' | 'haste' | 'atkSlow' | 'atkHaste' | 'weak' | 'power' | 'guard' | 'vuln' | 'defUp' | 'defDown'
  | 'stun' | 'sleep' | 'freeze' | 'root' | 'taunt' | 'burn' | 'poison' | 'leech' | 'regen' | 'crit'
  | 'gone' | 'hidden' | 'dodge' | 'miss' | 'shield' | 'pure' | 'silence' | 'noItem' | 'nextPower' | 'sure'
  | 'work' | 'buildFast' | 'buildSlow' | 'swift' | 'stack' | 'sword' | 'confuse' | 'noPush' | 'drowsy' | 'awake'
  | 'form' | 'half' | 'atkOff' | 'tired' | 'exposed';

export type Op =
  | { o: 'hit'; x: number; r?: number; cone?: number; line?: number; around?: number; all?: true; crit?: number; drain?: number; push?: number; hits?: [number, number]; ifAtk?: number; noFx?: true }
  | { o: 'st'; k: StatusKind; v?: number; s: number; to: To; r?: number }
  | { o: 'heal'; v: number; to: To | 'lowest'; r?: number }
  | { o: 'dash'; how: 'to' | 'back' | 'line' | 'hop'; len?: number; through?: number }
  | { o: 'clear'; to: To; r?: number; what: 'debuffs' | 'all' }
  | { o: 'pay'; v: number }
  | { o: 'zone'; z: ZoneKind; r: number; s: number; v?: number; delay?: number }
  | { o: 'fn'; f: string; v?: number; s?: number; r?: number };
export type ZoneKind = 'sun' | 'rain' | 'snow' | 'trick' | 'misty' | 'aqua' | 'fire' | 'wish' | 'future' | 'toxic' | 'scorch' | 'judge' | 'dome' | 'gravity' | 'perish' | 'time' | 'rift' | 'meteor' | 'charm';

/** How it looks: a shape drawn by src/vfx/skillFx.ts, and its colour. */
export type FxShape =
  | 'star' | 'slash' | 'claw' | 'punch' | 'kick' | 'bite' | 'slam' | 'dash' | 'cone' | 'sound' | 'ring' | 'beam' | 'orb' | 'bolt' | 'heal'
  | 'buff' | 'debuff' | 'shield' | 'charm' | 'fire' | 'ice' | 'water' | 'leaf' | 'spark' | 'psychic' | 'dig' | 'sleep' | 'work' | 'light' | 'dark' | 'none';

export interface Skill {
  cd: number;
  t: Target;
  range?: number;
  /** Radius shown when aiming a point. */
  area?: number;
  wind?: number;
  when: When;
  /** Auto-cast off until the player turns it on (it costs the user something, or is a big decision). */
  manual?: true;
  sound?: true;
  punch?: true;
  fx: FxShape;
  c: number;
  do: Op[];
}

const N = 0xe8e0c8, FI = 0xf08030, WA = 0x58a0f8, EL = 0xf8d030, GR = 0x78c850, IC = 0x98e0f0, PS = 0xf878b8, DA = 0x8068a8, FA = 0xf8a8c8, GO = 0xf8e070, ST = 0xc0c0d8, GD = 0xc8a060, FG = 0xe06848;

export const SKILLS: Record<string, Skill> = {
  // ---------- workers ----------
  workUp: { cd: 25, t: 'self', when: 'build', fx: 'work', c: GO, do: [{ o: 'st', k: 'buildFast', v: 0.25, s: 6, to: 'self' }] },
  rollout: { cd: 15, t: 'self', when: 'danger', fx: 'dash', c: GD, do: [{ o: 'st', k: 'haste', v: 1, s: 2, to: 'self' }, { o: 'fn', f: 'flee' }] },
  restWorker: { cd: 60, t: 'self', when: 'tired', fx: 'sleep', c: WA, do: [{ o: 'fn', f: 'nap', s: 6, v: 0.5 }] },
  superpower: { cd: 30, t: 'self', when: 'build', fx: 'punch', c: FG, do: [{ o: 'fn', f: 'superpower', v: 0.15 }, { o: 'st', k: 'buildSlow', v: 0.3, s: 5, to: 'self' }] },
  cut: { cd: 25, t: 'self', when: 'build', fx: 'leaf', c: GR, do: [{ o: 'fn', f: 'cut' }] },
  stockpile: { cd: 20, t: 'self', when: 'gather', fx: 'work', c: GO, do: [{ o: 'fn', f: 'stockpile' }] },
  stuffCheeks: { cd: 25, t: 'self', when: 'carry', manual: true, fx: 'heal', c: WA, do: [{ o: 'fn', f: 'stuffCheeks', v: 0.15 }, { o: 'st', k: 'guard', v: 0.2, s: 4, to: 'self' }] },
  belch: { cd: 20, t: 'self', when: 'danger', sound: true, fx: 'sound', c: GR, do: [{ o: 'fn', f: 'push', v: 2.5, r: 3 }] },
  bulletSeed: { cd: 60, t: 'self', when: 'berry', fx: 'leaf', c: GR, do: [{ o: 'fn', f: 'bulletSeed' }] },
  helpingHandWork: { cd: 15, t: 'worker', range: 7, when: 'build', fx: 'buff', c: GO, do: [{ o: 'st', k: 'buildFast', v: 0.3, s: 8, to: 'aim' }] },
  batonPass: { cd: 15, t: 'self', when: 'carry', fx: 'star', c: GO, do: [{ o: 'fn', f: 'batonPass', r: 6 }] },
  acrobatics: { cd: 15, t: 'self', when: 'danger', fx: 'dash', c: WA, do: [{ o: 'fn', f: 'leap', v: 6 }] },
  runAwaySkill: { cd: 20, t: 'self', when: 'danger', fx: 'dash', c: N, do: [{ o: 'st', k: 'haste', v: 1, s: 2, to: 'self' }, { o: 'fn', f: 'flee' }] },
  fling: { cd: 20, t: 'self', when: 'carry', fx: 'star', c: GD, do: [{ o: 'fn', f: 'fling', r: 14 }] },
  doubleHitWork: { cd: 40, t: 'self', when: 'work', fx: 'work', c: GO, do: [{ o: 'st', k: 'work', v: 1, s: 6, to: 'self' }, { o: 'fn', f: 'tired', v: 6 }] },
  flail: { cd: 25, t: 'self', when: 'stone', fx: 'work', c: FG, do: [{ o: 'fn', f: 'flail', s: 8 }] },
  rockSmash: { cd: 30, t: 'self', when: 'stone', fx: 'punch', c: GD, do: [{ o: 'fn', f: 'fillLoad' }] },
  dig: { cd: 20, t: 'self', when: 'danger', fx: 'dig', c: GD, do: [{ o: 'st', k: 'gone', s: 3, to: 'self' }, { o: 'fn', f: 'flee' }] },
  earthquakeWork: { cd: 60, t: 'self', when: 'stone', fx: 'ring', c: GD, do: [{ o: 'fn', f: 'quakeLoads', v: 0.2, r: 8 }] },
  tidyUp: { cd: 25, t: 'self', when: 'work', fx: 'buff', c: N, do: [{ o: 'st', k: 'work', v: 0.2, s: 8, to: 'allies', r: 6 }, { o: 'st', k: 'haste', v: 0.2, s: 8, to: 'allies', r: 6 }] },
  copycat: { cd: 45, t: 'self', when: 'work', fx: 'star', c: PS, do: [{ o: 'fn', f: 'fillLoad' }] },
  followMe: { cd: 20, t: 'self', when: 'danger', fx: 'charm', c: FA, do: [{ o: 'st', k: 'taunt', s: 3, to: 'enemies', r: 6 }, { o: 'st', k: 'guard', v: 0.4, s: 3, to: 'self' }] },
  populationBombWork: { cd: 60, t: 'self', when: 'work', fx: 'star', c: N, do: [{ o: 'fn', f: 'extraMembers', v: 2, s: 15 }] },

  // ---------- tanks ----------
  bodySlam: { cd: 10, t: 'point', range: 4, area: 1.8, when: 'fight', fx: 'slam', c: N, do: [{ o: 'dash', how: 'to' }, { o: 'hit', x: 2, r: 1.8 }, { o: 'st', k: 'slow', v: 0.4, s: 2, to: 'hit' }] },
  yawn: { cd: 18, t: 'enemy', range: 5, when: 'fight', fx: 'sleep', c: FA, do: [{ o: 'st', k: 'drowsy', s: 3, to: 'aim' }] },
  rest: { cd: 25, t: 'self', when: 'low', fx: 'sleep', c: WA, do: [{ o: 'clear', to: 'self', what: 'debuffs' }, { o: 'fn', f: 'restSelf', s: 3, v: 0.15 }] },
  bellyDrum: { cd: 22, t: 'self', when: 'many', fx: 'sound', c: FG, do: [{ o: 'st', k: 'taunt', s: 3, to: 'enemies', r: 5 }, { o: 'st', k: 'guard', v: 0.2, s: 3, to: 'self' }] },
  defenseCurl: { cd: 14, t: 'self', when: 'hurt', fx: 'shield', c: N, do: [{ o: 'st', k: 'guard', v: 0.3, s: 4, to: 'self' }, { o: 'st', k: 'atkOff', s: 4, to: 'self' }] },
  guardSplit: { cd: 18, t: 'ally', range: 6, when: 'allyFight', fx: 'shield', c: PS, do: [{ o: 'fn', f: 'guardSplit', v: 0.3, s: 6 }] },
  cottonGuard: { cd: 25, t: 'self', when: 'fight', fx: 'shield', c: FA, do: [{ o: 'st', k: 'defUp', v: 90, s: 6, to: 'self' }, { o: 'st', k: 'noPush', s: 6, to: 'self' }] },

  // ---------- bruisers ----------
  honeyLick: { cd: 15, t: 'self', when: 'hurt', fx: 'heal', c: GO, do: [{ o: 'heal', v: 0.1, to: 'self' }] },
  bulkUp: { cd: 18, t: 'self', when: 'fight', fx: 'buff', c: FG, do: [{ o: 'st', k: 'power', v: 0.25, s: 8, to: 'self' }, { o: 'st', k: 'defUp', v: 25, s: 8, to: 'self' }] },
  headlongRush: { cd: 16, t: 'enemy', range: 6, when: 'fight', fx: 'slam', c: GD, do: [{ o: 'dash', how: 'to' }, { o: 'hit', x: 3.5 }, { o: 'st', k: 'defDown', v: 30, s: 4, to: 'self' }] },
  powerUpPunch: { cd: 8, t: 'enemy', range: 1.2, when: 'fight', punch: true, fx: 'punch', c: FG, do: [{ o: 'hit', x: 1.5 }, { o: 'fn', f: 'stackPower', v: 0.12, s: 12 }] },
  dizzyPunch: { cd: 12, t: 'enemy', range: 1.2, when: 'fight', punch: true, fx: 'punch', c: GO, do: [{ o: 'hit', x: 2 }, { o: 'st', k: 'atkSlow', v: 0.3, s: 3, to: 'hit' }] },
  fakeOut: { cd: 20, t: 'enemy', range: 3, when: 'enter', fx: 'star', c: N, do: [{ o: 'dash', how: 'to' }, { o: 'hit', x: 0 }, { o: 'st', k: 'stun', s: 1, to: 'hit' }] },
  suckerPunchKang: { cd: 12, t: 'enemy', range: 5, when: 'fight', punch: true, fx: 'punch', c: DA, do: [{ o: 'dash', how: 'to' }, { o: 'hit', x: 2 }] },
  echoedVoice: { cd: 8, t: 'enemy', range: 3.5, when: 'fight', sound: true, fx: 'sound', c: N, do: [{ o: 'fn', f: 'echo' }] },
  supersonic: { cd: 15, t: 'enemy', range: 4, when: 'fight', sound: true, fx: 'sound', c: PS, do: [{ o: 'hit', x: 0, cone: 4.5 }, { o: 'st', k: 'atkSlow', v: 0.3, s: 4, to: 'hit' }] },
  uproar: { cd: 16, t: 'enemy', range: 3.5, when: 'fight', sound: true, fx: 'sound', c: GO, do: [{ o: 'fn', f: 'uproar', v: 0.7, s: 3 }] },
  roar: { cd: 15, t: 'enemy', range: 3.5, when: 'close', sound: true, fx: 'sound', c: FG, do: [{ o: 'hit', x: 0, cone: 4, push: 3 }] },
  boomburst: { cd: 20, t: 'self', when: 'many', manual: true, wind: 1, sound: true, fx: 'sound', c: FI, do: [{ o: 'hit', x: 3.5, around: 4, all: true }] },
  hyperVoice: { cd: 18, t: 'enemy', range: 5.5, when: 'fight', sound: true, fx: 'sound', c: GO, do: [{ o: 'hit', x: 2.5, cone: 6.5 }] },
  slash: { cd: 8, t: 'enemy', range: 1.2, when: 'fight', fx: 'claw', c: N, do: [{ o: 'hit', x: 2, crit: 0.5 }] },
  crushClaw: { cd: 9, t: 'enemy', range: 1.2, when: 'fight', fx: 'claw', c: GD, do: [{ o: 'hit', x: 1.5 }, { o: 'st', k: 'defDown', v: 25, s: 5, to: 'hit' }] },
  swordsDance: { cd: 15, t: 'self', when: 'fight', fx: 'light', c: WA, do: [{ o: 'st', k: 'sword', v: 1.5, s: 8, to: 'self' }] },
  honeClaws: { cd: 18, t: 'self', when: 'fight', fx: 'buff', c: DA, do: [{ o: 'st', k: 'crit', v: 0.35, s: 8, to: 'self' }] },
  closeCombat: { cd: 20, t: 'enemy', range: 1.6, when: 'fight', fx: 'punch', c: FG, do: [{ o: 'fn', f: 'flurry', v: 4, s: 1.5 }, { o: 'st', k: 'gone', s: 1.5, to: 'self' }] },

  // ---------- supporters ----------
  softBoiled: { cd: 12, t: 'ally', range: 7, when: 'allyHurt', fx: 'heal', c: FA, do: [{ o: 'heal', v: 0.2, to: 'aim' }] },
  lifeDew: { cd: 15, t: 'self', when: 'allyHurt', fx: 'water', c: WA, do: [{ o: 'heal', v: 0.08, to: 'allies', r: 6 }] },
  wish: { cd: 20, t: 'point', range: 7, area: 3, when: 'allyHurt', fx: 'star', c: GO, do: [{ o: 'zone', z: 'wish', r: 3, s: 0.1, delay: 2, v: 0.2 }] },
  lightScreen: { cd: 25, t: 'point', range: 7, area: 3.5, when: 'allyFight', fx: 'shield', c: GO, do: [{ o: 'st', k: 'guard', v: 0.2, s: 6, to: 'alliesAt', r: 3.5 }] },
  aromatherapy: { cd: 25, t: 'self', when: 'allyHurt', fx: 'leaf', c: GR, do: [{ o: 'clear', to: 'allies', r: 6, what: 'debuffs' }, { o: 'heal', v: 0.05, to: 'allies', r: 6 }] },
  helpingHand: { cd: 15, t: 'ally', range: 7, when: 'allyFight', fx: 'buff', c: GO, do: [{ o: 'fn', f: 'helpingHand', v: 0.5, s: 12 }] },
  trickRoom: { cd: 30, t: 'point', range: 7, area: 3.5, when: 'allyFight', fx: 'psychic', c: PS, do: [{ o: 'zone', z: 'trick', r: 3.5, s: 6, v: 0.3 }] },
  mistyTerrain: { cd: 30, t: 'point', range: 7, area: 3.5, when: 'allyFight', fx: 'charm', c: FA, do: [{ o: 'zone', z: 'misty', r: 3.5, s: 6 }] },

  // ---------- ranged dealers ----------
  triAttack: { cd: 8, t: 'enemy', range: 6, when: 'fight', fx: 'bolt', c: GO, do: [{ o: 'hit', x: 2 }, { o: 'fn', f: 'triAttack' }] },
  psybeam: { cd: 8, t: 'enemy', range: 6, when: 'fight', fx: 'beam', c: PS, do: [{ o: 'hit', x: 1.5 }, { o: 'st', k: 'slow', v: 0.3, s: 2.5, to: 'hit' }] },
  lockOn: { cd: 12, t: 'enemy', range: 8, when: 'fight', fx: 'debuff', c: FG, do: [{ o: 'st', k: 'sure', v: 0.5, s: 8, to: 'self' }] },
  zapCannon: { cd: 22, t: 'enemy', range: 7, when: 'fight', wind: 0.4, fx: 'orb', c: EL, do: [{ o: 'fn', f: 'zapCannon', v: 4, s: 2 }] },
  hyperBeam: { cd: 25, t: 'enemy', range: 7, when: 'fight', wind: 0.5, fx: 'beam', c: FI, do: [{ o: 'hit', x: 6 }, { o: 'st', k: 'exposed', s: 3, to: 'self' }] },
  weatherBall: { cd: 8, t: 'enemy', range: 6, when: 'fight', fx: 'orb', c: N, do: [{ o: 'fn', f: 'weatherBall' }] },
  waterGun: { cd: 8, t: 'enemy', range: 5.5, when: 'fight', fx: 'water', c: WA, do: [{ o: 'hit', x: 1.5, push: 1.5 }] },
  sunnyDay: { cd: 20, t: 'point', range: 6, area: 4, when: 'fight', fx: 'light', c: FI, do: [{ o: 'zone', z: 'sun', r: 4, s: 10 }] },
  rainDance: { cd: 20, t: 'point', range: 6, area: 4, when: 'fight', fx: 'water', c: WA, do: [{ o: 'zone', z: 'rain', r: 4, s: 10 }] },
  snowscape: { cd: 20, t: 'point', range: 6, area: 4, when: 'fight', fx: 'ice', c: IC, do: [{ o: 'zone', z: 'snow', r: 4, s: 10 }] },
  hurricane: { cd: 22, t: 'point', range: 6, area: 2.5, when: 'fight', fx: 'ring', c: IC, do: [{ o: 'hit', x: 2.5, r: 2.5, push: 2 }] },

  // ---------- assassins ----------
  quickAttackZig: { cd: 8, t: 'enemy', range: 6, when: 'fight', fx: 'dash', c: N, do: [{ o: 'dash', how: 'to' }, { o: 'hit', x: 1.5 }] },
  furySwipes: { cd: 8, t: 'enemy', range: 1.2, when: 'fight', fx: 'claw', c: N, do: [{ o: 'hit', x: 0.8, hits: [2, 4] }] },
  bellyDrumLinoone: { cd: 20, t: 'self', when: 'fight', manual: true, fx: 'buff', c: FG, do: [{ o: 'pay', v: 0.2 }, { o: 'st', k: 'power', v: 0.5, s: 8, to: 'self' }] },
  sandAttack: { cd: 15, t: 'enemy', range: 3, when: 'fight', fx: 'dig', c: GD, do: [{ o: 'st', k: 'miss', v: 2, s: 8, to: 'aim' }] },
  extremeSpeed: { cd: 25, t: 'point', range: 7, when: 'fight', fx: 'dash', c: GO, do: [{ o: 'dash', how: 'line', len: 7, through: 3 }] },
  doubleEdge: { cd: 22, t: 'enemy', range: 3, when: 'fight', manual: true, fx: 'slam', c: N, do: [{ o: 'dash', how: 'to' }, { o: 'hit', x: 5 }, { o: 'pay', v: 0.1 }] },
  quickAttackBun: { cd: 8, t: 'enemy', range: 5, when: 'fight', fx: 'dash', c: FA, do: [{ o: 'dash', how: 'to' }, { o: 'hit', x: 1.5 }, { o: 'dash', how: 'back', len: 3 }] },
  drainPunch: { cd: 12, t: 'enemy', range: 1.4, when: 'fight', punch: true, fx: 'punch', c: GR, do: [{ o: 'hit', x: 2, drain: 0.5 }] },
  bounce: { cd: 18, t: 'enemy', range: 5, when: 'fight', fx: 'slam', c: IC, do: [{ o: 'fn', f: 'bounce', s: 1 }, { o: 'hit', x: 2.5 }, { o: 'st', k: 'stun', s: 1, to: 'hit' }] },
  highJumpKick: { cd: 25, t: 'enemy', range: 4, when: 'fight', wind: 0.5, fx: 'kick', c: FG, do: [{ o: 'fn', f: 'highJumpKick', v: 5 }] },
  closeCombatLop: { cd: 25, t: 'enemy', range: 1.6, when: 'fight', fx: 'kick', c: FG, do: [{ o: 'fn', f: 'flurry', v: 4, s: 1 }, { o: 'fn', f: 'hopOutLater', s: 1, v: 3 }] },
  quickAttackRat: { cd: 5, t: 'enemy', range: 4, when: 'fight', fx: 'dash', c: N, do: [{ o: 'dash', how: 'to' }, { o: 'hit', x: 1.5 }] },
  hyperFang: { cd: 10, t: 'enemy', range: 1.2, when: 'fight', fx: 'bite', c: N, do: [{ o: 'hit', x: 2.5 }] },
  thief: { cd: 20, t: 'enemy', range: 1.4, when: 'fight', fx: 'dark', c: DA, do: [{ o: 'hit', x: 1.5 }, { o: 'fn', f: 'thief', s: 8 }] },
  covet: { cd: 15, t: 'enemy', range: 1.4, when: 'raid', fx: 'charm', c: FA, do: [{ o: 'hit', x: 1.5 }, { o: 'fn', f: 'covet', v: 12 }] },
  suckerPunch: { cd: 18, t: 'enemy', range: 3, when: 'fight', punch: true, fx: 'dark', c: DA, do: [{ o: 'dash', how: 'to' }, { o: 'hit', x: 1.5, ifAtk: 4 }] },
  superFang: { cd: 30, t: 'enemy', range: 1.4, when: 'fight', fx: 'bite', c: DA, do: [{ o: 'fn', f: 'superFang', v: 0.25 }] },

  // ---------- Eevee ----------
  swift: { cd: 10, t: 'enemy', range: 6, when: 'fight', fx: 'star', c: GO, do: [{ o: 'hit', x: 1.5 }] },
  quickAttackEevee: { cd: 8, t: 'enemy', range: 5, when: 'fight', fx: 'dash', c: N, do: [{ o: 'dash', how: 'to' }, { o: 'hit', x: 1.5 }] },
  babyDollEyes: { cd: 15, t: 'enemy', range: 6, when: 'fight', fx: 'charm', c: FA, do: [{ o: 'st', k: 'weak', v: 0.25, s: 4, to: 'aim' }] },
  lastResort: { cd: 20, t: 'enemy', range: 3, when: 'fight', fx: 'star', c: GO, do: [{ o: 'fn', f: 'lastResort' }, { o: 'dash', how: 'to' }, { o: 'hit', x: 4 }] },
  // Sylveon
  drainingKiss: { cd: 10, t: 'enemy', range: 6, when: 'fight', fx: 'charm', c: FA, do: [{ o: 'fn', f: 'drainingKiss', v: 2 }] },
  charm: { cd: 15, t: 'enemy', range: 6, when: 'fight', fx: 'charm', c: FA, do: [{ o: 'st', k: 'weak', v: 0.3, s: 4, to: 'aim' }] },
  calmMind: { cd: 20, t: 'self', when: 'fight', fx: 'psychic', c: PS, do: [{ o: 'st', k: 'power', v: 0.3, s: 8, to: 'self' }, { o: 'st', k: 'guard', v: 0.2, s: 8, to: 'self' }] },
  ribbonLink: { cd: 20, t: 'ally', range: 6, when: 'allyHurt', fx: 'charm', c: FA, do: [{ o: 'fn', f: 'ribbonLink', v: 0.02, s: 8 }] },
  moonblast: { cd: 25, t: 'enemy', range: 7, when: 'fight', fx: 'orb', c: FA, do: [{ o: 'hit', x: 3 }, { o: 'st', k: 'weak', v: 0.2, s: 4, to: 'hit' }] },
  soothingAura: { cd: 30, t: 'point', range: 6, area: 3.5, when: 'fight', fx: 'charm', c: WA, do: [{ o: 'st', k: 'weak', v: 0.25, s: 4, to: 'enemiesAt', r: 3.5 }] },
  // Vaporeon
  aquaRing: { cd: 20, t: 'point', range: 6, area: 3.2, when: 'allyHurt', fx: 'water', c: WA, do: [{ o: 'zone', z: 'aqua', r: 3.2, s: 8, v: 0.1 }] },
  soak: { cd: 18, t: 'enemy', range: 6, when: 'fight', fx: 'water', c: WA, do: [{ o: 'st', k: 'vuln', v: 0.15, s: 5, to: 'aim' }] },
  haze: { cd: 25, t: 'point', range: 6, area: 3.5, when: 'debuffed', fx: 'dark', c: DA, do: [{ o: 'clear', to: 'alliesAt', r: 3.5, what: 'all' }, { o: 'clear', to: 'enemiesAt', r: 3.5, what: 'all' }] },
  acidArmor: { cd: 35, t: 'self', when: 'low', fx: 'water', c: DA, do: [{ o: 'st', k: 'gone', s: 4, to: 'self' }] },
  // Umbreon
  snarl: { cd: 15, t: 'enemy', range: 4, when: 'fight', sound: true, fx: 'sound', c: DA, do: [{ o: 'hit', x: 0, cone: 4.5 }, { o: 'st', k: 'weak', v: 0.2, s: 4, to: 'hit' }] },
  confuseRay: { cd: 20, t: 'enemy', range: 6, when: 'fight', fx: 'orb', c: DA, do: [{ o: 'st', k: 'confuse', v: 1, s: 6, to: 'aim' }] },
  moonlight: { cd: 35, t: 'self', when: 'hurt', fx: 'heal', c: GO, do: [{ o: 'heal', v: 0.12, to: 'self' }] },
  meanLook: { cd: 25, t: 'enemy', range: 5, when: 'fight', fx: 'dark', c: FG, do: [{ o: 'st', k: 'root', s: 4, to: 'aim' }] },
  foulPlay: { cd: 20, t: 'enemy', range: 1.6, when: 'fight', fx: 'dark', c: DA, do: [{ o: 'fn', f: 'foulPlay', v: 3 }] },
  // Espeon
  confusion: { cd: 10, t: 'enemy', range: 6, when: 'fight', fx: 'psychic', c: PS, do: [{ o: 'hit', x: 1.5, r: 1.6 }, { o: 'st', k: 'atkSlow', v: 0.2, s: 2, to: 'hit' }] },
  foresight: { cd: 25, t: 'self', when: 'hurt', fx: 'psychic', c: PS, do: [{ o: 'st', k: 'dodge', v: 99, s: 2, to: 'self' }] },
  futureSight: { cd: 25, t: 'point', range: 7, area: 2.6, when: 'fight', fx: 'psychic', c: PS, do: [{ o: 'zone', z: 'future', r: 2.6, s: 0.1, delay: 2, v: 4 }] },
  psychic: { cd: 20, t: 'point', range: 7, area: 2.4, when: 'fight', fx: 'psychic', c: PS, do: [{ o: 'hit', x: 2.5, r: 2.4 }] },
  // Jolteon
  quickAttackJolt: { cd: 6, t: 'enemy', range: 6, when: 'fight', fx: 'dash', c: EL, do: [{ o: 'dash', how: 'to' }, { o: 'hit', x: 1.5 }] },
  agility: { cd: 20, t: 'self', when: 'fight', fx: 'buff', c: EL, do: [{ o: 'st', k: 'haste', v: 0.3, s: 5, to: 'self' }, { o: 'st', k: 'atkHaste', v: 0.3, s: 5, to: 'self' }] },
  thunderWave: { cd: 18, t: 'enemy', range: 5, when: 'fight', fx: 'spark', c: EL, do: [{ o: 'st', k: 'slow', v: 0.5, s: 3, to: 'aim' }] },
  voltSwitch: { cd: 20, t: 'enemy', range: 5, when: 'fight', fx: 'spark', c: EL, do: [{ o: 'hit', x: 2.5 }, { o: 'dash', how: 'back', len: 5 }] },
  discharge: { cd: 25, t: 'self', when: 'many', fx: 'spark', c: EL, do: [{ o: 'hit', x: 2, around: 3 }, { o: 'st', k: 'slow', v: 0.3, s: 2, to: 'hit' }] },
  // Glaceon
  iceShard: { cd: 3, t: 'enemy', range: 7, when: 'fight', fx: 'ice', c: IC, do: [{ o: 'fn', f: 'iceShard' }] },
  icyWind: { cd: 15, t: 'enemy', range: 5, when: 'fight', fx: 'ice', c: IC, do: [{ o: 'hit', x: 1.5, cone: 5.5 }, { o: 'st', k: 'slow', v: 0.3, s: 3, to: 'hit' }] },
  frostBreath: { cd: 15, t: 'enemy', range: 6, when: 'fight', fx: 'ice', c: IC, do: [{ o: 'hit', x: 1.5 }, { o: 'st', k: 'freeze', s: 1.5, to: 'hit' }] },
  sheerCold: { cd: 40, t: 'enemy', range: 6, when: 'finish', fx: 'ice', c: 0xffffff, do: [{ o: 'fn', f: 'sheerCold', v: 0.2 }] },
  snowscapeGlaceon: { cd: 35, t: 'self', when: 'hurt', fx: 'ice', c: IC, do: [{ o: 'st', k: 'hidden', s: 4, to: 'allies', r: 4 }] },
  // Leafeon
  leafBlade: { cd: 8, t: 'enemy', range: 1.4, when: 'fight', fx: 'slash', c: GR, do: [{ o: 'hit', x: 2 }] },
  xScissor: { cd: 12, t: 'enemy', range: 1.4, when: 'fight', fx: 'slash', c: GR, do: [{ o: 'hit', x: 2 }, { o: 'st', k: 'defDown', v: 25, s: 4, to: 'hit' }] },
  synthesis: { cd: 35, t: 'self', when: 'hurt', fx: 'heal', c: GR, do: [{ o: 'heal', v: 0.1, to: 'self' }] },
  leechSeed: { cd: 20, t: 'enemy', range: 5, when: 'fight', fx: 'leaf', c: GR, do: [{ o: 'st', k: 'leech', v: 0.01, s: 8, to: 'aim' }] },
  solarBlade: { cd: 25, t: 'enemy', range: 2, when: 'fight', wind: 1.5, fx: 'slash', c: GO, do: [{ o: 'hit', x: 5 }] },
  // Flareon
  flamethrower: { cd: 10, t: 'enemy', range: 4, when: 'fight', fx: 'fire', c: FI, do: [{ o: 'hit', x: 2, cone: 4.5 }] },
  lavaPlume: { cd: 12, t: 'self', when: 'close', fx: 'fire', c: FI, do: [{ o: 'hit', x: 1.5, around: 3 }, { o: 'st', k: 'burn', s: 4, to: 'hit' }] },
  fireSpin: { cd: 20, t: 'point', range: 6, area: 2.4, when: 'fight', fx: 'fire', c: FI, do: [{ o: 'zone', z: 'fire', r: 2.4, s: 4, v: 0.3 }] },
  willOWisp: { cd: 18, t: 'enemy', range: 6, when: 'fight', fx: 'fire', c: 0x8878f0, do: [{ o: 'st', k: 'burn', s: 5, to: 'aim' }, { o: 'st', k: 'weak', v: 0.2, s: 5, to: 'aim' }] },
  flareBlitz: { cd: 25, t: 'enemy', range: 6, when: 'fight', fx: 'fire', c: FI, do: [{ o: 'dash', how: 'to' }, { o: 'hit', x: 4 }, { o: 'pay', v: 0.1 }] },

  // ---------- Regigigas ----------
  crushGrip: { cd: 15, t: 'enemy', range: 2, when: 'fight', fx: 'punch', c: GO, do: [{ o: 'fn', f: 'crushGrip' }] },
  bodySlamGiant: { cd: 15, t: 'enemy', range: 2.5, when: 'fight', fx: 'slam', c: GD, do: [{ o: 'hit', x: 3, r: 3 }, { o: 'st', k: 'slow', v: 0.4, s: 3, to: 'hit' }] },
  wideGuard: { cd: 35, t: 'self', when: 'fight', fx: 'shield', c: GO, do: [{ o: 'zone', z: 'dome', r: 5, s: 8, v: 900 }] },
  gigaImpact: { cd: 40, t: 'point', range: 10, when: 'fight', fx: 'slam', c: PS, do: [{ o: 'dash', how: 'line', len: 10, through: 6 }, { o: 'st', k: 'exposed', s: 3, to: 'self' }] },
  hyperBeamGiant: { cd: 90, t: 'enemy', range: 11, when: 'fight', wind: 0.8, fx: 'beam', c: FI, do: [{ o: 'hit', x: 6 }] },
  awakening: { cd: 120, t: 'self', when: 'never', fx: 'light', c: GO, do: [{ o: 'st', k: 'awake', s: 12, to: 'self' }] },
  giantsMakingRock: { cd: 120, t: 'self', when: 'never', fx: 'ring', c: GD, do: [{ o: 'fn', f: 'makeRegi', v: 0, s: 30 }] },
  giantsMakingIce: { cd: 120, t: 'self', when: 'never', fx: 'ring', c: IC, do: [{ o: 'fn', f: 'makeRegi', v: 1, s: 30 }] },
  giantsMakingSteel: { cd: 120, t: 'self', when: 'never', fx: 'ring', c: ST, do: [{ o: 'fn', f: 'makeRegi', v: 2, s: 30 }] },
  // ---------- Arceus ----------
  judgment: { cd: 25, t: 'point', range: 14, area: 3, when: 'fight', fx: 'light', c: GO, do: [{ o: 'fn', f: 'judgment', v: 5, r: 3 }] },
  recover: { cd: 60, t: 'self', when: 'low', fx: 'heal', c: GO, do: [{ o: 'heal', v: 0.25, to: 'self' }] },
  extremeSpeedArceus: { cd: 20, t: 'point', range: 9, when: 'fight', fx: 'dash', c: 0xffffff, do: [{ o: 'st', k: 'gone', s: 0.7, to: 'self' }, { o: 'dash', how: 'line', len: 9, through: 3 }] },
  gravity: { cd: 40, t: 'point', range: 9, area: 4.5, when: 'fight', fx: 'psychic', c: DA, do: [{ o: 'st', k: 'stun', s: 1.5, to: 'enemiesAt', r: 4.5 }, { o: 'zone', z: 'gravity', r: 4.5, s: 5 }] },
  perishSong: { cd: 90, t: 'point', range: 9, area: 5, when: 'never', sound: true, fx: 'sound', c: DA, do: [{ o: 'zone', z: 'perish', r: 5, s: 0.1, delay: 6, v: 0.4 }] },
  roarOfTime: { cd: 120, t: 'point', range: 10, area: 5, when: 'never', fx: 'ring', c: WA, do: [{ o: 'st', k: 'freeze', s: 3, to: 'enemiesAt', r: 5 }, { o: 'zone', z: 'time', r: 5, s: 3 }] },
  spacialRend: { cd: 120, t: 'point', range: 10, when: 'never', fx: 'slash', c: PS, do: [{ o: 'hit', x: 8, line: 11 }, { o: 'fn', f: 'rift', s: 5 }] },
  shadowForce: { cd: 120, t: 'point', range: 12, area: 3.5, when: 'never', fx: 'dark', c: DA, do: [{ o: 'fn', f: 'shadowForce', v: 6, s: 2, r: 3.5 }] },
};

/** Damage over time: share of max HP a second (burn, poison); `burn` is the wiki's "burned". */
export const DOT = { burn: 0.012, poison: 0.01, sleepGuardWorker: 0.25 };
/** Small numbers used by special steps and passives. */
export const TUNE_SKILLS = {
  dashSpeed: 13, backSpeed: 10, coneCos: 0.6, lineWidth: 1, iceShardEvery: 3, iceShardMax: 5, regigigasRegenMax: 0.012, regigigasRegenPerHit: 0.0006,
  regigigasFlat: 6, gutsPower: 0.3, toxicPower: 0.3, critHoneMul: 1.5, auraTiles: 6, zapSpeed: 7, plateSwitchSec: 1, plateCd: 10, skyRange: 1.5, rainRange: 1.3,
  /** Insect Plate: shots, each one's share of Judgment's multiple, seconds between them, and where they scatter. */
  insect: { shots: 5, each: 0.3, gap: 0.25, at: [[0, 0], [1, 0], [-0.8, 0.6], [0.2, -1], [0, 0.9]] }, plateAll: 0.2,
};
/** Statuses that count as debuffs (Guts, Quick Feet, Clear Amulet, cleansing). */
export const DEBUFFS = new Set<StatusKind>(['slow', 'atkSlow', 'weak', 'vuln', 'defDown', 'stun', 'sleep', 'freeze', 'root', 'taunt', 'burn', 'poison', 'leech', 'miss', 'silence', 'noItem', 'confuse', 'drowsy', 'buildSlow']);
/** Statuses that stop a squad from acting at all. */
export const STOPS = new Set<StatusKind>(['stun', 'sleep', 'freeze', 'exposed']);
