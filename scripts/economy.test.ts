// Measures the economy in full matches between computer players that follow four different plans, by the game's own rules:
//   SEEDS=1,2,3 PLANS=eco:war,tech:points SIZE=small PATCH=numbers.json npx vitest run --config scripts/aivai.config.ts scripts/economy.test.ts
// PATCH tries other numbers without changing the game: { "ECON": {...}, "BUILDINGS": {...}, "STATS": {...}, ... }.
// One line of JSON a match (ECO {...}); scripts/economy-report.mjs adds them up. research/Economy.md has the targets.
import { readFileSync } from 'node:fs';
import { test } from 'vitest';
import { Ai } from '../src/ai/ai';
import { DATA } from '../src/data';
import { AI_LEVELS, type AiLevel } from '../src/data/ai';
import { BUILDINGS, ECON, HEROES, TIER_UP, type Cost3 } from '../src/data/economy';
import type { MapSize } from '../src/data/mapGen';
import { defaultParty, partyChoices } from '../src/data/parties';
import { RESEARCH, SKILL_RESEARCH } from '../src/data/researchFx';
import { STAGE_POWER, STATS } from '../src/data/stats';
import { evolveTier, type Party } from '../src/sim/game';
import { buildMatchMap, kindOf } from '../src/sim/mapGen';
import { Match } from '../src/sim/match';
import { Rng } from '../src/sim/rng';

/** How each plan differs from the Normal computer player. */
export const PLANS: Record<string, Partial<AiLevel>> = {
  even: {}, eco: { workersPerBase: 18, workersMax: 40, expandAt: 240, raid: 1000, firstWave: 3000, trainers: 2 }, war: { workersPerBase: 12, workersMax: 26, raid: 400, firstWave: 400, waveGap: 40, waveGrowth: 260, trainers: 3, expandAt: 480, tierDelay: 100 },
  timing: { workersPerBase: 14, workersMax: 28, raid: 850, firstWave: 850, waveGap: 55, waveGrowth: 350, trainers: 2, expandAt: 420, tierDelay: 200, retreat: 0.55 },
  tech: { tierDelay: 0, raid: 1000, firstWave: 2600, waveGrowth: 800, research: 30 }, points: { workersPerBase: 14, raid: 1000, firstWave: 1500, waveGap: 60, research: 30, tierDelay: 30 },
};
const merge = (to: Record<string, unknown>, from: Record<string, unknown>) => { for (const [k, v] of Object.entries(from)) if (v && typeof v === 'object' && !Array.isArray(v) && to[k] && typeof to[k] === 'object') merge(to[k] as Record<string, unknown>, v as Record<string, unknown>); else to[k] = v; };
const env = process.env;
if (env.PATCH) { const all: Record<string, unknown> = { ECON, BUILDINGS, TIER_UP, HEROES, STATS, RESEARCH, SKILL_RESEARCH, STAGE_POWER, AI_LEVELS }; for (const [k, v] of Object.entries(JSON.parse(readFileSync(env.PATCH, 'utf8')))) merge(all[k] as Record<string, unknown>, v as Record<string, unknown>); }

const isW = (s: { species: string }) => DATA.species[s.species].class === 'worker';
/** Random fighters, two workers: the numbers must hold for any party, not only the starter one. */
function mixed(rng: Rng): Party {
  const p = defaultParty(), all = partyChoices('free').filter((s) => DATA.species[s].class !== 'worker');
  for (let k = 2; k < 8; k++) { let s = ''; do s = all[rng.int(all.length)]; while (p.slots.some((q) => q.species === s)); p.slots[k] = { kind: 'free', species: s, item: null }; }
  p.picks = {};
  return p;
}

test('economy', () => {
  const plans = (env.PLANS ?? 'even:even').split(',').map((s) => s.split(':'));
  (env.SEEDS ?? '1').split(',').map(Number).forEach((seed, n) => {
    const pair = plans[n % plans.length], size = (env.SIZE ?? 'small') as MapSize, kind = kindOf(seed), rng = new Rng(seed * 7 + 1), parties = env.MIXED ? [mixed(rng), mixed(rng)] : [defaultParty(), defaultParty()];
    const m = new Match(buildMatchMap({ parties: parties as [Party, Party] }, { seed, size, kind }), seed), w = m.world, G = w.game!, seq = [0, 0];
    const ais = [0, 1].map((p) => { const ai = new Ai(w, p, Number(env.LEVEL ?? 1), (c) => m.schedule({ tick: m.tick, player: p, seq: seq[p]++, c })); Object.assign(ai, { lv: { ...ai.lv, ...PLANS[pair[p]] } }); return ai; });
    // ---- where everything goes
    const side = [0, 1].map(() => ({ spent: {} as Record<string, number[]>, tier: [0, 0, 0, 0, 0, 0, 0], firstFighter: 0, firstMine: 0, evolved: 0, hero: 0, mega: 0, minutes: [] as object[], float: [0, 0, 0], choice: { all: 0, some: 0, none: 0 }, samples: 0, trainIdle: 0, trainAll: 0 }));
    let why = '';
    const G2 = G as unknown as Record<string, (...a: unknown[]) => unknown>, wrap = (name: string, tag: (a: unknown[]) => string) => { const f = G2[name].bind(G); G2[name] = (...a) => { const was = why; why = tag(a); const r = f(...a); why = was; return r; }; };
    wrap('queue', (a) => { const q = a[1] as { t: string; id: string }; return q.t === 'unit' ? (DATA.species[q.id].class === 'worker' ? 'worker' : 'fighter') : q.t === 'shard' || q.t === 'plate' ? 'hero' : q.t; });
    wrap('evolve', () => 'evolve'); wrap('mega', () => 'megaEvo');
    const pay = G.pay.bind(G);
    G.pay = (team, c) => { const ok = pay(team, c); if (ok) { const s = side[team], k = why || 'building', b = (s.spent[k] ??= [0, 0, 0]); c.forEach((v, q) => (b[q] += v)); if (k === 'evolve') s.evolved++; if (k === 'hero') s.hero ||= w.tick / 1200; if (k === 'megaEvo') s.mega ||= w.tick / 1200; } return ok; };
    let fight = 0;
    const end = 1200 * Number(env.MIN ?? 32);
    for (let k = 0; k < end && G.winner < 0; k++) {
      ais[0].step(); ais[1].step(); m.step();
      if (k % 100) continue;
      const min = k / 1200;
      if (!fight && G.tg[0].stats.kills + G.tg[1].stats.kills > 0) fight = min;
      for (const t of [0, 1]) {
        const s = side[t], r = w.teams[t].res, sq = w.squads.filter((q) => q.team === t && !q.g!.until), army = sq.filter((q) => !isW(q)), own = G.structs.filter((b) => b.team === t && !b.construction);
        for (let q = 2; q <= w.teams[t].tier; q++) s.tier[q] ||= min;
        if (!s.firstFighter && army.length) s.firstFighter = min;
        if (!s.firstMine && own.some((b) => b.key === 'mine')) s.firstMine = min;
        if (min < 3) continue;
        // ---- what this player could want at this moment: one of each kind that is open to it
        const party = parties[t].slots.filter((p) => p.kind === 'free' && p.species && DATA.species[p.species].class !== 'worker').map((p) => STATS[p.species!].cost ?? 0), want: Cost3[] = [];
        if (own.some((b) => b.key === 'training')) { const mean = party.reduce((a, b) => a + b, 0) / party.length; want.push([mean, 0, 0]); for (const b of own) if (b.key === 'training') { s.trainAll++; if (!b.queue.length) s.trainIdle++; } }
        const up = TIER_UP[w.teams[t].tier + 1]; if (up && !G.tierProblem(t)) want.push(up.cost);
        if (own.some((b) => b.key === 'lab')) {
          const open = Object.keys(RESEARCH).map((id) => G.researchInfo(t, id)).filter((i) => i && !i.lock).map((i) => i!.cost);
          const cheap = (l: Cost3[], q: number) => l.filter((c) => c[q] > 0 && (q === 2 || !c[2])).sort((a, b) => a[0] + a[1] + a[2] * 2 - b[0] - b[1] - b[2] * 2)[0];
          for (const c of [cheap(open, 1), cheap(open, 2)]) if (c) want.push(c);
        }
        const evo = army.flatMap((q) => DATA.species[q.species].evolves.filter((e) => evolveTier(e) <= w.teams[t].tier).map((e) => STATS[e].evo!)).sort((a, b) => a[1] - b[1])[0]; if (evo) want.push([evo[0], 0, evo[1]]);
        const sum = want.reduce((a, c) => [a[0] + c[0], a[1] + c[1], a[2] + c[2]], [0, 0, 0]), ok = (c: readonly number[]) => c.every((v, q) => r[q] >= v);
        if (want.length > 1) s.choice[ok(sum) ? 'all' : want.some(ok) ? 'some' : 'none']++;
        s.samples++; r.forEach((v, q) => (s.float[q] += v));
        if (k % 1200 === 0) s.minutes.push({ min, res: r.map(Math.floor), got: ['berries', 'stones', 'mega'].map((q) => Math.round((G.tg[t].stats as unknown as Record<string, number>)[q])), W: sq.length - army.length, A: army.length, worth: Math.round(army.reduce((a, q) => a + q.g!.value, 0)), up: Math.round(G.upkeep(t)), pts: G.points.filter((p) => p.team === t).length, mines: own.filter((b) => b.key === 'mine').length, tier: w.teams[t].tier });
      }
    }
    const rocks = [...G.rocks.values()].length;
    console.log('ECO ' + JSON.stringify({ seed, kind, size, plans: pair, winner: G.winner, min: +(w.tick / 1200).toFixed(1), fight: +fight.toFixed(1), rocks, side: side.map((s, t) => ({ plan: pair[t], ...s, float: s.float.map((v) => Math.round(v / Math.max(1, s.samples))), trainIdle: +(s.trainIdle / Math.max(1, s.trainAll)).toFixed(2), trainAll: undefined, samples: undefined, stats: G.tg[t].stats })) }));
  });
}, 3600000);
