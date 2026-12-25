// 9 PC Box, after the Pokémon storage screens of Emerald and Black/White: a patterned wallpaper with a title sign and arrows, the
// Pokémon simply standing on it in rows, a teal data column, and six-sided slots.
import { content, F, point, round, type Kit, type Shape, type Style } from './kit';
const hex: Shape = (y, h) => { const n = Math.round(h * 0.28), a = Math.max(0, n - y, y - (h - 1 - n)); return [a, a]; };
void point;
/** Wallpaper: two greens and small leaves, never the same as the map behind. */
function paper(k: Kit, x: number, y: number, w: number, h: number) { k.plate(x, y, w, h, round(5), ['#304030', '#f8f8f8', '#a87840', '#684020'], (i, j) => { const a = (i + (Math.floor(j / 14) % 2) * 11) % 22, b = j % 14; if ((a === 4 || a === 8) && b > 3 && b < 7 || a === 6 && b > 2 && b < 9 || (a === 5 || a === 7) && b > 4 && b < 8) return '#80b858'; return '#98d068'; }); }
function sign(k: Kit, x: number, y: number, w: number, t: string) { k.plate(x, y, w, 24, round(4), ['#304030', '#f8f8f8', '#a87840'], '#f8f0d0'); k.text(t, x + w / 2, y + 16, { f: F.eleven, c: '#484038', a: 'c' }); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) k.rect(s < 0 ? x - 16 + i : x + w + 15 - i, y + 12 - i, 1, i * 2 + 1, '#f8f8f8'); }
function slot(k: Kit, x: number, y: number, s: number, on: boolean, off = false) { k.plate(x, y, s, s, hex, ['#204850', on ? '#f8f080' : '#f8f8f8'], off ? '#588888' : on ? '#f87860' : '#c8e8e0'); }
function data(k: Kit, x: number, y: number, w: number, h: number) { k.plate(x, y, w, h, round(4), ['#204850', '#f8f8f8'], (_, j) => (j % 4 < 2 ? '#389898' : '#309090')); }
const T = { f: F.eleven, c: '#fff', s: '#205860' };
function hp(k: Kit, x: number, y: number, w: number, part: number) { k.rect(x, y, w, 4, '#204850'); k.rect(x + 1, y + 1, Math.round((w - 2) * part), 2, part > 0.5 ? '#a0f060' : '#f8d048'); }
export const pcStyle: Style = {
  id: 'pc',
  match(k) {
    const c = content(), { w, h } = k, X = w - 178;
    // everything stands in one column at the right, as in the storage system
    data(k, X, 6, 172, 44); c.res.forEach((r, i) => { const x = X + 8 + i * 56; k.pic(`i:${r.ic}`, x, 13); k.text(r.n, x + 15, 24, T); k.text(r.d, x + 15, 40, { f: F.nine, c: '#c0f898' }); });
    data(k, X, 54, 172, 92); k.plate(X + 8, 62, 50, 50, round(3), ['#204850', '#f8f8f8'], '#a0d8f0'); k.pic('p:kangaskhan', X + 13, 67); k.text(c.name, X + 64, 74, T); k.text(c.kind, X + 64, 88, { f: F.nine, c: '#c0f0e8' }); k.text(`${c.hp[0]}/${c.hp[1]}`, X + 164, 103, { ...T, a: 'r' }); hp(k, X + 64, 107, 100, c.hp[0] / c.hp[1]); c.stats.forEach(([n, v], i) => { k.text(n, X + 10 + i * 54, 136, { f: F.nine, c: '#c0f0e8' }); k.text(String(v), X + 34 + i * 54, 136, T); });
    paper(k, X, 150, 172, 108); sign(k, X + 28, 144, 116, c.modes[2].name); [['eevee', 5, 1], ['munchlax', 4, 0.36], ['kangaskhan', 4, 0.72]].forEach(([s, n, q], i) => { const x = X + 34 + i * 52; k.mon(String(s), x, 226); hp(k, x - 18, 232, 36, +q); k.text(`×${n}`, x, 250, { f: F.nine, c: '#304030', a: 'c' }); });
    c.cmds.forEach((q, i) => { const x = X + 4 + (i % 3) * 57, y = 264 + Math.floor(i / 3) * 44; slot(k, x + 6, y, 42, i === 0, i === 5); k.pic(`i:${q.ic}`, x + 15, y + 9, 2, { dim: i === 5 ? 0.4 : 1 }); });
    k.plate(X, h - 54, 172, 24, round(4), ['#204850', '#f8f8f8'], '#e87858'); k.pic('i:build', X + 54, h - 48); k.text(c.build, X + 72, h - 37, { ...T, s: '#883828' }); k.text(c.time, X + 86, h - 12, { ...T, a: 'c', o: '#204850', s: undefined });
    paper(k, 6, h - 122, 128, 116); k.map(12, h - 116, 116, 104);
  },
  menu(k) {
    const c = content(), { w, h } = k; for (let y = 0; y < h; y++) k.rect(0, y, w, 1, y % 4 < 2 ? '#389898' : '#309090'); data(k, 14, 14, 170, h - 28); k.plate(26, 28, 146, 104, round(3), ['#204850', '#f8f8f8'], '#a0d8f0'); k.pic('p:kangaskhan', 59, 40, 2); k.text(c.name, 99, 156, { ...T, a: 'c' }); k.text(c.modes[0].name, 26, 190, { ...T, c: '#f8f080' }); k.para(c.modes[0].help, 26, 212, 146, 17, T); k.text(c.settings, 26, h - 48, T); k.text(c.credits, 26, h - 28, T);
    paper(k, 200, 40, w - 214, h - 54); sign(k, 270, 24, 236, c.title); c.modes.forEach((m, i) => { const x = 226 + (i % 2) * 172, y = 74 + Math.floor(i / 2) * 104; k.plate(x, y, 154, 90, hex, ['#304030', i ? '#f8f8f8' : '#f8f080', i ? '#f8f8f8' : '#f8f080'], i ? '#f8f0d0' : '#f87860'); k.pic(`m:${m.id}`, x + 59, y + 14, 3); k.text(m.name, x + 77, y + 72, { f: F.eleven, c: i ? '#484038' : '#fff', a: 'c' }); });
    ['eevee', 'munchlax', 'bidoof', 'bunnelby', 'happiny', 'porygon', 'zigzagoon'].forEach((s, i) => { const x = 236 + i * 46; k.mon(s, x, 334); }); ['zigzagoon', 'eevee', 'happiny', 'bidoof', 'munchlax', 'bunnelby', 'porygon'].forEach((s, i) => { if (i < 5) k.mon(s, 236 + i * 46, 378); });
  },
};
