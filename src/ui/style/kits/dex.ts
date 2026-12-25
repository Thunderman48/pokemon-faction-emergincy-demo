// 6 Pokédex, after the device itself and Emerald's Pokédex screens (pret/pokeemerald): a red case with a hinge, lamps,
// a screen with a cut corner, green striped display, and orange keys with words on them.
import { box, content, corners, F, round, type Kit, type Style } from './kit';
const K = '#301018', R1 = '#e84840', R2 = '#c02830', R3 = '#881c28';
function lamp(k: Kit, x: number, y: number, r: number, c: string, hi: string) { const d = r * 2; if (r > 6) { k.plate(x - r - 3, y - r - 3, d + 6, d + 6, round(r + 3), [K], '#f4f4f4'); } k.plate(x - r, y - r, d, d, round(r), [K], c); const q = Math.max(2, Math.round(r / 2)); k.plate(x - r + 2, y - r + 2, q, q, r > 6 ? round(2) : box, [], hi); }
function screen(k: Kit, x: number, y: number, w: number, h: number) { k.plate(x, y, w, h, corners({ bl: 14, cut: true }), [K, '#ffffff'], '#d0d4d8'); k.plate(x + 8, y + 9, w - 16, h - 24, box, [K], '#204028'); k.rect(x + w / 2 - 8, y + 4, 3, 3, R2); k.rect(x + w / 2 + 4, y + 4, 3, 3, R2); lamp(k, x + 20, y + h - 8, 3, R1, '#ffb0a0'); for (let i = 0; i < 4; i++) k.rect(x + w - 26, y + h - 12 + i * 2, 16, 1, '#606870'); }
const lcd = (_: number, j: number) => (j % 4 < 2 ? '#30a048' : '#289040');
function key(k: Kit, x: number, y: number, w: number, h: number, on: boolean, off = false) { k.plate(x, y + 2, w, h, round(8), [], K); k.plate(x, y, w, h, round(8), [K], (_, j) => (off ? '#706068' : on ? (j < h * 0.45 ? '#c8f050' : '#98d020') : j < h * 0.45 ? '#ffc040' : '#f89818')); }
export const dexStyle: Style = {
  id: 'dex',
  match(k) {
    const c = content(), { w, h } = k, y0 = h - 136, hinge = 196;
    // a strip of the same case at the top, with three little displays
    k.plate(w / 2 - 132, -8, 264, 34, corners({ bl: 10, br: 10 }), [K, R3], R2); c.res.forEach((r, i) => { const x = w / 2 - 122 + i * 82; k.plate(x, 3, 78, 17, round(3), [K], lcd); k.pic(`i:${r.ic}`, x + 3, 5); k.text(r.n, x + 18, 15, { c: '#fff', s: '#104020' }); k.text(r.d, x + 74, 15, { f: F.silk, c: '#d0f890', a: 'r' }); });
    // the case, lying open: cover, hinge, body
    k.plate(4, y0, hinge, 150, corners({ tl: 12, tr: 6 }), [K, '#ff9080'], (_, j) => (j < 118 ? R1 : R2)); k.plate(hinge + 18, y0 + 8, w - hinge - 22, 150, corners({ tr: 12, tl: 6 }), [K, '#ff9080'], (_, j) => (j < 110 ? R1 : R2));
    for (let i = 0; i < 4; i++) k.plate(hinge + 2, y0 + 6 + i * 34, 18, 32, round(2), [K], (q) => (q < 5 ? '#ff9080' : q < 11 ? R2 : R3));
    lamp(k, 26, y0 + 24, 11, '#38a8e8', '#e0f8ff'); lamp(k, 20, y0 + 52, 4, '#e83030', '#ffb0a0'); lamp(k, 20, y0 + 66, 4, '#f8d030', '#fff8c0'); lamp(k, 20, y0 + 80, 4, '#40c050', '#c0ffc0'); k.text(c.time, 8, y0 + 106, { f: F.silk, c: '#ffd8d0' });
    screen(k, 48, y0 + 8, 144, 122); k.map(57, y0 + 18, 126, 96);
    // display: who is selected, and the squads
    const X = hinge + 28; k.plate(X, y0 + 18, 196, 112, round(4), [K, '#f4f4f4', K], lcd); k.plate(X + 3, y0 + 21, 190, 15, box, [], '#f4f4f4'); k.text(c.name, X + 8, y0 + 33, { f: F.bold, c: K, gap: 1 }); k.text(c.kind, X + 188, y0 + 32, { f: F.silk, c: '#807078', a: 'r' });
    k.plate(X + 8, y0 + 39, 46, 46, round(3), [K, '#fff'], null); k.pic('p:kangaskhan', X + 11, y0 + 42, 1); k.text('HP', X + 60, y0 + 50, { f: F.silk, c: '#d0f890' }); k.text(`${c.hp[0]}/${c.hp[1]}`, X + 188, y0 + 51, { c: '#fff', s: '#104020', a: 'r' });
    // HP in blocks, like the display's own
    for (let i = 0; i < 16; i++) k.rect(X + 60 + i * 8, y0 + 55, 7, 7, i / 16 < c.hp[0] / c.hp[1] ? '#e8ff70' : '#186030'); c.stats.forEach(([n, v], i) => { k.text(n, X + 60 + i * 44, y0 + 74, { f: F.silk, c: '#d0f890' }); k.text(String(v), X + 60 + i * 44, y0 + 84, { c: '#fff', s: '#104020' }); });
    k.rect(X + 3, y0 + 89, 190, 1, '#d0f890'); c.squads.forEach((s, i) => { const x = X + 8 + i * 94; k.pic(`p:${s.sp}`, x, y0 + 93, 1, { src: [4, 2, 32, 32] }); k.text(s.name, x + 36, y0 + 104, { c: '#fff', s: '#104020' }); for (let q = 0; q < 8; q++) k.rect(x + 36 + q * 6, y0 + 110, 5, 5, q / 8 < s.hp ? '#e8ff70' : '#186030'); k.text(`×${s.n}`, x + 36, y0 + 124, { f: F.silk, c: '#d0f890' }); });
    // keys with words
    c.cmds.forEach((q, i) => { const x = w - 160 + (i % 2) * 77, y = y0 + 20 + Math.floor(i / 2) * 27; key(k, x, y, 73, 22, i === 0, i === 5); k.pic(`i:${q.ic}`, x + 5, y + 4, 1, { dim: i === 5 ? 0.5 : 1 }); k.text(q.name, x + 21, y + 15, { c: '#fff', o: i === 5 ? '#483840' : i === 0 ? '#386010' : '#a03010' }); });
    k.plate(w - 160, y0 + 104, 150, 28, round(13), [], K); k.plate(w - 160, y0 + 101, 150, 28, round(13), [K], (_, j) => (j < 12 ? '#58b8f0' : '#2880c8')); k.pic('i:build', w - 122, y0 + 109); k.text(c.build, w - 104, y0 + 120, { f: F.bold, c: '#fff', o: '#104070' });
  },
  menu(k) {
    const c = content(), { w, h } = k; k.rect(0, 0, w, h, '#282c40'); for (let x = 0; x < w; x += 16) k.rect(x, 0, 1, h, '#343a54'); for (let y = 0; y < h; y += 16) k.rect(0, y, w, 1, '#343a54');
    const y0 = 24, H = h - 48; k.plate(30, y0, 252, H, corners({ tl: 18, bl: 18, tr: 4, br: 4 }), [K, '#ff9080', R1], R1); k.plate(300, y0, 260, H, corners({ tr: 18, br: 18, tl: 4, bl: 4 }), [K, '#ff9080', R1], R1); for (let i = 0; i < 6; i++) k.plate(280, y0 + 10 + i * ((H - 20) / 6), 22, (H - 20) / 6 - 3, round(2), [K], (q) => (q < 6 ? '#ff9080' : q < 13 ? R2 : R3));
    k.rect(33, y0 + 62, 247, 3, R3); lamp(k, 64, y0 + 32, 18, '#38a8e8', '#e0f8ff'); lamp(k, 104, y0 + 18, 5, '#e83030', '#ffb0a0'); lamp(k, 122, y0 + 18, 5, '#f8d030', '#fff8c0'); lamp(k, 140, y0 + 18, 5, '#40c050', '#c0ffc0');
    screen(k, 50, y0 + 84, 212, 176); k.plate(59, y0 + 94, 194, 150, box, [], lcd); k.text(c.title, 156, y0 + 122, { f: F.big, c: '#fff', s: '#104020', a: 'c' }); ['kangaskhan', 'eevee', 'munchlax'].forEach((s, i) => k.mon(s, 112 + i * 44, y0 + 220, i ? 1 : 1, 0)); k.rect(70, y0 + 134, 172, 1, '#d0f890');
    k.plate(56, y0 + 286, 40, 40, round(20), [K], '#384048'); k.plate(110, y0 + 286, 60, 10, round(5), [K], '#e83030'); k.plate(178, y0 + 286, 60, 10, round(5), [K], '#38a8e8'); k.rect(222, y0 + 314, 12, 34, K); k.rect(211, y0 + 325, 34, 12, K); k.plate(112, y0 + 308, 78, 34, round(4), [K], lcd); k.text(c.tier, 151, y0 + 329, { f: F.silk, c: '#fff', a: 'c' });
    c.modes.forEach((m, i) => { const y = y0 + 30 + i * 54, on = i === 0; key(k, 322, y, 216, 40, on); k.pic(`m:${m.id}`, 338, y + 14); k.text(m.name, 362, y + 26, { f: F.eleven, c: '#fff', o: on ? '#386010' : '#a03010' }); });
    k.plate(322, y0 + 252, 216, 54, round(4), [K, '#f4f4f4', K], lcd); k.para(c.modes[0].help, 334, y0 + 274, 192, 14, { c: '#fff', s: '#104020' }); [c.settings, c.credits].forEach((t, i) => { const x = 322 + i * 110; k.plate(x, y0 + 318, 106, 24, round(4), [K], '#f4f4f4'); k.text(t, x + 53, y0 + 334, { c: K, a: 'c' }); });
  },
};
