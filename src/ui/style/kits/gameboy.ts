// 12 Game Boy, after Pokémon Red and Blue (pret/pokered): four shades and nothing else, white boxes with a double line and
// ball corners, one 8-pixel typeface, a black arrow, and commands as words in a list.
import { content, F, type Kit, type Style } from './kit';
const S = ['#081820', '#346856', '#88c070', '#e0f8d0'], [K, D, L, W] = S;
function win(k: Kit, x: number, y: number, w: number, h: number) { k.rect(x, y, w, h, W); k.rect(x + 3, y + 2, w - 6, 1, K); k.rect(x + 3, y + 4, w - 6, 1, K); k.rect(x + 3, y + h - 5, w - 6, 1, K); k.rect(x + 3, y + h - 3, w - 6, 1, K); k.rect(x + 2, y + 3, 1, h - 6, K); k.rect(x + 4, y + 3, 1, h - 6, K); k.rect(x + w - 5, y + 3, 1, h - 6, K); k.rect(x + w - 3, y + 3, 1, h - 6, K); for (const [a, b] of [[x + 1, y + 1], [x + w - 6, y + 1], [x + 1, y + h - 6], [x + w - 6, y + h - 6]]) { k.rect(a + 1, b, 3, 5, K); k.rect(a, b + 1, 5, 3, K); k.rect(a + 1, b + 1, 2, 2, L); } }
const arrow = (k: Kit, x: number, y: number) => { for (let i = 0; i < 5; i++) k.rect(x + i, y + i - 7, 1, 9 - i * 2, K); };
/** "HP:" and a bar in a black sleeve, as in battle. */
function hp(k: Kit, x: number, y: number, w: number, part: number) { k.text('HP', x, y + 6, { f: F.gb, c: K }); k.rect(x + 18, y, w + 4, 6, K); k.rect(x + 17, y + 1, w + 6, 4, K); k.rect(x + 20, y + 2, w, 2, W); k.rect(x + 20, y + 2, Math.round(w * part), 2, D); }
const T = { f: F.gb, c: K };
export const gameboyStyle: Style = {
  id: 'gameboy',
  match(k) {
    const c = content(), { w, h } = k; win(k, w - 152, 4, 148, 62); c.res.forEach((r, i) => { k.pic(`i:${r.ic}`, w - 142, 11 + i * 16, 1, { map: S }); k.text(r.n.padStart(4), w - 122, 22 + i * 16, T); k.text(r.d, w - 14, 22 + i * 16, { ...T, a: 'r' }); });
    win(k, 4, 4, 78, 26); k.text(c.time, 16, 21, T);
    win(k, 4, 34, 150, 74); c.squads.forEach((s, i) => { const y = 42 + i * 30; k.text(s.name.toUpperCase(), 14, y + 10, T); k.text(`×${s.n}`, 142, y + 10, { ...T, a: 'r' }); hp(k, 14, y + 15, 84, s.hp); });
    win(k, 4, h - 128, 124, 124); k.map(12, h - 120, 108, 108, S);
    win(k, 126, h - 90, w - 326, 86); k.pic('p:kangaskhan', 136, h - 80, 1, { map: S }); k.text(c.name.toUpperCase(), 184, h - 68, T); hp(k, 184, h - 61, 74, c.hp[0] / c.hp[1]); k.text(`${c.hp[0]}/ ${c.hp[1]}`, 280, h - 42, { ...T, a: 'r' }); c.stats.forEach(([n, v], i) => k.text(`${n}${String(v).padStart(3)}`, 136 + i * 82, h - 18, T)); k.rect(134, h - 34, w - 342, 1, K);
    win(k, w - 204, h - 128, 200, 124); c.cmds.forEach((q, i) => { const x = w - 184 + (i % 2) * 92, y = h - 106 + Math.floor(i / 2) * 22; k.text(q.name.toUpperCase(), x, y, i === 5 ? { ...T, c: L } : T); if (i === 0) arrow(k, x - 10, y); }); k.rect(w - 196, h - 48, 184, 1, K); k.pic('i:build', w - 184, h - 37, 1, { map: S }); k.text(c.build, w - 162, h - 26, T);
  },
  menu(k) {
    const c = content(), { w, h } = k; k.rect(0, 0, w, h, W); const [a, b] = c.title.split(' '); k.text(a.toUpperCase(), w / 2, 62, { ...T, z: 4, a: 'c' }); k.text((b ?? '').toUpperCase(), w / 2, 92, { ...T, z: 2, a: 'c' });
    win(k, 60, 116, 230, 176); c.modes.forEach((m, i) => { k.text(m.name, 92, 150 + i * 36, { ...T, z: 1 }); if (!i) arrow(k, 78, 150); }); k.pic('p:kangaskhan', 350, 126, 4, { map: S });
    k.rect(0, 306, w, 2, K); win(k, 8, 316, w - 16, 60); k.para(c.modes[0].help, 26, 340, w - 60, 18, T); k.text(c.settings, 26, h - 14, T); k.text(c.credits, w - 26, h - 14, { ...T, a: 'r' });
  },
};
