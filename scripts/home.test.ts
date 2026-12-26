// What lies round each start: bushes, rocks and points by distance. SEEDS=1,2 npx vitest run --config scripts/aivai.config.ts scripts/home.test.ts
import { test } from 'vitest';
import { defaultParty } from '../src/data/parties';
import { buildMatchMap, kindOf } from '../src/sim/mapGen';
import { Match } from '../src/sim/match';
import type { MapSize } from '../src/data/mapGen';
test('home', () => { for (const seed of (process.env.SEEDS ?? '1,2,3,4').split(',').map(Number)) { const size = (process.env.SIZE ?? 'small') as MapSize, m = new Match(buildMatchMap({ parties: [defaultParty(), defaultParty()] }, { seed, size, kind: kindOf(seed) }), seed), G = m.world.game!, n = m.world.map.n;
  const near = (k: number, b: { x: number; y: number }) => Math.hypot((k % n) - b.x, Math.floor(k / n) - b.y);
  console.log('HOME', seed, kindOf(seed), n, m.world.scene.bases!.map((b) => [14, 30, 999].map((r, i, a) => { const lo = i ? a[i - 1] : 0, B = [...G.bushes.keys()].filter((k) => near(k, b) >= lo && near(k, b) < r).length, R = [...G.rocks].filter(([k]) => near(k, b) >= lo && near(k, b) < r); return `<${r}: bushes ${B} rocks ${R.length} stones ${R.reduce((q, [, v]) => q + Number(v), 0)}`; }).join('  ')).join('  ||  '), 'points', G.points.length); } }, 120000);
