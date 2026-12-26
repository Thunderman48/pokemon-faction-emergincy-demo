// Adds up scripts/value.test.ts: node scripts/value-report.mjs v0.txt v1.txt …   Above 0: a bargain, below 0: too dear.
import { readFileSync } from 'node:fs';
const L = process.argv.slice(2).flatMap((f) => readFileSync(f, 'utf8').split('\n')), P = {}, R = {};
for (const l of L) { const q = l.trim().split(' '); if (q[0] === 'PRICE') P[q[1]] = [q[2], +q[3]]; if (q[0] === 'PAIR') for (const [s, v] of [[q[2], +q[4]], [q[3], -q[4]]]) ((R[s] ??= { alone: [], mixed: [] })[q[1]]).push(v); }
const mean = (l) => l.reduce((a, b) => a + b, 0) / (l.length || 1);
for (const [s, r] of Object.entries(R).sort((a, b) => mean([...b[1].alone, ...b[1].mixed]) - mean([...a[1].alone, ...a[1].mixed]))) console.log(s.padEnd(11), (P[s]?.[0] ?? '').padEnd(10), String(P[s]?.[1] ?? '').padStart(4), ' alone', mean(r.alone).toFixed(2).padStart(6), ' mixed', mean(r.mixed).toFixed(2).padStart(6), ` wins ${r.alone.filter((v) => v > 0.1).length}/${r.alone.length}`);
