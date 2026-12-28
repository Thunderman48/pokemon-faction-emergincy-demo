// Design 12, after Pokémon Red and Blue on the Game Boy: four shades, the double-lined text box with a knob in each
// corner, eight-by-eight letters, the bracket with an arrow under the HP bar.
import type { Design } from './index';
import { edge, paint } from './paint';
import './gameboy.css';

export const SHADES = ['#0c1c14', '#34604c', '#8cb468', '#e4f4c4'];
const [K, D, L, W] = SHADES;
const KNOB = [
  '  KKK.........',
  '  WWWKKKKKKKKK',
  '   WWKWWWWWWWW',
  '    WKKKKKKKKK',
  '     KWWWWWWWW',
];
const box = (a: string, b: string) => edge({ hi: ['', a, b, a, b], fill: b, corner: KNOB, ink: { K: a, W: b } }, 12);
const flat = (line: string, fill: string) => edge({ hi: [line, fill], fill, r: 1 }, 5);
let mapped = false;
/** Pictures in the four shades: an SVG filter over the browser's own (one for the page). */
function shadeFilter() {
  if (mapped) return; mapped = true;
  const col = (k: number) => SHADES.map((s) => (parseInt(s.slice(1 + k * 2, 3 + k * 2), 16) / 255).toFixed(3)).join(' ');
  const lum = '.42 .84 .16 0 -.12 ';
  document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="gb4" color-interpolation-filters="sRGB"><feColorMatrix values="${lum.repeat(3)}0 0 0 1 0"/><feComponentTransfer>${['R', 'G', 'B'].map((c, k) => `<feFunc${c} type="discrete" tableValues="${col(k)}"/>`).join('')}</feComponentTransfer></filter></svg>`);
}
export const gameboy: Design = {
  id: 'gameboy',
  art: () => (shadeFilter(), {
    '--win': box(K, W), '--inv': box(W, K),
    '--key': flat(K, W), '--key-hi': flat(K, L), '--key-on': flat(K, K), '--key-off': flat(D, L), '--go': flat(K, K),
    '--cell': flat(K, W), '--cell-on': flat(K, D), '--cell-foe': flat(W, D), '--row': flat(K, W), '--row-on': flat(K, L), '--row-off': flat(D, L),
    // the floor of the first house: thin slanted lines
    '--floor': paint(8, 8, (i, j) => ((i + j) % 8 === 0 ? L : W)),
    '--rail': paint(12, 5, (i, j) => (i > 2 && i < 8 ? (j === 0 || j === 4 || i === 3 || i === 7 ? K : W) : j === 2 ? K : '')),
    '--arrow': paint(6, 5, (i, j) => (i >= (4 - j) * 1.3 && i - (4 - j) * 1.3 < 6 && j < 5 && !(j < 3 && i > 4) ? K : '')),
    '--ball': paint(6, 6, (i, j) => { const d = Math.hypot(i - 2.5, j - 2.5); return d > 3 ? '' : d > 2 ? K : i + j < 4 ? W : D; }), '--ballx': paint(6, 6, (i, j) => { const d = Math.hypot(i - 2.5, j - 2.5); return d > 3 ? '' : d > 2 ? L : ''; }),
  }),
  symbols: { line: K, hi: ['#ffffff', 0.4], lo: ['#000000', 0.2], shades: SHADES },
  bars: { rim: 0xe4f4c4, frame: 0x0c1c14, empty: 0xe4f4c4, green: [0x34604c, 0x34604c], yellow: [0x34604c, 0x34604c], red: [0x0c1c14, 0x0c1c14] },
};
