// Parties before a match: the one a new player starts with, and the check every party goes through (also one that comes
// over the network). Rules: wiki/Party-and-Items.md: 10 slots, at least one worker, one Regigigas and one Arceus slot.
import { DATA } from './index';
import { ITEM_ORDER } from './itemsFx';
import { KITS } from './kits';
import type { Party, PartyPick } from '../sim/game';

const slot = (kind: PartyPick['kind'], species: string | null, item: string | null = null): PartyPick => ({ kind, species, item });

/** A ready-made mix: a builder and a miner, a tank, a bruiser, a healer, a ranged dealer, Eevee and an assassin. */
export function defaultParty(): Party {
  return {
    slots: [
      slot('worker', 'bidoof', 'leftovers'), slot('free', 'bunnelby', 'leftovers'), slot('free', 'munchlax', 'leftovers'), slot('free', 'kangaskhan', 'kangaskhanite'),
      slot('free', 'happiny', 'bigRoot'), slot('free', 'porygon', 'muscleBand'), slot('free', 'eevee', 'eviolite'), slot('free', 'zigzagoon', 'shellBell'),
      slot('sub', 'regigigas', 'leftovers'), slot('legend', 'arceus', 'leftovers'),
    ],
    picks: {},
  };
}

/** Pokémon a free slot (or the worker slot) may hold: first forms and Pokémon that don't evolve. */
export const partyChoices = (kind: PartyPick['kind']): string[] => Object.entries(DATA.species)
  .filter(([id, s]) => s.line[0] === id && !s.megaOf && !s.summon && (kind === 'sub' ? s.hero === 'sub' : kind === 'legend' ? s.hero === 'legend' : !s.hero && (kind !== 'worker' || s.class === 'worker')))
  .map(([id]) => id);

/** Any party made valid: unknown Pokémon, items and options are dropped, nothing appears twice. */
export function cleanParty(p: unknown): Party {
  const d = defaultParty(), src = (p && typeof p === 'object' ? p : {}) as Partial<Party>;
  if (!Array.isArray(src.slots) || src.slots.length !== 10) return d;
  const seen = new Set<string>(), items = new Set(ITEM_ORDER);
  const slots = d.slots.map((q, k) => {
    const o = src.slots![k] as Partial<PartyPick> | undefined, sp = o?.species;
    const ok = typeof sp === 'string' && partyChoices(q.kind).includes(sp) && !seen.has(sp);
    const species = ok ? sp! : q.kind === 'free' ? null : q.species;
    if (species) seen.add(species);
    return { kind: q.kind, species, item: typeof o?.item === 'string' && items.has(o.item) ? o.item : null };
  });
  const picks: Record<string, number[]> = {};
  for (const [kit, def] of Object.entries(KITS)) {
    const v = src.picks?.[kit];
    if (!Array.isArray(v)) continue;
    const opts = [def.passives.length, ...def.skills.map((x) => x.length)];
    picks[kit] = opts.map((n, k) => (Number.isInteger(v[k]) && v[k] >= 0 && v[k] < n ? v[k] : 0));
  }
  return { slots, picks };
}
