// Design 4, after Moonlighter: a merchant's notebook: stacked cream pages, emerald bookmarks on a spiral, flat tan squares.
import type { Design } from './index';
import { edge, paint } from './paint';
import './moonlighter.css';

const CREAM = '#f1e2c4', EDGE = '#c9ae82', UNDER = '#dcc69c', EM = '#1f9e76', EMD = '#157a5b';
/** Two or three pages lying on one another: the top one, with those below looking out at the right and the bottom, and a nibbled edge. */
const pages = (nib: boolean) => { const N = 18, C = 8; return paint(N, N, (i, j) => {
  const top = i < N - 2 && j < N - 2, x = Math.min(i, N - 3 - i), y = Math.min(j, N - 3 - j);
  if (top && !(x === 0 && y === 0) && !(nib && ((j === 0 && i === 5) || (i === 0 && j === 12)))) return x === 0 || y === 0 ? (i === 0 || j === 0 ? '#fff4dc' : EDGE) : CREAM;
  if (i < N - 1 && j < N - 1 && i > 0 && j > 1) return (i === N - 2 && j % 5 !== 3) || (j === N - 2 && i % 6 !== 2) ? UNDER : EDGE;
  return i > 2 && j > 3 && !(i === N - 1 && j === N - 1) ? '#8a5a4066' : '';
}, ); void C; };
/** A flat square: a slightly lighter inner line, one pixel off each corner. */
const flat = (fill: string, rim: string) => edge({ hi: [rim, fill], lo: [rim, fill], fill, r: 1 }, 5);
export const moonlighter: Design = {
  id: 'moonlighter',
  art: () => ({
    '--win': pages(true), '--page': pages(false),
    // the green page behind the commands, on its spiral
    '--tabs': paint(18, 18, (i, j) => { const x = Math.min(i, 17 - i), y = Math.min(j, 17 - j); if (x + y < 1) return ''; if (i === 17 || j === 17) return '#0f5a43'; if (x === 0 || y === 0) return EMD; return EM; }),
    '--strip': paint(18, 18, (i, j) => { const y = Math.min(j, 17 - j), x = Math.min(i, 17 - i), cut = [3, 2, 1, 2, 1, 0, 1, 0][y] ?? 0; if (x < cut) return ''; return j === 17 || (j === 16 && x > 2) ? EDGE : j === 0 ? '#fff4dc' : CREAM; }),
    '--key': flat('#f1e2c4', '#fff4dc'), '--key-hi': flat('#fff6e0', '#ffffff'), '--key-on': flat('#ffe08a', '#fff6cc'), '--key-off': flat('#cdb890', '#d9c6a0'), '--em': flat(EM, '#34b98d'), '--go': flat('#e8505c', '#ff8a8e'),
    '--cell': flat('#e2cfa8', '#ecdcb9'), '--cell-on': flat('#f6e6c0', '#fff6dc'), '--cell-foe': flat('#efc4b0', '#f8dccb'), '--row': flat(CREAM, '#fff4dc'), '--row-on': flat('#ffe9b0', '#fff6dc'), '--row-off': flat('#b9b48c', '#c6c199'),
    '--grip': paint(28, 28, (i, j) => { const x = Math.min(i, 27 - i), y = Math.min(j, 27 - j); return (x < 2 && y < 8) || (y < 2 && x < 8) || (x < 4 && y < 4 && x + y < 5) ? EMD : ''; }),
    '--zig': paint(12, 6, (i, j) => (Math.abs(i - 5.5) <= 5.5 - j ? '#e2cfa8' : '')),
    '--awning': paint(12, 6, (i, j) => (j < 3 || (Math.abs(i - 5.5) < 5.5 - (j - 2) * 1.3) ? (j < 1 ? EM : i < 1 ? EMD : EM) : '')),
    '--desk': paint(32, 32, (i, j) => { const k = j % 16; return k === 15 ? '#2c2019' : (i + (j > 15 ? 13 : 0)) % 32 === 0 ? '#33251d' : (i * 5 + j * 11) % 47 === 0 ? '#4c382c' : '#443127'; }),
    '--heart': paint(11, 11, (i, j) => { const x = i - 5, y = j - 5, d = Math.hypot(x, y); if (d > 5.4) return ''; const h = ['.xx.xx.', 'xxxxxxx', 'xxxxxxx', '.xxxxx.', '..xxx..', '...x...'][j - 3]?.[i - 2] === 'x'; return h ? '#e8505c' : d > 4.4 ? '#c9ae82' : '#fff4dc'; }),
    '--boot': paint(11, 11, (i, j) => { const d = Math.hypot(i - 5, j - 5); if (d > 5.4) return ''; const h = ['..xx...', '.xx....', 'xxxxx..', '..xx...', '.xx....', '.x.....'][j - 3]?.[i - 2] === 'x'; return h ? '#8a7fd0' : d > 4.4 ? '#c9ae82' : '#fff4dc'; }),
  }),
  symbols: { line: '#6b5443', hi: ['#fff6e0', 0.3], lo: ['#5b4636', 0.25], tint: ['#5b4636', 0.12] },
  keys: { line: '#14694f', hi: ['#7fe0bd', 0.45], lo: ['#14694f', 0.3], ink: ['#2aae85', '#1c8a68', '#fff4dc'] },
  bars: { rim: 0xf1e2c4, frame: 0x6b5443, empty: 0xd9c29c, green: [0x58d0a8, 0x1fa87c], yellow: [0xf8d090, 0xf0a03c], red: [0xf8a0a0, 0xe8505c] },
};
