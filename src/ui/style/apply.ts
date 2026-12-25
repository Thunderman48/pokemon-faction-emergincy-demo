// Puts a window design in a colour set on an element: tiles as stretched borders, colours as CSS variables.
import { DESIGNS, tile, type Corners, type Design } from './frames';
import { palette, pressed, type Palette } from './palettes';

const cache = new Map<string, string>();
/** A tile as a picture, `z` screen pixels for each of its own (drawn large, so nothing blurs it). */
function paint(c: Corners, p: Partial<Record<string, string>>, z: number, solid = 1): string {
  const key = JSON.stringify([c, p, z, solid]); let u = cache.get(key);
  if (!u) {
    const rows = tile(c), g = document.createElement('canvas').getContext('2d')!;
    g.canvas.width = g.canvas.height = rows.length * z;
    rows.forEach((r, y) => [...r].forEach((q, x) => { if (q === '.') return; g.globalAlpha = q === 'b' || q === 'd' ? solid : 1; g.fillStyle = p[q]!; g.fillRect(x * z, y * z, z, z); }));
    cache.set(key, (u = g.canvas.toDataURL()));
  }
  return u;
}

export const PX = 2; // screen pixels for one pixel of the UI
export function dress(e: HTMLElement, id: string, set: string, font = "'Galmuri9'") {
  const D = DESIGNS.find((d) => d.id === id) ?? DESIGNS[0], p = palette(set), z = PX * Math.max(1, Math.ceil(devicePixelRatio || 1)), put = (k: string, v: string) => e.style.setProperty(k, v);
  const border = (name: string, c: Corners, col: Partial<Record<string, string>>, solid = 1) => put(name, `url(${paint(c, col, z, solid)}) ${c.tl.length * z} fill / ${c.tl.length * PX}px stretch`);
  const slot = plateColours(D, p);
  border('--win', D.win, { ...p }, D.solid);
  border('--btn', D.btn, slot);
  border('--btn-hot', D.btn, { ...slot, b: p.a, d: p.a, f: p.h, h: p.h, s: p.s, i: p.a, o: D.chosen === 'edge' ? p.h : p.o });
  border('--btn-down', D.btn, { ...slot, b: pressed(p), d: p.o, i: p.o, f: p.a, h: p.a, s: p.a });
  border('--btn-off', D.btn, { ...slot, b: p.b, d: p.b, f: p.d, h: p.d, s: p.d, i: p.b });
  border('--edge', { tl: ['ff', 'fb'] }, { f: p.h, b: p.a });
  for (const [k, v] of Object.entries({ o: p.o, f: p.f, h: p.h, s: p.s, b: p.b, d: p.d, t: p.t, ts: p.ts, m: p.m, a: p.a, at: p.at, c: p.c, ct: p.ct })) put(`--u-${k}`, v);
  // (under the tile's joins, which can show as hairlines on screens scaled by 125 or 150 %)
  const under = (k: string, c: string, on = true) => put(k, on ? `linear-gradient(${c}, ${c})` : 'none');
  under('--under', p.b, !D.solid); under('--under-btn', slot.b!); under('--under-hot', p.a); under('--under-down', pressed(p)); under('--under-off', p.b);
  put('--u-font', font); put('--px', `${PX}px`);
  e.dataset.design = D.id; e.dataset.title = D.title; e.dataset.row = D.row; e.dataset.chosen = D.chosen;
}
/** Buttons and slots stand on the window, so they take the body's second tone. */
const plateColours = (D: Design, p: Palette): Partial<Record<string, string>> => ({ ...p, b: p.d, d: p.o, ...(D.id === 'bars' ? { b: p.b } : {}) });
