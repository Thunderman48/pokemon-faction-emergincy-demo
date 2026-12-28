// Design 3, after Advance Wars (Game Boy Advance): black outline, hard shadow, striped team panels, coloured unit tiles.
import type { Design } from './index';
import { edge, paint } from './paint';
import './advance.css';

const K = '#101018', SH = '#1010186b';
const tile = (hi: string, mid: string, lo: string) => edge({ hi: [K, hi], lo: [K, lo], fill: mid, r: 1, drop: [K, 1, 1] }, 5);
/** Four soft bands, the way the dossiers are striped. */
const stripes = (a: string, b: string) => paint(4, 16, (_, j) => (j % 16 < 7 ? a : j % 16 === 7 || j % 16 === 15 ? '#ffffff30' === a ? a : a : b));
export const advance: Design = {
  id: 'advance',
  art: () => ({
    '--win': edge({ hi: [K, '#ffffff'], lo: [K, '#9c9cd8'], r: 1, drop: [SH, 2, 2] }, 5),
    '--stripe': stripes('#d8dcff', '#c8ccf8'), '--stripe-foe': stripes('#ffe0d0', '#ffd0bc'),
    '--key': tile('#90c0ff', '#3c78f0', '#1c48b0'), '--key-hi': tile('#ffffff', '#5890ff', '#1c48b0'), '--key-on': tile('#ffffc0', '#ffd000', '#c08000'), '--key-off': tile('#d0d0dc', '#9498ac', '#686c80'), '--go': tile('#ffb0a0', '#e83828', '#981810'),
    '--red': tile('#ffb0a0', '#e83828', '#981810'), '--org': tile('#ffe0a0', '#f09830', '#a85c10'), '--grn': tile('#c0f8a0', '#48b838', '#207818'),
    '--cell': tile('#ffffff', '#90c8ff', '#3c78f0'), '--cell-on': tile('#ffffff', '#ffe820', '#c08000'), '--cell-foe': tile('#ffffff', '#ffb8a0', '#e83828'),
    '--row': tile('#ffffff', '#d8dcff', '#9c9cd8'), '--row-on': tile('#ffffff', '#ffe820', '#c08000'), '--row-off': tile('#d0d0dc', '#a8acc0', '#787c90'),
  }),
  symbols: { line: K, hi: ['#ffffff', 0.5], lo: [K, 0.28] },
  keys: { line: K, hi: ['#ffffff', 0.4], lo: ['#8890b8', 0.5], ink: ['#ffffff', '#c4cce8', '#28305c'] },
  bars: { rim: 0x101018, frame: 0x2c6cf0, empty: 0x7c1830, green: [0xfffce0, 0xc8f020], yellow: [0xfffce0, 0xffd800], red: [0xffd0c0, 0xff4020] },
};
