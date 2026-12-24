// Is either start spot better? The same computer player with the same party on both sides of many random maps:
// SEEDS=1,2,3 SIZE=small npx vitest run --config scripts/aivai.config.ts scripts/sides.test.ts
import { test } from 'vitest';
import { Ai } from '../src/ai/ai';
import type { MapSize } from '../src/data/mapGen';
import { defaultParty } from '../src/data/parties';
import { buildMatchMap, kindOf } from '../src/sim/mapGen';
import { Match } from '../src/sim/match';
test('sides', () => {
  for (const seed of (process.env.SEEDS ?? '1').split(',').map(Number)) {
    const size = (process.env.SIZE ?? 'small') as MapSize, kind = kindOf(seed);
    const def = buildMatchMap({ parties: [defaultParty(), defaultParty()] }, { seed, size, kind });
    // (SPOTS: the same land with the two start spots exchanged, to tell the land's advantage from the code's)
    if (process.env.SPOTS) def.bases!.reverse();
    const m = new Match(def, seed), w = m.world, G = w.game!, seq = [0, 0];
    const ais = [0, 1].map((p) => new Ai(w, p, 1, (c) => m.schedule({ tick: m.tick, player: p, seq: seq[p]++, c })));
    // (SWAP: the second player thinks first, to tell the map's advantage from the order's)
    const order = process.env.SWAP ? [1, 0] : [0, 1];
    for (let k = 0; k < 1200 * 30 && G.winner < 0; k++) { for (const p of order) ais[p].step(); m.step(); }
    console.log('SIDE', size, kind, seed, 'winner', G.winner, 'min', (w.tick / 1200).toFixed(1), 'gathered', G.tg.map((t) => Math.round(t.stats.berries + t.stats.stones)).join(' v '));
  }
}, 900000);
