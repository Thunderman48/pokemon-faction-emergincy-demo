// Design 11, after Loop Hero: cracked grey stone round dark red cloth, items on flat blue, orange and sand squares.
import type { Design } from './index';
import { edge, paint, snapText } from './paint';
import './loop.css';

const K = '#100c0a';
const noise = (i: number, j: number) => { const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return v - Math.floor(v); };
// a corner of the stone frame: a black seam with a small leaf of the lighter stone
const CORNER = [
  'KKKKKKKKKKKKKK',
  ' KLLLLLLLLLLLL',
  '  LSSSSSSSSSSS',
  '   SKKSSKSSSSS',
  '    KLLKLKKKKK',
  '     LKLKKKKKK',
];
const stone = (fill?: string) => edge({ hi: [K, '#a4a8a6', '#74797c', '#74797c', K], lo: [K, '#565a5e', '#686c70', '#74797c', K], ...(fill ? { fill } : {}), corner: CORNER, ink: { K, L: '#b8bab0', S: '#74797c' }, shade: { L: '#8a8e8c', S: '#686c70' } }, 14);
const tile = (hi: string, mid: string, rim = '#a4a8a6') => edge({ hi: [rim, K, hi, mid], lo: [rim, K, mid, mid], fill: mid }, 6);
const names = new Map<string, Promise<string>>();
export const loop: Design = {
  id: 'loop',
  art: () => ({
    '--win': stone(),
    '--slab': edge({ hi: [K, '#a4a8a6', '#74797c'], lo: [K, '#4c5054', '#74797c'], fill: '#74797c', r: 2, cut: true }, 6), '--slab-hi': edge({ hi: [K, '#e0d8a8', '#98946c'], lo: [K, '#5c583c', '#98946c'], fill: '#98946c', r: 2, cut: true }, 6),
    // rock with cracks, chips and a little rust
    '--rock': paint(64, 64, (i, j) => { const n = noise(i, j), crack = Math.abs(((i * 3 + 7 * Math.round(Math.sin(j / 5) * 3)) % 97) - 20) < 1 && j > 14 && j < 40; return crack ? '#4c5054' : n > 0.992 ? '#9c5a30' : n > 0.975 ? '#8a8e90' : n < 0.02 ? '#5c6064' : j % 2 ? '#74797c' : '#70757a'; }),
    '--cloth': paint(32, 32, (i, j) => { const n = noise(i + 40, j); return n > 0.985 ? '#8a3a24' : n < 0.015 ? '#4a120c' : j % 2 ? '#671e16' : '#6c2018'; }),
    '--key': tile('#8a8e90', '#606468'), '--key-hi': tile('#d8d0a0', '#a09870', '#e8e0b8'), '--key-on': tile('#fff0b0', '#d8a840', '#fff8d8'), '--key-off': tile('#585c60', '#4c5054', '#74797c'), '--go': edge({ hi: [K, '#f0c878', '#b88830'], lo: [K, '#684408', '#b88830'], fill: '#b88830', r: 2, cut: true }, 6),
    '--blu': tile('#70a8d8', '#4a84b8'), '--ora': tile('#f09048', '#d06420'), '--snd': tile('#e8cc90', '#c8a468'), '--grn': tile('#a8b858', '#7c9030'),
    '--cell': tile('#8a8e90', '#606468'), '--cell-on': tile('#f0d890', '#c8a040', '#f8ecc0'), '--cell-foe': tile('#c05838', '#8a2c18'), '--row': edge({ hi: [K, '#a4a8a6', '#70757a'], lo: [K, '#4c5054', '#70757a'], fill: '#70757a' }, 6), '--row-on': edge({ hi: [K, '#e0d8a8', '#98946c'], lo: [K, '#5c583c', '#98946c'], fill: '#98946c' }, 6), '--row-off': edge({ hi: [K, '#5c6064', '#484c50'], lo: [K, '#383c40', '#484c50'], fill: '#484c50' }, 6),
    // the thin line under a heading, with its knot in the middle
    '--knot': paint(40, 6, (i, j) => { const x = Math.abs(i - 19.5), y = Math.abs(j - 2.5); return x + y * 1.6 < 4 ? '#d8c890' : (x > 4 && x < 9 && Math.abs(y - (x - 4) / 3) < 0.6) || (y < 0.6 && x > 9) ? '#a89868' : ''; }),
  }),
  letter: (text) => { let p = names.get(text); if (!p) names.set(text, (p = snapText(text.toUpperCase().replaceAll(' ', '  '), "600 14px 'Pixelify Sans', 'D11B'", 14, '#f4eedc', '#d0c4a4', K))); return p; },
  symbols: { line: K, hi: ['#f8f0d0', 0.35], lo: [K, 0.35], tint: ['#8a7c60', 0.18] },
  bars: { rim: 0x100c0a, frame: 0x74797c, empty: 0x100c0a, green: [0xc0cc70, 0x889c30], yellow: [0xf0d8a0, 0xd8a840], red: [0xf0a888, 0xc83c20] },
};
