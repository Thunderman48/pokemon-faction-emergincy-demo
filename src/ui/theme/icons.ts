// The symbols of the new interface: pixel art worked out from one set of shapes, shaded the way each style does it.

import { EVO_TYPE, PLATE_TYPE, TYPE } from '../icons';
import type { LookId } from './index';
import { ITEM_SYMBOL, SHAPE, STATUS_SYMBOL, SYMBOL } from './shapes';

/** The shape and colour of an icon name, or null when the old icon should be used (building houses). */
export function symbolOf(id: string): [string, string] | null {
  const at = id.indexOf(':'), base = at < 0 ? id : id.slice(0, at), arg = at < 0 ? '' : id.slice(at + 1);
  if (base === 'fx') { const [s, c] = arg.split('#'); return SYMBOL[s] ? [SYMBOL[s][0], c ? `#${c}` : SYMBOL[s][1]] : null; }
  if (base === 'item') return ITEM_SYMBOL[arg] ?? ['crystal-ball', '#c78be6'];
  if (base === 'st') return STATUS_SYMBOL[arg] ?? null;
  if (base === 'plate' && arg) return ['stone-tablet', TYPE[PLATE_TYPE[arg]] ?? TYPE.normal];
  if (base === 'type') return ['cut-diamond', TYPE[EVO_TYPE[arg]] ?? TYPE.normal];
  if (/^skill[123]$/.test(id)) return SYMBOL.skill;
  return SYMBOL[id] ?? null;
}

const rgb = (h: string) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
const hex = (c: number[]) => `#${c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;
export const mix = (a: string, b: string, t: number) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, k) => v + (q[k] - v) * t)); };

/** How a style draws its symbols: the light, middle and dark tone of each one's colour, and the outline. */
export interface Recipe { hi: [string, number]; lt: [string, number]; dk: [string, number]; dd: [string, number]; line: string; /** One colour for everything. */ mono?: string; /** White symbols on a button in the symbol's own colour. */ tile?: boolean }
export const relief = (line: string): Recipe => ({ hi: ['#fff6dc', 0.6], lt: ['#fff6dc', 0.22], dk: ['#2a1440', 0.38], dd: ['#1c0d30', 0.6], line });
const flat = (line: string): Recipe => ({ hi: ['#ffffff', 0.32], lt: ['#ffffff', 0.12], dk: ['#0a1428', 0.12], dd: ['#0a1428', 0.34], line });
export const RECIPE: Record<LookId, Recipe> = {
  stone: relief('#120b1c'), sea: { ...relief('#05080f'), hi: ['#ffffff', 0.7], dk: ['#102a50', 0.34], dd: ['#0a1c3c', 0.55] }, wood: { ...relief('#43200d'), dk: ['#6b3414', 0.34], dd: ['#43200d', 0.55] },
  gold: { ...relief('#080506'), hi: ['#fff2c0', 0.75], dk: ['#2a1608', 0.5], dd: ['#1a0c06', 0.7], mono: '#d3a650' }, steel: { ...flat('#040606'), mono: '#f5e02a' }, banner: { ...flat('#2b2135'), tile: true }, grid: { ...flat('#04070c'), hi: ['#ffffff', 0.12] }, gen5: flat('#0b0c10'),
};
/** 24 x 24 art pixels: the shape's own pixels, light from the top left, a dark outline. */
export function pixels(shape: string, color: string, r: Recipe) {
  const N = 24, S = 8, big = document.createElement('canvas'); big.width = big.height = N * S;
  const g = big.getContext('2d', { willReadFrequently: true })!; g.translate(S * 1.5, S * 1.5); g.scale((N - 3) * S / 512, (N - 3) * S / 512); g.fill(new Path2D(SHAPE[shape]));
  const a = g.getImageData(0, 0, N * S, N * S).data, on: boolean[] = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let n = 0; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) n += a[((j * S + y) * N * S + i * S + x) * 4 + 3]; on.push(n / (S * S * 255) > 0.42); }
  const at = (i: number, j: number) => i >= 0 && j >= 0 && i < N && j < N && on[j * N + i];
  const c = document.createElement('canvas'); c.width = c.height = N; const h = c.getContext('2d')!;
  const [hi, lt, dk, dd] = [r.hi, r.lt, r.dk, r.dd].map(([to, t]) => mix(color, to, t));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let col = '';
    if (at(i, j)) { const top = !at(i, j - 1), left = !at(i - 1, j), low = !at(i, j + 1), right = !at(i + 1, j); col = (top && !low) ? hi : low && !top ? dd : left && !right ? lt : right && !left ? dk : j < 8 ? lt : j > 15 ? dk : color; }
    else if (at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1)) col = r.line;
    if (col) { h.fillStyle = col; h.fillRect(i, j, 1, 1); }
  }
  return c.toDataURL();
}

const cache = new Map<string, string>();
/** Resources and warnings keep their own colours even in a style of one colour: they are told apart by it. */
const KEEP = new Set(['berry', 'stone', 'mega', 'heal', 'reinforce']);
/** `white`: the white symbol that goes on a coloured button. */
export function themedIcon(id: string, look: LookId, white = false): string | null {
  const key = `${look}|${white}|${id}`, have = cache.get(key);
  if (have) return have;
  const s = symbolOf(id);
  if (!s) return null;
  const r = RECIPE[look], url = pixels(s[0], white ? '#ffffff' : r.mono && !KEEP.has(id) && !id.startsWith('st:') ? r.mono : s[1], r);
  cache.set(key, url);
  return url;
}
