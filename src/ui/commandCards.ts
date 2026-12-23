// What the command card shows for each selection (wiki: Buildings and Tiers, Research and Upgrades, Heroes, Units and
// Skills, the Normal kits). Warcraft III's 4 × 3 grid: Pokémon squads need room for orders, three skills, Reinforce and
// Evolve. In a match every button works; in the old test scenes only the unit orders do. Buttons on sub-cards and
// buildings use grid hotkeys (Q W E R / A S D F / Z X C V, Warcraft III's grid option); orders keep StarCraft's letters.
import { DATA } from '../data';
import { BUILDINGS, ECON, TIER_UP, type BuildKey, type Cost3 } from '../data/economy';
import { MEGA_OF } from '../data/itemsFx';
import { EEVEELUTIONS, KITS } from '../data/kits';
import { STATS } from '../data/stats';
import { RESEARCH } from '../data/researchFx';
import { SKILLS } from '../data/skills';
import type { Cmd as SimCmd } from '../sim/commands';
import type { Building } from '../sim/map';
import type { Squad, World } from '../sim/world';
import { pokeName, TEXT } from './strings';

export type Cost = 'berries' | 'stones' | 'mega';
export type Target = 'move' | 'moveOnly' | 'attack' | 'patrol' | 'gather' | 'rally';

export interface Cmd {
  id: string;
  name: string;
  tip: string;
  /** icons.ts id, or `poke:<species>` for a PMD portrait. */
  icon: string;
  key?: string;
  /** Orders on the selected squads. */
  wired?: Target | 'stop' | 'hold' | 'reinforce';
  /** Opens another card. */
  sub?: string;
  /** Why it can't be used (padlock on the button). */
  lock?: string;
  /** Which resources pay (test scenes), or the real price in a match, and how long it takes. */
  cost?: Cost[];
  price?: Cost3;
  time?: number;
  /** Matches: the command it gives, a building to place, or a skill slot to use. */
  give?: SimCmd;
  place?: BuildKey;
  skill?: number;
  /** Skills: auto-cast state, seconds left of the cooldown, and its length. */
  auto?: boolean;
  /** Extra lines under the text. */
  notes?: string[];
  /** Highlighted (an evolution that is ready, a toggle that is on). */
  lit?: boolean;
}
export type Card = (Cmd | null)[];
export const CARD_SLOTS = 12;
export const GRID_KEYS = ['Q', 'W', 'E', 'R', 'A', 'S', 'D', 'F', 'Z', 'X', 'C', 'V'];

const c = (id: string, icon: string, extra: Partial<Cmd> = {}): Cmd => {
  const t = TEXT.cmds[id] ?? TEXT.research[id] ?? [id, ''];
  return { id, name: t[0], tip: t[1], icon, ...extra };
};
const back = () => c('back', 'back', { key: 'Esc' });
function pad(card: Card, withBack = false): Card {
  const out = card.slice(0, CARD_SLOTS);
  while (out.length < CARD_SLOTS) out.push(null);
  if (withBack) out[CARD_SLOTS - 1] = back();
  return out;
}
/** Grid hotkeys for a building's card or a sub-card. */
const grid = (card: Card): Card => card.map((b, k) => (b && !b.key ? { ...b, key: GRID_KEYS[k] } : b));

const SKILL_KEYS = ['Q', 'W', 'E', 'R'];
/** The icon that fits a skill's look (src/data/skills.ts fx). */
const FX_ICON: Record<string, string> = {
  star: 'star', slash: 'attack', claw: 'attack', punch: 'fistI', kick: 'fistI', bite: 'fistI', slam: 'fistI', dash: 'dashI', cone: 'soundI', sound: 'soundI', ring: 'orbI', beam: 'boltI', orb: 'orbI', bolt: 'boltI', heal: 'heartI',
  buff: 'tierUpC', debuff: 'eyeI', shield: 'shieldI', charm: 'heartI', fire: 'flameI', ice: 'iceI', water: 'drop', leaf: 'leafI', spark: 'boltI', psychic: 'eyeI', dig: 'stoneC', sleep: 'zzzC', work: 'gearI', light: 'star', dark: 'eyeI', none: 'star',
};
export const skillIcon = (id: string) => { const s = SKILLS[id]; return s ? `fx:${FX_ICON[s.fx]}#${s.c.toString(16).padStart(6, '0')}` : 'skill1'; };

export function skillNotes(id: string): string[] {
  const s = SKILLS[id];
  return s ? [TEXT.g.cd(s.cd)] : [];
}

function skillBtn(w: World, sq: Squad, k: number): Cmd | null {
  const g = sq.g!, id = g.skills[k], G = w.game!;
  if (!id) return null;
  const t = TEXT.g.skills[id] ?? [id, ''], why = G.fx.locked(sq, k), s = SKILLS[id];
  return {
    id: `skill${k + 1}`, name: t[0], tip: t[1], icon: skillIcon(id), key: SKILL_KEYS[k], skill: k, auto: s.when === 'never' ? undefined : g.auto[k],
    notes: [...skillNotes(id), s.when === 'never' ? TEXT.g.ultimate : g.auto[k] ? TEXT.g.autoOn : TEXT.g.autoOff], lock: why ? TEXT.g.lock[why]?.('') ?? why : undefined,
  };
}

/** The old test scenes' skill buttons (information only). */
function skills(species: string): Card {
  const kit = DATA.species[species]?.kit;
  if (!kit) return [null, null, null];
  return kit.skills.map((id, k) => {
    const t = TEXT.skillNames[id] ?? [id, ''];
    const lock = k >= kit.stageCap ? TEXT.locks.stage(kit.stageCap) : k > 0 ? TEXT.locks.research : undefined;
    return { id: `skill${k + 1}`, name: t[0], tip: t[1], icon: `skill${k + 1}`, lock };
  });
}

const lockText = (why: string, arg?: string) => (why ? TEXT.g.lock[why]?.(arg ?? '') ?? why : undefined);

function evolveBtn(w: World, sq: Squad, ids: number[]): Cmd {
  const sp = DATA.species[sq.species];
  if (!sp || !sp.evolves.length) return c('evolve', 'evolve', { lock: TEXT.locks.final });
  if (sp.evolves.length > 1) return c('evolveMenu', 'evolve', { sub: `evolve:${sq.species}`, key: 'V' });
  return evolveTo(w, sq, ids, sp.evolves[0], 'V');
}
function evolveTo(w: World, sq: Squad, ids: number[], to: string, key?: string): Cmd {
  const base = { ...c('evolve', `poke:${to}`), id: `evolve:${to}`, name: TEXT.evolveTo(pokeName(to)), key };
  if (!w.game) return { ...base, icon: DATA.species[sq.species].evolves.length > 1 ? `type:${to}` : 'evolve', cost: ['berries', 'mega'] };
  const i = w.game.evolveInfo(sq, to);
  return { ...base, price: i.cost, time: ECON.evolve.sec, lock: lockText(i.lock, i.arg), give: { t: 'evolve', squads: ids, to } };
}

function squadCard(w: World, squads: Squad[]): Card {
  const sq = squads[0], sp = DATA.species[sq.species], G = w.game, ids = squads.map((s) => s.id);
  const orders = {
    move: c('move', 'move', { key: 'M', wired: 'move' }), stop: c('stop', 'stop', { key: 'S', wired: 'stop' }),
    hold: c('hold', 'hold', { key: 'H', wired: 'hold' }), reinforce: c('reinforce', 'reinforce', { key: 'F', cost: ['berries'], wired: 'reinforce' }),
  };
  if (sp?.class === 'worker') {
    const shelterOn = !!G?.tg[sq.team].shelter;
    const shelter = !G ? c('shelter', 'shelter', { lock: TEXT.locks.research })
      : c('shelter', shelterOn ? 'release' : 'shelter', { key: 'T', give: { t: 'shelter' }, lit: shelterOn, lock: G.has(sq.team, 'shelter') ? undefined : lockText('shelterResearch'), ...(shelterOn ? { name: TEXT.g.shelterOn[0], tip: TEXT.g.shelterOn[1] } : {}) });
    // workers can't fight (wiki: Normal workers can't attack): Gather and Return in Attack's place
    return pad([
      orders.move, orders.stop, c('gather', 'gather', G ? { key: 'G', wired: 'gather' } : {}), c('returnCargo', 'returnCargo', G ? { key: 'C', give: { t: 'returnCargo', squads: ids } } : {}),
      orders.hold, orders.reinforce, evolveBtn(w, sq, ids), c('build', 'build', { sub: 'build', key: 'B' }),
      ...(G ? [0, 1, 2].map((k) => skillBtn(w, sq, k)) : skills(sq.species)), shelter,
    ]);
  }
  const attack = c('attack', 'attack', { key: 'A', wired: 'attack' }), patrol = c('patrol', 'patrol', { key: 'P', wired: 'patrol' }), moveOnly = c('moveOnly', 'moveOnly', { key: 'G', wired: 'moveOnly' });
  if (!G) return pad([orders.move, orders.stop, attack, patrol, orders.hold, orders.reinforce, evolveBtn(w, sq, ids), c('mega', 'mega', { cost: ['mega'], lock: sp?.mega ? undefined : TEXT.locks.megaItem }), ...skills(sq.species), moveOnly]);
  if (sp?.hero) {
    const plate = sq.g!.passive === 'multitype' ? c('changePlate', `plate:${G.fx.plateOf(sq)}`, { name: TEXT.g.changePlate[0], tip: TEXT.g.changePlate[1], sub: 'hold:1', key: 'V' }) : moveOnly;
    return pad([orders.move, orders.stop, attack, patrol, orders.hold, orders.reinforce, plate, plate === moveOnly ? null : moveOnly, ...[0, 1, 2, 3].map((k) => skillBtn(w, sq, k))]);
  }
  const m = MEGA_OF[sq.species];
  let last: Cmd | null = null;
  if (m) { const i = G.megaInfo(sq); last = c('mega', 'mega', { key: 'R', price: i.cost, time: ECON.mega.sec, lock: lockText(i.lock, i.arg), give: { t: 'mega', squads: ids } }); }
  return pad([orders.move, orders.stop, attack, patrol, orders.hold, orders.reinforce, sp?.evolves.length ? evolveBtn(w, sq, ids) : null, last, ...[0, 1, 2].map((k) => skillBtn(w, sq, k)), moveOnly]);
}

const trainPoke = (species: string | null, tier: number, ccTier: number): Cmd | null => {
  if (!species) return { ...c('train', 'lock'), name: TEXT.partyEmpty, tip: '', lock: TEXT.locks.party };
  return { ...c('train', `poke:${species}`, { cost: ['berries'] }), id: `train:${species}`, name: TEXT.trainName(pokeName(species)), lock: ccTier < tier ? TEXT.locks.tier(tier) : undefined };
};
const roleLine = (species: string) => TEXT.classes[DATA.species[species]?.class ?? 'none'];

function buildingCard(w: World, b: Building, ccTier: number, player: boolean): Card {
  if (!player) return pad([]); // enemy buildings: information only (StarCraft)
  const G = w.game;
  if (!G) return oldBuildingCard(b, ccTier);
  const st = G.struct(b.id);
  if (!st) return pad([]);
  const team = st.team, rally = c('rally', 'rally', { wired: 'rally' });
  if (st.construction) { const p = pad([]); p[CARD_SLOTS - 1] = { id: 'cancelBuild', name: TEXT.g.cancelBuild[0], tip: TEXT.g.cancelBuild[1], icon: 'back', key: 'V', give: { t: 'cancelBuild', b: st.id } }; return p; }
  const train = (species: string): Cmd => ({ ...c('train', `poke:${species}`), id: `train:${species}`, name: TEXT.trainName(pokeName(species)), tip: roleLine(species), price: G.trainCost(species), time: Math.round(unitTime(species) * (1 - G.tech(team, 'quickRecruitment'))), give: { t: 'train', b: st.id, species } });
  const party = G.rules.parties[team].slots;
  const release = c('release', 'release', { give: { t: 'release', b: st.id } });
  switch (st.key) {
    case 'command': {
      const workers = party.filter((p) => p.species && DATA.species[p.species].class === 'worker').map((p) => p.species!);
      const why = G.tierProblem(team), next = TIER_UP[w.teams[team].tier + 1];
      const up = c('tierUp', 'tierUp', { price: next?.cost, time: next?.time, lock: lockText(why), give: { t: 'tierUp', b: st.id }, name: next ? `${TEXT.cmds.tierUp[0]} (${w.teams[team].tier + 1})` : TEXT.cmds.tierUp[0] });
      const on = G.tg[team].shelter;
      const card: Card = [...workers.slice(0, 7).map(train)];
      while (card.length < 8) card.push(null);
      card.push(up, rally, null, c('shelter', on ? 'release' : 'shelter', { give: { t: 'shelter' }, lit: on, lock: G.has(team, 'shelter') ? undefined : lockText('shelterResearch'), ...(on ? { name: TEXT.g.shelterOn[0], tip: TEXT.g.shelterOn[1] } : {}) }));
      return grid(pad(card));
    }
    case 'training': {
      const f = party.filter((p) => p.kind === 'free' && p.species && DATA.species[p.species].class !== 'worker').map((p) => p.species!);
      const card: Card = f.map(train);
      while (card.length < 11) card.push(null);
      return grid(pad([...card, rally]));
    }
    case 'lab':
      return grid(pad([
        c('resEconomy', 'research', { sub: 'res:economy' }), c('resDefense', 'research', { sub: 'res:defense' }), c('resWar', 'research', { sub: 'res:war' }), c('resClass', 'classUp', { sub: 'res:class' }),
        { id: 'resSkills', name: TEXT.g.resSkills[0], tip: TEXT.g.resSkills[1], icon: 'skill1', sub: 'res:skills' },
      ]));
    case 'altar0': {
      const mk = (id: string, icon: string, text: string): Cmd => { const i = G.heroInfo(team, id); return c(text, icon, { price: i.cost, time: i.time, lock: lockText(i.lock, i.arg), give: { t: 'altar', b: st.id, id } }); };
      return grid(pad([mk('regirock', 'shard', 'regirock'), mk('regice', 'shard', 'regice'), mk('registeel', 'shard', 'registeel'), mk('regigigas', 'poke:regigigas', 'trainRegigigas'), null, null, null, null, null, null, null, rally]));
    }
    case 'altar1': {
      const i = G.heroInfo(team, 'arceus');
      return grid(pad([c('makePlate', 'plate', { sub: 'plates:1', name: `${TEXT.cmds.makePlate[0]} ${G.tg[team].plates.length}/18` }), c('trainArceus', 'poke:arceus', { price: i.cost, time: i.time, lock: lockText(i.lock, i.arg), give: { t: 'altar', b: st.id, id: 'arceus' } }), null, null, null, null, null, null, null, null, null, rally]));
    }
    case 'center': case 'campfire': case 'mine': return grid(pad([release]));
    case 'safehouse': return pad([]);
    case 'watchtower': { const t = st.on ? TEXT.g.towerOn : TEXT.g.towerOff; return grid(pad([{ id: 'towerFire', name: t[0], tip: t[1], icon: st.on ? 'stop' : 'attack', give: { t: 'toggleB', b: st.id } }])); }
    case 'converter': { const t = st.on ? TEXT.g.convertOn : TEXT.g.convertOff; return grid(pad([{ id: 'convert', name: t[0], tip: t[1], icon: st.on ? 'stop' : 'convert', give: { t: 'toggleB', b: st.id } }])); }
    default: return pad([]);
  }
}
const unitTime = (species: string) => STATS[species]?.time ?? 20;

/** The old test scenes' building cards (buttons show what the wiki plans). */
function oldBuildingCard(b: Building, ccTier: number): Card {
  const kind = b.kind === 'altar' ? `altar${b.variant}` : b.kind;
  switch (kind) {
    case 'command': return pad([{ ...c('trainWorker', `poke:${DATA.party.find((p) => p.kind === 'worker')!.species}`, { cost: ['berries'] }) }, c('tierUp', 'tierUp', { lock: b.tier >= 6 ? TEXT.locks.maxTier : undefined }), c('rally', 'rally'), c('shelter', 'shelter', { lock: TEXT.locks.research })]);
    case 'training': return pad([...DATA.party.filter((p) => p.kind === 'free').map((p) => trainPoke(p.species, p.tier, ccTier)), c('rally', 'rally')]);
    case 'center': return pad([c('heal', 'heal'), c('release', 'release'), c('rally', 'rally')]);
    case 'campfire': return pad([c('heal', 'heal'), c('release', 'release')]);
    default: return pad([]);
  }
}

const LINES: Record<string, string[]> = {
  economy: ['biggerBaskets', 'trailPaths', 'quickConstruction', 'orchardCare', 'lighterUpkeep', 'prospecting', 'deepMining', 'stoneStockpile', 'betterConverter'],
  defense: ['shelter', 'shelterDrills', 'reinforcedWalls', 'longRangeTowers', 'backupRepair', 'fastRepairs', 'thickWalls', 'lookoutTraining', 'fortifiedPoints'],
  war: ['rapidReinforcement', 'basicDrills', 'fieldHospital', 'homeGround', 'veteranSquads', 'quickRecruitment', 'cheaperReinforcing'],
};
const CLASS_LINES = DATA.research.classLines;
const PLATES = DATA.research.plates;
const BUILD_LIST = DATA.buildings.buildMenu as BuildKey[];
export const researchName = (id: string): string => (id.startsWith('skill') ? TEXT.g.skillResearch(pokeName(id.slice(7)), Number(id[5])) : (TEXT.g.research[id] ?? TEXT.research[id] ?? [id])[0]);
const researchTip = (id: string): string => (TEXT.g.research[id] ?? TEXT.research[id] ?? ['', ''])[1];

/** Sub-cards: Build menu, Evolve branches, research lines, Plates (two pages). */
function subCard(w: World, id: string, sel: Selection, team: number): Card {
  const [kind, arg] = id.split(':'), G = w.game, st = sel.kind === 'building' && G ? G.struct(sel.building.id) : undefined;
  if (kind === 'build') {
    const list = [...BUILD_LIST.filter((k) => k !== 'altar0' && k !== 'altar1'), 'mine' as BuildKey];
    const order: BuildKey[] = ['campfire', 'storehouse', 'training', 'lab', 'mine', 'center', 'watchtower', 'safehouse', 'command', 'converter'];
    list.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    const btn = (k: BuildKey): Cmd => {
      const S = BUILDINGS[k], need = G && w.teams[team].tier < S.tier;
      return { id: `build:${k}`, name: TEXT.buildings[k], tip: TEXT.buildingDesc[k], icon: `b:${k}`, ...(G ? { price: S.cost, time: S.time, place: k, lock: need ? lockText('needTier', `${S.tier}`) : undefined } : { cost: ['stones'] as Cost[] }) };
    };
    const card: Card = list.slice(0, 10).map(btn);
    card.push({ id: 'altars', name: TEXT.buildings.altar0.replace(/^[^']*'s /, ''), tip: TEXT.buildingDesc.altar0, icon: 'b:altar1', sub: 'altars' });
    return grid(pad(card, true));
  }
  if (kind === 'altars') return grid(pad((['altar0', 'altar1'] as BuildKey[]).map((k) => { const S = BUILDINGS[k]; return { id: `build:${k}`, name: TEXT.buildings[k], tip: TEXT.buildingDesc[k], icon: `b:${k}`, price: S.cost, time: S.time, place: k, lock: G && w.teams[team].tier < S.tier ? lockText('needTier', `${S.tier}`) : undefined }; }), true));
  if (kind === 'evolve' && sel.kind === 'squads') {
    const mine = sel.squads.filter((s) => s.species === arg), ids = mine.map((s) => s.id);
    return grid(pad(mine.length ? (DATA.species[arg]?.evolves ?? []).map((e) => evolveTo(w, mine[0], ids, e)) : [], true));
  }
  if (kind === 'res') {
    const btn = (r: string, icon: string): Cmd => {
      const i = G!.researchInfo(team, r)!;
      const lock = i.lock ? lockText(i.lock, i.lock === 'excluded' || i.lock === 'needs' ? researchName(i.arg!) : i.arg) : undefined;
      let tip = researchTip(r);
      if (r.startsWith('skill')) { const names = lineSkills(w, team, r.slice(7), Number(r[5]) - 1); tip = names.map((n) => `${n[0]}: ${n[1]}`).join(' '); }
      return { id: r, name: researchName(r), tip, icon, price: i.cost, time: i.time, lock, lit: i.lock === 'done', give: { t: 'research', b: st!.id, id: r } };
    };
    if (!G || !st) return pad([], true);
    if (arg === 'class') return grid(pad(CLASS_LINES.map((k) => ({ ...c(k, 'classUp'), sub: `res:${k}` })), true));
    if (arg === 'skills') {
      const lines = G.rules.parties[team].slots.filter((s) => s.species && s.kind !== 'sub' && s.kind !== 'legend').map((s) => s.species!);
      return grid(pad(lines.map((l) => { const lv = G.skillLevel(team, l) < 2 ? 2 : 3; return { ...btn(`skill${lv}:${l}`, `poke:${l}`) }; }), true));
    }
    const line = LINES[arg] ?? Object.keys(RESEARCH).filter((r) => RESEARCH[r].line === arg);
    return grid(pad(line.map((r) => btn(r, arg.startsWith('cls') ? 'classUp' : 'research')), true));
  }
  if (kind === 'plates' || kind === 'hold') {
    const page = arg === '2' ? PLATES.slice(10) : PLATES.slice(0, 10), hold = kind === 'hold';
    const sq = sel.kind === 'squads' ? sel.squads[0] : null;
    const card: Card = page.map((p) => {
      const base = { id: `plate:${p}`, name: TEXT.plates[p], tip: TEXT.g.platesFx[p], icon: `plate:${p}` };
      if (hold) return { ...base, lit: !!sq && G?.fx.plateOf(sq) === p, give: { t: 'plate' as const, squads: sq ? [sq.id] : [], plate: p } };
      if (!G || !st) return { ...base, cost: ['stones', 'mega'] as Cost[] };
      const i = G.heroInfo(team, `plate:${p}`);
      return { ...base, price: i.cost, time: i.time, lock: lockText(i.lock, i.arg), lit: i.lock === 'done', give: { t: 'altar' as const, b: st.id, id: `plate:${p}` } };
    });
    if (arg !== '2') card.push(c('morePlates', 'more', { sub: `${kind}:2` }));
    return grid(pad(card, true));
  }
  return pad([], true);
}

/** Names and texts of the skill(s) a line unlocks with its nth research (Eevee: every Eeveelution's). */
function lineSkills(w: World, team: number, line: string, k: number): [string, string][] {
  const party = w.game!.rules.parties[team], pick = (kit: string) => { const d = KITS[kit], id = d?.skills[k]?.[party.picks[kit]?.[k + 1] ?? 0]; return id ? TEXT.g.skills[id] : null; };
  const one = pick(line);
  if (line !== 'eevee' || k < 2) return one ? [one] : [];
  return EEVEELUTIONS.map((e) => pick(e)).filter((x): x is [string, string] => !!x).map((x) => [x[0], '']);
}

export type Selection =
  | { kind: 'none' }
  | { kind: 'squads'; squads: Squad[] }
  | { kind: 'building'; building: Building; player: boolean };

/** The card for a selection, or for the open sub-card. The first squad of the selection leads (StarCraft's subgroup). */
export function cardFor(w: World, sel: Selection, sub: string | null, ccTier: number, team: number): Card {
  if (sub) return subCard(w, sub, sel, team);
  if (sel.kind === 'squads') return sel.squads[0].team === team ? squadCard(w, sel.squads) : pad([]);
  if (sel.kind === 'building') return buildingCard(w, sel.building, ccTier, sel.player);
  return pad([]);
}
