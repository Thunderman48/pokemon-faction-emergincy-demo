// What each Pokémon is worth for its price: every one fights every other with armies of the SAME total cost on open ground.
//   STAGE=first|evolved (or LIST=audinoMega,snorlax,...) PATCH=numbers.json WORTH=900 SHARD=0/4 npx vitest run --config scripts/aivai.config.ts scripts/value.test.ts
// Mega Stones count as MEGA Berries each (default 2.5). Prints for each pair how much more of its cost the first keeps, as
// an army of its own kind and as half of a mixed army; scripts/value-report.mjs adds them up. Healers and helpers can only be judged in the mixed army.
import { readFileSync } from 'node:fs';
import { test } from 'vitest';
import { DATA } from '../src/data';
import { ECON } from '../src/data/economy';
import { defaultParty, partyChoices } from '../src/data/parties';
import { STAGE_POWER, STATS } from '../src/data/stats';
import { Match } from '../src/sim/match';
import { buildMatchMap } from '../src/sim/mapGen';

const env = process.env;
const merge = (to: Record<string, unknown>, from: Record<string, unknown>) => { for (const [k, v] of Object.entries(from)) if (v && typeof v === 'object' && !Array.isArray(v) && to[k] && typeof to[k] === 'object') merge(to[k] as Record<string, unknown>, v as Record<string, unknown>); else to[k] = v; };
if (env.PATCH) { const all: Record<string, unknown> = { ECON, STATS, STAGE_POWER }; for (const [k, v] of Object.entries(JSON.parse(readFileSync(env.PATCH, 'utf8')))) if (all[k]) merge(all[k] as Record<string, unknown>, v as Record<string, unknown>); }
const MEGA = Number(env.MEGA ?? 2.5), WORTH = Number(env.WORTH ?? 1000);
/** Everything paid for a squad of this form, in Berries. */
const price = (id: string): number => { const mega = DATA.species[id].megaOf, e0 = STATS[id].evo; if (mega && e0) return price(mega) + e0[0] + e0[1] * MEGA; const l = DATA.species[id].line; let c = STATS[l[0]].cost ?? 0; const path = l[0] === 'eevee' && id !== 'eevee' ? [id] : l.slice(1, l.indexOf(id) + 1); for (const f of path) { const e = STATS[f].evo; if (e) c += e[0] + e[1] * MEGA; } return c; };

test('value', () => {
  const firsts = partyChoices('free').filter((s) => DATA.species[s].class !== 'worker');
  const lines = firsts.flatMap((s) => (s === 'eevee' ? DATA.species[s].evolves : [DATA.species[s].line[DATA.species[s].line.length - 1]]));
  const pool = env.LIST ? env.LIST.split(',') : env.STAGE === 'evolved' ? [...new Set(lines)].filter((s) => !DATA.species[s].megaOf) : firsts;
  const def = buildMatchMap({ parties: [defaultParty(), defaultParty()] }, { seed: 6, size: 'small', kind: 'lake' });
  const m = new Match(def, 5), w = m.world;
  // the widest open ground on the map, away from both bases
  let at = { x: 0, y: 0, r: 0 };
  for (let y = 8; y < w.map.n - 8; y++) for (let x = 8; x < w.map.n - 8; x++) { let r = 0; while (r < 10) { let ok = true; for (let q = -r; q <= r && ok; q++) for (const [i, j] of [[x + q, y - r], [x + q, y + r], [x - r, y + q], [x + r, y + q]]) if (!w.map.canBuild(i, j, 1, 1)) { ok = false; break; } if (!ok) break; r++; } if (r > at.r) at = { x, y, r }; }
  /** A fight of two armies: the share of each side's cost still standing (by HP). */
  const army = (list: string[], team: number) => { const out = []; let k = 0; for (const s of list) { const row = Math.floor(k / 4), col = (k % 4) - 1.5; out.push(w.addSquad(s, team, at.x + (team ? 1 : -1) * (4.2 + row * 2.2), at.y + col * 2.6)); k++; } return out; };
  const fight = (a: string[], b: string[]): [number, number] => {
    for (const s of [...w.squads]) w.removeSquad(s);
    const A = army(a, 0), B = army(b, 1), left = (l: typeof A) => l.reduce((v, s) => v + (w.squadById.has(s.id) ? price(s.species) * Math.max(0, s.hp / s.maxHp) : 0), 0);
    m.schedule({ tick: m.tick, player: 0, seq: 0, c: { t: 'attackMove', squads: A.map((s) => s.id), x: at.x + 4, y: at.y } }); m.schedule({ tick: m.tick, player: 1, seq: 0, c: { t: 'attackMove', squads: B.map((s) => s.id), x: at.x - 4, y: at.y } });
    const a0 = left(A), b0 = left(B); for (let k = 0; k < 20 * 75; k++) { w.teams[0].res = [500, 500, 500]; w.teams[1].res = [500, 500, 500]; m.step(); if (k % 20 === 0 && (!A.some((s) => w.squadById.has(s.id)) || !B.some((s) => w.squadById.has(s.id)))) break; }
    return [left(A) / a0, left(B) / b0];
  };
  const fill = (kinds: string[], worth: number) => { const out: string[] = []; let v = 0; for (let k = 0; ; k++) { const s = kinds[k % kinds.length], c = price(s); if (v + c / 2 > worth) break; out.push(s); v += c; } return out.length ? out : [kinds[0]]; };
  /** Won by cost: what I kept minus what you kept, made fair for armies that don't come out at exactly the same cost. */
  const score = (a: string[], b: string[]) => { const ca = a.reduce((v, s) => v + price(s), 0), cb = b.reduce((v, s) => v + price(s), 0), [x, y] = fight(a, b); return x - y + (cb - ca) / ((ca + cb) / 2); };
  const friend = env.STAGE === 'evolved' ? ['ursaring', 'porygon2'] : ['teddiursa', 'porygon'], [part, parts] = (env.SHARD ?? '0/1').split('/').map(Number);
  let k = 0;
  const say = (kind: string, a: string, b: string, v: () => number) => { if (k++ % parts === part) console.log('PAIR', kind, a, b, v().toFixed(3)); };
  for (const s of pool) if (part === 0) console.log('PRICE', s, DATA.species[s].class, Math.round(price(s)));
  // (ONLY=audino,ursaluna: just the pairs with one of these, to look at a few quickly)
  const only = env.ONLY?.split(',');
  for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) {
    const [a, b] = [pool[i], pool[j]];
    if (only && !only.includes(a) && !only.includes(b)) continue;
    say('alone', a, b, () => score(fill([a], WORTH), fill([b], WORTH)));
    say('mixed', a, b, () => score([...fill([a], WORTH / 2), ...fill(friend, WORTH * 0.6)], [...fill([b], WORTH / 2), ...fill(friend, WORTH * 0.6)]));
  }
}, 3600000);
