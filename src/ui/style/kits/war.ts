// 10 War room, after Advance Wars: Dual Strike (Nintendo's manual): white sheets with a red edge above and a blue one below, black
// brackets round what is chosen, fat leaning letters in colour, ruled lists, tiny labels with a white outline.
import { box, content, F, lean, type Kit, type Style } from './kit';
const K = '#181820', RED = '#e83038', BLU = '#3058b0', RULE = '#e0e4ec';
function sheet(k: Kit, x: number, y: number, w: number, h: number, step = 0) { k.rect(x + 2, y + 2, w, h, 'rgba(16,16,32,0.35)'); k.plate(x, y, w, h, (j, n) => (j === 0 || j === n - 1 ? [2, 2] : j === 1 || j === n - 2 ? [1, 1] : [0, 0]), [], (_, j) => (j < 4 ? RED : j === 4 ? '#f8b0a8' : j > h - 5 ? BLU : j === h - 5 ? '#a8b8e0' : step && (j - 4) % step === 0 ? RULE : '#fcfcf8')); }
function bracket(k: Kit, x: number, y: number, w: number, h: number) { for (const [a, b, p, q] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) { k.rect(p > 0 ? a - 1 : a - 9, b - (q > 0 ? 1 : 2), 10, 3, K); k.rect(p > 0 ? a - 1 : a - 2, q > 0 ? b - 1 : b - 9, 3, 10, K); k.rect(p > 0 ? a : a - 8, q > 0 ? b : b - 1, 8, 1, '#fff'); } }
const FAT = { f: F.bold, it: true, o: '#fff' }, N = { f: F.bold, c: K };
function tag(k: Kit, x: number, y: number, t: string, c: string) { const w = k.width(t, { f: F.silk }) + 6; k.plate(x, y, w, 9, box, [], c); k.text(t, x + 3, y + 7, { f: F.silk, c: '#fff' }); return w; }
/** HP as ten little blocks in a row. */
const hearts = (k: Kit, x: number, y: number, part: number) => { for (let i = 0; i < 10; i++) k.plate(x + i * 8, y, 7, 7, box, [K], i / 10 < part ? (part > 0.5 ? '#50c850' : '#f8b830') : '#d8dce4'); };
export const warStyle: Style = {
  id: 'war',
  match(k) {
    const c = content(), { w, h } = k;
    // the banner: a leaning team stripe with the face on it, and large funds
    k.plate(-14, 4, 214, 36, lean(18), [K, '#fff'], (_, j) => (j < 24 ? RED : '#a81c28')); k.pic('p:kangaskhan', 6, 2, 1, { src: [0, 4, 40, 36] }); k.text(c.res[0].n, 60, 26, { ...FAT, c: '#fff', o: K, z: 2 }); k.pic('i:berry', 142, 10, 1); k.text(c.res[0].d, 140, 34, { ...FAT, c: '#f8e858', o: K }); k.plate(190, 4, 152, 26, lean(12), [K, '#fff'], '#384058'); c.res.slice(1).forEach((r, i) => { const x = 208 + i * 64; k.pic(`i:${r.ic}`, x, 11); k.text(r.n, x + 15, 22, { ...FAT, c: '#fff', o: K }); k.text(r.d, x + 42, 21, { f: F.silk, c: '#f8e858' }); });
    k.text(c.time, w - 12, 28, { ...FAT, c: '#fff', o: K, z: 2, a: 'r' });
    // orders: a ruled list standing in the open
    const X = w - 128, Y = 62; sheet(k, X, Y, 116, 150, 24); c.cmds.forEach((q, i) => { const y = Y + 6 + i * 23.5; k.pic(`i:${q.ic}`, X + 10, y + 5, 1, { dim: i === 5 ? 0.35 : 1 }); k.text(q.name, X + 30, y + 15, { ...N, c: i === 5 ? '#a8acb8' : K }); k.text(q.key, X + 108, y + 13, { f: F.silk, c: '#8890a8', a: 'r' }); }); bracket(k, X + 5, Y + 6, 106, 22);
    sheet(k, X, Y + 162, 116, 32); k.pic('i:build', X + 16, Y + 172); k.text(c.build, X + 36, Y + 184, { ...FAT, c: RED, z: 1 });
    sheet(k, 6, h - 132, 124, 126); k.map(12, h - 124, 112, 110);
    // the unit sheet
    const x = 138, y = h - 116; sheet(k, x, y, 260, 110); k.mon('kangaskhan', x + 35, y + 96, 2); k.rect(x + 68, y + 8, 1, 94, RULE); k.text(c.name, x + 74, y + 24, { ...FAT, c: BLU }); tag(k, x + 210, y + 12, c.tier, BLU); hearts(k, x + 74, y + 32, c.hp[0] / c.hp[1]); k.text(String(c.hp[0]), x + 250, y + 42, { ...FAT, c: K, a: 'r', z: 1 }); c.stats.forEach(([n, v], i) => { const q = x + 74 + i * 60; tag(k, q, y + 48, n, ['#c87820', '#688090', '#409850'][i]); k.text(String(v), q + 28, y + 57, N); }); k.rect(x + 72, y + 63, 182, 1, RULE);
    c.squads.forEach((s, i) => { const q = x + 84 + i * 90; k.pic(`p:${s.sp}`, q - 12, y + 68, 1, { src: [6, 4, 28, 32] }); k.text(s.name, q + 20, y + 80, { f: F.nine, c: K }); for (let z = 0; z < s.n; z++) k.rect(q + 20 + z * 7, y + 86, 5, 7, s.hp > 0.5 ? '#50c850' : '#f8b830'); });
  },
  menu(k) {
    const c = content(), { w, h } = k; k.rect(0, 0, w, h, '#a8d8f0'); for (let i = -h; i < w; i += 40) for (let y = 0; y < h; y++) k.rect(i + y, y, 20, 1, '#b4e0f4'); k.plate(-20, h - 74, w + 40, 60, lean(24), [], '#e8f4fc'); k.text(c.title.toUpperCase(), 14, h - 26, { f: F.bold, c: '#c8e4f4', z: 3, it: true });
    k.plate(70, 22, 340, 32, box, [K], RED); k.text(c.title.toUpperCase(), 240, 44, { ...FAT, c: '#fff', o: '#801018', a: 'c', z: 1, gap: 2 }); sheet(k, 70, 54, 340, 216, 52); const cs = [BLU, '#b89818', '#e04038', '#289878']; c.modes.forEach((m, i) => { const y = 62 + i * 52; k.plate(84, y + 9, 28, 28, box, [K], cs[i]); k.pic(`m:${m.id}`, 92, y + 17); k.text(m.name, 124, y + 33, { ...FAT, c: cs[i], o: '#e8ecf4', z: 2 }); }); bracket(k, 78, 62, 324, 46);
    [['kangaskhan', 470, 160], ['eevee', 520, 200], ['munchlax', 450, 220], ['porygon', 540, 140]].forEach(([s, x, y]) => k.mon(String(s), +x, +y, s === 'kangaskhan' ? 2 : 1)); sheet(k, 70, 286, 450, 44); k.pic('p:kangaskhan', 66, 278, 1); k.text(c.modes[0].help, 122, 312, { f: F.eleven, c: K }); [c.settings, c.credits].forEach((t, i) => { k.plate(w - 190 + i * 92, h - 34, 84, 22, box, [K, '#fff'], i ? '#409850' : BLU); k.text(t, w - 148 + i * 92, h - 19, { f: F.nine, c: '#fff', a: 'c' }); });
  },
};
