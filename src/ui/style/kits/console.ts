// 11 Console, after StarCraft's and Warcraft III's command consoles: one heavy piece of metal along the bottom that rises
// at both ends, with sunken black wells for the map, the selection and the commands. Resources float with no window.
import { box, content, corners, F, type Kit, type Shape, type Style } from './kit';
const K = '#0c0c14', L = '#a0a8b0', M = '#687080', N = '#505868', D = '#343a48';
/** A slab: black edge, light from the top left, plate seams. */
function slab(k: Kit, x: number, y: number, w: number, h: number, s: Shape = box) { k.plate(x, y, w, h, s, [K, L, M], (i, j) => { if (j < 3) return '#8890a0'; if (i % 46 === 0) return D; if (i % 46 === 1) return '#788090'; return j > h - 10 ? N : j % 3 === 2 && (i * 7 + j * 13) % 31 < 9 ? '#606878' : M; }); }
function well(k: Kit, x: number, y: number, w: number, h: number, c = '#080810') { k.rect(x - 2, y - 2, w + 4, h + 4, D); k.rect(x - 1, y - 1, w + 3, h + 3, L); k.rect(x - 1, y - 1, w + 2, h + 2, K); k.rect(x, y, w, h, c); }
const rivet = (k: Kit, x: number, y: number) => { k.rect(x, y, 3, 3, D); k.rect(x, y, 2, 2, '#b8c0c8'); };
const stripes = (k: Kit, x: number, y: number, w: number, h: number) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) k.rect(x + i, y + j, 1, 1, (i + j) % 8 < 4 ? '#d8a820' : '#202028'); };
const G = '#50e850';
export const consoleStyle: Style = {
  id: 'console',
  match(k) {
    const c = content(), { w, h } = k; let x = w - 8;
    for (const r of [...c.res].reverse()) { x -= k.width(r.d, { f: F.vt, o: K }); k.text(r.d, x, 16, { f: F.vt, c: G, o: K }); x -= k.width(r.n, { f: F.vt, o: K }) + 5; k.text(r.n, x, 16, { f: F.vt, c: '#fff', o: K }); x -= 15; k.pic(`i:${r.ic}`, x, 5); x -= 12; }
    k.text(c.time, 8, 16, { f: F.vt, c: '#fff', o: K });
    slab(k, 130, h - 84, w - 300, 90); slab(k, -4, h - 132, 142, 140, corners({ tr: 16, cut: true })); slab(k, w - 186, h - 126, 194, 134, corners({ tl: 16, cut: true })); slab(k, w - 262, h - 104, 82, 110, corners({ tl: 10, cut: true }));
    stripes(k, 8, h - 126, 60, 6); stripes(k, w - 92, h - 120, 78, 6); for (const [a, b] of [[124, h - 100], [124, h - 10], [w - 178, h - 10], [140, h - 78]]) rivet(k, a, b);
    well(k, 10, h - 114, 110, 106); k.map(12, h - 112, 106, 102);
    // the selection: drawn in green lines on black, as on an old monitor
    const X = 146, q = w - 262 - X - 10; well(k, X, h - 72, q, 64); k.pic('p:kangaskhan', X + 4, h - 68, 1, { map: ['#080810', '#0c4018', '#189030', '#50e850'] }); k.text(`${c.hp[0]}/${c.hp[1]}`, X + 24, h - 14, { f: F.vt, c: G, a: 'c' });
    k.text(c.name, X + 54, h - 57, { f: F.vt, c: '#fff' }); c.stats.forEach(([n, v], i) => k.text(`${n} ${v}`, X + 128 + (i ? 0 : 0), h - 58 + i * 14, { f: F.vt, c: '#a0a8b8' }));
    c.squads.forEach((s, i) => { const x0 = X + 54 + i * 34; k.plate(x0, h - 38, 28, 27, box, [i ? '#d8a820' : G], '#080810'); k.pic(`p:${s.sp}`, x0 + 1, h - 37, 1, { src: [7, 5, 26, 25], map: ['#080810', i ? '#584008' : '#0c4018', i ? '#a87818' : '#189030', i ? '#f8d048' : G] }); });
    well(k, w - 252, h - 88, 62, 62, '#101828'); k.pic('p:kangaskhan', w - 241, h - 78, 1); for (let j = 0; j < 62; j += 2) k.rect(w - 252, h - 88 + j, 62, 1, 'rgba(8,8,16,0.35)'); k.rect(w - 252, h - 18, 62, 8, K); k.rect(w - 250, h - 16, Math.round(58 * (c.hp[0] / c.hp[1])), 4, G);
    c.cmds.forEach((m, i) => { const x0 = w - 168 + (i % 3) * 54, y0 = h - 106 + Math.floor(i / 3) * 38; well(k, x0, y0, 48, 32, i === 0 ? '#383010' : '#080810'); k.pic(`i:${m.ic}`, x0 + 12, y0 + 4, 2, { map: i === 5 ? ['#101018', '#282830', '#484850'] : ['#201808', '#685010', '#b89020', '#f8e068'] }); k.text(m.key, x0 + 3, y0 + 11, { f: F.vt, c: '#f8e068' }); });
    well(k, w - 168, h - 26, 156, 18, '#102010'); k.pic('i:build', w - 124, h - 23, 1); k.text(c.build, w - 106, h - 12, { f: F.vt, c: G });
  },
  menu(k) {
    const c = content(), { w, h } = k; k.rect(0, 0, w, h, '#08080c'); for (let y = 0; y < h; y += 4) k.rect(0, y, w, 1, '#101018');
    slab(k, -4, -4, w + 8, 60); slab(k, -4, h - 40, w + 8, 48); slab(k, 24, 44, 236, h - 72, corners({ tl: 14, br: 14, cut: true })); stripes(k, 40, 58, 204, 8); stripes(k, 40, h - 44, 204, 8); well(k, 24, 12, w - 48, 24); k.text(c.title.toUpperCase(), w / 2, 29, { f: F.vt, c: G, a: 'c', gap: 2 });
    c.modes.forEach((m, i) => { const y = 88 + i * 58; well(k, 44, y, 196, 42, i === 0 ? '#383010' : '#080810'); k.pic(`m:${m.id}`, 54, y + 9, 2, { map: ['#201808', '#685010', '#b89020', '#f8e068'] }); k.text(m.name, 88, y + 26, { f: F.vt, c: i === 0 ? '#f8e068' : G }); rivet(k, 30, y + 18); rivet(k, 250, y + 18); });
    slab(k, 284, 76, w - 308, 232, corners({ tr: 14, bl: 14, cut: true })); well(k, 300, 92, w - 340, 150); ['kangaskhan', 'eevee', 'munchlax'].forEach((s, i) => k.pic(`p:${s}`, 308 + i * 80, 110, 2 - (i ? 0 : 0), { src: [0, 0, 38, 40], map: ['#080810', '#0c4018', '#189030', '#50e850'] })); k.text(c.tier, 308, 232, { f: F.vt, c: G }); well(k, 300, 254, w - 340, 40); k.para(c.modes[0].help, 308, 271, w - 356, 14, { f: F.vt, c: '#c8d0d8' });
    [c.settings, c.credits].forEach((t, i) => { well(k, w - 230 + i * 106, h - 28, 96, 20); k.text(t, w - 182 + i * 106, h - 13, { f: F.vt, c: G, a: 'c' }); });
  },
};
