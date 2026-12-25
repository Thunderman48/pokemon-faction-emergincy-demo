// The UI styles: twelve, each named in both languages.
import { expect, test } from 'vitest';
import { gameEn } from '../src/i18n/gameEn';
import { gameKo } from '../src/i18n/gameKo';
import { LOOKS } from '../src/ui/style/looks/looks';
test('every smooth UI style has a name in both languages', () => {
  const ids = LOOKS.map((l) => l.id).sort();
  expect(Object.keys(gameEn.styles.looks).sort()).toEqual(ids);
  expect(Object.keys(gameKo.styles.looks).sort()).toEqual(ids);
});
test('every UI style file has a name in both languages', () => {
  const ids = Object.values(import.meta.glob('../src/ui/style/kits/*.ts', { eager: true, query: '?raw', import: 'default' }) as Record<string, string>).flatMap((s) => /Style: Style = \{\s*id: '(\w+)'/.exec(s)?.[1] ?? []).sort();
  expect(ids.length).toBe(12);
  expect(Object.keys(gameEn.styles.names).sort()).toEqual(ids);
  expect(Object.keys(gameKo.styles.names).sort()).toEqual(ids);
});

test('every symbol of the new interface has its shape', async () => {
  const { ITEM_SYMBOL, SHAPE, STATUS_SYMBOL, SYMBOL } = await import('../src/ui/theme/shapes');
  const { ITEM_ORDER } = await import('../src/data/itemsFx');
  for (const o of [SYMBOL, ITEM_SYMBOL, STATUS_SYMBOL]) for (const [id, [shape, color]] of Object.entries(o)) { expect(SHAPE[shape], id).toBeTruthy(); expect(color).toMatch(/^#[0-9a-f]{6}$/); }
  for (const i of ITEM_ORDER) expect(ITEM_SYMBOL[i], i).toBeTruthy();
});
