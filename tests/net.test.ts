// Multiplayer without a network: two whole games joined by a pretend link that delivers late, like the real one.
import { describe, expect, test } from 'vitest';
import { Ai } from '../src/ai/ai';
import { defaultParty } from '../src/data/parties';
import type { Link } from '../src/net/link';
import { NetLobby, type NetGame, type NetStart } from '../src/net/lockstep';
import type { Cmd } from '../src/sim/commands';
import { buildMatchMap } from '../src/sim/mapGen';
import { hashWorld } from '../src/sim/hash';
import { Match } from '../src/sim/match';

/** Two ends of a wire; messages wait `lag` pumps (as JSON, as they travel). */
function wire(lag: () => number) {
  const ends: Link[] = [], mail: { to: number; at: number; m: string }[] = [], lastAt = [0, 0];
  let now = 0;
  for (const k of [0, 1]) ends.push({ send: (m) => { lastAt[1 - k] = Math.max(lastAt[1 - k], now + lag()); mail.push({ to: 1 - k, at: lastAt[1 - k], m: JSON.stringify(m) }); }, onMessage: () => {}, onClose: () => {}, close: () => {} });
  return { ends, pump: () => { now++; for (const to of [0, 1]) for (let i = 0; i < mail.length; ) { if (mail[i].to === to && mail[i].at <= now) { const [q] = mail.splice(i, 1); ends[to].onMessage(JSON.parse(q.m)); } else i++; } } };
}

async function pair(lag: () => number) {
  const w = wire(lag), s: NetStart[] = [], room = [0, 1].map((k) => new NetLobby(w.ends[k], k === 0, defaultParty(), 0));
  room.forEach((r, k) => { r.onStart = (n) => { s[k] = n; }; });
  room[0].setMap({ kind: 'lake', size: 'small', seed: 77 });
  for (let k = 0; k < 40; k++) w.pump();
  expect(room[1].map).toEqual({ kind: 'lake', size: 'small', seed: 77 }); // (the friend sees the host's map)
  expect(room.map((r) => r.them?.slots.length)).toEqual([10, 10]);
  room[1].setReady(true);
  for (let k = 0; k < 40; k++) w.pump();
  expect(s.length).toBe(0); // (one of the two isn't ready)
  room[0].setReady(true);
  for (let k = 0; k < 40; k++) w.pump();
  expect(s.map((q) => q.map.seed)).toEqual([77, 77]);
  const sides = s.map((q) => { const m = new Match(buildMatchMap({ parties: q.parties }, q.map), q.seed); q.net.begin(m); return { net: q.net, m }; });
  return { w, s, sides };
}
const runTo = (sides: { net: NetGame; m: Match }[], pump: () => void, tick: number, each: (k: number) => void = () => {}) => {
  for (let guard = 0; guard < tick * 20 && sides.some((q) => q.m.tick < tick); guard++) {
    pump();
    sides.forEach((q, k) => { if (q.m.tick < tick && q.net.ready()) { each(k); q.m.step(); q.net.after(); } });
  }
};

describe('multiplayer', () => {
  test('two computers playing over a slow, uneven connection stay the same', async () => {
    let r = 7;
    const { w, s, sides } = await pair(() => 1 + ((r = (r * 1103515245 + 12345) % 2147483648) % 9));
    expect(s[0].seed).toBe(s[1].seed);
    const ais = sides.map((q, k) => new Ai(q.m.world, k, 2, (c: Cmd) => q.net.issue(c)));
    runTo(sides, w.pump, 5000, (k) => ais[k].step());
    expect(sides.map((q) => q.m.tick)).toEqual([5000, 5000]);
    expect(sides.map((q) => q.net.desync)).toEqual([null, null]);
    expect(hashWorld(sides[0].m.world)).toBe(hashWorld(sides[1].m.world));
    expect(sides[0].m.world.squads.length).toBeGreaterThan(20);
    for (const q of sides) q.net.leave();
  }, 100000);

  test('a changed game is noticed, and unfair orders are thrown away', async () => {
    const { w, sides } = await pair(() => 1);
    sides[1].net.issue({ t: 'sbRes', team: 1 } as unknown as Cmd);
    sides[1].net.issue({ t: 'move', squads: 'all', x: 1, y: 1 } as unknown as Cmd);
    sides[1].net.issue({ t: 'move', squads: [sides[1].m.world.squads.find((q) => q.team === 0)?.id ?? 1], x: Number.NaN, y: 3 } as unknown as Cmd);
    runTo(sides.slice(0, 1).concat(sides[1]), w.pump, 60);
    expect(sides[0].m.world.squads.every((q) => Number.isFinite(q.x))).toBe(true);
    sides[0].m.world.teams[0].res[0] += 1;
    runTo(sides, w.pump, 400);
    for (let k = 0; k < 20; k++) w.pump();
    expect(sides.some((q) => q.net.desync)).toBe(true);
    for (const q of sides) q.net.leave();
  }, 60000);
});
