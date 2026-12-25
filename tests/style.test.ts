// The UI style catalogue keeps to its own rules: few flat colours, readable words, whole tiles.
import { describe, expect, test } from 'vitest';
import { DESIGNS, tile } from '../src/ui/style/frames';
import { BODIES, contrast, HUES, palette, pressed } from '../src/ui/style/palettes';
describe('UI styles', () => {
  test('every tile is whole and uses at most six colours', () => {
    for (const d of DESIGNS) for (const c of [d.win, d.btn]) {
      const rows = tile(c), used = new Set(rows.join('').replace(/\./g, ''));
      for (const r of rows) expect(r.length, d.id).toBe(rows.length);
      expect(used.size, d.id).toBeLessThanOrEqual(6);
      expect([...used].every((q) => 'ofhsibd'.includes(q)), d.id).toBe(true);
      for (const q of [c.tl, c.tr, c.bl, c.br]) if (q) for (const r of q) expect(r.length, d.id).toBe(c.tl.length);
    }
  });
  test('words are easy to read on every window, plate and chosen row', () => {
    const bad: string[] = [];
    for (const h of HUES) for (const b of BODIES) { const p = palette(h + b); for (const [k, x, y] of [['words', p.t, p.b], ['plate', p.t, p.d], ['quiet', p.m, p.b], ['chosen', p.at, p.a], ['title', p.ct, p.c], ['pressed', '#f4f4f4', pressed(p)]] as const) if (contrast(x, y) < 4.5) bad.push(`${h}${b} ${k} ${contrast(x, y).toFixed(1)}`); }
    expect(bad).toEqual([]);
  });
});
