import { test, expect } from 'vitest';
import { SKILLS } from '../src/data/skills'; import { KITS } from '../src/data/kits'; import { ITEM_ORDER } from '../src/data/itemsFx'; import { RESEARCH } from '../src/data/researchFx';
import { en } from '../src/i18n/en';
test('text', () => {
  const used = Object.values(KITS).flatMap((k) => k.skills.flat());
  expect(used.filter((s) => !SKILLS[s])).toEqual([]); expect(Object.keys(SKILLS).filter((s) => !en.g.skills[s])).toEqual([]); expect(Object.keys(SKILLS).filter((s) => !used.includes(s))).toEqual([]);
  expect(Object.values(KITS).flatMap((k) => [...k.passives, ...(k.mega ? [k.mega] : [])]).filter((p) => !en.g.passives[p])).toEqual([]);
  expect(ITEM_ORDER.filter((i) => !en.g.items[i])).toEqual([]); expect(Object.keys(RESEARCH).filter((r) => !en.g.research[r] && !en.research[r])).toEqual([]);
});
