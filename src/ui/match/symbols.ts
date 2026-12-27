// The symbols of the remade interface: the game's 24-pixel shapes, shaded the way each style does it.
import { pixels, relief, symbolOf, type Recipe } from '../theme/icons';
import type { SkinId } from './index';

const R: Record<SkinId, Recipe> = {
  // Mystery Dungeon's items: bright, a strong shine, black line
  guild: { ...relief('#05060a'), hi: ['#ffffff', 0.72], lt: ['#ffffff', 0.24], dk: ['#101c40', 0.34], dd: ['#0a1230', 0.56] },
  // Conquest: flatter, warm light, brown line
  council: { hi: ['#fffbe4', 0.6], lt: ['#fffbe4', 0.2], dk: ['#3c2a14', 0.26], dd: ['#3c2a14', 0.48], line: '#2c1f10' },
  // HeartGold's menu: two clean tones, slate line
  gear: { hi: ['#ffffff', 0.5], lt: ['#ffffff', 0.16], dk: ['#20283c', 0.2], dd: ['#20283c', 0.4], line: '#2f3542' },
};
const WHITE: Record<SkinId, Recipe> = {
  guild: R.guild,
  council: { hi: ['#ffffff', 0], lt: ['#ffffff', 0], dk: ['#b9b6ff', 0.55], dd: ['#8f8bf0', 0.8], line: '#1c1a52' },
  gear: { hi: ['#ffffff', 0], lt: ['#ffffff', 0], dk: ['#c9ced8', 0.6], dd: ['#a9b0be', 0.85], line: '#3b3f4c' },
};
/** These keep the game's own hand-drawn pictures: they look like the things on the map. */
const OWN = new Set(['berry', 'stone', 'mega', 'point', 'lock', 'clock']);
const cache = new Map<string, string>();
export function skinIcon(id: string, skin: SkinId, white = false): string | null {
  if (OWN.has(id)) return null;
  const key = `${skin}|${white}|${id}`, have = cache.get(key);
  if (have) return have;
  const s = symbolOf(id);
  if (!s) return null;
  const url = white ? pixels(s[0], '#ffffff', WHITE[skin]) : pixels(s[0], s[1], R[skin]);
  cache.set(key, url);
  return url;
}
/** What a command is about, for the styles that colour their keys (HeartGold's FIGHT, BAG, POKéMON and RUN). */
export function keyKind(id: string): 'fight' | 'bag' | 'poke' | 'run' {
  if (/^(attack|skill|mega|towerFire|cast)/.test(id)) return 'fight';
  if (/^(train|evolve|reinforce|release|plate|altar|hero|shard|heal)/.test(id)) return 'poke';
  if (/^(move|stop|hold|patrol|rally|back|cancel|return|shelter|rest)/.test(id)) return 'run';
  return 'bag';
}
