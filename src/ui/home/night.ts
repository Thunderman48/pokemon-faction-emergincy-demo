// 2. Night Command, after StarCraft II's menus: a base at night with one strong light, a big metal logo, and dark steel
// buttons with thin bright edges in a column at the left. The buildings are the game's own (Classic art), relit.
import { bayer, clamp, fbm, grass, lerp, mixCol, noise, pine, Pix, ridge, rng, stars, type Col } from './paint';
import { column, type Actor, type HomeStyle, type State } from './style';

/** A building's picture at night: blue and dim, its windows and lamps lit. Returns where the lights are. */
function atNight(src: HTMLCanvasElement, dim: number, moon: number): { c: HTMLCanvasElement; lights: [number, number][] } {
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(src, 0, 0);
  const im = g.getImageData(0, 0, c.width, c.height), d = im.data, lights: [number, number][] = [], W = c.width;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < W; x++) {
    const k = (y * W + x) * 4; if (d[k + 3] < 20) continue;
    const [r, q, b] = [d[k], d[k + 1], d[k + 2]];
    if (r > 215 && q > 175 && b < 175 && r - b > 60) { d[k] = 255; d[k + 1] = Math.min(255, q + 14); d[k + 2] = 130; if (dim < 0.8) lights.push([x, y]); continue; }
    // the moon stands at the right: faces turned to it are lighter
    const m = lerp(dim, dim * 1.45, clamp((x / W - 0.45) * 2) * moon), edge = d[(y * W + Math.min(W - 1, x + 1)) * 4 + 3] < 20 ? 0.5 * moon : 0;
    d[k] = Math.min(255, r * m * 0.66 + edge * 90); d[k + 1] = Math.min(255, q * m * 0.82 + 6 + edge * 120); d[k + 2] = Math.min(255, b * m * 1.12 + 22 + edge * 150);
  }
  g.putImageData(im, 0, 0); return { c, lights };
}

export const night: HomeStyle = {
  id: 'night',
  logo: { top: [0xf0fcff, 0xb8e4fc, 0x78b8f0, 0x4880c8], edge: 0x2850a0, side: 0x182c68, rim: 0x080c20, shine: 0xffffff, depth: 3 },
  layout({ w, h, px, shape }) {
    const u = (v: number) => Math.ceil(v / px);
    if (shape === 'tall') { const bw = Math.min(w - 16, 124), bh = u(52), y = h - (bh * 4 + 9 + 28); return { logo: { x: Math.round(w * 0.05), y: 12, w: Math.round(w * 0.9) }, buttons: column((w - bw) / 2, y, bw, bh, 3), small: [{ x: 6, y: h - 21, w: 56, h: 17 }, { x: w - 62, y: h - 21, w: 56, h: 17 }], party: { x: 0, y: Math.round(h * 0.5), w, h: Math.max(20, y - Math.round(h * 0.5) - 4) } }; }
    const low = shape === 'low', bw = low ? 128 : Math.round(clamp(w * 0.31, 88, 108)), bh = low ? 26 : 19, x = low ? 18 : 13, y = low ? 62 : Math.round(h * 0.41);
    return { logo: { x: x - 2, y: low ? 9 : 13, w: Math.round(low ? w * 0.34 : clamp(w * 0.49, 120, 172)) }, buttons: column(x, y, bw, bh, 4), small: [{ x, y: h - (low ? 0 : 23), w: 0, h: 0 }, { x, y: 0, w: 0, h: 0 }].map((_, k) => (low ? { x: w - 62, y: h - 48 + k * 23, w: 54, h: 20 } : { x: x + k * ((bw >> 1) + 1), y: h - 22, w: (bw >> 1) - 1, h: 14 })), party: { x: x + bw + 10, y: Math.round(h * 0.8), w: w - x - bw - 12 - (low ? 60 : 0), h: Math.round(h * 0.2) } };
  },
  async scene(f, party, art) {
    const { w, h, shape } = f, tall = shape === 'tall', low = shape === 'low', hy = Math.round(h * (tall ? 0.38 : 0.6)), p = new Pix(w, h), mx = Math.round(w * (tall ? 0.72 : 0.83)), my = Math.round(h * (tall ? 0.2 : 0.2)), R = Math.round(h * (tall ? 0.07 : low ? 0.12 : 0.125));
    p.ramp(0, hy + 6, [0x060a20, 0x0a1030, 0x101a44, 0x18285c, 0x203878, 0x2c5090, 0x4070a8], 0.05, 3);
    stars(p, hy - 14, w * 0.42, 9, [0xffffff, 0xa8d0ff, 0x6890d0]);
    // the moon, its light in the haze, and clouds passing in front
    p.glow(mx, my, R * 4.4, R * 3.6, 0x88b8e8, 0.6, 8);
    p.disc(mx, my, R, 0xf0f8ff); for (let y = my - R; y <= my + R; y++) for (let x = mx - R; x <= mx + R; x++) if ((x - mx) ** 2 + (y - my) ** 2 < (R - 0.5) ** 2) { const v = fbm(x / 7, y / 7, 5, 3) + ((x - mx) / R) * -0.14 + (bayer(x, y) - 0.5) * 0.05; if (v > 0.56) p.set(x, y, 0xc0d8f0); if (v > 0.66) p.set(x, y, 0x98b8dc); }
    for (let y = 0; y < hy; y++) for (let x = 0; x < w; x++) { const v = fbm(x / 52, y / 8, 33, 4), near = clamp(1 - Math.hypot(x - mx, (y - my) * 1.3) / (R * 5)); if (v > 0.57 + (bayer(x, y) - 0.5) * 0.04) { const top = fbm(x / 52, (y - 2) / 8, 33, 4) <= 0.57; p.set(x, y, mixCol(p.get(x, y), top ? mixCol(0x4870a8, 0xe0f0ff, near) : 0x1c2c5c, top ? 0.8 : 0.62)); } }
    ridge(p, { y: hy + 1, amp: h * 0.2, scale: w * 0.19, seed: 77, cols: [0x5078a8, 0x2c4880, 0x1c3060], haze: 0x3c6498, to: hy + 8, light: 1, sharp: 1.5 });
    const r = rng(12); for (let x = -3; x < w + 4; x += 2 + r() * 3) pine(p, x, hy + 9 + r() * 3, 8 + r() * 10, [0x24447c, 0x142850, 0x0c1a3c], 1, (x * 5) | 0);
    grass(p, (x) => hy + 6 + fbm(x / 22, 4, 8) * 4, h, [0x24506c, 0x1a3c58, 0x122c48, 0x0e2440], 61, { blades: 2 });
    // the yard: trodden earth leading to the gate
    const cx = Math.round(w * (tall ? 0.5 : low ? 0.6 : 0.7)), cy = Math.round(h * (tall ? 0.57 : low ? 0.93 : 0.92));
    for (let y = hy + 12; y < h; y++) for (let x = 0; x < w; x++) { const d = Math.hypot((x - cx) / (h * 0.62), (y - cy) / (h * 0.17)) + (fbm(x / 9, y / 5, 14, 3) - 0.5) * 0.5; if (d < 0.8) p.set(x, y, noise(x / 3, y / 1.5, 4) > 0.62 ? 0x40506c : 0x344462); else if (d < 0.86) p.set(x, y, 0x1c3450); }
    const g0 = p.canvas(), g = g0.getContext('2d', { willReadFrequently: true })!, lights: [number, number, number][] = [];
    const put = async (key: string, tier: number, x: number, y: number, dim: number, moon = 1) => { const a = await art(key, tier); if (!a) return; const n = atNight(a, dim, moon), X = Math.round(x - a.width / 2), Y = Math.round(y - a.height); g.fillStyle = 'rgba(4,8,24,0.45)'; for (let j = -4; j <= 4; j++) { const e = Math.round(a.width * 0.47 * Math.sqrt(1 - (j * j) / 20)); g.fillRect(x - e, y - a.width * 0.22 + j * 2, e * 2, 2); } g.drawImage(n.c, X, Y); for (const [i, j] of n.lights) lights.push([X + i, Y + j, dim]); };
    // behind, the rest of the base; in front, the keep
    if (!tall) { if (!low) await put('lab', 1, cx - 88, hy + 38, 0.4); await put('storehouse', 1, cx + (low ? 118 : 88), hy + (low ? 42 : 34), 0.4); if (low) await put('lab', 1, cx - 92, hy + 42, 0.4); }
    else { await put('lab', 1, w * 0.14, hy + 38, 0.4); await put('storehouse', 1, w * 0.92, hy + 34, 0.4); }
    await put('command', tall ? 3 : low ? 5 : 5, cx, cy, 0.66);
    if (tall || w > 340 && !low) await put('watchtower', 1, tall ? w * 0.93 : w - 26, tall ? cy + 8 : h * 0.95, 0.6);
    // warm light round every window, and lying on the ground by the gate
    const q = new Pix(w, h); q.d.set(g.getImageData(0, 0, w, h).data);
    const seen: [number, number][] = []; for (const [x, y, dim] of lights) { if (seen.some((s) => Math.hypot(s[0] - x, s[1] - y) < 8)) continue; seen.push([x, y]); q.glow(x, y, dim > 0.5 ? 13 : 8, dim > 0.5 ? 12 : 7, 0xf8b050, 0.34, 4); }
    for (const [x, y] of lights) q.set(x, y, 0xfff0a0);
    q.glow(cx - 26, cy - 26, 60, 20, 0xf8b858, 0.3, 4); q.glow(cx + 40, cy - 20, 44, 16, 0xf8b858, 0.22, 4);
    if (!tall) q.each((x, y, c) => { const v = clamp((w * 0.44 - x) / (w * 0.44)) * 0.75; return v > 0.02 ? mixCol(c, 0x060c20, Math.floor(v * 7 + bayer(x, y)) / 8) : null; });
    q.each((x, y, c) => (y > h - 14 && (y - h + 14) / 14 > bayer(x, y) * 1.4 ? mixCol(c, 0x040818, 0.4) : null));
    const actors: Actor[] = [], team = party.filter((s) => s !== 'regigigas' && s !== 'arceus').slice(0, 8), y0 = tall ? cy + 10 : h - 9, from = tall ? -20 : w * 0.41, to = w + 24, step = (to - from) / team.length;
    team.forEach((s, k) => actors.push({ species: s, anim: 'walk', dir: 2, x: from + k * step, y: y0 + (k % 2) * 5, vx: 9, from, to, tint: [0x102858, 0.5], shadow: 0.5 }));
    const smoke = seen.length;
    return {
      still: q, actors,
      under(c, t) {
        // one window or another flickers; the tower's lamp sweeps
        seen.forEach(([x, y], k) => { if (Math.sin(t * 1.7 + k * 2.1) > 0.93) { c.fillStyle = 'rgba(255,190,90,0.35)'; c.fillRect(x - 2, y - 2, 5, 5); } });
        for (let k = 0; k < 9 && smoke; k++) { const a = (t * 0.22 + k / 9) % 1, x = cx + (tall ? 8 : 12) + a * 26 + Math.sin(a * 9 + k) * 2, y = cy - (tall ? 128 : 150) - a * 24, s = 1 + Math.round(a * 3); if (y > 2) { c.fillStyle = `rgba(150,180,220,${0.35 * (1 - a)})`; c.fillRect(x | 0, y | 0, s, s); } }
        const sh = (t % 11) / 0.7; if (sh < 1) { c.fillStyle = '#e8f8ff'; for (let k = 0; k < 7; k++) c.fillRect((w * 0.42 + sh * 60 - k * 2) | 0, (h * 0.08 + sh * 22 - k * 0.8) | 0, 1, 1); }
      },
    };
  },
  plate: steel,
  smallPlate: (p, k, s) => steel(p, k + 5, s),
  text: { size: 0.44, color: ['#b8dcf8', '#ffffff', '#88b8e0'], shadow: '0 0 8px rgba(80,170,255,0.7), @ @ 0 #081028', align: 'left', pad: 9, icon: true, small: '#a0c4e8' },
};
/** A steel plate with cut corners, a thin bright edge and a light bar at the left. */
function steel(p: Pix, k: number, s: State) {
  const { w, h } = p, cut = h > 16 ? 5 : 3, small = k >= 5, on = s > 0;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && x + (h - 1 - y) >= cut * 0 && w - 1 - x + y >= cut && x + (h - 1 - y) >= cut;
  const edge: Col = s === 1 ? 0x98f0ff : s === 2 ? 0x58b0e0 : small ? 0x3c608c : 0x4c88c0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!inside(x, y)) continue;
    const rim = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1) || !inside(x + 1, y - 1) || !inside(x - 1, y + 1);
    const t = y / h, x1 = x / w;
    let c = mixCol(0x1c3058, 0x0c1834, clamp(t * 1.4 + (bayer(x, y) - 0.5) * 0.12)); if (t < 0.45 && !small) c = mixCol(c, 0x2c4c80, 0.35);
    if (on) c = mixCol(c, 0x2c90d8, clamp(0.75 - x1 * 0.75) * (s === 1 ? 1 : 0.55) + (bayer(x, y) - 0.5) * 0.12);
    p.set(x, y, rim ? edge : c, rim ? 1 : 0.88);
  }
  if (!small) for (let y = 4; y < h - 5; y++) { p.set(3, y, on ? 0xe8ffff : 0x68b8f0); p.set(4, y, on ? 0x98f0ff : 0x3878b8); }
}
