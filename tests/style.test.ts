// The pixel styles of the new interface: named in both languages, and every symbol has its shape.
import { expect, test } from 'vitest';
import { ITEM_ORDER } from '../src/data/itemsFx';
import { gameEn } from '../src/i18n/gameEn';
import { gameKo } from '../src/i18n/gameKo';
import { RECIPE } from '../src/ui/theme/icons';
import { ITEM_SYMBOL, SHAPE, STATUS_SYMBOL, SYMBOL } from '../src/ui/theme/shapes';
test('every pixel style has a name in both languages', () => {
  const ids = Object.keys(RECIPE).sort();
  expect(ids.length).toBe(8);
  expect(Object.keys(gameEn.nui.looks).sort()).toEqual(ids);
  expect(Object.keys(gameKo.nui.looks).sort()).toEqual(ids);
});
test('every symbol of the new interface has its shape', () => {
  for (const o of [SYMBOL, ITEM_SYMBOL, STATUS_SYMBOL]) for (const [id, [shape, color]] of Object.entries(o)) { expect(SHAPE[shape], id).toBeTruthy(); expect(color).toMatch(/^#[0-9a-f]{6}$/); }
  for (const i of ITEM_ORDER) expect(ITEM_SYMBOL[i], i).toBeTruthy();
});
