// 5 Storybook, after Mystery Dungeon: Explorers of Sky (Nintendo's manual): almost no buttons. Round black text windows with
// a blue band between two white lines, a portrait standing on its own, coloured names, a yellow pointer, and the map
// drawn straight over the ground.
import { content, F, round, type Kit, type Style } from './kit';
function win(k: Kit, x: number, y: number, w: number, h: number, solid = false) { k.plate(x, y, w, h, round(5), ['#2850a8', '#e8f4ff', '#5890e8', '#b8d8ff', '#2040a0'], solid ? '#081020' : (i, j) => ((i + j) & 1 ? '#081020' : '#0c1828')); }
const hand = (k: Kit, x: number, y: number) => { for (let i = 0; i < 6; i++) k.rect(x + i, y - 9 + i, 1, 11 - i * 2, i > 3 ? '#f8f0a0' : '#f8d030'); };
const T = { f: F.eleven, c: '#f8f8f8', s: '#304058' }, Y = { ...T, c: '#f8f050' }, C = { ...T, c: '#58d8f8' }, G = { ...T, c: '#60e868' };
export const storyStyle: Style = {
  id: 'story',
  match(k) {
    const c = content(), { w, h } = k; let x = k.text(c.tier, 10, 17, { f: F.bold, c: '#f8c050', o: '#181820' }) + 12; x = k.text(`HP ${c.hp[0]}/${c.hp[1]}`, x, 17, { f: F.bold, c: '#fff', o: '#181820' }) + 10; k.rect(x, 7, 122, 9, '#181820'); k.rect(x + 1, 8, 120, 7, '#e8e8e8'); k.rect(x + 2, 9, 118, 5, '#a83030'); k.rect(x + 2, 9, Math.round((118 * c.hp[0]) / c.hp[1]), 5, '#38c850');
    // the map lies on the ground itself, without a window
    k.map(w - 150, h - 226, 140, 132, ['', '', '#2860b0', '#58a8e8', '#58a8e8', '#d8f4ff', '#ffffff']);
    win(k, w - 218, 8, 210, 34); c.res.forEach((r, i) => { const x0 = w - 206 + i * 68; k.pic(`i:${r.ic}`, x0, 19); k.text(r.n, x0 + 16, 30, i ? T : Y); k.text(r.d, x0 + 42, 28, { f: F.tiny, c: '#60e868' }); });
    win(k, 8, 30, 120, 138); c.cmds.forEach((q, i) => { const y = 54 + i * 19; k.text(q.name, 34, y, i === 5 ? { ...T, c: '#687890', s: undefined } : T); if (!i) hand(k, 20, y); });
    // a portrait, then what it says
    k.plate(6, h - 92, 86, 86, round(3), ['#2850a8', '#e8f4ff', '#5890e8'], '#081020'); k.pic('p:kangaskhan', 9, h - 89, 2);
    win(k, 98, h - 84, w - 106, 78); k.text(c.name, 116, h - 58, Y); k.text(c.kind, 116 + k.width(c.name, Y) + 10, h - 58, G); c.stats.forEach(([n, v], i) => { k.text(n, 330 + i * 76, h - 58, C); k.text(String(v), 364 + i * 76, h - 58, T); }); k.text(c.text, 116, h - 38, T);
    let q = 116; c.squads.forEach((s) => { q = k.text(s.name, q, h - 18, C) + 6; q = k.text(`×${s.n}`, q, h - 18, T) + 8; k.rect(q, h - 25, 42, 5, '#e8e8e8'); k.rect(q + 1, h - 24, 40, 3, '#a83030'); k.rect(q + 1, h - 24, Math.round(40 * s.hp), 3, '#38c850'); q += 58; }); k.pic('i:build', w - 96, h - 28); k.text(c.build, w - 78, h - 18, Y);
  },
  menu(k) {
    const c = content(), { w, h } = k; k.rect(0, 0, w, h, '#40a8b0'); for (let y = 0; y < h; y++) { const q = y % 48; for (let x = 0; x < w; x += 48) { const a = q < 24 ? q : 48 - q; k.rect(x + a, y, 6, 1, '#58bcc0'); k.rect(x + 48 - a, y, 6, 1, '#58bcc0'); } }
    win(k, 20, 18, 250, 40, true); k.text(c.title, 145, 43, { f: F.big, c: '#f8f8f8', s: '#304058', a: 'c' }); win(k, 20, 74, 220, 136, true); c.modes.forEach((m, i) => { const y = 104 + i * 27; k.text(m.name, 54, y, i ? T : Y); if (!i) hand(k, 34, y); });
    [['kangaskhan', 300, 96], ['eevee', 396, 74], ['munchlax', 482, 112]].forEach(([s, x, y]) => { k.plate(+x - 5, +y - 5, 90, 90, round(3), ['#2850a8', '#e8f4ff', '#5890e8'], '#081020'); k.pic(`p:${s}`, +x, +y, 2); }); ['bidoof', 'bunnelby', 'happiny', 'porygon', 'zigzagoon'].forEach((s, i) => k.mon(s, 320 + i * 54, 282));
    win(k, 20, h - 98, w - 40, 78, true); k.text(c.modes[0].name, 40, h - 70, Y); k.para(c.modes[0].help, 40, h - 48, w - 200, 18, T); k.text(c.settings, w - 120, h - 60, C); k.text(c.credits, w - 120, h - 38, C);
  },
};
