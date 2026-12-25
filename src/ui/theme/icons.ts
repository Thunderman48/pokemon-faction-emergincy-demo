// The symbols of the new interface, from one set of shapes: lit and outlined (strategy), flat (modern), or as shaded pixel
// art worked out from the same shapes (shaded).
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

function vector(shape: string, inner: string, stroke: string) {
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-16 -16 544 544">${inner}<path d="${SHAPE[shape]}" ${stroke}/></svg>`)}`;
}
/** 24 x 24 art pixels: the shape's own pixels, light from the top left, a dark outline. */
function pixels(shape: string, color: string) {
  const N = 24, S = 8, big = document.createElement('canvas'); big.width = big.height = N * S;
  const g = big.getContext('2d', { willReadFrequently: true })!; g.translate(S * 1.5, S * 1.5); g.scale((N - 3) * S / 512, (N - 3) * S / 512); g.fill(new Path2D(SHAPE[shape]));
  const a = g.getImageData(0, 0, N * S, N * S).data, on: boolean[] = [];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let n = 0; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) n += a[((j * S + y) * N * S + i * S + x) * 4 + 3]; on.push(n / (S * S * 255) > 0.42); }
  const at = (i: number, j: number) => i >= 0 && j >= 0 && i < N && j < N && on[j * N + i];
  const c = document.createElement('canvas'); c.width = c.height = N; const h = c.getContext('2d')!;
  const hi = mix(color, '#fff6dc', 0.6), lt = mix(color, '#fff6dc', 0.22), dk = mix(color, '#2a1440', 0.38), dd = mix(color, '#1c0d30', 0.6);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let col = '';
    if (at(i, j)) { const top = !at(i, j - 1), left = !at(i - 1, j), low = !at(i, j + 1), right = !at(i + 1, j); col = (top && !low) ? hi : low && !top ? dd : left && !right ? lt : right && !left ? dk : j < 8 ? lt : j > 15 ? dk : color; }
    else if (at(i - 1, j) || at(i + 1, j) || at(i, j - 1) || at(i, j + 1)) col = '#120b1c';
    if (col) { h.fillStyle = col; h.fillRect(i, j, 1, 1); }
  }
  return c.toDataURL();
}

const cache = new Map<string, string>();
/** `white`: the plain white symbol that goes on a coloured button (modern). */
export function themedIcon(id: string, look: LookId, white = false): string | null {
  const key = `${look}|${white}|${id}`, have = cache.get(key);
  if (have) return have;
  const s = symbolOf(id);
  if (!s) return null;
  const [shape, color] = s;
  const url = look === 'shaded' ? pixels(shape, color)
    : look === 'modern' ? vector(shape, '', `fill="${white ? '#fff' : mix(color, '#ffffff', 0.12)}"`)
    : vector(shape, `<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(color, '#ffffff', 0.45)}"/><stop offset=".5" stop-color="${color}"/><stop offset="1" stop-color="${mix(color, '#0b1118', 0.4)}"/></linearGradient></defs>`, 'fill="url(#a)" stroke="#0b1118" stroke-width="26" stroke-linejoin="round" paint-order="stroke"');
  cache.set(key, url);
  return url;
}
