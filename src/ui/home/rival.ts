// 4. Rival, after Pokémon Black and White: hard black and white split by a slash of colour, two big portraits cutting in
// like the start of a big battle, and flat slanted bars. The portraits are PMD Collab's.
import { bayer, clamp, css, mixCol, Pix, rng, type Col } from './paint';
import { column, type HomeStyle, type Rect, type State } from './style';

const RED: Col = 0xe03048, BLUE: Col = 0x3070e0, INK: Col = 0x14141c, PAPER: Col = 0xf4f4f0;
const LEAN = 0.42; // how far a slash leans: columns for each row
const pics = new Map<string, Promise<HTMLImageElement | null>>();
const portrait = (s: string) => { let q = pics.get(s); if (!q) pics.set(s, (q = (async () => { const i = new Image(); i.src = `sprites/${s}/portrait.png`; try { await i.decode(); return i; } catch { return null; } })())); return q; };

export const rival: HomeStyle = {
  id: 'rival',
  logo: { top: [0xffffff, 0xffffff, 0xe0e4ec, 0xc0c8d8], edge: 0x8890a8, side: RED, rim: 0x101018, shine: 0xffffff, depth: 3 },
  layout({ w, h, px, shape }) {
    const u = (v: number) => Math.ceil(v / px);
    if (shape === 'tall') { const bw = w - 14, bh = u(52), y = h - (bh * 4 + 9 + 30); return { logo: { x: Math.round(w * 0.05), y: Math.round(h * 0.42), w: Math.round(w * 0.9) }, buttons: column(7, y, bw, bh, 3), small: [{ x: 7, y: h - 22, w: 56, h: 17 }, { x: w - 63, y: h - 22, w: 56, h: 17 }], party: { x: 0, y: 0, w: w >> 1, h: Math.round(h * 0.4) } }; }
    const low = shape === 'low', bw = Math.round(low ? 190 : clamp(w * 0.68, 180, 250)), bh = low ? 26 : 19, lw = Math.round(low ? w * 0.44 : clamp(w * 0.6, 160, 200)), y = Math.round(h * (low ? 0.36 : 0.655));
    if (low) return { logo: { x: 14, y: h - 74, w: lw }, buttons: column(w - bw - 12, 22, bw, bh, 5, 32), small: [{ x: w - 122, y: h - 28, w: 54, h: 20 }, { x: w - 64, y: h - 28, w: 54, h: 20 }], party: { x: 0, y: 0, w: Math.round(w * 0.27), h: h - 80 } };
    // the main bar, and three more under it in a row
    const x = Math.round((w - bw) / 2), third = Math.floor((bw - 4) / 3), b: Rect[] = [{ x, y, w: bw, h: 27 }]; for (let k = 0; k < 3; k++) b.push({ x: x - 5 + k * (third + 2), y: y + 31, w: third + 5, h: bh });
    return { logo: { x: Math.round((w - lw) / 2), y: Math.round(h * 0.365), w: lw }, buttons: b, small: [{ x: w - 100, y: h - 18, w: 47, h: 14 }, { x: w - 52, y: h - 18, w: 47, h: 14 }], party: { x: 0, y: 0, w: w >> 1, h: Math.round(h * 0.32) } };
  },
  async scene(f, party) {
    const { w, h, shape } = f, tall = shape === 'tall', low = shape === 'low', p = new Pix(w, h), mid = low ? w * 0.27 : w / 2, at = (y: number) => mid + (h / 2 - y) * LEAN * (tall ? 0.5 : 1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const d = x - at(y), left = d < 0;
      let c: Col = left ? INK : PAPER;
      // halftone dots growing toward the corners, as in print
      const u = (x + y) / 6, v = (x - y) / 6, dot = Math.hypot(u - Math.round(u), v - Math.round(v)), far = clamp(Math.abs(d) / (w * 0.62)), low2 = clamp((y - h * 0.45) / (h * 0.55));
      if (dot < 0.1 + far * 0.24 + low2 * 0.12) c = left ? 0x242430 : 0xe0e0e0;
      if (Math.abs(d) < 5) c = RED; if (d > 6 && d < 8 || d < -6 && d > -8) c = left ? PAPER : INK;
      p.set(x, y, c);
    }
    const cv = p.canvas(), g = cv.getContext('2d')!; g.imageSmoothingEnabled = false;
    // two cut-ins: slanted windows with a face each
    const mine = party.find((s) => s === 'kangaskhan') ?? party[3] ?? 'kangaskhan', foe = mine === 'ursaring' ? 'snorlax' : 'ursaring', S = Math.max(2, Math.floor((tall ? w * 0.95 : low ? 90 : h * 0.6) / 40)), D = 40 * S, top = tall ? Math.round(h * 0.05) : low ? 12 : Math.round(h * 0.055), H = Math.min(D, Math.round(h * (tall ? 0.35 : low ? 0.4 : 0.5)));
    const cut = async (who: string, x: number, col: Col, flip: boolean, W: number) => {
      const i = await portrait(who), lean = (y: number) => Math.round((H / 2 - y) * LEAN * (tall ? 0.5 : 1));
      for (let y = -3; y < H + 3; y++) { const o = x + lean(y); g.fillStyle = css(flip ? INK : PAPER); g.fillRect(o - 3, top + y, W + 6, 1); if (y >= -1 && y <= H) { g.fillStyle = css(col); g.fillRect(o - 1, top + y, W + 2, 1); } }
      if (!i) return;
      const t = document.createElement('canvas'); t.width = D; t.height = D; const q = t.getContext('2d')!; q.imageSmoothingEnabled = false; if (flip) { q.translate(D, 0); q.scale(-1, 1); } q.drawImage(i, 0, 0, D, D);
      const src = q.getImageData(0, 0, D, D).data, off = Math.round((D - W) / 2), y0 = Math.round((D - H) * 0.45);
      for (let y = 0; y < H; y++) { const o = x + lean(y); const sx = off + lean(y), a = Math.max(0, -sx), b = Math.min(W, D - sx); for (const [n, x0, x2] of [[0, 0, a], [D - 1, b, W]]) if (x2 > x0) { const k = ((y0 + y) * D + n) * 4; g.fillStyle = `rgb(${src[k]},${src[k + 1]},${src[k + 2]})`; g.fillRect(o + x0, top + y, x2 - x0, 1); } g.drawImage(t, sx + a, y0 + y, b - a, 1, o + a, top + y, b - a, 1); }
      // a colour wash along the bottom edge
      for (let y = H - 12; y < H; y++) for (let k = 0; k < W; k++) if ((y - H + 12) / 12 > bayer(k, y)) { g.fillStyle = css(col, 0.75); g.fillRect(x + lean(y) + k, top + y, 1, 1); }
    };
    if (low) await cut(mine, Math.round(mid - 92), BLUE, false, 74); else { const W = Math.min(D - 30, Math.round(w * (tall ? 0.4 : 0.36))); await cut(mine, Math.round(mid - W - (tall ? 9 : 14)), BLUE, false, W); await cut(foe, Math.round(mid + (tall ? 9 : 14)), RED, true, W); }
    const r = rng(2), lines = Array.from({ length: 16 }, () => [r(), r(), r()]);
    return { still: cv, actors: [], under(c, t) { for (const [a, b, z] of lines) { const q = (t * (0.25 + b * 0.35) + a) % 1, y = h * (1.1 - q * 1.25), x = at(y) + (z - 0.5) * 8, l = 5 + b * 14; c.fillStyle = z > 0.5 ? 'rgba(255,255,255,0.8)' : 'rgba(255,170,150,0.8)'; for (let k = 0; k < l; k++) c.fillRect(Math.round(x + k * LEAN * (tall ? 0.5 : 1)), Math.round(y - k), 1, 1); } } };
  },
  plate: bar,
  smallPlate: (p, k, s) => bar(p, k + 6, s),
  text: { size: 0.5, main: 0.54, color: ['#f8f8f8', '#ffffff', '#f8d8d8'], shadow: '@ @ 0 #000000', align: 'center', pad: 15, small: '#f8f8f8' },
};
/** A flat bar leaning like the slash, with a coloured foot; red when pointed at. */
function bar(p: Pix, k: number, s: State) {
  const { w, h } = p, small = k > 5;
  for (let y = 0; y < h; y++) { const o = Math.round((h - 1 - y) * LEAN), x1 = w - Math.round((h - 1) * LEAN) + o; for (let x = o; x < x1; x++) {
    const e = Math.min(x - o, x1 - 1 - x, y, h - 1 - y);
    let c: Col = e === 0 ? 0x000000 : e === 1 ? PAPER : s ? (s === 1 ? RED : 0xa81c34) : 0x20202c;
    if (e > 1 && !s && y > h - (small ? 4 : 5)) c = k === 0 ? RED : 0x505468;
    if (e > 1 && s === 1 && x - o < w * 0.5 && (x - o + y) % 9 < 2 && y > h * 0.5) c = mixCol(c, 0xffffff, 0.14);
    p.set(x, y, c);
  } }
}
