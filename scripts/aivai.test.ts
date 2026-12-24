// AI against AI in Node, for balance and long-match checks: npx vitest run scripts/aivai.test.ts --config scripts/aivai.config.ts
// Env: A, B (difficulty 0-2), SEED, MIN (minutes), VERBOSE.
import { test } from 'vitest';
import { defaultParty, partyChoices } from '../src/data/parties';
import { buildMatchMap, kindOf } from '../src/sim/mapGen';
import type { MapKind, MapSize } from '../src/data/mapGen';
import { Match } from '../src/sim/match';
import { Ai } from '../src/ai/ai';
import { DATA } from '../src/data';
const env = process.env;
test('ai v ai', () => {
  const p1 = defaultParty(), p2 = defaultParty();
  if (env.RANDOM) for (const p of [p1, p2]) { const all = partyChoices('free').filter((s) => DATA.species[s].class !== 'worker'); for (let k = 2; k < 8; k++) { let s = ''; do s = all[Math.floor(Math.random() * all.length)]; while (p.slots.some((q) => q.species === s)); p.slots[k] = { kind: 'free', species: s, item: null }; } for (const kit of Object.keys({ ...p.picks })) delete p.picks[kit]; }
  const seed = Number(env.SEED ?? 3), map = { seed, size: (env.SIZE ?? 'small') as MapSize, kind: (env.KIND as MapKind) ?? kindOf(seed) };
  const m = new Match(buildMatchMap({ parties: [p1, p2] }, map), seed), w = m.world, G = w.game!;
  const seq = [0, 0], ais = [0, 1].map((p) => new Ai(w, p, Number((p ? env.B : env.A) ?? 1), (c) => m.schedule({ tick: m.tick, player: p, seq: seq[p]++, c })));
  const t0 = performance.now(); let worst = 0, over50 = 0; const phase: string[] = [];
  const isW = (s: { species: string }) => DATA.species[s.species].class === 'worker';
  for (let k = 0; k < 1200 * Number(env.MIN ?? 25) && G.winner < 0; k++) {
    const a = performance.now(); ais[0].step(); ais[1].step(); m.step(); const d = performance.now() - a; worst = Math.max(worst, d); if (d > 50) over50++;
    if (performance.now() - t0 > Number(env.WALL ?? 100) * 1000) { console.log('time up at', k / 20); break; }
    if (k % 1200 === 1199 && (env.VERBOSE || (k + 1) % 3600 === 0)) console.log(((k + 1) / 1200) + 'min', [0, 1].map((t) => { const sq = w.squads.filter((s) => s.team === t); return `T${w.teams[t].tier} ${w.teams[t].res.map(Math.floor)} W${sq.filter(isW).length} up${G.upkeep(t) | 0} [${Object.entries(sq.filter((s) => !isW(s)).reduce((o, s) => { o[s.species] = (o[s.species] ?? 0) + 1; return o; }, {} as Record<string, number>)).map((e) => e.join('x')).join(' ')}] B[${G.structs.filter((b) => b.team === t).map((b) => b.key.slice(0, 5) + (b.construction ? '*' : '')).join(' ')}] tech${G.tg[t].tech.length} lv${JSON.stringify(G.tg[t].lv)} want ${ais[t].wants} ${ais[t]['mode']} idleW${sq.filter((s) => isW(s) && !s.g!.job).length} rest${sq.filter((s) => s.g!.job?.k === 'rest').length} got ${Object.values(G.tg[t].stats).map((v) => v | 0)}`; }).join('\n   '), ((performance.now() - t0) / 1000).toFixed(1), 's worst', worst | 0, 'ms, >50ms:', over50);
  }
  console.log('RESULT', map.kind, map.size, 'winner', G.winner, 'at', (w.tick / 1200).toFixed(1), 'min', JSON.stringify(G.tg.map((t) => Object.values(t.stats).map((v) => v | 0))), phase.join(' '));
}, 600000);
