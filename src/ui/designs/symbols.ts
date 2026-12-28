// The designs' symbols: the game's own pixel drawings at twice the detail (Scale2x rounds the steps instead of just
// doubling them), lit from above and outlined the way each design does it. 24 × 24 art pixels, shown at two screen pixels each.
import { iconArt } from '../icons';

export interface Recipe {
  /** The outline's colour, or null to leave it out (flat designs). */
  line: string | null;
  /** A hard shadow one pixel to the lower right. */
  shadow?: string;
  /** How strongly the top edge is lit and the bottom edge shaded, 0 to 1, and with what colours. */
  hi: [string, number]; lo: [string, number];
  /** One colour for the whole symbol, its darker parts in the second, and white marks on a coloured shape in the third. */
  ink?: [string, string, string];
  /** Only these colours, from dark to light, whatever the drawing had. */
  shades?: string[];
  /** Turns every colour a little towards one (0 to 1), so the symbols belong to the design. */
  tint?: [string, number];
}
const rgb = (h: string) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
const mix = (a: string, b: string, t: number) => { const p = rgb(a), q = rgb(b); return `#${p.map((v, k) => Math.round(v + (q[k] - v) * t).toString(16).padStart(2, '0')).join('')}`; };

function twice(rows: string[]): string[][] {
  const at = (i: number, j: number) => rows[j]?.[i] ?? '.', out: string[][] = Array.from({ length: 24 }, () => []);
  for (let j = 0; j < 12; j++) for (let i = 0; i < 12; i++) {
    const p = at(i, j), a = at(i, j - 1), b = at(i + 1, j), c = at(i - 1, j), d = at(i, j + 1);
    out[j * 2][i * 2] = c === a && c !== d && a !== b ? a : p; out[j * 2][i * 2 + 1] = a === b && a !== c && b !== d ? b : p;
    out[j * 2 + 1][i * 2] = d === c && d !== b && c !== a ? c : p; out[j * 2 + 1][i * 2 + 1] = b === d && b !== a && d !== c ? d : p;
  }
  return out;
}
const DARK = new Set(['r', 'b', 'g', 'y', 'l', 'd', 'N']);
const cache = new Map<string, string>();
export function symbol(name: string, r: Recipe, key: string): string | null {
  const id = `${key}|${name}`, have = cache.get(id);
  if (have) return have;
  const art = iconArt(name);
  if (!art) return null;
  const all = art.rows.join(''), n = (re: RegExp) => (all.match(re) ?? []).length, marks = n(/W/g) < n(/[RrBbLlYyOPNcd]/g);
  const m = twice(art.rows), on = (i: number, j: number) => { const q = m[j]?.[i] ?? '.'; return q !== '.' && q !== 'K'; };
  const c = document.createElement('canvas'); c.width = c.height = 24;
  const g = c.getContext('2d')!;
  for (let j = 0; j < 24; j++) for (let i = 0; i < 24; i++) {
    const q = m[j][i];
    if (q === '.') continue;
    let col: string | null;
    if (q === 'K') col = r.line;
    else {
      col = r.ink ? r.ink[q === 'W' && marks ? 2 : DARK.has(q) ? 1 : 0] : art.pal[q] ?? '#a8a878';
      if (r.tint && !r.ink) col = mix(col, r.tint[0], r.tint[1]);
      if (!on(i, j - 1)) col = mix(col, r.hi[0], r.hi[1]); else if (!on(i, j + 1)) col = mix(col, r.lo[0], r.lo[1]);
    }
    if (col && r.shades && q !== 'K') { const [a, b, d] = rgb(col), l = (a * 0.3 + b * 0.59 + d * 0.11) / 256; col = r.shades[Math.floor(l * r.shades.length)]; }
    if (col) { g.fillStyle = col; g.fillRect(i, j, 1, 1); }
  }
  if (r.shadow) {
    const d = g.getImageData(0, 0, 24, 24).data, full = (i: number, j: number) => i >= 0 && j >= 0 && d[(j * 24 + i) * 4 + 3] > 0;
    g.fillStyle = r.shadow;
    for (let j = 0; j < 24; j++) for (let i = 0; i < 24; i++) if (!full(i, j) && (full(i - 1, j - 1) || full(i - 1, j) || full(i, j - 1))) g.fillRect(i, j, 1, 1);
  }
  const url = c.toDataURL(); cache.set(id, url);
  return url;
}

/** What a command is about, for designs that colour their keys by meaning. */
export function tone(id: string): 'fight' | 'move' | 'team' | 'build' {
  if (/^(attack|skill|mega|towerFire|cast)/.test(id)) return 'fight';
  if (/^(train|evolve|reinforce|release|plate|altar|hero|shard|heal)/.test(id)) return 'team';
  if (/^(move|stop|hold|patrol|rally|back|cancel|return|shelter|rest)/.test(id)) return 'move';
  return 'build';
}
