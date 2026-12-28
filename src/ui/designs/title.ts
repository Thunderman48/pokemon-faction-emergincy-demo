// Design 1, after our own title (src/ui/wordmark.ts): white over light blue with a hard step, navy outline, red rim, shadow.
import { wordmark } from '../wordmark';
import type { Design } from './index';
import { edge, paint } from './paint';
import './title.css';

const NAVY = '#202838', RED = '#e04838', WHITE = '#f8f8f0', BLUE = '#b0c8e8', SHADOW = '#0a0d14';
/** A key like a letter of the logo: the hard step sits in the middle, which border-image can't stretch, so CSS art is a tall picture. */
const letterKey = (rim: string, top: string, low: string) => {
  const N = 14, W = N - 1, H = N - 2;
  return paint(N, N, (i, j) => {
    const x = Math.min(i, W - 1 - i), y = Math.min(j, H - 1 - j), on = (a: number, b: number) => a >= 0 && b >= 0 && a < W && b < H && Math.min(a, W - 1 - a) + Math.min(b, H - 1 - b) >= 1;
    if (!on(i, j)) return on(i - 1, j - 2) || on(i - 1, j - 1) || on(i, j - 2) || on(i, j - 1) ? SHADOW : '';
    const d = Math.min(x, y);
    if (d === 0 || (x === 1 && y === 1 && false)) return rim;
    if (d === 1) return NAVY;
    return j < H / 2 ? top : low;
  });
};
const names = new Map<string, Promise<string>>();
export const title: Design = {
  id: 'title',
  art: () => ({
    '--win': edge({ hi: [RED, NAVY, BLUE, NAVY], lo: [RED, NAVY, '#6d86ae', NAVY], fill: '#232c40', r: 1, drop: [SHADOW, 1, 2] }, 7),
    '--key': letterKey('#7d92b8', WHITE, BLUE), '--key-hi': letterKey(RED, '#ffffff', '#c8dcf6'), '--key-on': letterKey(RED, '#ffe27a', '#f0b030'), '--key-off': letterKey('#3a4763', '#77869f', '#66758f'), '--go': letterKey(WHITE, '#f0604e', '#c93524'),
    '--cell': letterKey('#7d92b8', WHITE, BLUE), '--cell-on': letterKey(RED, '#ffe27a', '#f0b030'), '--cell-foe': letterKey(RED, '#ffd2c8', '#f0a898'),
    // the night of the title screen: two dark blues in a fine diagonal weave
    '--night': paint(16, 16, (i, j) => ((i + j) % 8 === 0 ? '#1f2738' : (i - j + 16) % 16 === 5 ? '#1d2535' : '#1a2130')),
  }),
  symbols: { line: NAVY, hi: ['#ffffff', 0.55], lo: ['#10141c', 0.3] },
  bars: { rim: 0xe04838, frame: 0x202838, empty: 0x10141c, green: [0xc8f8d0, 0x4fd06a], yellow: [0xfff0b0, 0xffc93c], red: [0xffc0b0, 0xff5340] },
  letter: (text, scale) => { const px = scale > 1 ? 18 : 16, k = `${px}|${text}`; let p = names.get(k); if (!p) names.set(k, (p = wordmark(text.replaceAll(' ', '  '), px))); return p; },
};
