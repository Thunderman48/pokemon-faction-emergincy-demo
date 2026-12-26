// The edges of panels and buttons for the pixel styles, painted pixel by pixel (two screen pixels to one). A panel is a list
// of lines from the outside in, lit from the top left, with one drawn corner; CSS stretches the middle (border-image).
import type { LookId } from './index';

type At = (i: number, j: number) => string;
const Z = 4;
function paint(N: number, at: At): string {
  const c = document.createElement('canvas'); c.width = c.height = N * Z;
  const g = c.getContext('2d')!;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const col = at(i, j); if (col) { g.fillStyle = col; g.fillRect(i * Z, j * Z, Z, Z); } }
  return `url(${c.toDataURL()})`;
}
interface Panel {
  /** Lines from the outside in: on the lit sides (top, left) and on the dark ones. '' is see-through. */
  hi: string[]; lo: string[]; fill: string;
  /** The top left corner's upper right half (mirrored over its diagonal and to the other corners); '.' keeps the lines. */
  corner?: string[]; ink?: Record<string, string>;
  /** The same colours in the shade, for the bottom and right corners. */
  shade?: Record<string, string>;
  /** How far the words stand in from the edge, in screen pixels. */
  inset?: number;
  /** Cuts the bottom right corner off (Into the Breach). */
  cut?: number;
}
function panel(p: Panel): Record<string, string> {
  const C = Math.max(p.corner?.length ?? 0, p.hi.length, p.cut ?? 0) + 1, N = C * 2 + 2;
  const url = paint(N, (i, j) => {
    const x = Math.min(i, N - 1 - i), y = Math.min(j, N - 1 - j), top = j < N / 2, left = i < N / 2, d = Math.min(x, y), lit = y <= x ? top : left;
    if (p.cut && !top && !left) { const q = x + y - p.cut; if (q < 0) return ''; if (q < p.lo.length && q < d) return p.lo[q]; }
    const ch = p.corner?.[y < x ? y : x]?.[y < x ? x : y];
    if (ch && ch !== '.') { if (ch === ' ') return ''; const dark = p.shade && (!top || !left) ? p.shade[ch] : undefined; return dark ?? p.ink![ch]; }
    return (lit ? p.hi : p.lo)[d] ?? p.fill;
  });
  return { '--fr-panel': url, '--fr-panel-s': `${C * Z}`, '--fr-panel-w': `${C * 2}px`, '--fr-inset': `${p.inset ?? p.hi.length * 2 + 2}px`, '--fill': p.fill };
}

type Slot = { rim: string; hi: string; lo: string; fill: string; /** A second line inside: sunken (top) or raised (bottom). */ top?: string; low?: string; /** Corner pixels taken off. */ round?: number; cut?: boolean };
const slot = (s: Slot) => paint(12, (i, j) => {
  const x = Math.min(i, 11 - i), y = Math.min(j, 11 - j), d = Math.min(x, y), lit = y <= x ? j < 6 : i < 6, r = s.round ?? 1;
  if (x + y < r) return '';
  if (s.cut && i < 6 && j > 5) { const q = i + (11 - j); if (q < 2) return ''; if (q === 2) return s.rim; if (q === 3) return s.lo; }
  if (d === 0 || x + y === r) return s.rim;
  if (d === 1) return lit ? s.hi : s.lo;
  if (d === 2) return j === 2 && s.top ? s.top : j === 9 && s.low ? s.low : s.fill;
  return s.fill;
});
/** Normal, pointed at, on, and not available. */
const slots = (n: Slot, hi: Partial<Slot>, on: Partial<Slot>, off: Partial<Slot>) => ({ '--fr-slot': slot(n), '--fr-slot-hi': slot({ ...n, ...hi }), '--fr-slot-on': slot({ ...n, ...on }), '--fr-slot-off': slot({ ...n, ...off }) });

const LOOK: Record<LookId, () => Record<string, string>> = {
  // Songs of Conquest: carved grey stone with a gold stud, round violet-black
  stone: () => ({
    ...panel({ hi: ['#0c0814', '#a39bb0', '#6b647a', '#130d1e', '#19122a'], lo: ['#0c0814', '#565069', '#3d3650', '#130d1e', '#2b2340'], fill: '#211934', inset: 14,
      corner: [' kkkkkkkk', 'kkhhhhhhk', 'khlllllmk', 'khlgglmmk', 'khlgGlmdk', 'khllllmdk', 'khlmmmddk', 'khmmddddk', 'kkkkkkkkk'].map((r) => r + '.'),
      ink: { k: '#0c0814', h: '#d3cddb', l: '#9a92a8', m: '#7d758c', d: '#554d66', g: '#efce86', G: '#a37c3c' }, shade: { h: '#8a8299', l: '#8a8299', m: '#6a6279', d: '#463f56' } }),
    ...slots({ rim: '#0c0814', hi: '#6e6680', lo: '#3a334c', fill: '#171124', top: '#0c0814' }, { hi: '#f3dca0', lo: '#b1864a', fill: '#2b2140' }, { rim: '#2a1604', hi: '#ffe9ad', lo: '#c07a28', fill: '#6b4420' }, { hi: '#3c354b', lo: '#2b2539', fill: '#191426' }),
  }),
  // Sea of Stars: a dark navy plate, one exact light line, a thick dark foot
  sea: () => ({
    ...panel({ hi: ['#05080f', '#6f93bd', '#16243a'], lo: ['#05080f', '#2b4264', '#0d1728'], fill: '#14213a', corner: [' kkk', 'kkhh', 'khhn'], ink: { k: '#05080f', h: '#a9cbe8', n: '#16243a' }, shade: { h: '#35507a' }, inset: 10 }),
    ...slots({ rim: '#05080f', hi: '#35507a', lo: '#22365a', fill: '#0d1729' }, { hi: '#a9cbe8', lo: '#6f93bd', fill: '#1d3a63' }, { hi: '#ffd98a', lo: '#d9963c', fill: '#27568c' }, { hi: '#1b2b47', lo: '#17253d', fill: '#111c31' }),
  }),
  // Stardew Valley: thick planks, a nailed joint at each corner, warm paper inside
  wood: () => ({
    ...panel({ hi: ['#43200d', '#f0b46a', '#d18744', '#bd7434', '#d18744', '#a35a26', '#6b3414', '#d59a58'], lo: ['#43200d', '#c98140', '#b06a2f', '#9c5925', '#b06a2f', '#8a4a1e', '#5a2a10', '#f0c283'], fill: '#f8d49a', inset: 16,
      corner: ['kkkkkkkkkk', 'khhhhhhhhk', 'khoooooomk', 'khosLooomk', 'khoSkooomk', 'khoooooomk', 'khooooommk', 'khoooommdk', 'khmmmmmddk', 'kkkkkkkkkk'].map((r) => r + '.'),
      ink: { k: '#43200d', h: '#ffd08a', o: '#dd9449', m: '#a85f29', d: '#87461c', s: '#f4ead2', S: '#9a8b78', L: '#c9bca6' }, shade: { h: '#e0a059', o: '#c47d3a', m: '#8f4f20' } }),
    ...slots({ rim: '#6b3414', hi: '#fff0cc', lo: '#dba765', fill: '#fbe3b6', low: '#eec488' }, { hi: '#ffffff', lo: '#f0b46a', fill: '#fff3d6' }, { rim: '#43200d', hi: '#fff6c8', lo: '#c7721d', fill: '#ffc95c', low: '#eda63a' }, { rim: '#b27a45', hi: '#eec488', lo: '#e3b478', fill: '#eec48a', low: '#eec48a' }),
  }),
  // Blasphemous: near-black, one fine line of gold, and a chased corner
  gold: () => ({
    ...panel({ hi: ['', '#080506', '#a5813f', '#080506', '#120d11', '#3d2e1a'], lo: ['', '#080506', '#7a5c2a', '#080506', '#120d11', '#2e2214'], fill: '#120d11', inset: 16,
      corner: ['   kkk       ', '  khghk  kkkk', ' khgddgkkgggg', 'khgdkkdggdddd', 'kggkkhkdgkkkk', ' kdkhgdkdgk..', '  kgkdkdkgdk.', '   kdgkkdkdk.', '    kdgdkkk..'],
      ink: { k: '#080506', h: '#ffe9a6', g: '#d3a650', d: '#8a672e' }, shade: { h: '#d3a650', g: '#a5813f', d: '#6a4e22' } }),
    ...slots({ rim: '#080506', hi: '#8a672e', lo: '#5a431e', fill: '#0b070a' }, { hi: '#ffe9a6', lo: '#d3a650', fill: '#241a18' }, { hi: '#ffe9a6', lo: '#d3a650', fill: '#5c1620' }, { hi: '#33281a', lo: '#2a2016', fill: '#0f0a0d' }),
  }),
  // StarCraft: Brood War: bolted steel plates round black screens
  steel: () => ({
    ...panel({ hi: ['#060708', '#a8b1b5', '#727b80', '#5b6469', '#4b5358', '#4b5358', '#2a3033', '#060708', '#1d2326'], lo: ['#060708', '#3d4448', '#4b5358', '#5b6469', '#4b5358', '#40484c', '#7d878c', '#060708', '#1d2326'], fill: '#040606', inset: 20,
      corner: ['   kkkkkkkkk', '  khhhhhhhdk', ' khllllllmdk', 'khllkkkmmmdk', 'khlkshSkmmdk', 'khlkhsSkmmdk', 'khlkSSkkmmdk', 'khmmkkmmmmdk', 'khmmmmmyymdk', 'khmmmmyykkdk', 'khddddddddkk', 'kkkkkkkkkkk.'].map((r) => r + '.'),
      ink: { k: '#060708', h: '#c5cdd0', l: '#838d92', m: '#687278', d: '#3d4448', s: '#e6ecee', S: '#7d878c', y: '#d9b32c' }, shade: { h: '#838d92', l: '#727b80', m: '#5b6469', d: '#2f3539' } }),
    ...slots({ rim: '#060708', hi: '#8a9499', lo: '#3a4145', fill: '#0a0d0e', top: '#040606' }, { hi: '#8df08a', lo: '#3f9c45', fill: '#0d1d10' }, { hi: '#fff08a', lo: '#c99a1d', fill: '#3a3208' }, { hi: '#474f53', lo: '#262b2e', fill: '#0a0c0d' }),
  }),
  // Wargroove: chipped pale stone with a heavy outline, cream inside
  banner: () => ({
    ...panel({ hi: ['#2b2135', '#2b2135', '#f0e9de', '#cfc4b8', '#b3a79f', '#7b6d76'], lo: ['#2b2135', '#2b2135', '#cfc4b8', '#b3a79f', '#94888a', '#7b6d76'], fill: '#f7f0d8', inset: 14,
      corner: ['     kkkkk', '   kkkkkkk', '  kkhhhkhh', ' kkhhllklc', ' kkhlllmcc', 'kkhllcccmm'].map((r) => r + '.'),
      ink: { k: '#2b2135', h: '#fbf6ec', l: '#ddd3c6', c: '#cfc4b8', m: '#94888a' }, shade: { h: '#ddd3c6', l: '#cfc4b8', c: '#b3a79f', m: '#7b6d76' } }),
    ...slots({ rim: '#2b2135', hi: 'rgba(255,255,255,.55)', lo: 'rgba(43,33,53,.34)', fill: '', low: 'rgba(43,33,53,.34)', round: 2 }, { hi: '#ffffff', lo: '#ffffff' }, { hi: '#fff3b0', lo: '#ffce3a', low: '#ffce3a' }, { hi: 'rgba(255,255,255,.3)', lo: 'rgba(43,33,53,.1)', low: '' }),
  }),
  // Into the Breach: flat blue-black, one slate line, one corner cut off
  grid: () => ({
    ...panel({ hi: ['#04070c', '#5a6f91', '#0f1521'], lo: ['#04070c', '#5a6f91', '#0f1521'], fill: '#0f1521', cut: 7, inset: 10 }),
    ...slots({ rim: '#04070c', hi: '#475a78', lo: '#475a78', fill: '#141d2c', round: 0 }, { hi: '#dfe9f7', lo: '#dfe9f7', fill: '#233249' }, { hi: '#ffb52e', lo: '#ffb52e', fill: '#4a3410' }, { hi: '#222d3f', lo: '#222d3f', fill: '#10161f' }),
  }),
  // Black and White: black plates with a cut corner on white squared paper
  gen5: () => ({
    ...panel({ hi: ['#15161b', '#ffffff', '#c9ced6'], lo: ['#15161b', '#ffffff', '#c9ced6'], fill: '#e9ecf0', corner: ['  kk', ' kww', 'kwww', 'kwww'].map((r) => r + '.'), ink: { k: '#15161b', w: '#ffffff' }, inset: 12 }),
    ...slots({ rim: '#0b0c10', hi: '#5d626d', lo: '#33363e', fill: '#24262d', cut: true, round: 0 }, { hi: '#a6e6ff', lo: '#4ab3e6', fill: '#1f6fa8' }, { hi: '#ffd0c8', lo: '#e8503c', fill: '#b52a20' }, { rim: '#9aa1ac', hi: '#c3c8d0', lo: '#b4bac4', fill: '#bcc2cb' }),
  }),
};
export const frames = (l: LookId): Record<string, string> => LOOK[l]();
