import { describe, expect, test } from 'vitest';
import { defaultParty } from '../src/data/parties';
import { buildDuel, giveWorkers } from './duelMap';
import { hashWorld } from '../src/sim/hash';
import { Match } from '../src/sim/match';
import type { Cmd } from '../src/sim/commands';

export const duel = (seed = 1) => giveWorkers(new Match(buildDuel({ parties: [defaultParty(), defaultParty()] }), seed));
const run = (m: Match, ticks: number) => { for (let k = 0; k < ticks; k++) m.step(); };
let seq = 0;
const give = (m: Match, player: number, c: Cmd) => m.schedule({ tick: m.tick, player, seq: seq++, c });

describe('a match', () => {
  test('it starts with a Command Center and Berries for two worker squads, and nobody to work yet', () => {
    const m = new Match(buildDuel({ parties: [defaultParty(), defaultParty()] }), 3), w = m.world, G = w.game!;
    expect([w.squads.length, G.structs.length, ...w.teams.slice(0, 2).map((t) => t.res[0])]).toEqual([0, 2, 100, 100]);
    const cc = G.structs.find((b) => b.team === 0)!;
    for (let k = 0; k < 2; k++) give(m, 0, { t: 'train', b: cc.id, species: 'bidoof' });
    run(m, 20 * 60);
    expect(w.squads.filter((s) => s.team === 0).length).toBe(2);
    expect(G.tg[0].stats.berries).toBeGreaterThan(0); // (they went to the Berries by themselves)
  });
  test('workers bring Berries on their own from the start, on both sides alike', () => {
    const m = duel(); run(m, 20 * 60);
    const [a, b] = m.world.teams.map((t) => t.res[0]);
    expect(a).toBeGreaterThan(150);
    expect(Math.abs(a - b)).toBeLessThan(60);
  });
  test('a worker builds: wood is cut near by, the building stands when it is done', () => {
    const m = duel(), g = m.world.game!; run(m, 20);
    const s = m.world.squads.find((q) => q.team === 0)!, cc = g.structs.find((b) => b.team === 0)!;
    give(m, 0, { t: 'place', squads: [s.id], key: 'campfire', x: cc.x + 6, y: cc.y - 3 });
    run(m, 20 * 45);
    const f = g.structs.find((b) => b.kind === 'campfire');
    expect(f && !f.construction).toBe(true);
    expect(s.g!.job?.k).toBe('gather');
  });
  test('the same commands give the same match', () => {
    const go = () => { const m = duel(7); const s = m.world.squads.filter((q) => q.team === 0).map((q) => q.id); give(m, 0, { t: 'attackMove', squads: s, x: 60, y: 60 }); run(m, 900); return hashWorld(m.world); };
    expect(go()).toBe(go());
  });
});
