import { describe, expect, test } from 'vitest';
import { DATA } from '../src/data';
import { KITS } from '../src/data/kits';
import { ITEM_ORDER, MEGA_OF } from '../src/data/itemsFx';
import { defaultParty } from '../src/data/parties';
import { SKILLS } from '../src/data/skills';
import { firstForm, kitOf, stageCap, type Party } from '../src/sim/game';
import { buildDuel } from '../src/sim/duelMap';
import { hashWorld } from '../src/sim/hash';
import { Match } from '../src/sim/match';
import type { Cmd } from '../src/sim/commands';

const arena = (party: Party, seed = 5) => {
  const m = new Match(buildDuel({ parties: [party, defaultParty()] }), seed), w = m.world, G = w.game!;
  for (const s of [...w.squads]) { s.hp = 0; w.removeSquad(s); }
  for (const t of [0, 1]) { w.teams[t].tier = 5; w.teams[t].res = [9e5, 9e5, 9e5]; for (const s of party.slots) if (s.species) G.tg[t].lv[s.species] = 3; }
  let seq = 0;
  return { m, w, G, give: (player: number, c: Cmd) => m.schedule({ tick: m.tick, player, seq: seq++, c }), run: (n: number) => { for (let k = 0; k < n; k++) m.step(); } };
};
/** A party with this species in it, every slot of its kit on option `o`. */
const partyWith = (species: string, o: number): Party => {
  const p = defaultParty(), first = firstForm(species);
  if (!p.slots.some((s) => s.species === first)) p.slots[7] = { kind: 'free', species: first, item: null };
  for (const kit of Object.keys(KITS)) p.picks[kit] = [o, o, o, o, o];
  return p;
};

describe('skills', () => {
  test('every form can use every skill option it has, and nothing breaks', () => {
    const missed: string[] = [];
    for (const [species, sp] of Object.entries(DATA.species)) {
      if (sp.summon || !kitOf(species)) continue;
      const def = KITS[kitOf(species)], most = Math.max(def.passives.length, ...def.skills.map((s) => s.length));
      for (let o = 0; o < most; o++) {
        const { w, G, give, run } = arena(partyWith(species, o));
        for (const kit of Object.keys(KITS)) G.rules.parties[0].picks[kit] = [o, ...KITS[kit].skills.map((s) => (s.length ? Math.min(o, s.length - 1) : 0)), 0];
        const worker = sp.class === 'worker', a = w.addSquad(species, 0, 56, 70), mate = w.addSquad('munchlax', 0, 55, 71), foe = w.addSquad('munchlax', 1, 59, 70), foe2 = w.addSquad('eevee', 1, 58.5, 71.5);
        for (const s of [mate, foe, foe2]) { s.hp = s.maxHp *= 40; s.hp *= 0.6; }
        a.maxHp *= 10; a.hp = a.maxHp * 0.6; a.mhp *= 10;
        run(8);
        expect(a.g!.skills.length).toBeGreaterThan(0);
        for (let k = 0; k < Math.min(a.g!.skills.length, stageCap(species)); k++) {
          const id = a.g!.skills[k];
          if (!id) continue;
          const s = SKILLS[id];
          w.events.length = 0;
          for (const q of [a]) { q.g!.cd = [0, 0, 0, 0]; q.g!.auto = [false, false, false, false]; q.g!.st = []; q.g!.act = null; q.g!.n.usedFirst = 1; q.g!.n.shards = 5; q.g!.load = worker ? { res: 'berry', n: 5 } : null; }
          foe.hp = id === 'sheerCold' ? foe.maxHp * 0.1 : foe.maxHp * 0.6;
          const aim = s.t === 'enemy' ? foe : s.t === 'ally' || s.t === 'worker' ? mate : null;
          give(0, { t: 'cast', squads: [a.id], slot: k, x: foe.x, y: foe.y, ...(aim ? { target: aim.id } : {}) });
          let cast = false;
          for (let q = 0; q < 90; q++) { run(1); if (w.events.some((e) => e.t === 'skill' && e.id === id && e.ph === 'cast')) cast = true; }
          run(60);
          if (!cast) missed.push(`${species}/${id}`);
          expect(Number.isFinite(a.hp) && Number.isFinite(foe.hp) && Number.isFinite(foe.x), `${species}/${id}`).toBe(true);
        }
      }
    }
    expect(missed).toEqual([]);
  }, 60000);

  test('a fight with every held item runs and stays in step', () => {
    const go = () => {
      const out: string[] = [];
      for (let k = 0; k < ITEM_ORDER.length; k += 7) {
        const p = defaultParty();
        ['eevee', 'zangoose', 'teddiursa', 'whismur', 'rattata', 'wooloo', 'happiny'].forEach((s, i) => { p.slots[i + 1] = { kind: 'free', species: s, item: ITEM_ORDER[(k + i) % ITEM_ORDER.length] }; });
        const { w, run } = arena(p);
        p.slots.slice(1, 8).forEach((s, i) => { w.addSquad(s.species!, 0, 52 + i * 1.4, 72); w.addSquad(s.species!, 1, 52 + i * 1.4, 76); });
        run(400);
        out.push(hashWorld(w));
      }
      return out;
    };
    expect(go()).toEqual(go());
  }, 60000);

  test('evolving, Mega Evolving, heroes and Plates', () => {
    const p = defaultParty();
    p.slots[1] = { kind: 'free', species: 'buneary', item: 'lopunnite' }; p.slots[4] = { kind: 'free', species: 'audino', item: 'audinite' };
    const { w, G, give, run } = arena(p);
    const line = w.addSquad('buneary', 0, 45, 80), kang = w.addSquad('kangaskhan', 0, 47, 80), ev = w.addSquad('eevee', 0, 49, 80);
    line.hp *= 0.5;
    give(0, { t: 'evolve', squads: [line.id], to: 'lopunny' }); give(0, { t: 'evolve', squads: [ev.id], to: 'umbreon' });
    run(120);
    expect([line.species, ev.species, ev.g!.kit]).toEqual(['lopunny', 'umbreon', 'umbreon']);
    expect(Math.abs(line.hp / line.maxHp - 0.5)).toBeLessThan(0.12);
    give(0, { t: 'mega', squads: [line.id] }); run(5);
    give(0, { t: 'mega', squads: [kang.id] }); // only one Mega at a time
    run(200);
    expect([line.species, line.members.length, kang.species]).toEqual([MEGA_OF.lopunny.to, 1, 'kangaskhan']);
    const spots: [number, number][] = [];
    for (let y = 60; y < 90 && spots.length < 2; y++) for (let x = 30; x < 80; x++) if (w.map.canBuild(x, y, 8, 8) && spots.every(([a, b]) => Math.abs(a - x) > 9 || Math.abs(b - y) > 9)) { spots.push([x, y]); if (spots.length > 1) break; }
    const a0 = G.addStruct('altar0', ...spots[0], 0, true), a1 = G.addStruct('altar1', ...spots[1], 0, true);
    for (const id of ['regirock', 'regice', 'registeel']) give(0, { t: 'altar', b: a0.id, id });
    run(20 * 90);
    give(0, { t: 'altar', b: a0.id, id: 'regigigas' }); run(20 * 52);
    const reg = w.squads.find((s) => s.species === 'regigigas');
    expect(reg?.members.length).toBe(1);
    for (const pl of DATA.research.plates) { give(0, { t: 'altar', b: a1.id, id: `plate:${pl}` }); run(20 * (pl === 'blank' ? 16 : 8)); }
    expect(G.tg[0].plates.length).toBe(18);
    expect(w.squads.some((s) => s.species === 'regigigas')).toBe(false); // sacrificed for the Blank Plate
    give(0, { t: 'altar', b: a1.id, id: 'arceus' }); run(80);
    const arc = w.squads.find((s) => s.species === 'arceus')!;
    expect(arc).toBeTruthy();
    const foes = [0, 1, 2].map((k) => { const f = w.addSquad('munchlax', 1, arc.x + 6 + k, arc.y + 4); f.maxHp *= 30; f.hp = f.maxHp; f.g!.auto = f.g!.auto.map(() => false); f.g!.passive = ''; f.g!.item = null; return f; });
    for (const pl of DATA.research.plates) {
      arc.g!.n.plateCd = 0; arc.g!.cd = [0, 0, 0, 0];
      give(0, { t: 'plate', squads: [arc.id], plate: pl }); run(2);
      expect(G.fx.plateOf(arc)).toBe(pl);
      // (their own healing between the hits doesn't count)
      let hurt = 0, last = foes.map((f) => f.hp);
      give(0, { t: 'cast', squads: [arc.id], slot: 0, x: foes[1].x, y: foes[1].y });
      for (let k = 0; k < 75; k++) { run(1); foes.forEach((f, n) => { hurt += Math.max(0, last[n] - f.hp); }); last = foes.map((f) => f.hp); }
      expect(hurt, pl).toBeGreaterThan(100);
    }
  }, 60000);

  /** Two squads facing each other with nothing else going on, and `skill` ready in the first one's slot. */
  const face = (me: string, foe: string, gap: number, skill?: [number, string]) => {
    const a = arena(partyWith(me, 0)), { w } = a;
    const x = 47, y = 81, s = w.addSquad(me, 0, x, y), f = w.addSquad(foe, 1, x + gap, y);
    for (const q of [s, f]) { q.g!.auto = q.g!.auto.map(() => false); q.g!.item = null; q.g!.passive = ''; }
    if (skill) s.g!.skills[skill[0]] = skill[1];
    return { ...a, s, f, cast: (slot: number, at = f) => a.give(0, { t: 'cast', squads: [s.id], slot, x: at.x, y: at.y, target: at.id }) };
  };

  test('small clauses of the wiki kits hold', () => {
    // debuffs without damage
    { const { s, f, run, cast } = face('whismur', 'munchlax', 2, [0, 'supersonic']); s.g!.st.push({ k: 'atkOff', v: 1, until: 1e9, src: 0 }); f.g!.st.push({ k: 'atkOff', v: 1, until: 1e9, src: 0 }); const hp = f.hp; cast(0); run(30); expect(f.g!.st.some((q) => q.k === 'atkSlow')).toBe(true); expect(f.hp).toBeGreaterThanOrEqual(hp); }
    // Swift never misses; other skills are dodged
    for (const [id, hits] of [['swift', true], ['quickAttackEevee', false]] as const) {
      const { s, f, run, cast } = face('eevee', 'munchlax', 4, [0, id]); void s;
      f.g!.st.push({ k: 'dodge', v: 99, until: 1e9, src: 0 }); const hp = f.hp; cast(0); run(20);
      expect(f.hp < hp - 5, id).toBe(hits);
    }
    // rain gives Castform range, and it goes away again
    { const { w, s, run, give } = face('castform', 'munchlax', 30, [1, 'rainDance']); const r0 = s.range; give(0, { t: 'cast', squads: [s.id], slot: 1, x: s.x, y: s.y }); run(8); expect(s.range).toBeGreaterThan(r0 * 1.2); run(230); expect(s.range).toBeCloseTo(r0, 5); void w; }
    // Gravity: no dashing inside
    { const { G, w, s, run, cast } = face('eevee', 'munchlax', 4, [0, 'quickAttackEevee']); G.zones.push({ id: w.nextId++, z: 'gravity', x: s.x, y: s.y, r: 5, team: 1, until: 1e9, at: 0, v: 0, src: 0, plate: '', fired: false, tx: 0, ty: 0 }); cast(0); run(5); expect(s.g!.act).toBeNull(); expect(s.g!.cd[0]).toBe(0); }
    // Covet steals from a building
    { const { G, w, s, run, give } = face('rattata', 'munchlax', 40, [1, 'covet']); const cc = G.structs.find((b) => b.team === 1 && b.kind === 'command')!; w.teams[1].res[0] = 500; const [x, y] = G.freeNear(cc.x - 1, cc.y + 2, s); for (const m of s.members) { m.x = m.gx = x; m.y = m.gy = y; } s.x = x; s.y = y;
      const hp = cc.hp, mine = w.teams[0].res[0]; give(0, { t: 'cast', squads: [s.id], slot: 1, x: Math.max(cc.x, Math.min(cc.x + cc.w, x)), y: Math.max(cc.y, Math.min(cc.y + cc.h, y)) }); run(40); expect(cc.hp).toBeLessThan(hp); expect(w.teams[0].res[0]).toBeGreaterThan(mine + 10); }
    // Iron Plate: whoever stood there is hit, even after running away. Mind Plate: one echo, however many it hit
    for (const plate of ['iron', 'mind']) {
      const { G, w, s, f, run, give } = face('arceus', 'munchlax', 9); const f2 = w.addSquad('munchlax', 1, f.x + 1, f.y + 1);
      s.g!.passive = 'multitype'; s.g!.n.plate = DATA.research.plates.indexOf(plate) + 1;
      give(0, { t: 'cast', squads: [s.id], slot: 0, x: f.x, y: f.y }); run(2);
      if (plate === 'iron') { const hp = f.hp; for (const m of f.members) { m.x += 6; m.gx += 6; } f.x += 6; run(26); expect(f.hp).toBeLessThan(hp - 20); }
      else { f2.hp = f2.maxHp; run(26); expect(G.zones.filter((z) => z.plate === 'echo').length).toBe(1); }
    }
  }, 60000);

  test('the match ends when the last Command Center falls', () => {
    const { w, G, run } = arena(defaultParty());
    const cc = G.structs.find((b) => b.team === 1 && b.kind === 'command')!;
    for (let k = 0; k < 6; k++) w.addSquad('kangaskhan', 0, cc.x - 3, cc.y + k);
    run(20 * 90);
    expect(G.winner).toBe(0);
  });
});
