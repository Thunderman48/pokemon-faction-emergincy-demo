// Design 6, after the Game Boy Advance Fire Emblems: blue striped windows edged in tan and gold, silver wavy plates,
// a tan picture frame, health as a fine comb, green marble behind it all.
import type { Design } from './index';
import { edge, paint } from './paint';
import './emblem.css';

const D = '#302818';
const gold = (fill: string | undefined) => edge({ hi: [D, '#f8f0c0', '#c8b070', '#786038'], lo: [D, '#c8b070', '#988048', '#786038'], ...(fill ? { fill } : {}), r: 1 }, 6);
/** Silver plate with a scalloped rim. */
const silver = (fill: string) => paint(18, 18, (i, j) => {
  const x = Math.min(i, 17 - i), y = Math.min(j, 17 - j), wave = Math.min(x, y), along = y < x ? i : j, b = along % 4 < 2 ? 0 : 1;
  if (x + y < 3) return ''; if (wave < b) return ''; if (wave === b || x + y === 3) return '#383050'; if (wave === b + 1) return j < 9 ? '#f0f0f8' : '#b8b8d0'; if (wave < 4) return wave === 3 ? '#8078a8' : '#d0d0e4'; return fill;
});
const noise = (i: number, j: number) => { const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return v - Math.floor(v); };
const parch = (hi: string, mid: string, lo: string, line = '#483818') => edge({ hi: [line, hi, mid], lo: [line, lo, mid], fill: mid, r: 1 }, 5);
export const emblem: Design = {
  id: 'emblem',
  art: () => ({
    '--win': gold(undefined), '--frame': gold('#7088a8'), '--silver': silver('#6068c0'),
    '--blue': paint(4, 4, (i, j) => (j % 2 ? '#4a50b4' : (i + j) % 4 === 0 ? '#6068cc' : '#565cc2')), '--red': paint(4, 4, (i, j) => (j % 2 ? '#8c2838' : (i + j) % 4 === 0 ? '#b04050' : '#a03444')),
    // green marble: soft veins, no two tiles alike to the eye
    '--marble': paint(64, 64, (i, j) => { const w = Math.PI / 32, v = Math.sin((i + 10 * Math.sin(j * w)) * w * 2) + Math.sin((j * 2 + 9 * Math.sin(i * w * 2)) * w) + noise(i, j) * 0.7; return v > 1.7 ? '#5c9a58' : v > 1 ? '#457e48' : v > -0.6 ? '#356a3c' : '#2a5832'; }),
    '--royal': paint(4, 4, (i, j) => ((i + j) % 4 === 0 || (i - j + 4) % 4 === 0 ? '#1c3488' : '#142870')), '--crim': paint(4, 4, (i, j) => ((i + j) % 4 === 0 || (i - j + 4) % 4 === 0 ? '#901828' : '#78101c')),
    '--key': parch('#fff8d8', '#e0d0a0', '#a89058'), '--key-hi': parch('#ffffff', '#f4e8c0', '#c0a868'), '--key-on': parch('#ffffff', '#f8d058', '#b07818'), '--key-off': parch('#a8a890', '#8c8c78', '#686858'), '--go': parch('#ffc0a0', '#c02838', '#701020'),
    '--cell': parch('#d0e0f8', '#7088a8', '#486080'), '--cell-on': parch('#fff8c0', '#f0c040', '#a87818'), '--cell-foe': parch('#f8d0c0', '#b06058', '#783028'),
    '--row': edge({ hi: ['#181838', '#d8c890', '#2848a8'], lo: ['#181838', '#988048', '#2848a8'], fill: '#2848a8', r: 1 }, 5), '--row-on': edge({ hi: ['#181838', '#fff8c0', '#3868d8'], lo: ['#181838', '#c8a848', '#3868d8'], fill: '#3868d8', r: 1 }, 5), '--row-off': edge({ hi: ['#202820', '#98a088', '#58705c'], lo: ['#202820', '#687858', '#58705c'], fill: '#58705c', r: 1 }, 5),
    '--hand': paint(16, 11, (i, j) => { const r = ['.....kkkk.......', '..kkkwwwwkkkkkk.', '.kbbkwwwwwwwwwwk', 'kbbbkwwwwwwwwwwk', 'kbbbkwwwwwkkkkk.', 'kbbbkwwwwgwwk...', 'kbbbkwwwwkkkk...', 'kbbbkwwwwgwk....', '.kbbkgwwwkkk....', '..kkkkgggwk.....', '.....kkkkk......'][j][i]; return ({ k: '#302818', w: '#f8f0d8', g: '#c8b890', b: '#c03038' } as Record<string, string>)[r] ?? ''; }),
  }),
  symbols: { line: '#302818', hi: ['#ffffff', 0.4], lo: ['#302818', 0.25], tint: ['#c8a868', 0.08] },
  bars: { rim: 0xf8f0c0, frame: 0x302818, empty: 0x181838, green: [0xd8f8b0, 0x50c850], yellow: [0xf8f0b0, 0xf0c030], red: [0xf8c0a0, 0xe04830] },
};
