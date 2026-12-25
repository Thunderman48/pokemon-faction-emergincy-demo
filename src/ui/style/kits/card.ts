// 8 Trainer card, after the trainer cards of Emerald, FireRed and Diamond: stiff cards with round corners and pale stripes, a
// photo with a white edge, ruled lines to write on, and round badges in a dark case instead of buttons.
import { content, corners, F, round, type Kit, type Style } from './kit';
type Col = [string, string, string, string]; // edge, body, stripe, header
const RED: Col = ['#702830', '#f09890', '#f4a8a0', '#c84850'], BLUE: Col = ['#284878', '#98c0e8', '#a8ccf0', '#4878b8'], GREEN: Col = ['#285838', '#a0d8a0', '#b0e0b0', '#409058'];
function card(k: Kit, x: number, y: number, w: number, h: number, c: Col, ball = true) { k.plate(x + 2, y + 3, w, h, round(8), [], '#28303c'); k.plate(x, y, w, h, round(8), [c[0], '#ffffff', '#ffffff'], (i, j) => { const d = Math.hypot(i - w * 0.3, j - h * 0.62), R = h * 0.42; if (ball && (Math.abs(d - R) < 4 || Math.abs(d - R * 0.35) < 3 || (Math.abs(j - h * 0.62) < 3 && d < R && d > R * 0.35))) return c[2]; return j % 4 < 2 ? c[1] : c[2]; }); }
const head = (k: Kit, x: number, y: number, w: number, h: number, c: Col) => k.plate(x + 3, y + 3, w - 6, h, corners({ tl: 5, tr: 5 }), [], c[3]);
function photo(k: Kit, x: number, y: number, sp: string, z: number, tilt = 0) { const q = 40 * z; for (let j = 0; j < q + 14; j++) { const o = Math.round((j / (q + 14)) * tilt); k.rect(x + o, y + j, q + 8, 1, j === 0 || j === q + 13 ? '#a8a090' : '#fffcf0'); k.rect(x + o, y + j, 1, 1, '#a8a090'); k.rect(x + o + q + 7, y + j, 1, 1, '#a8a090'); } k.pic(`p:${sp}`, x + 4 + Math.round(tilt / 2), y + 4, z); }
function badge(k: Kit, x: number, y: number, r: number, ic: string, on: boolean, off: boolean) { k.plate(x - r - 1, y - r - 1, r * 2 + 2, r * 2 + 2, round(r + 1), [], '#181c28'); if (off) { k.pic(ic, x - 6, y - 6, 1, { map: ['#303848', '#3c4458'] }); return; } k.plate(x - r + 1, y - r + 1, r * 2 - 2, r * 2 - 2, round(r - 1), [on ? '#a86810' : '#586070', on ? '#fff0b0' : '#ffffff'], (i, j) => (i + j < r * 1.7 ? (on ? '#f8d868' : '#d8e0e8') : on ? '#e0a830' : '#a8b4c0')); k.pic(ic, x - 6, y - 6); }
const T = { f: F.eleven, c: '#383038' };
function line(k: Kit, x: number, y: number, w: number, a: string, b: string) { k.rect(x, y + 3, w, 1, '#706068'); k.text(a, x + 2, y, { f: F.nine, c: '#706068' }); k.text(b, x + w - 2, y, { ...T, a: 'r' }); }
function hp(k: Kit, x: number, y: number, w: number, part: number) { k.rect(x, y, w, 5, '#ffffff'); k.rect(x, y + 5, w, 1, '#706068'); k.rect(x, y, Math.round(w * part), 5, part > 0.5 ? '#48b060' : '#e8a030'); }
export const cardStyle: Style = {
  id: 'card',
  match(k) {
    const c = content(), { w, h } = k;
    // a ticket for the stores, with a torn edge
    const X = w / 2 - 134; k.plate(X, 4, 268, 26, (y) => (y % 6 < 3 ? [2, 2] : [0, 0]), ['#987848'], '#fff4d8'); c.res.forEach((r, i) => { const x = X + 14 + i * 84; if (i) for (let y = 8; y < 28; y += 4) k.rect(x - 8, y, 1, 2, '#c8a870'); k.pic(`i:${r.ic}`, x, 11); k.text(r.n, x + 17, 22, T); k.text(r.d, x + 46, 21, { f: F.tiny, c: '#409058' }); });
    c.squads.forEach((s, i) => { const y = 14 + i * 50, x = 8 + i * 12; card(k, x, y, 128, 56, i ? GREEN : BLUE, false); head(k, x, y, 128, 14, i ? GREEN : BLUE); k.text(s.name, x + 10, y + 13, { f: F.nine, c: '#fff' }); k.text(`×${s.n}`, x + 118, y + 13, { f: F.nine, c: '#fff', a: 'r' }); k.pic(`p:${s.sp}`, x + 8, y + 19, 1, { src: [4, 3, 32, 30] }); hp(k, x + 48, y + 30, 68, s.hp); });
    card(k, 6, h - 130, 122, 124, GREEN, false); k.plate(14, h - 122, 106, 108, round(3), ['#ffffff', '#ffffff'], '#101010'); k.map(16, h - 120, 102, 104);
    const x = 138, y = h - 114; card(k, x, y, 236, 108, RED); head(k, x, y, 236, 17, RED); k.text(c.name, x + 12, y + 16, { f: F.bold, c: '#fff' }); k.text(c.tier, x + 224, y + 15, { f: F.nine, c: '#ffd8d0', a: 'r' }); line(k, x + 12, y + 38, 124, 'HP', `${c.hp[0]} / ${c.hp[1]}`); hp(k, x + 12, y + 44, 124, c.hp[0] / c.hp[1]); c.stats.slice(0, 3).forEach(([n, v], i) => line(k, x + 12, y + 65 + i * 17, 124, n, String(v))); photo(k, x + 160, y + 24, 'kangaskhan', 1, 5); k.text(c.kind, x + 190, y + 98, { f: F.nine, c: '#702830', a: 'c' });
    // the badge case
    const bx = w - 206, by = h - 124; k.plate(bx + 2, by + 3, 200, 118, round(8), [], '#181c28'); k.plate(bx, by, 200, 118, round(8), ['#181c28', '#8898b0', '#485468'], '#343e50'); c.cmds.forEach((q, i) => { const cx = bx + 36 + (i % 3) * 64, cy = by + 23 + Math.floor(i / 3) * 40; badge(k, cx, cy, 15, `i:${q.ic}`, i === 0, i === 5); k.text(q.key, cx + 17, cy - 8, { f: F.tiny, c: '#a8b8d0' }); }); k.plate(bx + 10, by + 86, 180, 24, round(11), ['#702830', '#ffc0b8'], '#c84850'); k.pic('i:build', bx + 66, by + 92); k.text(c.build, bx + 84, by + 103, { f: F.bold, c: '#fff' });
  },
  menu(k) {
    const c = content(), { w, h } = k; k.rect(0, 0, w, h, '#486078'); for (let y = 0; y < h; y += 12) for (let x = (y / 12) % 2 ? 6 : 0; x < w; x += 12) k.rect(x, y, 2, 2, '#506a84'); const cols = [RED, BLUE, GREEN, ['#705020', '#f0d080', '#f4dc98', '#c89030'] as Col];
    k.plate(26, 16, 250, 34, (y) => (y % 6 < 3 ? [2, 2] : [0, 0]), ['#987848'], '#fff4d8'); k.text(c.title, 151, 39, { f: F.big, c: '#483830', a: 'c' });
    // four cards laid over each other, the chosen one in front
    [3, 2, 1].forEach((i) => { const x = 200 + i * 88 - 60, y = 72 + i * 6; card(k, x, y, 176, 236, cols[i]); head(k, x, y, 176, 24, cols[i]); k.text(c.modes[i].name, x + 166, y + 20, { f: F.eleven, c: '#fff', a: 'r' }); k.pic(`m:${c.modes[i].id}`, x + 142, y + 110, 2); });
    card(k, 36, 66, 260, 252, RED); head(k, 36, 66, 260, 28, RED); k.text(c.modes[0].name, 52, 87, { f: F.bold, c: '#fff' }); photo(k, 190, 106, 'kangaskhan', 2, 4); k.para(c.modes[0].help, 54, 124, 124, 20, T); for (let i = 0; i < 5; i++) k.rect(52, 130 + i * 20, 126, 1, '#c07078'); ['eevee', 'munchlax', 'bidoof', 'happiny'].forEach((s, i) => { k.plate(52 + i * 32, 270, 28, 34, round(3), ['#702830'], '#fff4f0'); k.mon(s, 66 + i * 32, 299); });
    k.plate(26, h - 54, 230, 40, round(8), ['#181c28', '#8898b0'], '#343e50'); [c.settings, c.credits].forEach((t, i) => { badge(k, 50 + i * 114, h - 34, 13, i ? 'm:party' : 'm:sandbox', !!i, false); k.text(t, 70 + i * 114, h - 29, { f: F.nine, c: '#fff' }); });
  },
};
