// 4 Compact frame, after PokéRogue: small framed windows pushed right up against each other along the bottom, the tiniest
// letters, item pictures in a row, plain white words over the scene, and a dark name plate with thin lines.
import { box, content, corners, F, slant, type Kit, type Style } from './kit';
const K = '#181818', BODY = '#383040';
function win(k: Kit, x: number, y: number, w: number, h: number, f = '#d04028') { k.plate(x, y, w, h, corners({ tl: 2, tr: 2, bl: 2, br: 2 }), [K, f, f, f, '#803038', '#583040'], BODY); }
const S = { f: F.tiny, c: '#f8f8f8', s: '#686070' }, B = { f: F.nine, c: '#f8f8f8', s: '#686070' };
function hp(k: Kit, x: number, y: number, w: number, part: number) { k.rect(x, y, w + 2, 4, K); k.rect(x + 1, y + 1, w, 2, '#484850'); k.rect(x + 1, y + 1, Math.round(w * part), 2, part > 0.5 ? '#48d868' : '#f8c830'); }
/** The name plate: dark, leaning at one end, one white line under it. */
function name(k: Kit, x: number, y: number, w: number, h: number) { k.plate(x, y, w, h, slant(10, true, false), [K], '#404048'); k.plate(x + 2, y + h - 11, w - 4, 9, slant(4, true, false), [], '#282830'); k.rect(x + 10, y + h, w - 10, 1, '#f8f8f8'); }
export const compactStyle: Style = {
  id: 'compact',
  match(k) {
    const c = content(), { w, h } = k; k.text(c.tier, w - 6, 13, { ...B, a: 'r' }); k.text(c.time, w - 6, 25, { ...S, a: 'r' }); c.res.forEach((r, i) => { k.pic(`i:${r.ic}`, w - 74, 30 + i * 13); k.text(r.n, w - 34, 40 + i * 13, { ...B, a: 'r', c: i ? '#f8f8f8' : '#f8d868' }); k.text(r.d, w - 6, 40 + i * 13, { ...S, a: 'r', c: '#78e078' }); });
    // things you own, in one bare row
    ['berry', 'stone', 'mega', 'point', 'skill1', 'clock'].slice(3).forEach((i, q) => k.pic(`i:${i}`, 6 + q * 14, 6)); c.squads.forEach((s, i) => { const y = 26 + i * 25; k.plate(0, y, 60, 22, corners({ tr: 3, br: 3 }), [K, i ? '#707078' : '#d04028'], BODY); k.mon(s.sp, 14, y + 20); hp(k, 28, y + 13, 24, s.hp); k.text(`×${s.n}`, 29, y + 10, S); });
    const H = 58, y0 = h - H; win(k, 0, y0 - 40, 98, 98); k.map(6, y0 - 34, 86, 86); win(k, 98, y0, w - 98 - 212, H); k.para(c.text, 108, y0 + 20, w - 98 - 232, 13, B); k.text(c.kind, 108, y0 + 48, { ...S, c: '#f89890' }); k.text(c.stats.map(([n, v]) => `${n} ${v}`).join('   '), w - 222, y0 + 48, { ...S, a: 'r' });
    win(k, w - 212, y0, 148, H); c.cmds.forEach((q, i) => { const x = w - 192 + (i % 2) * 66, y = y0 + 18 + Math.floor(i / 2) * 14; k.text(q.name, x, y, i === 5 ? { ...B, c: '#888090', s: undefined } : i === 0 ? { ...B, c: '#f8b088' } : B); if (!i) for (let j = 0; j < 4; j++) k.rect(x - 8 + j, y - 7 + j, 1, 8 - j * 2, '#f8f8f8'); }); win(k, w - 64, y0, 64, H, '#e0a030'); k.pic('i:build', w - 44, y0 + 10, 2); k.text(c.build, w - 32, y0 + 47, { ...S, a: 'c' });
    name(k, w - 166, y0 - 36, 160, 28); k.text(c.name, w - 148, y0 - 23, B); k.text(`×4`, w - 12, y0 - 24, { ...S, a: 'r' }); hp(k, w - 146, y0 - 17, 88, c.hp[0] / c.hp[1]); k.text(`${c.hp[0]}/${c.hp[1]}`, w - 12, y0 - 11, { ...S, a: 'r' });
  },
  menu(k) {
    const c = content(), { w, h } = k; k.rect(0, 0, w, h, '#283048'); for (let y = 0; y < h; y += 26) for (let x = (y / 26) % 2 ? 26 : 0; x < w; x += 52) k.rect(x, y, 26, 26, '#2c3650'); k.text(c.title, 24, 44, { f: F.big, c: '#f8f8f8', s: '#101420', z: 1 });
    ['kangaskhan', 'eevee', 'munchlax', 'bidoof', 'bunnelby', 'happiny', 'porygon', 'zigzagoon'].forEach((s, i) => { const x = 24 + (i % 4) * 82, y = 66 + Math.floor(i / 4) * 134; k.plate(x, y, 82, 134, box, [K, i ? '#505870' : '#f8b088'], i ? '#343c58' : '#484868'); k.mon(s, x + 41, y + 112, 2); k.rect(x + 14, y + 122, 54, 3, K); k.rect(x + 15, y + 123, 52, 1, '#48d868'); });
    win(k, w - 214, h - 58 - 128, 208, 128); c.modes.forEach((m, i) => { const y = h - 158 + i * 24; k.text(m.name, w - 186, y, i ? B : { ...B, c: '#f8b088' }); k.pic(`m:${m.id}`, w - 28, y - 10); if (!i) for (let j = 0; j < 5; j++) k.rect(w - 198 + j, y - 8 + j, 1, 10 - j * 2, '#f8f8f8'); });
    win(k, 0, h - 58, w, 58); k.text(c.modes[0].help, 16, h - 32, B); k.text(c.settings, w - 90, h - 36, B); k.text(c.credits, w - 90, h - 18, B);
  },
};
