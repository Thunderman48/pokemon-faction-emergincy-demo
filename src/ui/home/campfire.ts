// 5. Campfire, after Pokémon Mystery Dungeon's top menu: a quiet evening scene with the team resting by a fire at the
// edge of the woods, and one small text window with a pointer.
import { bayer, clamp, fbm, grass, mixCol, noise, pine, Pix, ridge, rng, stars, tree, type Col, type Dir } from './paint';
import { column, type Actor, type HomeStyle, type State } from './style';

export const campfire: HomeStyle = {
  id: 'campfire',
  logo: { top: [0xfff8d0, 0xffe088, 0xf8a848, 0xe87038], edge: 0xa83c30, side: 0x501c3c, rim: 0x180c28, shine: 0xffffff, depth: 2 },
  layout({ w, h, px, shape }) {
    const u = (v: number) => Math.ceil(v / px);
    if (shape === 'tall') { const bw = Math.min(w - 20, 112), bh = u(48), y = h - (bh * 4 + 30); return { logo: { x: Math.round(w * 0.06), y: 14, w: Math.round(w * 0.88) }, buttons: column((w - bw) / 2, y, bw, bh, 0), small: [{ x: 6, y: h - 20, w: 56, h: 16 }, { x: w - 62, y: h - 20, w: 56, h: 16 }], party: { x: 0, y: Math.round(h * 0.38), w, h: Math.max(20, y - Math.round(h * 0.38) - 6) } }; }
    const low = shape === 'low', bw = low ? 122 : 88, bh = low ? 25 : 20, x = low ? 18 : 15, y = low ? 72 : Math.round(h * 0.46), lw = Math.round(low ? w * 0.4 : clamp(w * 0.58, 130, 185));
    return { logo: { x: low ? 14 : Math.round((w - lw) / 2), y: low ? 8 : 12, w: lw }, buttons: column(x, y, bw, bh, 0), small: [{ x: w - 106, y: h - (low ? 25 : 19), w: 49, h: low ? 20 : 14 }, { x: w - 54, y: h - (low ? 25 : 19), w: 49, h: low ? 20 : 14 }], party: { x: x + bw + 8, y: Math.round(h * 0.55), w: w - x - bw - 12, h: Math.round(h * 0.33) } };
  },
  scene(f, party) {
    const { w, h, shape } = f, tall = shape === 'tall', low = shape === 'low', hy = Math.round(h * (tall ? 0.34 : 0.55)), fx = Math.round(w * (tall ? 0.5 : low ? 0.64 : 0.66)), fy = Math.round(h * (tall ? 0.5 : 0.76)), p = new Pix(w, h);
    p.ramp(0, hy + 6, [0x0c1030, 0x14183c, 0x1c244c, 0x28345c, 0x384868, 0x586470, 0x98786c, 0xd89060], 0.05, 6);
    stars(p, hy * 0.8, w * 0.32, 31, [0xfff8e0, 0xa8c0f0, 0x7088c0]);
    ridge(p, { y: hy, amp: h * 0.15, scale: w * 0.22, seed: 90, cols: [0x505c78, 0x384468, 0x283458], haze: 0x88706c, to: hy + 7, light: 1, sharp: 1.2 });
    const r = rng(77); for (const [dy, s, c] of [[5, 15, [0x344460, 0x243250, 0x1a2440]], [12, 25, [0x20344c, 0x16243c, 0x0e182c]]] as const) for (let x = -4; x < w + 5; x += s * 0.23 + r() * s * 0.2) pine(p, x | 0, hy + dy + r() * 3, s * (0.7 + r() * 0.6), c as unknown as Col[], x < fx ? 1 : -1, (x * 11 + s) | 0);
    grass(p, (x) => hy + 9 + fbm(x / 20, 2, 3) * 4, h, [0x2c4c48, 0x20383c, 0x182c34, 0x12222c], 19, { blades: 2.4 });
    // big trees at both edges hold the picture together
    const leaf: Col[] = [0x284c44, 0x1c3838, 0x142a30, 0x0e1e28], bark: Col[] = [0x3c2c34, 0x241c28];
    for (const [x, y, s] of tall ? [[4, hy + 40, 96], [w - 3, hy + 30, 84]] : [[2, h * 0.86, h * 0.74], [w * 0.13, hy + 22, h * 0.44], [w + 2, h * 0.8, h * 0.82], [w * 0.91, hy + 20, h * 0.46]]) tree(p, Math.round(x), Math.round(y), Math.round(s), leaf, bark, x < fx ? 1 : -1, Math.round(x + s), 0x0a141e);
    // bare earth round the fire, logs and stones
    for (let y = fy - 24; y < fy + 26; y++) for (let x = fx - 80; x < fx + 80; x++) { const d = Math.hypot((x - fx) / 66, (y - fy - 1) / 20) + (fbm(x / 7, y / 4, 10, 3) - 0.5) * 0.4; if (d < 0.86) p.set(x, y, noise(x / 3, y / 1.6, 5) > 0.64 ? 0x54443c : 0x443834); else if (d < 0.92) p.set(x, y, 0x342e30); }
    // lit by the fire: everything near turns warm
    const lit = (k: number) => { const q = new Pix(w, h); q.d.set(p.d); q.glow(fx, fy - 4, 108 * k * (tall ? 0.8 : 1), 58 * k, 0xf08838, 0.6, 9); q.glow(fx, fy - 2, 46 * k, 22 * k, 0xfcd070, 0.45, 5); for (let a = 0; a < 11; a++) { const x = fx + Math.cos((a / 11) * 6.28) * 13, y = fy + Math.sin((a / 11) * 6.28) * 5; q.disc(x, y, 1.8, 0x6c5450); q.set(x, y - 1, a > 5 ? 0xf8b070 : 0xa87860); } for (const [x0, x1, y0, y1] of [[-7, 6, 1, -3], [-6, 7, -3, 1]]) for (let i = 0; i <= 14; i++) { const x = fx + x0 + ((x1 - x0) * i) / 14, y = fy + y0 + ((y1 - y0) * i) / 14; q.set(x, y, 0x8c4c28); q.set(x, y + 1, 0x502818); } q.each((x, y, c) => { const v = Math.max(clamp((w * 0.1 - x) / (w * 0.14)), clamp((y - h * 0.9) / (h * 0.14))) * 0.8; return v > bayer(x, y) ? mixCol(c, 0x0a1020, 0.45) : null; }); return q.canvas(); };
    const stills = [lit(1), lit(1.05), lit(0.95)];
    // the team in a ring: some asleep, all turned to the fire
    const team = party.filter((s) => s !== 'regigigas' && s !== 'arceus').slice(0, 8), actors: Actor[] = [], sx = tall ? Math.min(1, w / 150) : 1;
    const seats: [number, number, Dir, 'idle' | 'sleep'][] = [[-40, 12, 2, 'sleep'], [-56, -1, 2, 'idle'], [38, 14, 5, 'idle'], [-30, -13, 1, 'idle'], [58, 0, 6, 'idle'], [30, -14, 7, 'idle'], [-13, 22, 3, 'sleep'], [15, 23, 5, 'idle']];
    team.forEach((s, k) => { const [x, y, d, a] = seats[k]; actors.push({ species: s, anim: a, dir: d, x: Math.round(fx + x * sx), y: fy + y + 4, tint: [y > 8 ? 0x30203c : 0xf88838, y > 8 ? 0.3 : 0.16], shadow: 0.45 }); });
    actors.push({ species: '', anim: 'idle', dir: 0, x: 0, y: 0 });
    return {
      still: stills[0], actors: actors.filter((a) => a.species),
      under(g, t) { const k = Math.floor(t * 7) % 5; g.drawImage(stills[k === 1 ? 1 : k === 3 ? 2 : 0], 0, 0); for (let q = 0; q < 6; q++) { const a = (t * 0.16 + q / 6) % 1; g.fillStyle = `rgba(150,140,150,${0.22 * (1 - a)})`; const s = 2 + a * 5; g.fillRect((fx + Math.sin(a * 7 + q) * 3 + a * 10) | 0, (fy - 18 - a * 60) | 0, s | 0, s | 0); } flame(g, fx, fy - 1, t); },
      over(g, t) {
        for (let k = 0; k < 12; k++) { const a = (t * (0.4 + (k % 4) * 0.1) + k / 12) % 1; g.fillStyle = a < 0.4 ? '#fff0a0' : a < 0.75 ? '#f89840' : '#b84028'; g.fillRect((fx + Math.sin(k * 5 + a * 5) * (3 + a * 9)) | 0, (fy - 10 - a * 34) | 0, 1, 1); }
        for (let k = 0; k < 14; k++) { const x = w * (0.08 + ((k * 0.618) % 1) * 0.86) + Math.sin(t * 0.5 + k * 2) * 9, y = h * (0.52 + ((k * 0.37) % 1) * 0.4) + Math.sin(t * 0.8 + k) * 5, b = Math.sin(t * 1.6 + k * 1.3); if (b > 0) { g.fillStyle = `rgba(200,248,120,${0.25 * b})`; g.fillRect((x | 0) - 1, (y | 0) - 1, 3, 3); g.fillStyle = b > 0.4 ? '#f0ffb0' : '#a8d868'; g.fillRect(x | 0, y | 0, 1, 1); } }
      },
    };
  },
  plate: page,
  smallPlate(p, _k, s) { box(p, s); },
  text: { size: 0.5, color: ['#f8f8f8', '#f8e060', '#f8b040'], shadow: '@ @ 0 #101830', align: 'left', pad: 17, small: '#f0f0f8' },
};
function flame(g: CanvasRenderingContext2D, x: number, y: number, t: number) {
  const layer = (H: number, W: number, c: string, s: number) => { g.fillStyle = c; for (let j = 0; j < H; j++) { const q = j / H, half = W * Math.sin(Math.min(1, 0.32 + q * 1.1) * Math.PI * (q > 0.62 ? 1 - (q - 0.62) * 0.2 : 1)) ** 0.8 * (1 - q * 0.55), o = Math.sin(t * 9 + j * 0.55 + s) * q * 2.6; if (half > 0.3) g.fillRect(Math.round(x - half + o), Math.round(y - j), Math.max(1, Math.round(half * 2)), 1); } };
  const b = Math.sin(t * 11) * 1.6;
  layer(29 + b, 10, '#c83c28', 0); layer(23 + b, 8, '#f07830', 1); layer(17 - b, 5.8, '#f8b840', 2); layer(9, 3.4, '#fff4b0', 3);
}
/** One window over all four rows: the first carries the top edge, the last the bottom. */
function page(p: Pix, k: number, s: State) {
  const { w, h } = p, top = k === 0, bot = k === 3;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const ex = Math.min(x, w - 1 - x), ey = Math.min(top ? y : 99, bot ? h - 1 - y : 99), e = Math.min(ex, ey), corner = ex + ey;
    if (corner < 2) continue;
    const c: Col = e === 0 || corner === 2 ? 0x101838 : e === 1 || corner === 3 ? 0xf8f8f8 : e === 2 ? 0x88a8d8 : 0x182448;
    p.set(x, y, c, e > 2 ? 0.86 : 1);
  }
  if (s) { for (let y = top ? 5 : 2; y < h - (bot ? 5 : 2); y++) for (let x = 5; x < w - 5; x++) if ((x + y) & 1) p.set(x, y, 0x3c5c98, s === 1 ? 0.7 : 0.35); const m = h >> 1; for (let i = 0; i < 5; i++) for (let j = -4 + i; j <= 4 - i; j++) p.set(7 + i + (s === 2 ? 1 : 0), m + j, j === -4 + i ? 0xfff8d0 : 0xf87848); }
}
function box(p: Pix, s: State) { const { w, h } = p; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const ex = Math.min(x, w - 1 - x), ey = Math.min(y, h - 1 - y), e = Math.min(ex, ey); if (ex + ey < 1) continue; p.set(x, y, e === 0 ? 0x101838 : e === 1 ? (s ? 0xf8e060 : 0xd8e0f0) : 0x182448, e > 1 ? 0.86 : 1); } }
