// Design 7, after Shovel Knight: black panels between white filigree, eight-bit capitals, health as a row of bubbles.
import type { Design } from './index';
import { edge, paint } from './paint';
import './shovel.css';

const K = '#000000', W = '#fcfcfc';
// one half of a corner; the other half mirrors it (rows: distance from the nearer edge, columns: from the farther one)
const CURL = [
  'WWWWK KKKKKKKK',
  ' WKKWWKWWKKKKK',
  '  WWKKWKKWWWWW',
  '   WWKWKWKKKKK',
  '    WWKKWKKKKK',
  '     KWWKKKKKK',
  '      KKKKKKKK',
];
const fili = (fill: string, ink = W) => edge({ hi: [K, K, ink, K], fill, corner: CURL, ink: { W: ink, K } }, 14);
const cell = (ring: string, fill = K) => edge({ hi: [K, ring, fill], fill, r: 2 }, 5);
/** One bubble of life: full (with its gleam) or an empty ring. */
const bubble = (c: string | null, hi: string) => paint(8, 8, (i, j) => { const d = Math.hypot(i - 3.5, j - 3.5); return d > 3.9 ? '' : d > 2.9 ? W : !c ? K : i + j < 6 && d > 1 ? hi : c; });
export const shovel: Design = {
  id: 'shovel',
  art: () => ({
    '--win': fili(K), '--box': cell(W),
    '--key': cell('#5c7cfc'), '--key-hi': cell('#fcfcfc', '#0c1c5c'), '--key-on': cell('#fcd848', '#503000'), '--key-off': cell('#585858'), '--go': cell('#fcd848', '#883000'),
    '--red': cell('#fc5838'), '--grn': cell('#58d854'), '--gld': cell('#fca044'), '--blu': cell('#3cbcfc'),
    '--cell': cell(W), '--cell-on': cell('#fcd848', '#503000'), '--cell-foe': cell('#fc5838'), '--row': cell('#a8a8a8'), '--row-on': cell('#fcd848', '#281800'), '--row-off': cell('#404040'),
    '--b-red': bubble('#e42800', '#fc9878'), '--b-yel': bubble('#fca000', '#fce0a0'), '--b-grn': bubble('#00a800', '#b8f818'), '--b-blu': bubble('#0078f8', '#a4e4fc'), '--b-no': bubble(null, K),
  }),
  symbols: { line: null, hi: ['#ffffff', 0.55], lo: ['#000000', 0.3] },
  keys: { line: null, hi: ['#ffffff', 0.65], lo: ['#000000', 0.35] },
  bars: { rim: 0x000000, frame: 0xfcfcfc, empty: 0x000000, green: [0xfcb8a0, 0xe42800], yellow: [0xfce0a0, 0xfca000], red: [0xffffff, 0xd800cc] },
};
