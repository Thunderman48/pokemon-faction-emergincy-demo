import { describe, expect, test } from 'vitest';
import { defaultParty } from '../src/data/parties';
import { buildDuel } from '../src/sim/duelMap';
import { hashWorld } from '../src/sim/hash';
import { Match } from '../src/sim/match';
import type { Cmd } from '../src/sim/commands';

export const duel = (seed = 1) => new Match(buildDuel({ parties: [defaultParty(), defaultParty()] }), seed);
const run = (m: Match, ticks: number) => { for (let k = 0; k < ticks; k++) m.step(); };
let seq = 0;
const give = (m: Match, player: number, c: Cmd) => m.schedule({ tick: m.tick, player, seq: seq++, c });

describe('a match', () => {
  test('the map is fair: both halves are the same ground', () => {
    const s = buildDuel({ parties: [defaultParty(), defaultParty()] }), m = s.map, P = m.play;
    let bad = 0;
    for (let j = P.y0; j < P.y1; j++) for (let i = P.x0; i < P.x1; i++) {
      const a = m.idx(i, j), b = m.idx(P.x0 + P.x1 - 1 - i, P.y0 + P.y1 - 1 - j);
      if (m.level[a] !== m.level[b] || m.ground[a] !== m.ground[b] || m.prop[a] !== m.prop[b]) bad++;
    }
    expect(bad).toBe(0);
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
