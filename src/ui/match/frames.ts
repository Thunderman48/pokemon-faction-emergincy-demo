// The painted edges of the three styles for the remade match interface, pixel by pixel: one art pixel is two screen pixels,
// lit from the top left. Drawn after real screens of Pokémon Mystery Dungeon: Explorers of Sky, Pokémon Conquest and
// HeartGold / SoulSilver (research/Game-UI.md). CSS stretches the middle of each one (border-image).
import type { SkinId } from './index';

const Z = 4;
function paint(W: number, H: number, at: (i: number, j: number) => string): string {
  const c = document.createElement('canvas'); c.width = W * Z; c.height = H * Z;
  const g = c.getContext('2d')!;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const q = at(i, j); if (q) { g.fillStyle = q; g.fillRect(i * Z, j * Z, Z, Z); } }
  return `url(${c.toDataURL()})`;
}

interface Edge {
  /** Lines from the outside in, on the lit sides and on the dark ones. '' is see-through. */
  hi: string[]; lo?: string[]; fill: string;
  /** Corner radius in art pixels. */
  r?: number;
  /** A thick shadow below and to the right (Conquest's keys): its colour and depth. */
  drop?: [string, number];
  /** Corners cut straight instead of round. */
  cut?: boolean;
}
/** A box edge as a border-image: `C` art pixels of corner, two of middle. */
function edge(e: Edge, C: number): string {
  const lo = e.lo ?? e.hi, r = e.r ?? 0, drop = e.drop?.[1] ?? 0, N = C * 2 + 2, body = N - drop;
  const inside = (i: number, j: number): number => {
    if (i < 0 || j < 0 || i >= body || j >= body) return -1;
    const x = Math.min(i, body - 1 - i), y = Math.min(j, body - 1 - j);
    if (x >= r || y >= r) return Math.min(x, y);
    if (e.cut) return x + y - r + 1 < 0 ? -1 : Math.min(x, y, x + y - r + 1);
    return Math.floor(r - Math.hypot(r - x - 0.5, r - y - 0.5) + 0.35);
  };
  return paint(N, N, (i, j) => {
    const d = inside(i, j);
    if (d < 0) { for (let k = 1; k <= drop; k++) if (inside(i - k, j - k) >= 0 || inside(i, j - k) >= 0 || inside(i - k, j) >= 0) return e.drop![0]; return ''; }
    const y = Math.min(j, body - 1 - j), x = Math.min(i, body - 1 - i), lit = y <= x ? j < body / 2 : i < body / 2;
    return (lit ? e.hi : lo)[d] ?? e.fill;
  });
}
/** A plate of one fixed height: two ends and a middle that repeats (a slanted end can't be stretched). */
function plate(H: number, L: number, R: number, at: (x: number, y: number, side: 'l' | 'm' | 'r') => string) {
  return [paint(L, H, (i, j) => at(i, j, 'l')), paint(2, H, (_, j) => at(0, j, 'm')), paint(R, H, (i, j) => at(i, j, 'r'))];
}
const vars = (name: string, l: string[]) => ({ [`--${name}-l`]: l[0], [`--${name}-m`]: l[1], [`--${name}-r`]: l[2] });

/** Conquest's banner: a team colour between two gold lines, its right end leaning. */
function banner(H: number, top: string, bot: string, gold = ['#5b4214', '#ffe9a0', '#c99a3a']) {
  const end = Math.ceil(H / 2);
  const row = (y: number) => (y === 0 || y === H - 1 ? gold[0] : y === 1 ? gold[1] : y === H - 2 ? gold[2] : y < H / 2 ? top : bot);
  return plate(H, 4, end + 5, (x, y, side) => {
    if (side === 'l') return x === 0 ? gold[0] : x === 1 && y > 0 && y < H - 1 ? gold[1] : row(y);
    if (side === 'm') return row(y);
    const lim = end + 1 - Math.floor(y / 2) + 0; // (the slant: one to the left every two rows down)
    if (x < lim) return row(y);
    return x === lim ? (y === 0 || y === H - 1 ? gold[0] : gold[1]) : x === lim + 1 ? gold[2] : x === lim + 2 ? gold[0] : '';
  });
}
/** The dark number tag of a Conquest unit, leaning on its left side. */
const tag = (H: number, fill: string, line: string) => plate(H, H + 2, 1, (x, y, side) => (side !== 'l' ? (y === 0 ? line : fill) : x === H - y ? line : x > H - y ? (y === 0 ? line : fill) : ''));

// Conquest's paper: a faint lattice of diamonds, a few flecks of gold leaf
const lattice = (base: string, line: string, fleck: string) => paint(32, 32, (i, j) => {
  const a = (i + j) % 16, b = (i - j + 64) % 16;
  if ((i * 7 + j * 13) % 211 === 5) return fleck;
  return a === 0 || b === 0 ? line : (a === 8 || b === 8) && (i + j * 3) % 2 === 0 ? line : base;
});
// HeartGold's quiet stripes behind the party plates
const stripes = (a: string, b: string, c: string) => paint(2, 16, (_, j) => (j === 0 ? c : j < 8 ? a : b));

const SKIN: Record<SkinId, () => Record<string, string>> = {
  // Explorers of Sky: black glass in a bright round frame: dark line, colour, white, colour, dark line
  guild: () => {
    const win = (d: string, m: string, w: string, f = 'rgba(15,17,23,.965)') => edge({ hi: [d, m, w, w, m, d], fill: f, r: 5 }, 9);
    const cell = (d: string, m: string, f: string) => edge({ hi: [d, m, d], fill: f, r: 3 }, 5);
    return {
      '--win': win('#173a86', '#5fa0f2', '#f2f8ff'), '--win-foe': win('#7c1626', '#ee6a6a', '#fff1ee'), '--win-s': `${9 * Z}`, '--win-w': '18px', '--win-p': '14px',
      '--well': edge({ hi: ['#2b4f96', '#0a0c12'], fill: '#0a0c12', r: 2 }, 5),
      '--key': cell('#0b1430', '#4270b8', '#1a2338'), '--key-hi': cell('#173a86', '#d9ecff', '#26406f'), '--key-on': cell('#6a4a08', '#ffe36a', '#4a3c12'), '--key-off': cell('#0b1020', '#27334d', '#10141f'),
      '--cell': cell('#0f2a66', '#79b2f5', '#7a94bd'), '--cell-hi': cell('#6a4a08', '#ffe36a', '#8fa6c9'), '--cell-foe': cell('#5a101c', '#ee6a6a', '#b38a8a'), '--sq-s': `${5 * Z}`, '--sq-w': '10px',
      '--go': cell('#10401c', '#8df09a', '#1f7a38'), '--row': cell('#0f2a66', '#79b2f5', 'rgba(20,24,34,.94)'), '--row-off': cell('#0b1020', '#33415f', 'rgba(16,18,26,.94)'), '--paper': 'none',
    };
  },
  // Conquest: gold-flecked paper under dark wood, slanted banners, violet keys with a thick shadow, blue-framed units
  council: () => {
    const key = (o: string, h: string, m: string, l: string) => edge({ hi: [o, h], lo: [o, l], fill: m, r: 2, drop: ['#2e2a3a', 1] }, 5);
    const unit = (o: string, a: string, b: string, f: string) => edge({ hi: [o, a, b, o], lo: [o, b, b, o], fill: f, r: 1 }, 5);
    return {
      '--win': edge({ hi: ['#3c2a14', '#fff2c4', '#c79a45', '#7d5a24'], lo: ['#3c2a14', '#a87a2e', '#c79a45', '#7d5a24'], fill: '', r: 2, cut: true }, 6), '--win-foe': edge({ hi: ['#3a0c10', '#ffd9c0', '#c23a34', '#7a1a1c'], fill: '', r: 2, cut: true }, 6), '--win-s': `${6 * Z}`, '--win-w': '12px', '--win-p': '12px',
      '--well': edge({ hi: ['#5e4520', '#2a2016'], lo: ['#fff6da', '#5e4520'], fill: '#2a2016' }, 5),
      '--key': key('#1c1a52', '#a7a5ff', '#4f4bd6', '#2f2b9a'), '--key-hi': key('#1c1a52', '#ffffff', '#6d6af0', '#3e39b8'), '--key-on': key('#5b4a00', '#fffbd0', '#1f86e8', '#ffe424'), '--key-off': key('#55524c', '#c9c5bb', '#9b978d', '#7a766d'),
      '--cell': unit('#0c2a5e', '#58b0ff', '#1f78dc', '#c9bfa4'), '--cell-hi': unit('#5b4a00', '#fffbd0', '#ffe424', '#e6dcbf'), '--cell-foe': unit('#4c0d10', '#ff9a80', '#d23a34', '#d6bfa4'), '--sq-s': `${5 * Z}`, '--sq-w': '10px',
      '--tile': key('#2f2b9a', '#ffffff', '#ece7fb', '#b9b1ea'), '--tile-hi': key('#5b4a00', '#fffbd0', '#fff9dd', '#ffe424'),
      '--go': key('#0a2e5e', '#9fd8ff', '#1f86e8', '#0f5aa8'), '--row': unit('#0c2a5e', '#58b0ff', '#1f78dc', '#e4d8b8'), '--row-off': unit('#55524c', '#c9c5bb', '#a8a398', '#bdb7a8'),
      '--paper': lattice('#e9dcbd', '#ded0ac', '#f7e7a0'), '--paper-foe': lattice('#e8cdb4', '#dcbda2', '#f7e7a0'),
      ...vars('ban', banner(15, '#2f43b4', '#1d2a86')), ...vars('banf', banner(15, '#b83232', '#8a1b20')), ...vars('tag', tag(7, '#3a2c1c', '#8a6a3a')),
    };
  },
  // HeartGold / SoulSilver: a slate body with cream screens; keys in two tones; green party plates
  gear: () => {
    const key = (o: string, i: string) => edge({ hi: ['#3b3f4c', o, i], lo: ['#3b3f4c', o, i], fill: '', r: 3 }, 5);
    return {
      '--win': edge({ hi: ['#2a2f3b', '#9aa6b8', '#707c90', '#5a6578'], lo: ['#2a2f3b', '#454e60', '#4f596c', '#5a6578'], fill: '#5a6578', r: 4 }, 7), '--win-foe': edge({ hi: ['#3a1a20', '#e09a94', '#b45a58', '#944246'], lo: ['#3a1a20', '#702c32', '#82383c', '#944246'], fill: '#944246', r: 4 }, 7), '--win-s': `${7 * Z}`, '--win-w': '14px', '--win-p': '8px',
      '--box': edge({ hi: ['#4a4e5a', '#8a7a5e', '#4a4e5a'], fill: '#fbfbf2', r: 2 }, 6),
      '--well': edge({ hi: ['#2f3542', '#c8d0c0'], lo: ['#8b97aa', '#ffffff'], fill: '#f3f4e4', r: 3 }, 6),
      '--key': key('#ffffff55', ''), '--key-hi': key('#ffffff', '#ffffff66'), '--key-on': key('#ff5a30', '#ffd0a0'), '--key-off': key('', ''),
      '--cell': key('#a9f0b4', ''), '--cell-hi': key('#ff5a30', '#ffd0a0'), '--cell-foe': key('#ffc0b0', ''), '--sq-s': `${5 * Z}`, '--sq-w': '10px',
      '--go': key('#ffe9a0', ''), '--row': key('#a9f0b4', ''), '--row-off': key('', ''), '--paper': 'none', '--teal': stripes('#74cbdc', '#62bcd0', '#93dbe8'),
    };
  },
};
export const matchFrames = (s: SkinId): Record<string, string> => SKIN[s]();
