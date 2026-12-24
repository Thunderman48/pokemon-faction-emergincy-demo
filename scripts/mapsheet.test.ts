// Contact sheets of random maps, for looking at many at once: npx vitest run scripts/mapsheet.test.ts --config scripts/aivai.config.ts
// Env: OUT (png), KIND, SIZE, SEED (first), COUNT, PX (pixels per tile).
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { test } from 'vitest';
import { MAP_KINDS, type MapKind, type MapSize } from '../src/data/mapGen';
import { defaultParty } from '../src/data/parties';
import { Ground, Prop } from '../src/sim/map';
import { buildMatchMap } from '../src/sim/mapGen';

const env = process.env, GROUND: Record<number, number[]> = { [Ground.Grass]: [96, 176, 104], [Ground.TallGrass]: [48, 128, 72], [Ground.Flowers]: [200, 176, 144], [Ground.Dirt]: [208, 164, 104], [Ground.Paved]: [184, 184, 192], [Ground.Sand]: [232, 212, 152], [Ground.Shallow]: [136, 200, 240], [Ground.Water]: [64, 120, 208], [Ground.Bridge]: [150, 100, 60] };
function png(w: number, h: number, rgb: Uint8Array) {
  const crc = (b: Buffer) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } return ~c >>> 0; };
  const chunk = (t: string, d: Buffer) => { const l = Buffer.alloc(4), e = Buffer.alloc(4), b = Buffer.concat([Buffer.from(t), d]); l.writeUInt32BE(d.length); e.writeUInt32BE(crc(b)); return Buffer.concat([l, b, e]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
test('sheet', () => {
  const size = (env.SIZE ?? 'small') as MapSize, count = Number(env.COUNT ?? 8), first = Number(env.SEED ?? 1), px = Number(env.PX ?? 3), kinds = env.KIND ? [env.KIND as MapKind] : MAP_KINDS;
  const list = kinds.flatMap((kind) => Array.from({ length: count }, (_, k) => ({ kind, seed: first + k }))), cols = kinds.length > 1 ? count : Math.min(4, count);
  let sheet: Uint8Array | null = null, W = 0, S = 0; const H = Math.ceil(list.length / cols);
  list.forEach((q, at) => {
    const t0 = performance.now(), d = buildMatchMap({ parties: [defaultParty(), defaultParty()] }, { ...q, size }), m = d.map, p = m.play, n = p.x1 - p.x0;
    console.log(q.kind, q.seed, `${(performance.now() - t0).toFixed(0)} ms`, 'tries', d.report.tries, 'over', d.report.over.toFixed(2), 'rush', d.report.rush.toFixed(0), 'space', d.report.space.join('/'), Object.entries(d.report.diff).map(([k, v]) => `${k} ${(v * 100).toFixed(0)}`).join(' '));
    if (!sheet) { S = n * px + 6; W = S * cols; sheet = new Uint8Array(W * S * H * 3).fill(20); }
    const ox = (at % cols) * S + 3, oy = Math.floor(at / cols) * S + 3;
    for (let y = 0; y < n * px; y++) for (let x = 0; x < n * px; x++) {
      const i = p.x0 + Math.floor(x / px), j = p.y0 + Math.floor(y / px), k = m.idx(i, j), u = (x % px) / px, v = (y % px) / px;
      let c = [...GROUND[m.ground[k]]]; const L = m.level[k];
      if (m.prop[k] === Prop.Tree) c = m.sub[k] === 1 ? [30, 84, 60] : m.sub[k] === 2 ? [200, 120, 48] : [40, 112, 52]; else if (m.prop[k] === Prop.Rock) c = [90, 90, 104]; else if (m.prop[k] === Prop.Bush) c = [90, 60, 200]; else if (m.prop[k]) c = [240, 240, 240];
      let f = 1 + L * 0.13; if (m.ramp[k] >= 0) { c = [240, 200, 120]; } else { if (m.inside(i, j - 1) && m.level[m.idx(i, j - 1)] > L && m.ramp[m.idx(i, j - 1)] < 0 && v < 0.5) f *= 0.45; if (m.inside(i - 1, j) && m.level[m.idx(i - 1, j)] > L && m.ramp[m.idx(i - 1, j)] < 0 && u < 0.4) f *= 0.6; if (m.inside(i, j + 1) && m.level[m.idx(i, j + 1)] > L && v > 0.7) f *= 0.75; if (m.inside(i + 1, j) && m.level[m.idx(i + 1, j)] > L && u > 0.7) f *= 0.75; }
      d.bases!.forEach((b, t) => { if (Math.abs(i - b.x) <= 2 && Math.abs(j - b.y) <= 2) { c = t ? [232, 56, 56] : [56, 112, 248]; f = 1; } });
      if (d.points!.some((b) => Math.abs(i - b.x) + Math.abs(j - b.y) < 2)) { c = [224, 96, 240]; f = 1; }
      const o = ((oy + y) * W + ox + x) * 3; for (let z = 0; z < 3; z++) sheet[o + z] = Math.min(255, c[z] * f);
    }
  });
  writeFileSync(env.OUT ?? 'sheet.png', png(W, S * H, sheet!));
}, 600000);
