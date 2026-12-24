// 6. War Map, after campaign maps (Warcraft III, Wargroove): the land drawn in ink on old paper, two castles, armies as
// pieces on the table, and a plain list on a cloth banner. Pointing at an entry marks its place on the map.
import { bayer, clamp, css, fbm, mixCol, noise, Pix, rng, type Col } from './paint';
import { column, type Actor, type HomeStyle, type State } from './style';

const INK: Col = 0x4c3424, SEPIA: Col = 0x8c6844, SEA: Col = 0x88b0b0;
type P = [number, number];

export const warmap: HomeStyle = {
  id: 'warmap',
  logo: { top: [0xf8e0a0, 0xf0c060, 0xd89038, 0xb86428], edge: 0x7c3418, side: 0x54201c, rim: 0x281410, shine: 0xfff8d8, depth: 2 },
  layout({ w, h, px, shape }) {
    const u = (v: number) => Math.ceil(v / px);
    if (shape === 'tall') { const bw = Math.min(w - 26, 108), bh = u(50), y = h - (bh * 4 + 36); return { logo: { x: Math.round(w * 0.08), y: 14, w: Math.round(w * 0.84) }, buttons: column((w - bw) / 2, y, bw, bh, 0), small: [{ x: 8, y: h - 23, w: 52, h: 16 }, { x: w - 60, y: h - 23, w: 52, h: 16 }], party: { x: 0, y: Math.round(h * 0.3), w: w >> 1, h: Math.round(h * 0.3) } }; }
    const low = shape === 'low', bw = low ? 120 : Math.round(clamp(w * 0.29, 84, 104)), bh = low ? 27 : 23, x = w - bw - (low ? 20 : 17), y = low ? 26 : Math.round(h * 0.3);
    return { logo: { x: low ? 18 : 15, y: low ? 12 : 12, w: Math.round(low ? w * 0.36 : clamp(w * 0.5, 120, 170)) }, buttons: column(x, y, bw, bh, 0), small: [{ x, y: y + bh * 4 + (low ? 14 : 15), w: (bw >> 1) - 2, h: low ? 20 : 15 }, { x: x + (bw >> 1) + 2, y: y + bh * 4 + (low ? 14 : 15), w: (bw >> 1) - 2, h: low ? 20 : 15 }], party: { x: 10, y: Math.round(h * 0.6), w: Math.round(w * 0.24), h: Math.round(h * 0.34) } };
  },
  scene(f, party) {
    const { w, h, shape } = f, tall = shape === 'tall', p = new Pix(w, h), M = 6, x1 = tall ? w - M : w - M, field = tall ? w : w * 0.68, yb = tall ? h * 0.62 : h, yt = tall ? h * 0.22 : 0, X = (q: number) => Math.round(M + q * (field - M * 2)), Y = (q: number) => Math.round(yt + M + q * (yb - yt - M * 2)), r = rng(6);
    // the table, then the sheet on it with its worn edge
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const plank = Math.floor(y / 26), v = noise(x / 30 + plank * 9, y / 1.8, 3) * 0.7 + noise(x / 7, y / 1.2, 5) * 0.3; let c: Col = v > 0.6 ? 0x5c3c28 : v > 0.4 ? 0x4c3020 : 0x3c2418; if (y % 26 === 0) c = 0x24140c;
      const e = Math.min(x, w - 1 - x, y, h - 1 - y) - 2 - fbm(x / 9, y / 9, 8, 3) * 6;
      if (e > -3 && e <= 0) c = mixCol(c, 0x100804, 0.55);
      if (e > 0) { const n = fbm(x / 34, y / 34, 2, 4) + (bayer(x, y) - 0.5) * 0.06; c = n > 0.6 ? 0xf0dcb0 : n > 0.45 ? 0xe8d0a0 : 0xdcc08c; if (e < 5 && e / 5 < bayer(x, y) * 1.3) c = 0xb88c58; if (e < 1.2) c = 0x7c5430; }
      p.set(x, y, c);
    }
    const line = (a: P[], c: Col, wd: number, dash = 0) => { let run = 0; for (let k = 0; k + 1 < a.length; k++) { const [ax, ay] = a[k], [bx, by] = a[k + 1], n = Math.ceil(Math.hypot(bx - ax, by - ay)); for (let i = 0; i < n; i++, run++) { if (dash && run % (dash * 2) >= dash) continue; const x = ax + ((bx - ax) * i) / n, y = ay + ((by - ay) * i) / n; for (let j = 0; j < wd; j++) for (let q = 0; q < wd; q++) p.set(x + j - wd / 2, y + q - wd / 2, c); } } };
    const curve = (a: P[], n = 14): P[] => { const o: P[] = []; for (let k = 0; k + 1 < a.length; k++) { const [p0, p1, p2, p3] = [a[Math.max(0, k - 1)], a[k], a[k + 1], a[Math.min(a.length - 1, k + 2)]]; for (let i = 0; i < n; i++) { const t = i / n, c = (d: 0 | 1) => 0.5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t * t + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * t * t * t); o.push([c(0), c(1)]); } } o.push(a[a.length - 1]); return o; };
    const home: P = [X(0.16), Y(0.8)], foe: P = [X(0.84), Y(tall ? 0.18 : 0.47)], isle: P = [X(0.86), Y(tall ? 0.82 : 0.86)], bridge: P = [X(0.5), Y(0.65)];
    // washes of colour: meadows, then the sea in the corner
    for (const [q, z, R, c] of [[0.2, 0.75, 0.3, 0xc8cc88], [0.55, 0.45, 0.24, 0xc0c484], [0.85, 0.42, 0.22, 0xd0b880], [0.35, 0.55, 0.2, 0xb8c480]] as const) for (let y = 0; y < h; y++) for (let x = 0; x < x1; x++) { const d = Math.hypot((x - X(q)) / (field * R), (y - Y(z)) / ((yb - yt) * R * 1.1)) + (fbm(x / 14, y / 14, 7, 3) - 0.5) * 0.9; if (d < 0.85 && bayer(x, y) < 0.72 && x < field + 4 && x > 10 && y > 10 && y < h - 10) p.set(x, y, mixCol(p.get(x, y), c, 0.55)); }
    const sz = tall ? 0.82 : 0.98, sea = (x: number, y: number) => Math.hypot((x - X(0.94)) / (field * 0.29), (y - Y(sz)) / ((yb - yt) * 0.36)) + (fbm(x / 13, y / 13, 15, 3) - 0.5) * 0.5, land = (x: number, y: number) => Math.hypot((x - isle[0]) / (field * 0.095), (y - isle[1]) / ((yb - yt) * 0.09)) + (fbm(x / 7, y / 7, 25, 3) - 0.5) * 0.5;
    for (let y = Math.max(10, Y(0.3)); y < Math.min(h - 9, Y(1.3) + 3); y++) for (let x = X(0.4); x < Math.min(w - 9, X(1.35)); x++) { const s = sea(x, y), l = land(x, y); if (s > 1 || l < 0.8) continue; const shore = s > 0.965 || l < 0.86; p.set(x, y, shore ? INK : s > 0.82 || l < 1.15 ? 0xa0c4bc : (y % 6 === 0 && noise(x / 6, y, 4) > 0.55) ? 0x6c9898 : SEA); }
    const river = curve([[X(0.4), Y(tall ? -0.02 : 0.34)], [X(0.4), Y(0.42)], [X(0.48), Y(0.52)], bridge, [X(0.56), Y(0.74)], [X(0.68), Y(0.84)]]); line(river, INK, 6); line(river, SEA, 4); line(river.map(([x, y]) => [x - 1, y] as P), 0xa8ccc4, 1);
    const road = curve([home, [X(0.28), Y(0.74)], bridge, [X(0.64), Y(0.58)], [X(0.74), Y(0.46)], foe]); line(road, 0xa06c40, 2, 3);
    // little drawn hills, mountains and woods
    const stamps: [number, () => void][] = [], mount = (x: number, y: number, s: number) => stamps.push([y, () => { for (let j = 0; j < s; j++) { const L = Math.round(j * 0.72 + noise(j / 2, x, 3) * 1.6), R = Math.round(j * 0.78 + noise(j / 2, x, 9) * 1.6); for (let i = -L; i <= R; i++) p.set(x + i, y - s + j, i === -L || i === R ? INK : i > 0 + noise(j / 2, x, 5) * 3 ? ((i + j) % 3 === 0 ? SEPIA : 0xc09c6c) : j < s * 0.32 ? 0xfcf4dc : 0xe4cc9c); } }]), wood = (x: number, y: number, k: number) => stamps.push([y, () => { const R = 3 + (k % 2); for (let j = -R - 1; j <= R + 1; j++) for (let i = -R - 1; i <= R + 1; i++) { const d = Math.hypot(i, j); if (d <= R + 0.8) p.set(x + i, y - R - 2 + j, d > R - 0.3 ? INK : i + j > 1 ? 0x6c8450 : 0x94a864); } p.set(x, y - 1, INK); p.set(x, y, INK); }]);
    const M0: [number, number, number, number][] = tall ? [[0.2, 0.1, 5, 11], [0.62, 0.36, 5, 10]] : [[0.15, 0.5, 4, 13], [0.42, 0.36, 5, 14], [0.7, 0.3, 4, 12]];
    for (const [q, z, n, s] of M0) for (let k = 0; k < n; k++) mount(X(q) + Math.round((k - n / 2 + 0.5) * s * 0.95 + r() * 3), Y(z) + Math.round((r() - 0.5) * s), s + Math.round(r() * s * 0.5));
    for (const [q, z, n, a] of (tall ? [[0.2, 0.42, 12, 0.13], [0.8, 0.6, 9, 0.1], [0.42, 0.95, 9, 0.1]] : [[0.25, 0.58, 11, 0.07], [0.38, 0.92, 15, 0.09], [0.66, 0.73, 8, 0.06], [0.74, 0.62, 7, 0.05], [0.06, 0.66, 5, 0.03], [0.56, 0.47, 6, 0.045]]) as [number, number, number, number][]) for (let k = 0; k < n; k++) { const b = r() * 6.28, d = Math.sqrt(r()); wood(X(q) + Math.round(Math.cos(b) * d * field * a), Y(z) + Math.round(Math.sin(b) * d * (yb - yt) * a), k); }
    for (const [i, j] of [[-6, 2], [5, 4], [0, -2]]) wood(isle[0] + i, isle[1] + j, i & 1);
    const castle = (x: number, y: number, c: Col) => stamps.push([y, () => {
      const box = (a: number, b: number, ww: number, hh: number, m: Col, d: Col) => { for (let j = 0; j < hh; j++) for (let i = 0; i < ww; i++) { const e = i === 0 || j === 0 || i === ww - 1 || j === hh - 1; p.set(a + i, b + j, e ? 0x2c1c18 : i > ww * 0.6 ? d : m); } }, roof = (a: number, b: number, ww: number) => { for (let j = 0; j < ww * 0.75; j++) for (let i = -Math.round(j * 0.68); i <= Math.round(j * 0.68); i++) p.set(a + i, b + j, Math.abs(i) >= Math.round(j * 0.68) - 0.5 ? 0x2c1c18 : i > 0 ? mixCol(c, 0x000000, 0.3) : c); };
      box(x - 15, y - 13, 31, 13, 0xe0d4c0, 0xa89880); for (let i = -14; i < 15; i += 4) { p.rect(x + i, y - 15, 2, 2, 0xe0d4c0); p.set(x + i, y - 16, 0x2c1c18); p.set(x + i + 1, y - 16, 0x2c1c18); }
      box(x - 6, y - 25, 13, 16, 0xf0e4d0, 0xb8a890); roof(x, y - 36, 17); for (const o of [-15, 15]) { box(x + o - 4, y - 18, 9, 18, 0xe8dcc8, 0xb0a088); roof(x + o, y - 27, 12); }
      p.rect(x - 2, y - 7, 5, 7, 0x3c2418); p.rect(x - 1, y - 20, 2, 4, 0x3c2418);
    }]);
    castle(home[0], home[1], 0x3c70c8); castle(foe[0], foe[1], 0xc83c38);
    for (const [, d] of stamps.sort((a, b) => a[0] - b[0])) d();
    // the bridge, a cross on the island, and a compass
    for (let i = -7; i <= 7; i++) for (let j = -3; j <= 3; j++) p.set(bridge[0] + i, bridge[1] + j, Math.abs(j) === 3 ? INK : i % 3 === 0 ? 0x8c5c34 : 0xc08c54);
    for (let i = -3; i <= 3; i++) for (const s of [1, -1]) { p.set(isle[0] + i, isle[1] + 7 + i * s, 0xb83028); p.set(isle[0] + i + 1, isle[1] + 7 + i * s, 0xb83028); }
    if (!tall) { const cx = X(0.07) + 6, cy = Y(0.95) - 7, R = 9; for (let a = 0; a < 360; a += 3) p.set(cx + Math.cos(a / 57.3) * R, cy + Math.sin(a / 57.3) * R, SEPIA); for (let k = 0; k < 4; k++) { const [ux, uy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][k]; for (let j = 0; j < R + 3; j++) { const v = Math.round((1 - j / (R + 3)) * 3); for (let i = -v; i <= v; i++) p.set(cx + ux * j + uy * i, cy + uy * j + ux * i, k ? (i > 0 ? SEPIA : 0xd8b880) : i > 0 ? 0x902820 : 0xd04838); } } }
    const team = party.filter((s) => s !== 'regigigas' && s !== 'arceus'), lead = team.find((s) => s === 'kangaskhan') ?? team[0] ?? 'kangaskhan', on = (t: number): P => road[Math.round(clamp(t) * (road.length - 1))];
    const mine: [string, P][] = [[lead, on(0.33)], [team[4] ?? 'happiny', [on(0.2)[0], on(0.2)[1] + 2]]], foes: [string, P][] = [['ursaring', on(0.64)], ['exploud', [foe[0] + 7, foe[1] + (tall ? 20 : 17)]]], actors: Actor[] = [];
    const base = ([x, y]: P, c: Col) => { for (let j = -4; j <= 6; j++) for (let i = -11; i <= 11; i++) { const e = (q: number) => (i / 11) ** 2 + ((j - q) / 4) ** 2; if (e(2) <= 1) p.set(x + i, y + j, 0x2c1c18); if (e(1) <= 1) p.set(x + i, y + j, mixCol(c, 0x000000, 0.35)); if (e(0) <= 1) p.set(x + i, y + j, e(0) > 0.72 ? mixCol(c, 0xffffff, 0.35) : c); } };
    for (const [s, q] of mine) { const z: P = [Math.round(q[0]), Math.round(q[1])]; base(z, 0x3c70c8); actors.push({ species: s, anim: 'idle', dir: 2, x: z[0], y: z[1] + 2 }); }
    for (const [s, q] of foes) { const z: P = [Math.round(q[0]), Math.round(q[1])]; base(z, 0xc83c38); actors.push({ species: s, anim: 'idle', dir: 6, x: z[0], y: z[1] + 2 }); }
    const spot: Record<string, [P, number, number]> = { solo: [[foe[0], foe[1] - 14], 27, 23], multi: [[bridge[0], bridge[1]], 17, 11], party: [[home[0], home[1] - 14], 27, 23], sandbox: [[isle[0], isle[1]], 22, 15] };
    return { still: p, actors, over(g, t, cur) { const [[x, y], a, b] = spot[cur], k = Math.sin(t * 5) > 0 ? 1 : 0; for (let q = 0; q < 72; q++) { if (Math.floor(q / 3 + t * 5) % 2) continue; const u = (q / 72) * 6.283; for (const [d, c] of [[1, 0xf8e8b0], [0, 0xc02820]] as const) { g.fillStyle = css(c); g.fillRect(Math.round(x + Math.cos(u) * (a + k)) + d, Math.round(y + Math.sin(u) * (b + k)) + d, 2, 2); } } } };
  },
  plate: cloth,
  smallPlate(p, _k, s) { const { w, h } = p; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const e = Math.min(x, w - 1 - x, y, h - 1 - y); p.set(x, y, e === 0 ? 0x3c2418 : e === 1 ? 0xf8e8c0 : s ? 0xf8e0a0 : 0xe8cc98); } },
  text: { size: 0.4, color: ['#f8ecd0', '#5c1c18', '#5c1c18'], align: 'center', small: '#4c3020' },
};
/** One cloth banner over four rows, gold at its edges, with a swallow-tail end. */
function cloth(p: Pix, k: number, s: State) {
  const { w, h } = p, m = 4;
  for (let y = 0; y < h; y++) for (let x = m; x < w - m; x++) {
    if (k === 3 && y > h - 1 - Math.round((1 - Math.abs((x - w / 2) / (w / 2 - m))) * 7)) continue;
    const e = Math.min(x - m, w - m - 1 - x), fold = noise(x / 9, y / 60 + k * 0.4, 6);
    let c: Col = fold > 0.6 ? 0xac3430 : fold > 0.35 ? 0x982c2c : 0x842428;
    if (e === 0) c = 0x40141c; else if (e < 3) c = e === 1 ? 0xf8d070 : 0xc08838;
    if (e > 5 && y === h - 1 && k < 3) c = (x & 3) < 2 ? 0xd8a048 : 0x742024;
    if (s && e > 4 && y > 2 && y < h - 4) c = y === 3 || y === h - 5 || e === 5 ? 0xc89040 : s === 1 ? 0xf4dca0 : 0xe0c080;
    p.set(x, y, c);
  }
  // the rod it hangs from
  if (k === 0) for (let x = 0; x < w; x++) for (let y = 0; y < 4; y++) { const end = x < 3 || x > w - 4; if (!end || y < 4) p.set(x, y, end ? (y === 0 ? 0xf8e090 : 0xd09840) : y === 0 ? 0xb07c4c : y === 3 ? 0x3c2014 : 0x7c4c2c); }
}
