// Held item numbers (wiki/Party-and-Items.md; numbers it doesn't give are mine, TEMPORARY).
export const ITEM_FX = {
  muscleBand: 0.1, lifeOrb: { v: 0.3, pay: 0.0025 }, choiceBand: 0.5, choiceScarf: 0.4, metronome: { each: 0.04, most: 0.32 }, punchingGlove: 0.1, everstone: 0.35,
  leftovers: 0.005, shellBell: 0.1, assaultVest: 35, eviolite: 0.2, rockyHelmet: 0.35, focusSashCd: 90, quickClawEvery: 4, kingsRock: { every: 5, s: 0.5 },
  brightPowderEvery: 5, bigRoot: 0.3, throatSpray: { v: 0.25, s: 6 }, smokeBall: 0.4, herbCd: 30, sitrus: { below: 0.5, v: 0.2, cd: 45 }, lumCd: 20,
  gluttonyBelow: 0.5, sitrusNormalBelow: 0.5, amuletCoin: 4, luckyEgg: 0.15, gluttonyRecharge: 0.5,
};
/** The order the party menu lists them in, by category (wiki). */
export const ITEM_ORDER = ['muscleBand', 'lifeOrb', 'choiceBand', 'choiceScarf', 'metronome', 'loadedDice', 'punchingGlove', 'everstone',
  'leftovers', 'shellBell', 'assaultVest', 'eviolite', 'rockyHelmet', 'focusSash', 'clearAmulet', 'covertCloak',
  'quickClaw', 'kingsRock', 'brightPowder', 'bigRoot', 'throatSpray', 'smokeBall', 'shedShell', 'whiteHerb', 'mentalHerb', 'sitrusBerry', 'lumBerry',
  'flameOrb', 'toxicOrb', 'kangaskhanite', 'audinite', 'lopunnite', 'amuletCoin', 'luckyEgg'];
export const MEGA_OF: Record<string, { item: string; to: string }> = {
  kangaskhan: { item: 'kangaskhanite', to: 'kangaskhanMega' }, audino: { item: 'audinite', to: 'audinoMega' }, lopunny: { item: 'lopunnite', to: 'lopunnyMega' },
};
