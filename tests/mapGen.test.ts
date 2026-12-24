// Random maps: the same seed gives the same land in every browser, everything can be reached, and neither side is
// better off (src/data/mapGen.ts). Every kind and size is tried on many seeds.
import { describe, expect, test } from 'vitest';
import { FAIR, MAP_KINDS, MAP_RULES, MAP_SIZES, type MapSize } from '../src/data/mapGen';
import { Prop } from '../src/sim/map';
import { buildMatchMap } from '../src/sim/mapGen';
import { walk } from '../src/sim/mapGen/land';
import { mapFingerprint } from './helpers';

const rules = { parties: [] }, SEEDS = Number(process.env.SEEDS ?? 12);
describe('random maps', () => {
  for (const kind of MAP_KINDS) for (const size of Object.keys(MAP_SIZES) as MapSize[]) test(`${kind}, ${size}: fair, whole and playable`, () => {
    let near = 0;
    for (let seed = 1; seed <= SEEDS; seed++) {
      const d = buildMatchMap(rules, { kind, size, seed: seed * 7717 }), m = d.map, n = m.n, name = `${kind} ${size} ${seed * 7717}`;
      expect([d.bases!.length, d.points!.length], name).toEqual([2, 5]);
      const far = walk(m, d.bases![0].x, d.bases![0].y), at = (p: { x: number; y: number }) => far[p.y * n + p.x];
      for (const p of [...d.bases!, ...d.points!]) expect(at(p), name).toBeLessThan(Infinity);
      for (const b of d.bases!) {
        expect(m.canBuild(b.x - 2, b.y - 2, 5, 5), name).toBe(true);
        let bushes = 0, rocks = 0, trees = 0;
        for (let j = b.y - 14; j <= b.y + 14; j++) for (let i = b.x - 14; i <= b.x + 14; i++) if (m.inPlay(i, j)) { const p = m.prop[j * n + i]; if (p === Prop.Bush) bushes++; else if (p === Prop.Rock) rocks++; else if (p === Prop.Tree) trees++; }
        expect(bushes, name).toBeGreaterThanOrEqual(10); expect(rocks, name).toBeGreaterThanOrEqual(4); expect(trees, name).toBeGreaterThan(5);
      }
      // a mine fits on every point
      for (const p of d.points!) expect(m.canBuild(p.x - 1, p.y - 1, 3, 3), name).toBe(true);
      expect(Math.min(...d.report.space), name).toBeGreaterThanOrEqual(MAP_RULES.minSpace);
      // never badly unfair, even when no try met every limit
      for (const [k, v] of Object.entries(d.report.diff)) expect(v, `${name}: ${k}`).toBeLessThan(FAIR[k].most * 2.2);
      if (d.report.over > 0) near++;
    }
    expect(near / SEEDS, 'maps that missed a fairness limit').toBeLessThanOrEqual(0.5);
  }, 120000);
  test('the same seed gives the same map', () => {
    for (const kind of MAP_KINDS) { const go = () => mapFingerprint(buildMatchMap(rules, { kind, size: 'small', seed: 99 }).map); expect(go()).toBe(go()); }
  }, 60000);
});
