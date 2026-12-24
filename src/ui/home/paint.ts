// Pixel painting for the home screens (owner, 2026-12-24: six real menu pictures). Everything is drawn small, one
// picture pixel at a time with ordered dithering, and shown enlarged, so scenery, Pokémon sprites and buttons all share
// one pixel size, the way real pixel games do. All of it is drawn here; no art is copied from other games.
import { canLetter, letters, lettersWidth } from './letters';

export type Col = number; // 0xRRGGBB

const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const bayer = (x: number, y: number) => B4[(y & 3) * 4 + (x & 3)];
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mixCol = (a: Col, b: Col, t: number): Col => (Math.round(lerp(a >> 16, b >> 16, t)) << 16) | (Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t)) << 8) | Math.round(lerp(a & 255, b & 255, t));
export const css = (c: Col, a = 1) => `rgba(${c >> 16},${(c >> 8) & 255},${c & 255},${a})`;

export function rng(seed: number) { let s = seed | 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (x: number, y: number, s: number) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export function noise(x: number, y: number, s: number) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(hash(i, j, s), hash(i + 1, j, s), a), lerp(hash(i, j + 1, s), hash(i + 1, j + 1, s), a), b); }
export const fbm = (x: number, y: number, s: number, o = 4) => { let v = 0, a = 0.5, n = 0; for (let k = 0; k < o; k++) { v += a * noise(x, y, s + k * 17); n += a; x *= 2; y *= 2; a *= 0.5; } return v / n; };

export class Pix {
  readonly d: Uint8ClampedArray;
  constructor(readonly w: number, readonly h: number) { this.d = new Uint8ClampedArray(w * h * 4); }
  set(x: number, y: number, c: Col, a = 1) {
    x |= 0; y |= 0;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const k = (y * this.w + x) * 4, d = this.d;
    if (a >= 1 || d[k + 3] === 0) { d[k] = c >> 16; d[k + 1] = (c >> 8) & 255; d[k + 2] = c & 255; d[k + 3] = Math.max(d[k + 3], a * 255); return; }
    d[k] = lerp(d[k], c >> 16, a); d[k + 1] = lerp(d[k + 1], (c >> 8) & 255, a); d[k + 2] = lerp(d[k + 2], c & 255, a);
  }
  get(x: number, y: number): Col { const k = ((y | 0) * this.w + (x | 0)) * 4; return (this.d[k] << 16) | (this.d[k + 1] << 8) | this.d[k + 2]; }
  rect(x: number, y: number, w: number, h: number, c: Col, a = 1) { for (let j = y | 0; j < y + h; j++) for (let i = x | 0; i < x + w; i++) this.set(i, j, c, a); }
  each(f: (x: number, y: number, c: Col) => Col | null) { for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) { const c = f(x, y, this.get(x, y)); if (c !== null) this.set(x, y, c); } }
  /** A list of colours from top to bottom, blended with dithering. */
  ramp(y0: number, y1: number, cols: Col[], wobble = 0, seed = 1) {
    for (let y = Math.max(0, y0 | 0); y < Math.min(this.h, y1); y++) for (let x = 0; x < this.w; x++) {
      const t = clamp((y - y0) / (y1 - y0) + (wobble ? (noise(x / 40, y / 9, seed) - 0.5) * wobble : 0)) * (cols.length - 1), i = Math.min(cols.length - 2, Math.floor(t));
      // (flat bands with only a narrow dithered edge: a whole sky of dots is tiring to look at)
      this.set(x, y, t - i > 0.5 + (bayer(x, y) - 0.5) * 0.55 ? cols[i + 1] : cols[i]);
    }
  }
  /** Light round a point: `steps` rings of colour, dithered into each other. */
  glow(cx: number, cy: number, rx: number, ry: number, c: Col, power = 1, steps = 5) {
    for (let y = Math.max(0, (cy - ry) | 0); y < Math.min(this.h, cy + ry); y++) for (let x = Math.max(0, (cx - rx) | 0); x < Math.min(this.w, cx + rx); x++) {
      const q = 1 - Math.hypot((x - cx) / rx, (y - cy) / ry);
      if (q <= 0) continue;
      const a = (Math.floor(q * q * steps + 0.5 + (bayer(x, y) - 0.5) * 0.6) / steps) * power;
      if (a > 0) this.set(x, y, mixCol(this.get(x, y), c, clamp(a)));
    }
  }
  disc(cx: number, cy: number, r: number, c: Col) { for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r) this.set(x, y, c); }
  canvas(): HTMLCanvasElement { const c = document.createElement('canvas'); c.width = this.w; c.height = this.h; c.getContext('2d')!.putImageData(new ImageData(this.d as Uint8ClampedArray<ArrayBuffer>, this.w, this.h), 0, 0); return c; }
}

/** Mountains: a jagged crest with lit and shaded faces, light from the left (-1) or right (1). Fades to `haze` below. */
export function ridge(p: Pix, o: { y: number; amp: number; scale: number; seed: number; cols: [Col, Col, Col]; haze?: Col; to: number; light?: number; sharp?: number }) {
  const L = o.light ?? -1, H = (x: number) => { let v = 0, a = 1, n = 0, f = 1 / o.scale; for (let k = 0; k < 5; k++) { const q = 1 - Math.abs(noise(x * f, 3.7, o.seed + k * 31) * 2 - 1); v += a * (o.sharp ? q ** o.sharp : q); n += a; a *= 0.46; f *= 2.1; } return (v / n) * o.amp; };
  const hs = new Float32Array(p.w + 200); for (let k = 0; k < hs.length; k++) hs[k] = H(k - 100);
  const at = (x: number) => hs[clamp(Math.round(x) + 100, 0, hs.length - 1)];
  for (let x = 0; x < p.w; x++) {
    const top = Math.round(o.y - at(x));
    for (let y = Math.max(0, top); y < Math.min(p.h, o.to); y++) {
      const d = y - top, sx = x + L * d * 0.55 + (noise(x / 5, y / 5, o.seed + 9) - 0.5) * 6, slope = (at(sx + 2) - at(sx - 2)) * -L;
      const v = clamp(0.5 - slope * 0.16 + (noise(x / 3, y / 3, o.seed + 5) - 0.5) * 0.35);
      let c = v > 0.62 + (bayer(x, y) - 0.5) * 0.2 ? o.cols[0] : v > 0.36 + (bayer(x, y) - 0.5) * 0.2 ? o.cols[1] : o.cols[2];
      if (o.haze !== undefined && (y - (o.to - (o.to - o.y + o.amp) * 0.45)) / ((o.to - o.y + o.amp) * 0.45) > 0.3 + bayer(x, y) * 0.5) c = mixCol(c, o.haze, 0.7);
      p.set(x, y, c);
    }
  }
}

/** One puffy shape of overlapping balls, each lit from (lx, ly). cols: light, middle, dark, rim (optional outline). */
export function puff(p: Pix, balls: [number, number, number][], cols: Col[], lx: number, ly: number, o: { flat?: number; leaf?: number; seed?: number; rim?: Col } = {}) {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y, r] of balls) { x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); }
  const inside = (x: number, y: number) => { if (o.flat !== undefined && y > o.flat) return null; let best: [number, number, number] | null = null, bv = 0; for (const b of balls) { const q = 1 - ((x - b[0]) ** 2 + (y - b[1]) ** 2) / (b[2] * b[2]); const j = o.leaf ? (noise(x / 1.7, y / 1.7, (o.seed ?? 1) + 3) - 0.5) * o.leaf : 0; if (q + j > 0 && q + b[1] * 0.004 > bv) { bv = q + b[1] * 0.004; best = b; } } return best; };
  for (let y = Math.floor(y0) - 1; y <= y1 + 1; y++) for (let x = Math.floor(x0) - 1; x <= x1 + 1; x++) {
    const b = inside(x, y);
    if (!b) { if (o.rim !== undefined && (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1))) p.set(x, y, o.rim); continue; }
    const nx = (x - b[0]) / b[2], ny = (y - b[1]) / b[2], v = clamp(0.5 + (nx * lx + ny * ly) * 0.55 + (o.leaf ? (noise(x / 1.6, y / 1.6, o.seed ?? 1) - 0.5) * 0.7 : 0)), t = v * cols.length + (bayer(x, y) - 0.5) * (o.leaf ? 0.4 : 0.7);
    p.set(x, y, cols[cols.length - 1 - clamp(Math.floor(t), 0, cols.length - 1)]);
  }
}
export function cloud(p: Pix, x: number, y: number, w: number, cols: Col[], lx: number, ly: number, seed: number) {
  const r = rng(seed), balls: [number, number, number][] = [], n = Math.max(4, Math.round(w / 6));
  for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, e = Math.sin(t * Math.PI) ** 0.7; balls.push([x + (t - 0.5) * w, y - e * w * 0.1 * r(), (w * (0.07 + 0.11 * r())) * (0.45 + e * 0.75)]); }
  puff(p, balls, cols, lx, ly, { flat: y + 1 });
}
/** A leafy tree; (x, y) is the foot of the trunk. */
export function tree(p: Pix, x: number, y: number, h: number, cols: Col[], bark: Col[], lx: number, seed: number, rim?: Col) {
  const r = rng(seed), tw = Math.max(1, Math.round(h * 0.055));
  for (let j = 0; j < h * 0.55; j++) for (let i = -tw; i <= tw; i++) p.set(x + i, y - j, bark[i * lx > 0 ? 0 : 1]);
  const R = h * 0.2, balls: [number, number, number][] = [[x, y - h * 0.72, R * 1.25]];
  for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2 + r(); balls.push([x + Math.cos(a) * R * 1.05, y - h * 0.66 + Math.sin(a) * R * 0.75, R * (0.62 + r() * 0.3)]); }
  puff(p, balls, cols, lx, -0.75, { leaf: 0.55, seed, rim });
}
/** A conifer; (x, y) is its foot. */
export function pine(p: Pix, x: number, y: number, h: number, cols: Col[], lx: number, seed: number) {
  const w = h * 0.24, tiers = Math.max(3, Math.round(h / 8));
  for (let j = 0; j < h; j++) {
    const t = j / h, f = (t * tiers) % 1, half = Math.max(0, w * (t * 0.8 + 0.05) * (0.62 + f * 0.5) + (hash(j, seed, 5) - 0.5) * 1.4);
    if (t > 0.93) { p.set(x, y - h + j, cols[2]); p.set(x + 1, y - h + j, cols[2]); continue; }
    for (let i = -Math.ceil(half); i <= half; i++) { const v = ((i * lx) / (half + 0.5)) * 0.5 + 0.5 - f * 0.35 + (hash(x + i, y + j, seed) - 0.5) * 0.4; p.set(x + i, y - h + j, v > 0.62 ? cols[0] : v > 0.28 ? cols[1] : cols[2]); }
  }
}
/** Grass from y0 down: broad soft patches, and blades that get longer toward the viewer. */
export function grass(p: Pix, top: (x: number) => number, y1: number, cols: Col[], seed: number, o: { blades?: number; near?: number } = {}) {
  const near = o.near ?? p.h;
  for (let x = 0; x < p.w; x++) { const t0 = Math.round(top(x)); for (let y = Math.max(0, t0); y < y1; y++) { const z = clamp((y - t0) / (near - t0 + 1)), v = fbm(x / (12 + z * 26), y / (2.5 + z * 9), seed, 3) + (bayer(x, y) - 0.5) * 0.12, k = v > 0.6 ? 0 : v > 0.42 ? 1 : 2; p.set(x, y, cols[k]); } }
  const r = rng(seed + 7), n = p.w * (o.blades ?? 1.4);
  for (let k = 0; k < n; k++) { const x = r() * p.w, t0 = top(x | 0), y = t0 + r() * (y1 - t0), z = clamp((y - t0) / (near - t0 + 1)), l = 1 + Math.round(z * 3 * r() + z), c = r() > 0.5 ? cols[0] : cols[3] ?? cols[2]; for (let j = 0; j < l; j++) p.set(x + (j > 1 ? (r() > 0.5 ? 1 : 0) : 0), y - j, c); if (r() > 0.6) p.set(x + 1, y, c); }
}
export function stars(p: Pix, y1: number, n: number, seed: number, cols: Col[]) { const r = rng(seed); for (let k = 0; k < n; k++) { const x = (r() * p.w) | 0, y = (r() ** 1.4 * y1) | 0, c = cols[(r() * cols.length) | 0]; p.set(x, y, c, 0.5 + r() * 0.5); if (r() > 0.94) { p.set(x - 1, y, c, 0.4); p.set(x + 1, y, c, 0.4); p.set(x, y - 1, c, 0.4); p.set(x, y + 1, c, 0.4); } } }

// ---------------------------------------------------------------- the logo

export interface LogoLook { top: Col[]; edge: Col; side: Col; rim: Col; shine?: Col; depth: number }
/** "Pokémon" over a big "FACTIONS": lettering with a lit face, a thick side and an outline, `width` picture pixels wide. */
export async function logo(text: string, width: number, L: LogoLook): Promise<HTMLCanvasElement> {
  const words = text.split(' '), pad = 3, small = words.slice(0, -1).join(' '), big = words[words.length - 1].toUpperCase(), drawn = canLetter(big) && canLetter(small);
  const g = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!, font = (px: number) => `700 ${px}px 'Galmuri9', sans-serif`, wide = (t: string) => { if (drawn) return lettersWidth(t); g.font = font(100); return g.measureText(t).width / 72; };
  // (letters in whole rows, so every stroke is even)
  const bs = Math.floor((width - pad * 2) / wide(big)), ss = small ? Math.round(bs * 0.72) : 0, over = Math.round(bs * 0.16), w = width, h = bs + (small ? ss + over : 0) + pad * 2 + L.depth;
  g.canvas.width = w; g.canvas.height = h; g.fillStyle = '#fff';
  const put = (t: string, y: number, s: number) => { const x = Math.round((w - wide(t) * s) / 2); if (drawn) letters(g, t, x, y, s); else { g.font = font(s / 0.72); g.textBaseline = 'alphabetic'; g.fillText(t, x, y + s); } };
  if (small) put(small, pad, ss);
  put(big, pad + (small ? ss + over : 0), bs);
  const s = g.getImageData(0, 0, w, h).data, on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && s[(y * w + x) * 4 + 3] > 120, p = new Pix(w, h + 3), split = pad + ss + over * 0.6;
  const solid = (x: number, y: number) => { for (let d = 0; d <= L.depth; d++) if (on(x, y - d)) return true; return false; };
  for (let y = 0; y < h + 3; y++) for (let x = 0; x < w; x++) {
    if (on(x, y)) {
      const top = y < split, t = top ? (y - pad) / ss : (y - pad - ss - over) / bs, n = L.top.length;
      let c = L.top[clamp(Math.floor(clamp(t) * n + (bayer(x, y) - 0.5) * 0.5), 0, n - 1)];
      if (!on(x, y - 1) || !on(x - 1, y)) c = L.shine ?? 0xffffff; else if (!on(x, y + 1) || !on(x + 1, y)) c = L.edge;
      p.set(x, y, c);
    } else if (solid(x, y)) p.set(x, y, L.side);
    else { let o = false; for (let j = -1; j <= 1 && !o; j++) for (let i = -1; i <= 1; i++) if (solid(x + i, y + j)) { o = true; break; } if (o) p.set(x, y, L.rim); }
  }
  return p.canvas();
}

// ---------------------------------------------------------------- Pokémon sprites (PMD Collab sheets: 8 rows of directions)

export type Dir = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7; // down, down-right, right, up-right, up, up-left, left, down-left
interface Anim { file: string; fw: number; fh: number; durations: number[] }
export interface Sheet { img: HTMLImageElement; a: Anim; total: number; /** Where the feet are, from the frame's top. */ foot: number; mid: number; tinted: Map<string, HTMLCanvasElement> }
let manifest: Promise<Record<string, { anims: Record<string, Anim> }>> | null = null;
const sheets = new Map<string, Promise<Sheet | null>>();
export function sheet(species: string, anim: string): Promise<Sheet | null> {
  const key = `${species}/${anim}`;
  let q = sheets.get(key);
  if (!q) sheets.set(key, (q = (async () => {
    manifest ??= fetch('sprites/manifest.json').then((r) => r.json());
    const a = (await manifest)[species]?.anims[anim];
    if (!a) return null;
    const img = new Image(); img.src = `sprites/${species}/${a.file}`; await img.decode();
    const g = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!; g.canvas.width = a.fw; g.canvas.height = a.fh; g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, a.fw, a.fh).data; let foot = 0, x0 = a.fw, x1 = 0;
    for (let y = 0; y < a.fh; y++) for (let x = 0; x < a.fw; x++) if (d[(y * a.fw + x) * 4 + 3] > 40) { foot = y + 1; x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
    return { img, a, total: a.durations.reduce((p, c) => p + c, 0), foot, mid: (x0 + x1 + 1) / 2, tinted: new Map() };
  })().catch(() => null)));
  return q;
}
/** One Pokémon standing with its feet at (x, y). tint: colour and strength of the light it stands in. */
export function drawMon(g: CanvasRenderingContext2D, s: Sheet, dir: Dir, x: number, y: number, t: number, o: { tint?: [Col, number]; shadow?: number; still?: boolean } = {}) {
  const { a } = s; let f = 0;
  if (!o.still) { let q = (t * 60) % s.total; while (q >= a.durations[f]) { q -= a.durations[f]; f++; } }
  let from: CanvasImageSource = s.img;
  if (o.tint) {
    const key = `${o.tint[0]}/${o.tint[1]}`; let c = s.tinted.get(key);
    if (!c) { c = document.createElement('canvas'); c.width = s.img.width; c.height = s.img.height; const q = c.getContext('2d')!; q.drawImage(s.img, 0, 0); q.globalCompositeOperation = 'source-atop'; q.fillStyle = css(o.tint[0], o.tint[1]); q.fillRect(0, 0, c.width, c.height); s.tinted.set(key, c); }
    from = c;
  }
  const X = Math.round(x - s.mid), Y = Math.round(y - s.foot), row = Math.min(dir, Math.round(s.img.height / a.fh) - 1);
  if (o.shadow) { g.fillStyle = `rgba(16,20,40,${o.shadow})`; const r = Math.max(5, Math.round(a.fw * 0.27)); for (let j = -2; j <= 2; j++) { const w = Math.round(r * Math.sqrt(1 - (j * j) / 7)); g.fillRect(Math.round(x) - w, Math.round(y) + j - 1, w * 2, 1); } }
  g.drawImage(from, f * a.fw, row * a.fh, a.fw, a.fh, X, Y, a.fw, a.fh);
}
