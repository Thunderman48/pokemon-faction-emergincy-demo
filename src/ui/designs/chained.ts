// Design 8, after Chained Echoes: near-black blue panels in a thin gold line with curled corners, names on a red ribbon.
import type { Design } from './index';
import { edge, paint, plate } from './paint';
import './chained.css';

const G = '#e89a1c', H = '#ffcf5a', B = '#a8500c', N = '#151b2e', X = '#05070d';
const CURL = [
  '           XXX',
  '  GGGGGHHGGGGG',
  '  GXHHXXXXXXXX',
  '   GXXHXXXNNNN',
  '    GHXHXXNNNN',
  '     XHXXNNNNN',
  '      XXNNNNNN',
];
const swirl = (fill: string) => edge({ hi: [X, G, X], lo: [X, B, X], fill, corner: CURL, ink: { G, H, X, N: fill }, shade: { G: B, H: G } }, 14);
const thin = (line: string, dark: string, fill: string) => edge({ hi: [X, line, fill], lo: [X, dark, fill], fill, r: 1 }, 5);
/** The red ribbon behind a name: a raised middle, folded tails lower down on both sides. */
const ribbon = (name: string, hi: string, a: string, b: string, tail: string) => plate(name, 16, 14, 14, (x, y, side) => {
  if (side === 'm') return y === 0 || y === 13 ? X : y > 13 ? '' : y === 1 ? hi : y === 12 ? hi : y < 7 ? a : b;
  const k = side === 'l' ? 13 - x : x; // from the middle outwards
  if (k < 5) return k === 4 ? (y > 13 ? '' : X) : y === 0 || y === 13 ? X : y > 13 ? '' : y === 1 || y === 12 || k === 3 ? hi : y < 7 ? a : b;
  if (y < 3 || y > 15) return '';
  const notch = Math.min(y - 3, 15 - y) / 2;
  return k > 13 - 4 + notch * -1 + 4 - (3 - Math.min(3, notch)) * 0 && y > 6 && y < 12 && k > 10 ? '' : y === 3 || y === 15 ? X : tail;
});
export const chained: Design = {
  id: 'chained',
  art: () => ({
    '--win': swirl(N), '--line-box': thin(G, B, N),
    '--key': thin('#5a6a96', '#2c3654', '#1d2640'), '--key-hi': thin(H, G, '#3a3020'), '--key-on': thin(H, H, '#6a4a14'), '--key-off': thin('#343c54', '#232a3e', '#10141f'), '--go': thin(H, G, '#8c1420'),
    '--cell': thin('#5a6a96', '#2c3654', '#1d2640'), '--cell-on': thin(H, G, '#4a3a1c'), '--cell-foe': thin('#c03040', '#701420', '#301018'), '--row': thin('#4a5a86', '#232c48', '#12182a'), '--row-on': thin(H, G, '#33291a'), '--row-off': thin('#2c3348', '#1c2234', '#0c1018'),
    ...ribbon('rib', '#e05a52', '#a01c22', '#821218', '#5c0f2a'), ...ribbon('ribf', '#9aa2c8', '#4a5080', '#3a3f6a', '#262a4c'),
    '--dia': paint(6, 6, (i, j) => { const d = Math.abs(i - 2.5) + Math.abs(j - 2.5); return d > 3 ? '' : d > 2 ? X : i + j < 5 ? H : G; }), '--diax': paint(6, 6, (i, j) => { const d = Math.abs(i - 2.5) + Math.abs(j - 2.5); return d > 3 ? '' : d > 2 ? '#5a6a96' : N; }),
  }),
  symbols: { line: '#05070d', hi: ['#ffffff', 0.35], lo: ['#05070d', 0.35] },
  bars: { rim: 0x05070d, frame: 0xe89a1c, empty: 0x151b2e, green: [0x9adcb0, 0x3a9a78], yellow: [0xffe8a0, 0xe8a820], red: [0xffb0a0, 0xd03830] },
};
