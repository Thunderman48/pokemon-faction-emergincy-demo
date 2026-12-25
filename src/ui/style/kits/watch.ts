// 7 Pokétch, after Diamond's wrist computer (Nintendo's manual): a black bezel in a blue case, a green display that knows only
// four greens, figures made of bars, one red push button, and the chosen thing shown by turning dark and light round.
import { box, content, corners, F, round, type Kit, type Style } from './kit';
const A = ['#385028', '#507848', '#70a068', '#90c878'], [D, , M, L] = A, X = '#1c1c24';
const SEG: Record<string, number> = { 0: 119, 1: 36, 2: 93, 3: 109, 4: 46, 5: 107, 6: 123, 7: 37, 8: 127, 9: 111 };
/** A figure of bars, t thick. */
function digit(k: Kit, n: string, x: number, y: number, w: number, h: number, t: number, c = D) { if (n === ':') { k.rect(x + 1, y + h * 0.28, t, t, c); k.rect(x + 1, y + h * 0.66, t, t, c); return t + 3; } const s = SEG[n] ?? 0, m = (h - t) / 2, b: [number, number, number, number][] = [[t / 2, 0, w - t, t], [0, t / 2, t, m], [w - t, t / 2, t, m], [t / 2, m, w - t, t], [0, m + t / 2, t, m], [w - t, m + t / 2, t, m], [t / 2, h - t, w - t, t]]; b.forEach(([i, j, p, q], z) => { if (s & (1 << z)) k.rect(x + i, y + j, p, q, c); }); return w + 3; }
function number(k: Kit, t: string, x: number, y: number, w: number, h: number, th: number, c = D) { for (const q of t) x += digit(k, q, x, y, w, h, th, c); return x; }
function lcd(k: Kit, x: number, y: number, w: number, h: number) { k.plate(x, y, w, h, round(9), ['#08080c', '#484858', X, X, X], X); k.plate(x + 8, y + 8, w - 16, h - 16, round(3), ['#08080c'], L); }
function body(k: Kit, x: number, y: number, w: number, h: number) { k.plate(x, y, w, h, round(14), ['#101838', '#78a0f0'], (_, j) => (j < h - 10 ? '#3860c0' : '#28489c')); }
function push(k: Kit, x: number, y: number, h: number) { k.plate(x, y, 18, h, round(8), ['#401018', '#f89088'], '#e03838'); }
const T = { f: F.nine, c: D };
export const watchStyle: Style = {
  id: 'watch',
  match(k) {
    const c = content(), { w, h } = k, y0 = h - 126; k.rect(0, y0 + 26, w, 74, '#28489c'); k.rect(0, y0 + 26, w, 2, '#78a0f0'); k.rect(0, y0 + 98, w, 2, '#101838'); for (let i = 6; i < w; i += 14) k.rect(i, y0 + 58, 6, 10, '#101838');
    // three watches on one strap: map, squad, orders
    body(k, 6, y0, 150, 122); lcd(k, 12, y0 + 6, 120, 110); k.map(21, y0 + 15, 102, 92, A); push(k, 135, y0 + 40, 40);
    body(k, 162, y0 + 8, 214, 114); lcd(k, 168, y0 + 14, 202, 102); k.pic('p:kangaskhan', 180, y0 + 26, 1, { map: A }); k.text(c.name, 226, y0 + 35, T); number(k, String(c.hp[0]), 226, y0 + 40, 13, 24, 3); k.text(`/${c.hp[1]}`, 278, y0 + 63, T); for (let i = 0; i < 12; i++) k.rect(312 + (i % 6) * 8, y0 + 42 + Math.floor(i / 6) * 11, 6, 9, i / 12 < c.hp[0] / c.hp[1] ? D : M);
    k.rect(180, y0 + 72, 178, 1, D); c.squads.forEach((s, i) => { const x = 182 + i * 90; k.mon(s.sp, x + 12, y0 + 104, 1, 0, A); for (let q = 0; q < 6; q++) k.rect(x + 30 + q * 8, y0 + 80, 6, 7, q / 6 < s.hp ? D : M); k.text(`×${s.n}`, x + 30, y0 + 100, T); });
    body(k, 382, y0, w - 388, 122); lcd(k, 388, y0 + 6, 172, 110); push(k, w - 24, y0 + 40, 40); c.cmds.forEach((q, i) => { const x = 399 + (i % 3) * 51, y = y0 + 17 + Math.floor(i / 3) * 32, on = i === 0; k.plate(x, y, 48, 29, box, [D], on ? D : L); k.pic(`i:${q.ic}`, x + 12, y + 3, 2, { map: i === 5 ? [M, M, L] : on ? [A[1], M, L, L] : [D, A[1], M] }); }); k.plate(399, y0 + 83, 150, 22, round(3), [], D); k.pic('i:build', 440, y0 + 88, 1, { map: [M, L, L] }); k.text(c.build, 458, y0 + 98, { ...T, c: L });
    // the time and the stores, as the watch would show them
    body(k, w / 2 - 170, -14, 340, 52); lcd(k, w / 2 - 164, -10, 328, 42); number(k, c.time, w / 2 - 152, 3, 9, 17, 2); c.res.forEach((r, i) => { const x = w / 2 - 72 + i * 78; k.pic(`i:${r.ic}`, x, 5, 1, { map: [D, A[1], M] }); number(k, r.n, x + 16, 4, 8, 15, 2); });
  },
  menu(k) {
    const c = content(), { w, h } = k; k.rect(0, 0, w, h, '#d8dce8'); k.rect(170, 0, 250, h, '#3860c0'); k.rect(170, 0, 3, h, '#78a0f0'); k.rect(417, 0, 3, h, '#101838'); for (let y = 8; y < h; y += 16) k.rect(288, y, 14, 8, '#101838'); body(k, 60, 26, w - 120, h - 52); lcd(k, 76, 40, 404, h - 80); push(k, w - 98, 90, 90); push(k, w - 98, 230, 90);
    k.rect(90, 112, 376, 2, D); number(k, c.time, 100, 62, 22, 40, 5); k.text(c.title, 456, 78, { f: F.eleven, c: D, a: 'r' }); k.text(c.tier, 456, 98, { f: F.eleven, c: D, a: 'r' }); c.modes.forEach((m, i) => { const x = 98 + (i % 2) * 184, y = 124 + Math.floor(i / 2) * 84, on = !i; k.plate(x, y, 178, 78, corners({ tl: 4, tr: 4, bl: 4, br: 4 }), [D, D], on ? D : L); k.pic(`m:${m.id}`, x + 72, y + 8, 3, { map: on ? [A[1], M, L, L] : [D, A[1], M] }); k.text(m.name, x + 89, y + 66, { f: F.eleven, c: on ? L : D, a: 'c' }); });
    ['kangaskhan', 'eevee', 'munchlax', 'bidoof'].forEach((s, i) => k.mon(s, 120 + i * 40, 352, 1, 0, A)); k.text(c.settings, 456, 324, { ...T, a: 'r' }); k.text(c.credits, 456, 344, { ...T, a: 'r' });
  },
};
