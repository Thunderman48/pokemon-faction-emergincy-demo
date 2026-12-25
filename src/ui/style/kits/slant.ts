// 3 Slant, after Pokémon Black and White (Nintendo's manual): thin black bars at the top and bottom of the screen, tiles
// with cut corners, plates with pointed ends, a leaning card, and sprites standing free instead of framed portraits.
import { content, corners, F, lean, point, slant, type Kit, type Style } from './kit';
const K = '#181820', T = '#30c0a8', W = '#f4f4f4';
/** Black's HP: a long arrow. */
function hp(k: Kit, x: number, y: number, w: number, part: number) { k.plate(x, y, w, 7, point(4), [K], '#484858'); k.plate(x + 1, y + 1, Math.round((w - 5) * part), 5, point(2), [], (_, j) => (j < 2 ? '#88f088' : '#30b850')); }
export const slantStyle: Style = {
  id: 'slant',
  match(k) {
    const c = content(), { w, h } = k;
    k.rect(0, 0, w, 18, K); k.rect(0, 18, w, 1, T); k.text(c.time, 8, 13, { f: F.silk, c: W }); k.text(c.tier, 46, 13, { f: F.silk, c: T });
    let x = w - 10; for (const r of [...c.res].reverse()) { x -= k.width(r.d, { f: F.silk }); k.text(r.d, x, 13, { f: F.silk, c: T }); x -= k.width(r.n) + 4; k.text(r.n, x, 14, { c: W }); x -= 15; k.pic(`i:${r.ic}`, x, 3); x -= 14; }
    k.rect(0, h - 12, w, 12, K); k.rect(0, h - 13, w, 1, T);
    // squads: pointed plates down the left
    c.squads.forEach((s, i) => { const y = 32 + i * 35; k.plate(-12, y, 136, 30, point(9), ['#0c1428', '#58b0e8', '#0c1428'], (_, j) => (j < 13 ? '#2c5c98' : '#1c4070')); k.mon(s.sp, 18, y + 26); k.text(s.name, 36, y + 13, { c: W, s: '#0c1428' }); hp(k, 36, y + 17, 66, s.hp); k.text(`×${s.n}`, 104, y + 13, { f: F.silk, c: '#a8d8f8' }); });
    // map
    k.plate(6, h - 118, 108, 100, corners({ tl: 12, br: 12, cut: true }), [K, '#a8a8b0', K], K); k.map(10, h - 114, 100, 92, undefined, corners({ tl: 10, br: 10, cut: true }));
    // the one selected: a leaning card over grey graph paper
    const X = 126, Y = h - 92, Q = 246; k.plate(X, Y, Q, 72, lean(26), [K, '#c0c0c8'], (i, j) => (i % 8 === 0 || j % 8 === 0 ? '#707880' : '#808890'));
    k.plate(X + 84, Y + 8, Q - 92, 60, slant(22, true, false), [K], (_, j) => (j % 6 === 5 ? '#e4e4e8' : W)); k.plate(X + 92, Y + 3, 104, 14, lean(5), [], K); k.text(c.name, X + 102, Y + 14, { c: W });
    k.mon('kangaskhan', X + 56, Y + 66, 2, 1); k.text('HP', X + 96, Y + 32, { f: F.silk, c: '#686870' }); hp(k, X + 110, Y + 26, 118, c.hp[0] / c.hp[1]); k.text(`${c.hp[0]} / ${c.hp[1]}`, X + 228, Y + 45, { c: '#282830', a: 'r' });
    c.stats.forEach(([n, v], i) => { k.text(n, X + 112 + i * 42, Y + 60, { f: F.silk, c: '#686870' }); k.text(String(v), X + 132 + i * 42, Y + 61, { c: '#2868d8' }); });
    // commands: cut tiles, picture in a light notch, two by three
    c.cmds.forEach((q, i) => { const x0 = w - 206 + (i % 2) * 102, y0 = h - 104 + Math.floor(i / 2) * 29, hot = i === 0, off = i === 5; k.plate(x0, y0, 98, 26, corners({ tl: 7, br: 7, cut: true }), [K, hot ? '#a8e8f8' : '#d0d0d8', K], hot ? (_, j) => (j < 11 ? '#4890d8' : '#2868b0') : (_, j) => (j < 11 ? '#484858' : '#303040')); k.plate(x0 + 5, y0 + 3, 24, 20, slant(8, false, true), [], off ? '#585868' : '#e8e8f0'); k.pic(`i:${q.ic}`, x0 + 9, y0 + 7, 1, { dim: off ? 0.4 : 1 }); k.text(q.name, x0 + 33, y0 + 17, { c: off ? '#888898' : W }); k.text(q.key, x0 + 90, y0 + 10, { f: F.silk, c: hot ? W : T, a: 'r' }); });
    k.plate(w - 128, h - 138, 122, 28, point(10), [K, '#f8c8c8', K], (_, j) => (j < 12 ? '#e84858' : '#b82840')); k.pic('i:build', w - 114, h - 130); k.text(c.build, w - 94, h - 119, { f: F.bold, c: W, s: '#601020' });
  },
  menu(k) {
    const c = content(), { w, h } = k; k.rect(0, 0, w, h, '#e8e8ec'); for (let y = 0; y < h; y += 8) k.rect(0, y, w, 1, '#dcdce2');
    // one flat ball, half off the screen, and its two lines
    const R = 170, cx = 60, cy = 230; k.rect(0, cy - 3, w, 2, '#e05068'); k.rect(0, cy + 5, w, 2, '#9098a8');
    for (let y = -R; y <= R; y++) { const q = Math.round(Math.sqrt(R * R - y * y)); k.rect(cx - q, cy + y, q * 2, 1, Math.abs(y) < 13 ? K : y < 0 ? '#e05068' : '#a8b0bc'); } for (let y = -44; y <= 44; y++) { const q = Math.round(Math.sqrt(44 * 44 - y * y)), p = Math.abs(y) < 32 ? Math.round(Math.sqrt(32 * 32 - y * y)) : 0; k.rect(cx - q, cy + y, q * 2, 1, K); if (p) k.rect(cx - p, cy + y, p * 2, 1, '#f8f8f8'); }
    k.plate(-10, 26, 300, 34, slant(16, false, true), [], K); k.text(c.title, 20, 50, { f: F.big, c: W }); k.plate(286, 26, 20, 34, lean(16), [], T); k.plate(300, 26, 12, 34, lean(16), [], K);
    let y = 96; c.modes.forEach((m, i) => { const on = i === 0, H = on ? 62 : 34, x = 214 + i * 12; k.plate(x, y, w - x + 14, H, slant(14, true, false), [K, on ? '#68e8e0' : '#686878', K], on ? (_, j) => (j < 26 ? '#5890b8' : '#40749c') : (_, j) => (j < 14 ? '#484858' : '#383846')); k.pic(`m:${m.id}`, x + 24, y + (on ? 13 : 11)); k.text(m.name, x + 46, y + (on ? 24 : 22), { f: F.eleven, c: W }); if (on) k.para(m.help, x + 40, y + 42, w - x - 60, 13, { c: '#d8f0f8' }); y += H + 6; });
    k.rect(0, h - 24, w, 24, K); k.rect(0, h - 25, w, 1, T); k.text(c.settings, w - 130, h - 8, { c: W }); k.text(c.credits, w - 60, h - 8, { c: W });
  },
};
