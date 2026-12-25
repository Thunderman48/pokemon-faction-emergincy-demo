// 1 Battle plates, after FireRed's and Emerald's battle screen (pret): cream plates on a dark base with a pointed tail, an
// orange HP tag, and one long text window split into words on the left and commands on the right.
import { box, content, F, round, type Kit, type Style } from './kit';
const K = '#283830', B = '#506860', P = '#f8f8d8', INK = '#404040', SH = '#d8d0b0';
/** The plate: a base with a tail on one side, the cream plate on top of it. */
function plate(k: Kit, x: number, y: number, w: number, h: number, tail: 'l' | 'r') { for (let i = 0; i < 11; i++) { const q = 11 - i; k.rect(tail === 'l' ? x - 14 + i : x + w + 14 - i - 1, y + h + 4 - i, tail === 'l' ? q + 14 : q, 1, B); } for (let i = 0; i < 12; i++) k.rect(tail === 'l' ? x - 12 + i : x + w - 2, y + h - 7 + i, tail === 'l' ? 18 : 14 - i, 1, B); k.plate(x + (tail === 'l' ? 0 : 3), y + 5, w - 1, h, round(6), [], B); k.plate(x, y, w, h, round(6), [K, '#587068'], (_, j) => (j > h - 6 ? '#e8e0b8' : P)); }
function hp(k: Kit, x: number, y: number, w: number, part: number) { k.plate(x, y, w + 24, 9, round(3), [], B); k.text('HP', x + 4, y + 8, { f: F.silk, c: '#f8b040' }); k.plate(x + 18, y + 1, w + 4, 7, round(2), [], '#f8f8f8'); k.rect(x + 20, y + 3, w, 3, '#506058'); const c = part > 0.5 ? ['#70f8a8', '#58d080'] : ['#f8e038', '#c8a808']; k.rect(x + 20, y + 3, Math.round(w * part), 1, c[1]); k.rect(x + 20, y + 4, Math.round(w * part), 2, c[0]); }
const T = { f: F.eleven, c: INK, s: SH };
function words(k: Kit, x: number, y: number, w: number, h: number) { k.plate(x, y, w, h, round(4), ['#282828', '#c8a048', '#e8d088', '#a85040'], '#28505c'); }
function list(k: Kit, x: number, y: number, w: number, h: number, dim = false) { k.plate(x, y, w, h, round(4), dim ? ['#1c1820', '#403c5c', '#5c5870', '#807c88'] : ['#302838', '#7068a0', '#a098c8', '#e0d8f0'], dim ? '#8c8c90' : '#f8f8f8'); }
const arrow = (k: Kit, x: number, y: number, c = INK) => { for (let i = 0; i < 5; i++) k.rect(x + i, y - 8 + i, 1, 10 - i * 2, c); };
export const battleStyle: Style = {
  id: 'battle',
  match(k) {
    const c = content(), { w, h } = k; c.squads.forEach((s, i) => { const y = 10 + i * 48; plate(k, 10, y, 148, 32, 'r'); k.text(s.name, 20, y + 15, T); k.text(`×${s.n}`, 148, y + 15, { ...T, a: 'r' }); hp(k, 26, y + 18, 96, s.hp); });
    plate(k, w - 238, 8, 228, 22, 'l'); c.res.forEach((r, i) => { const x = w - 228 + i * 76; k.pic(`i:${r.ic}`, x, 13); k.text(r.n, x + 15, 24, T); k.text(r.d, x + 40, 23, { f: F.silk, c: '#a85040' }); });
    k.rect(0, h - 58, w, 58, '#202028'); words(k, 2, h - 56, 270, 54); k.para(c.text, 16, h - 36, 246, 17, { f: F.eleven, c: '#f8f8f8', s: '#68707c' });
    list(k, 274, h - 56, w - 276, 54); c.cmds.forEach((q, i) => { const x = 298 + (i % 3) * 66, y = h - 34 + Math.floor(i / 3) * 18; k.text(q.name, x, y, i === 5 ? { ...T, c: '#b0b0b8', s: undefined } : { ...T, s: '#d8d8e0' }); if (!i) arrow(k, x - 10, y); }); k.rect(502, h - 50, 2, 42, '#a098c8'); k.pic('i:build', 512, h - 38); k.text(c.build, 528, h - 27, { ...T, s: '#d8d8e0' });
    plate(k, w - 212, h - 122, 200, 50, 'l'); k.text(c.name, w - 200, h - 105, T); k.text(c.tier, w - 24, h - 106, { f: F.silk, c: '#587068', a: 'r' }); hp(k, w - 158, h - 98, 118, c.hp[0] / c.hp[1]); k.text(`${c.hp[0]}/ ${c.hp[1]}`, w - 24, h - 77, { ...T, a: 'r' });
    k.plate(8, h - 158, 98, 94, round(6), [], B); k.plate(6, h - 162, 98, 94, round(6), [K, '#587068', P, P], K); k.map(11, h - 157, 88, 84);
  },
  menu(k) {
    const c = content(), { w, h } = k; k.rect(0, 0, w, h, '#8890d8'); const X = 40, W = w - 80; let y = 22;
    list(k, X, y, W, 118); k.text(c.modes[0].name, X + 18, y + 24, T); k.para(c.modes[0].help, X + 18, y + 44, W - 120, 15, { ...T, c: '#4060c0', s: '#c0c8f0' }); ['kangaskhan', 'eevee', 'munchlax', 'bidoof', 'happiny', 'porygon'].forEach((s, i) => k.mon(s, X + 40 + i * 46, y + 106)); k.text(c.title, X + W - 16, y + 24, { ...T, c: '#c04050', s: '#f0c8c8', a: 'r' }); y += 118;
    c.modes.slice(1).forEach((m) => { list(k, X, y, W, 44, true); k.text(m.name, X + 18, y + 27, { f: F.eleven, c: '#28282c', s: '#7c7c80' }); y += 44; });
    words(k, 20, h - 72, w - 40, 58); k.para(c.modes[0].help, 38, h - 46, w - 200, 17, { f: F.eleven, c: '#f8f8f8', s: '#68707c' }); k.text(c.settings, w - 130, h - 46, { f: F.eleven, c: '#f8f8f8', s: '#68707c' }); k.text(c.credits, w - 130, h - 27, { f: F.eleven, c: '#f8f8f8', s: '#68707c' }); void box;
  },
};
