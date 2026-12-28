// Design 5, after Pokémon Emerald (and Ruby / Sapphire): the PokéNav. Orange strips, a dotted lilac ground, coloured slabs.
import type { Design } from './index';
import { edge, paint } from './paint';
import './emerald.css';

const SL = '#485068';
/** A slab: a light line on top, a dark foot of two, nothing at the sides. */
const slab = (hi: string, mid: string, lo: string) => paint(12, 12, (_, j) => (j === 0 ? hi : j > 9 ? lo : mid));
const box = (line: string, inner: string, fill: string, r = 2) => edge({ hi: [line, inner, fill], fill, r }, 5);
/** A small Poké Ball for every member of a squad. */
const BALL = ['.kkkkk.', 'krrrrrk', 'krrrrrk', 'kkkwkkk', 'kwwwwwk', 'kwwwwwk', '.kkkkk.'];
const ball = (i: number, j: number, r: string, w: string, k: string) => ({ r, w, k } as Record<string, string>)[BALL[j][i]] ?? '';
export const emerald: Design = {
  id: 'emerald',
  art: () => ({
    '--win': edge({ hi: [SL, '#c8c8d8', '#f8f8f8'], lo: [SL, '#a8a8c0', '#f8f8f8'], fill: '#f8f8f8', r: 1, drop: ['#8878a880', 1, 1] }, 6),
    // the message box of the story: white between two teal ends
    '--cream': edge({ hi: ['#384058', '#a0a078', '#f8f0d0'], fill: '#f8f0d0', r: 1 }, 6),
    '--dots': paint(4, 4, (i, j) => ((i === 1 && j === 1) || (i === 3 && j === 3) ? '#cdbcf0' : '#e8e0f8')),
    '--dial': paint(56, 56, (i, j) => { const x = i - 27.5, y = j - 27.5, d = Math.hypot(x, y), a = Math.abs(x) < 2 || Math.abs(y) < 2 || Math.abs(Math.abs(x) - Math.abs(y)) < 2; return d < 7 ? '#38a8f8' : d < 8.5 ? '#f8f8f8' : d < 10 ? '#b0a0d8' : d > 27.5 ? '' : d > 25.5 || (d > 17 && d < 18.5) ? '#c0b0e4' : a && d > 11 && d < 26 ? '#d2c6ee' : ''; }),
    '--key': slab('#f8f8f8', '#e8e0f8', '#a898c8'), '--key-hi': slab('#ffffff', '#fff4d0', '#e09018'), '--key-on': slab('#fff8c0', '#f8c830', '#b87808'), '--key-off': slab('#c8c0d8', '#b0a8c4', '#9088a8'), '--go': slab('#a0f0b8', '#28b868', '#107840'),
    '--vio': slab('#a090f8', '#6850d0', '#382890'), '--cor': slab('#ffb8a0', '#f86858', '#a83028'), '--grn': slab('#90e8a8', '#28b060', '#107038'), '--gld': slab('#f8e078', '#e8b020', '#986808'), '--gry': slab('#c8c8c8', '#989898', '#606060'),
    '--cell': box(SL, '#ffffff', '#b8d8f8', 1), '--cell-on': box('#e05010', '#fff0a0', '#f8d060', 1), '--cell-foe': box(SL, '#ffffff', '#f8b0a0', 1),
    // the party screen's blue bars
    '--row': edge({ hi: ['#203878', '#90c0f8', '#4880d0'], lo: ['#203878', '#2858a8', '#4880d0'], fill: '#4880d0', r: 1 }, 5), '--row-on': edge({ hi: ['#203878', '#ffffff', '#58b0f0'], lo: ['#203878', '#3078c8', '#58b0f0'], fill: '#58b0f0', r: 1 }, 5), '--row-off': edge({ hi: ['#586080', '#a8b0c8', '#8890b0'], lo: ['#586080', '#7880a0', '#8890b0'], fill: '#8890b0', r: 1 }, 5),
    '--ball': paint(7, 7, (i, j) => ball(i, j, '#f04838', '#f8f8f8', '#383848')), '--ballx': paint(7, 7, (i, j) => ball(i, j, '#c8c0d8', '#d8d0e8', '#8880a0')),
  }),
  symbols: { line: '#383848', hi: ['#ffffff', 0.3], lo: ['#383848', 0.2] },
  keys: { line: '#4030a0a0', shadow: '#00000058', hi: ['#ffffff', 1], lo: ['#d8d0f0', 0.5], ink: ['#ffffff', '#e4dcf8', '#6858a8'] },
  bars: { rim: 0xffffff, frame: 0x384058, empty: 0x687090, green: [0xb0f8c0, 0x38c868], yellow: [0xf8f0a0, 0xf0b020], red: [0xf8b0a0, 0xf04838] },
};
