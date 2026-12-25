// 2 Touch buttons, after Diamond's and HeartGold's lower screen in battle (Nintendo's manuals): one huge key for the main
// thing, a thick ring round it, coloured keys below it, party balls in a row, and hardly any words.
import { content, corners, F, round, type Kit, type Shape, type Style } from './kit';
type Set = [string, string, string, string]; // light, body, dark, edge
const RED: Set = ['#f87070', '#d83838', '#a02030', '#601828'], GOLD: Set = ['#f8d868', '#d8a020', '#a07010', '#604008'], BLUE: Set = ['#78c0f8', '#3080d0', '#1c589c', '#103058'], GREEN: Set = ['#90e078', '#40a048', '#287034', '#143c20'], VIOLET: Set = ['#e8e0f8', '#c0b8d8', '#8880a8', '#484060'];
function key(k: Kit, x: number, y: number, w: number, h: number, s: Set, sh: Shape = round(7)) { k.plate(x - 3, y - 3, w + 6, h + 9, round(9), ['#585870', '#f8f8f8'], '#f8f8f8'); k.plate(x, y + 3, w, h, sh, [], s[3]); k.plate(x, y, w, h, sh, [s[3], s[0]], (_, j) => (j < h * 0.52 ? s[1] : s[2])); }
function ball(k: Kit, x: number, y: number, on: boolean) { k.plate(x, y, 13, 13, round(6), ['#282838'], (_, j) => (!on ? '#a8a8b8' : j < 5 ? '#e84040' : j < 7 ? '#282838' : '#f8f8f8')); k.rect(x + 5, y + 5, 3, 3, on ? '#f8f8f8' : '#c8c8d0'); }
const W = { f: F.bold, c: '#ffffff', o: '#303040' };
function bar(k: Kit, x: number, y: number, w: number, part: number) { k.plate(x, y, w, 9, round(4), ['#303040', '#f8f8f8'], '#788088'); k.plate(x + 2, y + 2, Math.max(4, Math.round((w - 4) * part)), 5, round(2), [], (_, j) => (part > 0.5 ? (j < 2 ? '#98f088' : '#48c050') : j < 2 ? '#f8e868' : '#e0a820')); }
export const touchStyle: Style = {
  id: 'touch',
  match(k) {
    const c = content(), { w, h } = k; c.res.forEach((r, i) => { const x = 8 + i * 92; k.plate(x, 7, 86, 22, round(10), ['#303040', '#f8f8f8'], '#f8f8f8'); k.plate(x + 2, 9, 18, 18, round(9), ['#303040'], ['#d8e8f8', '#e8e8e8', '#f8d8f8'][i]); k.pic(`i:${r.ic}`, x + 5, 12); k.text(r.n, x + 26, 23, { f: F.bold, c: '#383848' }); k.text(r.d, x + 78, 21, { f: F.tiny, c: '#40a048', a: 'r' }); });
    // the pad: one big key, small ones round it
    const X = w - 250, Y = h - 168; k.plate(X, Y, 262, 180, corners({ tl: 22 }), ['#303040', '#ffffff', '#c0c0d0'], (i, j) => { const d = Math.hypot(i - 126, j - 78); return d > 66 && d < 74 ? '#dcdce8' : '#ececf4'; });
    c.squads.concat(c.squads).concat(c.squads).slice(0, 6).forEach((_, i) => ball(k, X + 26 + i * 16, Y + 9, i < 4)); k.text(c.tier, X + 234, Y + 20, { f: F.silk, c: '#686880', a: 'r' });
    key(k, X + 60, Y + 34, 128, 62, RED); k.mon('kangaskhan', X + 90, Y + 88, 1, 2); k.text(c.cmds[0].name, X + 112, Y + 70, { ...W, f: F.big });
    ([[X + 16, Y + 34, 1], [X + 16, Y + 69, 2], [X + 200, Y + 34, 3], [X + 200, Y + 69, 5]] as const).forEach(([x, y, i]) => { key(k, x, y, 32, 26, VIOLET); k.pic(`i:${c.cmds[i].ic}`, x + 10, y + 7, 1, { dim: i === 5 ? 0.4 : 1 }); });
    key(k, X + 16, Y + 116, 66, 38, GOLD, corners({ tl: 5, tr: 16, bl: 8, br: 5 })); k.mon('eevee', X + 32, Y + 147); k.text(`×${c.squads[0].n}`, X + 50, Y + 140, W); key(k, X + 94, Y + 122, 62, 36, BLUE, round(8)); k.pic('i:build', X + 100, Y + 134); k.text(c.cmds[4].name, X + 116, Y + 145, W); key(k, X + 168, Y + 116, 64, 38, GREEN, corners({ tl: 16, tr: 5, bl: 5, br: 8 })); k.mon('munchlax', X + 186, Y + 149); k.text(`×${c.squads[1].n}`, X + 202, Y + 140, W);
    k.plate(136, h - 62, 190, 54, round(12), ['#303040', '#ffffff', '#a8b8d8'], '#f8f8f8'); k.plate(142, h - 56, 42, 42, round(20), ['#303040'], '#a8d8f0'); k.pic('p:kangaskhan', 143, h - 55, 1, { shape: round(19) }); k.text(c.name, 192, h - 40, { f: F.bold, c: '#383848' }); bar(k, 190, h - 34, 124, c.hp[0] / c.hp[1]); k.text(`${c.hp[0]}/${c.hp[1]}`, 312, h - 13, { f: F.nine, c: '#585868', a: 'r' });
    k.plate(8, h - 128, 118, 120, round(16), ['#303040', '#ffffff', '#ffffff', '#a8b8d8'], '#101010'); k.map(12, h - 124, 110, 112, undefined, round(12));
  },
  menu(k) {
    const c = content(), { w, h } = k, cx = w / 2; k.rect(0, 0, w, h, '#ececf4'); for (let y = 0; y < h; y++) for (const R of [186, 60]) { const a = Math.sqrt(Math.max(0, R * R - (y - 190) ** 2)), b = Math.sqrt(Math.max(0, (R - 14) ** 2 - (y - 190) ** 2)); if (a) { k.rect(cx - a, y, a - b, 1, '#dcdce8'); k.rect(cx + b, y, a - b, 1, '#dcdce8'); } } k.rect(0, 184, w, 12, '#dcdce8');
    k.plate(cx - 150, 14, 300, 34, round(16), ['#303040', '#ffffff'], '#f8f8f8'); k.text(c.title, cx, 38, { f: F.big, c: '#383848', a: 'c' }); for (let i = 0; i < 6; i++) ball(k, 24 + i * 16, 24, true);
    key(k, 80, 74, w - 160, 150, RED, round(12)); k.mon('kangaskhan', 190, 206, 2, 1); k.text(c.modes[0].name, 250, 146, { ...W, z: 2 }); k.text(c.modes[0].help, 252, 172, { f: F.nine, c: '#ffd8d8' });
    const sets = [GOLD, BLUE, GREEN]; [0, 1, 2].forEach((i) => { const m = c.modes[i + 1], x = 24 + i * 184, y = i === 1 ? 262 : 250; key(k, x, y, 174, 84, sets[i], corners(i === 0 ? { tl: 8, tr: 26, bl: 12, br: 8 } : i === 2 ? { tl: 26, tr: 8, bl: 8, br: 12 } : { tl: 12, tr: 12, bl: 12, br: 12 })); k.pic(`m:${m.id}`, x + 18, y + 30, 2); k.text(m.name, x + 48, y + 48, W); });
    k.text(c.settings, 40, h - 20, { f: F.bold, c: '#585870' }); k.text(c.credits, w - 40, h - 20, { f: F.bold, c: '#585870', a: 'r' });
  },
};
