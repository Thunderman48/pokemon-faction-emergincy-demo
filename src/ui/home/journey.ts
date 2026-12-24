// 3. Journey, after the Nintendo DS Pokémon games' menus (Diamond, HeartGold): a bright two-colour pattern, wide round
// colour panels, and your party walking a route along the bottom.
import { bayer, clamp, cloud, fbm, grass, mixCol, noise, Pix, rng, tree, type Col } from './paint';
import type { Actor, HomeStyle, Rect, State } from './style';

const PANEL: [Col, Col, Col][] = [[0xf87858, 0xe04838, 0xa02828], [0x58a8f0, 0x3078d0, 0x204c98], [0x70c868, 0x409848, 0x286838], [0xf8c048, 0xe09028, 0xa86018]];

export const journey: HomeStyle = {
  id: 'journey',
  logo: { top: [0xffffff, 0xfff4b8, 0xf8d858, 0xf8b830], edge: 0xe08820, side: 0x2858a8, rim: 0x183068, shine: 0xffffff, depth: 3 },
  layout({ w, h, px, shape }) {
    const u = (v: number) => Math.ceil(v / px), tall = shape === 'tall', low = shape === 'low';
    if (low) { const bw = 176, x = w - bw - 14, bh = 26; const b: Rect[] = [{ x, y: 14, w: bw, h: 40 }]; for (let k = 1; k < 4; k++) b.push({ x, y: 58 + (k - 1) * (bh + 3), w: bw, h: bh }); return { logo: { x: 16, y: 12, w: Math.round(w * 0.46) }, buttons: b, small: [{ x: 16, y: h - 26, w: 60, h: 20 }, { x: 80, y: h - 26, w: 60, h: 20 }], party: { x: 0, y: Math.round(h * 0.68), w: x, h: 36 } }; }
    const bw = tall ? w - 14 : Math.round(clamp(w * 0.6, 160, 200)), bh = tall ? u(50) : 19, first = tall ? u(74) : 32, x = Math.round((w - bw) / 2), lw = Math.round(tall ? w * 0.9 : clamp(w * 0.6, 150, 180)), y = tall ? Math.round(h * 0.3) : Math.round(h * 0.33), gap = 3, half = (bw - gap) >> 1;
    // one large panel, then a full one, then two side by side
    const b: Rect[] = tall ? [{ x, y, w: bw, h: first }, ...[0, 1, 2].map((k) => ({ x, y: y + first + gap + k * (bh + gap), w: bw, h: bh }))] : [{ x, y, w: bw, h: first }, { x, y: y + first + gap, w: bw, h: 21 }, { x, y: y + first + 21 + gap * 2, w: half, h: 20 }, { x: x + half + gap, y: y + first + 21 + gap * 2, w: bw - half - gap, h: 20 }];
    return { logo: { x: Math.round((w - lw) / 2), y: tall ? 14 : 8, w: lw }, buttons: b, small: tall ? [{ x: 7, y: h - 21, w: 56, h: 17 }, { x: w - 63, y: h - 21, w: 56, h: 17 }] : [{ x: w - 100, y: h - 18, w: 46, h: 14 }, { x: w - 51, y: h - 18, w: 46, h: 14 }], party: { x: 0, y: Math.round(h * 0.76), w, h: Math.round(h * (tall ? 0.13 : 0.14)) } };
  },
  scene(f, party) {
    const { w, h, shape } = f, low = shape === 'low', tall = shape === 'tall', p = new Pix(w, h), gy = Math.round(h * (tall ? 0.74 : low ? 0.66 : 0.72));
    // the pattern: slanted squares in two close blues, paler toward the horizon
    for (let y = 0; y < gy + 8; y++) for (let x = 0; x < w; x++) { const a = Math.floor((x + y) / 14), b = Math.floor((x - y + 600) / 14), t = clamp(y / gy + (bayer(x, y) - 0.5) * 0.08), base = [0x4898e0, 0x58a8e8, 0x70bcf0, 0x90d0f4, 0xb4e4f8][Math.min(4, Math.floor(t * 5))]; p.set(x, y, (a + b) & 1 ? mixCol(base, 0xffffff, 0.12) : base); }
    // a great ball, ours: a ring, a band and a star in the middle
    const cx = Math.round(w * (low ? 0.26 : 0.5)), cy = Math.round(h * (tall ? 0.42 : 0.46)), R = Math.round(h * (tall ? 0.27 : 0.5));
    for (let y = 0; y < gy + 8; y++) for (let x = 0; x < w; x++) { const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy), q = d < R && d > R * 0.9 || d < R * 0.9 && Math.abs(dy) < R * 0.05 && d > R * 0.3 || d < R * 0.3 && d > R * 0.22; if (q) p.set(x, y, mixCol(p.get(x, y), 0xffffff, 0.3)); else if (d < R * 0.9 && dy < 0 && d > R * 0.3) p.set(x, y, mixCol(p.get(x, y), 0xffffff, 0.1)); }
    const r = rng(4); for (let k = 0; k < 5; k++) cloud(p, ((k + 0.5) / 5) * w + (r() - 0.5) * 20, gy - 5 + (k % 2) * 4, 44 + r() * 30, [0xffffff, 0xf0f8ff, 0xd0e8f8, 0xb0d4f0], -0.4, -0.8, k + 3);
    // the route: far trees, a meadow, a path, tall grass in front
    const T: Col[] = [0xa8e078, 0x68c058, 0x40a050, 0x287848], bark: Col[] = [0xa87848, 0x785030];
    for (let x = -6; x < w + 10; x += 9 + r() * 7) tree(p, x | 0, gy + 7 + (r() * 3 | 0), 20 + r() * 9, T, bark, -1, (x * 3) | 0, 0x286048);
    grass(p, () => gy + 5, h, [0xa0e070, 0x88d060, 0x74c058, 0x58a848], 21, { blades: 0.9 });
    const py0 = gy + Math.round((h - gy) * 0.3), py1 = gy + Math.round((h - gy) * (tall ? 0.62 : 0.72));
    for (let x = 0; x < w; x++) { const a = py0 + Math.round((fbm(x / 14, 1, 5) - 0.5) * 3), b = py1 + Math.round((fbm(x / 14, 9, 5) - 0.5) * 3); for (let y = a; y < b; y++) p.set(x, y, y === a ? 0xc89858 : y === b - 1 ? 0xf8e8b0 : noise(x / 5, y / 2, 8) > 0.7 ? 0xe0bc78 : 0xf0d090); }
    for (let k = 0; k < w * 0.3; k++) { const x = r() * w, y = py1 + 5 + r() * (h - py1 - 4), c: Col = [0xffffff, 0xf87898, 0xf8e060][(r() * 3) | 0]; if (r() > 0.75) { p.set(x, y, c); p.set(x + 1, y, c); p.set(x, y - 1, c); p.set(x + 1, y - 1, 0xffffff); } else { p.set(x, y, 0x489040); p.set(x + 1, y - 1, 0x489040); p.set(x - 1, y - 1, 0x489040); } }
    const team = party.filter((s) => s !== 'regigigas').slice(0, 9), actors: Actor[] = [], from = -34, to = w + 34, n = to - from;
    team.forEach((s, k) => actors.push({ species: s, anim: 'walk', dir: 2, x: from + (k / team.length) * n, y: py1 - 3 - (k % 2) * 4, vx: 13, from, to, shadow: 0.28 }));
    return { still: p, actors, over(g, t) { for (let k = 0; k < 10; k++) { const x = (w * (k / 10) + t * 6 + Math.sin(t + k) * 5) % w, y = gy - 8 + Math.sin(t * 0.9 + k * 1.7) * 12 + k * 3; g.fillStyle = k % 2 ? '#f8a0b8' : '#fff0f4'; g.fillRect(x | 0, y | 0, 2, 1); } } };
  },
  plate: panel,
  smallPlate(p, k, s) { panel(p, 4 + k, s); },
  text: { size: 0.5, main: 0.44, color: ['#ffffff', '#fffce0', '#f8e8c0'], shadow: '@ 0 0 rgba(40,24,48,0.55), 0 @ 0 rgba(40,24,48,0.55), @ @ 0 rgba(40,24,48,0.55)', align: 'left', pad: 11, icon: true, small: '#ffffff' },
  sub: true,
};
/** A round-cornered panel: dark outline, white inner line, two-tone face with a slanted shine. */
function panel(p: Pix, k: number, s: State) {
  const { w, h } = p, [hi, mid, dk] = PANEL[k] ?? [0x90a0c0, 0x687898, 0x404c6c], R = Math.min(6, h >> 1), out: Col = s === 1 ? 0xf8f0a0 : 0x24304c;
  const d = (x: number, y: number) => { const qx = Math.max(R - 0.5 - x, x - (w - R - 0.5), 0), qy = Math.max(R - 0.5 - y, y - (h - R - 0.5), 0), c = Math.hypot(qx, qy); return qx && qy ? R - c : Math.min(x, y, w - 1 - x, h - 1 - y) + 0.6; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = d(x, y); if (e < 0) continue;
    let c = e < 1 ? out : e < 2 ? (s === 1 ? 0xf8a020 : 0xf8f8f8) : y < h * 0.48 ? hi : mid;
    if (e >= 2) { if (x + y * 0.8 > w - 34 && x + y * 0.8 < w - 24 || x + y * 0.8 > w - 20 && x + y * 0.8 < w - 16) c = mixCol(c, 0xffffff, 0.22); if (y > h - 5) c = dk; if (s === 2) c = mixCol(c, 0x000000, 0.18); }
    p.set(x, y, c);
  }
}
