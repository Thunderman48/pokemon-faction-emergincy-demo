// A small pixel toolkit for the UI styles (owner, 2026-12-25: they must differ in shape, not only in colour). A style draws
// a whole screen on a canvas of real pixels: shapes with rings of flat colour round them, bitmap lettering, the game's
// icons and the PMD portraits. Nothing is blurred, faded or rounded smoothly.
import { icon } from '../../icons';
import { pokeName, TEXT } from '../../strings';
import './fonts.css';

export type C = string;
/** How far a shape's left and right edge stand in on row y. */
export type Shape = (y: number, h: number) => [number, number];
const arc = (r: number, k: number) => (k >= r ? 0 : Math.round(r - Math.sqrt(r * r - (r - k - 0.5) ** 2)));
export const box: Shape = () => [0, 0];
export const round = (r: number): Shape => (y, h) => { const a = arc(r, Math.min(y, h - 1 - y)); return [a, a]; };
/** Corners by name: a round or a cut one, each its own size. */
export const corners = (o: { tl?: number; tr?: number; bl?: number; br?: number; cut?: boolean }): Shape => (y, h) => { const f = (t = 0, b = 0) => { const one = (r: number, k: number) => (o.cut ? Math.max(0, r - k) : arc(r, k)); return Math.max(one(t, y), one(b, h - 1 - y)); }; return [f(o.tl, o.bl), f(o.tr, o.br)]; };
/** Leans to the right by `n` from the bottom to the top; `r` false keeps the right side upright. */
export const slant = (n: number, l = true, r = true): Shape => (y, h) => { const a = Math.round(((h - 1 - y) / (h - 1)) * n); return [l ? n - a : 0, r ? a : 0]; };
export const lean = (n: number): Shape => (y, h) => { const a = Math.round((y / (h - 1)) * n); return [n - a, a]; };
/** Points at one or both ends. */
export const point = (n: number, left = false, right = true): Shape => (y, h) => { const a = Math.round((Math.abs(y - (h - 1) / 2) / ((h - 1) / 2)) * n); return [left ? a : 0, right ? a : 0]; };
export const chain = (a: Shape, b: Shape): Shape => (y, h) => { const p = a(y, h), q = b(y, h); return [Math.max(p[0], q[0]), Math.max(p[1], q[1])]; };

export const F = {
  tiny: "8px Galmuri7, Galmuri7", nine: '10px Galmuri9', eleven: '12px Galmuri11', bold: '12px Galmuri11B', big: '15px Galmuri14',
  silk: '8px Silk, Galmuri7', gb: '8px PressStart, Galmuri7', vt: '16px VT, Galmuri9',
};
export interface TextStyle { f?: string; c: C; /** Flat shadow, one pixel down and right (or as given). */ s?: C; sx?: number; sy?: number; /** Outline all round. */ o?: C; /** Whole-number enlargement. */ z?: number; /** Leans like italics. */ it?: boolean; a?: 'l' | 'c' | 'r'; /** Extra pixels between letters. */ gap?: number }

/** Pictures a style needs, loaded before it draws. */
export class Pics {
  private m = new Map<string, HTMLImageElement | HTMLCanvasElement>();
  async load(urls: Record<string, string>) { await Promise.all(Object.entries(urls).map(async ([k, u]) => { if (this.m.has(k)) return; const i = new Image(); i.src = u; try { await i.decode(); this.m.set(k, i); } catch { /* drawn without it */ } })); }
  set(k: string, i: HTMLCanvasElement) { this.m.set(k, i); }
  get(k: string) { return this.m.get(k); }
}
export const pics = new Pics();
let ready: Promise<void> | null = null;
export const FACES = ['kangaskhan', 'eevee', 'munchlax', 'bidoof', 'bunnelby', 'happiny', 'porygon', 'zigzagoon'];
export const kitReady = () => (ready ??= (async () => {
  await Promise.all(Object.values(F).map((f) => document.fonts.load(f, 'Aé가')));
  const u: Record<string, string> = {};
  for (const i of ['berry', 'stone', 'mega', 'attack', 'move', 'stop', 'hold', 'build', 'skill1', 'clock', 'point', 'lock']) u[`i:${i}`] = icon(i);
  for (const [k, i] of [['solo', 'attack'], ['multi', 'point'], ['party', 'fx:star#f8d038'], ['sandbox', 'fx:gearI#a8c8f8']]) u[`m:${k}`] = icon(i);
  for (const s of FACES) { u[`p:${s}`] = `sprites/${s}/portrait.png`; u[`s:${s}`] = `sprites/${s}/Idle-Anim.png`; }
  await pics.load(u);
})());

const FRAME: Record<string, [number, number]> = { kangaskhan: [40, 56], eevee: [24, 32], munchlax: [24, 40], bidoof: [32, 32], bunnelby: [24, 48], happiny: [32, 40], porygon: [32, 40], zigzagoon: [32, 40] };
export class Kit {
  readonly g: CanvasRenderingContext2D;
  constructor(readonly w: number, readonly h: number) { this.g = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!; this.g.canvas.width = w; this.g.canvas.height = h; this.g.imageSmoothingEnabled = false; }
  rect(x: number, y: number, w: number, h: number, c: C) { this.g.fillStyle = c; this.g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  /** A shape: `rings` from the outside in, one pixel each, then the fill (a colour, or one for each pixel). */
  plate(x: number, y: number, w: number, h: number, s: Shape, rings: C[], fill: C | ((i: number, j: number) => C | null) | null) {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    let m = new Uint8Array(w * h); for (let j = 0; j < h; j++) { const [l, r] = s(j, h); for (let i = l; i < w - r; i++) m[j * w + i] = 1; }
    const g = this.g, row = (q: Uint8Array, c: (i: number, j: number) => C | null) => { for (let j = 0; j < h; j++) { let from = -1, col: C | null = null; for (let i = 0; i <= w; i++) { const n = i < w && q[j * w + i] ? c(i, j) : null; if (n !== col) { if (col !== null) { g.fillStyle = col; g.fillRect(x + from, y + j, i - from, 1); } from = i; col = n; } } } };
    for (const c of rings) {
      const n = new Uint8Array(w * h), edge = new Uint8Array(w * h);
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = j * w + i; if (!m[k]) continue; if (i > 0 && j > 0 && i < w - 1 && j < h - 1 && m[k - 1] && m[k + 1] && m[k - w] && m[k + w]) n[k] = 1; else edge[k] = 1; }
      if (c) row(edge, () => c);
      m = n;
    }
    if (fill) row(m, typeof fill === 'string' ? () => fill : fill);
  }
  // ---- lettering: drawn once with the font, then every pixel is either on or off
  private bits(t: string, f: string): { w: number; h: number; on: Uint8Array } {
    if (f === F.vt && /[가-힣]/.test(t)) f = F.nine; // (Korean letters at the size they were drawn for)
    const key = `${f}|${t}`; let q = Kit.cache.get(key); if (q) return q;
    const c = Kit.tc; c.font = f; const w = Math.ceil(c.measureText(t).width) + 2, h = 22; c.canvas.width = w; c.canvas.height = h; c.font = f; c.textBaseline = 'alphabetic'; c.fillStyle = '#fff'; c.fillText(t, 0, 16);
    const d = c.getImageData(0, 0, w, h).data, on = new Uint8Array(w * h); for (let k = 0; k < on.length; k++) on[k] = d[k * 4 + 3] > (f.includes('VT') ? 84 : 110) ? 1 : 0;
    q = { w, h, on }; Kit.cache.set(key, q); return q;
  }
  private static cache = new Map<string, { w: number; h: number; on: Uint8Array }>();
  private static tc = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  width(t: string, o: Partial<TextStyle> = {}) { const b = this.bits(t, o.f ?? F.nine); let r = 0; for (let k = 0; k < b.on.length; k++) if (b.on[k]) r = Math.max(r, (k % b.w) + 1); return (r + (o.gap ?? 0) * (t.length - 1)) * (o.z ?? 1) + (o.o ? 2 : 0); }
  /** Text with its baseline at y. Returns where it ends. */
  text(t: string, x: number, y: number, o: TextStyle): number {
    const z = o.z ?? 1, W = this.width(t, o); x = Math.round(o.a === 'c' ? x - W / 2 : o.a === 'r' ? x - W : x) + (o.o ? 1 : 0); y = Math.round(y);
    if (o.gap) { let q = x; for (const c of t) { this.text(c, q, y, { ...o, gap: 0, a: 'l' }); q += (c === ' ' ? 4 * z : this.width(c, { ...o, gap: 0 })) + o.gap * z + 1; } return q; }
    const b = this.bits(t, o.f ?? F.nine), g = this.g, put = (dx: number, dy: number, c: C) => { g.fillStyle = c; for (let j = 0; j < b.h; j++) for (let i = 0; i < b.w; i++) if (b.on[j * b.w + i]) { let n = 1; while (i + n < b.w && b.on[j * b.w + i + n]) n++; g.fillRect(x + dx + i * z + (o.it ? Math.floor(((16 - j) * z) / 3) : 0), y + dy + (j - 16) * z, n * z, z); i += n; } };
    if (o.s) put(o.sx ?? 1, o.sy ?? 1, o.s);
    if (o.o) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) put(dx, dy, o.o);
    put(0, 0, o.c);
    return x + W;
  }
  /** Words broken over lines. */
  para(t: string, x: number, y: number, w: number, lh: number, o: TextStyle) { const ws = t.split(' '); let l = ''; for (const q of ws) { const n = l ? `${l} ${q}` : q; if (this.width(n, o) > w && l) { this.text(l, x, y, o); y += lh; l = q; } else l = n; } this.text(l, x, y, o); return y; }
  /** A picture, whole-number enlarged; `map` recolours every pixel by its brightness (0 dark … 1 light; '' leaves it out). */
  pic(id: string, x: number, y: number, z = 1, o: { map?: C[]; shape?: Shape; flip?: boolean; src?: [number, number, number, number]; dim?: number } = {}) {
    const i = pics.get(id); if (!i) return; const [sx, sy, sw, sh] = o.src ?? [0, 0, i.width, i.height], t = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!; t.canvas.width = sw; t.canvas.height = sh; if (o.flip) { t.translate(sw, 0); t.scale(-1, 1); } t.drawImage(i, sx, sy, sw, sh, 0, 0, sw, sh);
    if (o.map || o.shape) { const d = t.getImageData(0, 0, sw, sh), p = d.data, cols = o.map?.map((c) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16))); for (let j = 0; j < sh; j++) { const [l, r] = o.shape ? o.shape(j, sh) : [0, 0]; for (let q = 0; q < sw; q++) { const k = (j * sw + q) * 4; if (q < l || q >= sw - r) { p[k + 3] = 0; continue; } if (cols && p[k + 3]) { const v = (p[k] * 0.3 + p[k + 1] * 0.59 + p[k + 2] * 0.11) / 256, c = cols[Math.min(cols.length - 1, Math.floor(v * cols.length))]; if (Number.isNaN(c[0])) { p[k + 3] = 0; continue; } p[k] = c[0]; p[k + 1] = c[1]; p[k + 2] = c[2]; } } } t.putImageData(d, 0, 0); }
    this.g.globalAlpha = o.dim ?? 1; this.g.drawImage(t.canvas, 0, 0, sw, sh, Math.round(x), Math.round(y), sw * z, sh * z); this.g.globalAlpha = 1;
  }
  /** The minimap, squeezed into a size with whole pixels. */
  map(x: number, y: number, w: number, h: number, map?: C[], shape?: Shape) { const i = pics.get('map'); if (!i) { this.plate(x, y, w, h, shape ?? box, [], map ? map[1] : '#4c9468'); return; } const id = `map${w}x${h}`; if (!pics.get(id)) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; g.imageSmoothingEnabled = false; g.drawImage(i, 0, 0, w, h); pics.set(id, c); } this.pic(id, x, y, 1, { map, shape }); }
  /** A Pokémon standing, feet at (x, y): the first frame of its PMD sprite, facing down (row 0) or another way. */
  mon(sp: string, x: number, y: number, z = 1, row = 0, map?: C[], dim?: number) { const [w, h] = FRAME[sp] ?? [32, 32]; this.pic(`s:${sp}`, x - (w * z) / 2, y - (h - 5) * z, z, { src: [0, row * h, w, h], map, dim }); }
  dots(x: number, y: number, w: number, h: number, step: number, c: C) { for (let j = 0; j < h; j += step) for (let i = (j / step) % 2 ? step / 2 : 0; i < w; i += step) this.rect(x + i, y + j, 1, 1, c); }
}
export interface Style { id: string; match(k: Kit): void; menu(k: Kit): void }

export interface Content { res: { ic: string; n: string; d: string }[]; time: string; tier: string; name: string; kind: string; hp: [number, number]; stats: [string, number][]; cmds: { key: string; ic: string; name: string }[]; squads: { sp: string; name: string; hp: number; n: number }[]; modes: { id: string; name: string; help: string }[]; build: string; title: string; settings: string; credits: string; text: string }
/** The same facts for every style; how they are laid out is each style's own. */
export const content = (): Content => { const S = TEXT.g.styles, H = TEXT.g.home; return {
  res: [{ ic: 'berry', n: '245', d: '+120' }, { ic: 'stone', n: '180', d: '+90' }, { ic: 'mega', n: '12', d: '+4' }], time: '03:17', tier: TEXT.tierBadge(2), name: pokeName('kangaskhan'), kind: S.kind, hp: [620, 860], stats: [[S.atk, 36], [S.def, 44], [S.spd, 31]],
  cmds: ([['Q', 'attack', 0], ['W', 'move', 1], ['E', 'stop', 2], ['A', 'hold', 3], ['S', 'build', 4], ['D', 'skill1', 5]] as const).map(([key, ic, k]) => ({ key, ic, name: S.cmds[k] })),
  squads: [{ sp: 'eevee', name: pokeName('eevee'), hp: 1, n: 5 }, { sp: 'munchlax', name: pokeName('munchlax'), hp: 0.36, n: 4 }], modes: (['solo', 'multi', 'party', 'sandbox'] as const).map((id) => ({ id, name: H.nav[id], help: H.help[id] })), build: TEXT.g.build.button, title: TEXT.gameName, settings: H.settings, credits: H.credits, text: S.text }; };
