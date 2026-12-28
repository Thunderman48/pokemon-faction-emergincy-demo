// Design 9, after Pokémon Ranger: the Styler, a red gadget with a glass eye, cells of energy, metal keys and a green list.
import type { Design } from './index';
import { edge, paint } from './paint';
import './ranger.css';

const K = '#282830';
const metal = (hi: string, mid: string, lo: string) => edge({ hi: [K, hi, mid], lo: [K, lo, mid], fill: mid, r: 3 }, 6);
export const ranger: Design = {
  id: 'ranger',
  art: () => ({
    // a white card let into grey metal
    '--win': edge({ hi: [K, '#f0f0f0', '#a8a8b0', '#686870', '#f8f8f8'], lo: [K, '#787880', '#a8a8b0', '#d0d0d8', '#f8f8f8'], fill: '#f8f8f8', r: 2 }, 7),
    '--glass': edge({ hi: [K, '#f0f0f0', '#a8a8b0', K], lo: [K, '#787880', '#a8a8b0', K], r: 2 }, 7),
    // the capsule a name sits in: white between two metal clips
    '--cap': edge({ hi: [K, '#ffffff'], lo: [K, '#d8d8e0'], fill: '#ffffff', r: 3 }, 6),
    '--clock': edge({ hi: [K, '#f8c050', '#f09018', K, '#b8b8b0'], lo: [K, '#b06008', '#f09018', '#f0f0e8', '#b8b8b0'], fill: '#c8c8c0', r: 2 }, 7),
    '--key': metal('#ffffff', '#d8d8e0', '#888898'), '--key-hi': metal('#ffffff', '#f0f0f8', '#9898a8'), '--key-on': metal('#fff0b0', '#f8a828', '#b06008'), '--key-off': metal('#a0a0a8', '#888890', '#686870'), '--go': metal('#ffd880', '#f08818', '#a85000'),
    '--cell': metal('#e0f8a0', '#a8d838', '#508018'), '--cell-on': metal('#fff8c0', '#f8d030', '#b07808'), '--cell-foe': metal('#ffd0b8', '#f07858', '#902818'),
    '--row': edge({ hi: ['#083008', '#50b048', '#207828'], lo: ['#083008', '#0c4814', '#207828'], fill: '#207828' }, 6), '--row-on': edge({ hi: ['#083008', '#b8f080', '#409838'], lo: ['#083008', '#186020', '#409838'], fill: '#409838' }, 6), '--row-off': edge({ hi: [K, '#c0c0c8', '#909098'], lo: [K, '#606068', '#909098'], fill: '#909098' }, 6),
    // red plastic with a seam and a small speaker
    '--red': paint(24, 24, (i, j) => (j === 0 ? '#ff7868' : i % 24 < 12 && j > 9 && j < 16 && i % 3 === 0 && j % 2 === 0 ? '#981818' : j === 23 ? '#c02828' : '#d83030')),
    // the Styler's eye
    '--eye': paint(16, 16, (i, j) => { const x = i - 7.5, y = j - 7.5, d = Math.hypot(x, y); return d > 7.9 ? '' : d > 6.9 ? K : d > 5 ? (x + y < 0 ? '#f8e070' : '#c08818') : d > 4.2 ? K : Math.hypot(x + 1.5, y + 1.5) < 1.2 ? '#ffffff' : d < 1.8 ? '#201878' : x + y < 0 ? '#58a8f8' : '#3050c8'; }),
    '--lens': paint(80, 80, (i, j) => { const x = i - 39.5, y = j - 39.5, d = Math.hypot(x, y); return d < 34 ? (d > 32 ? '#c8d820' : '#f0f060') : Math.abs(x) < 1 || Math.abs(y) < 1 ? '#d8f080' : (i + j) % 4 === 0 ? '#90c828' : '#a0d830'; }),
  }),
  symbols: { line: K, hi: ['#ffffff', 0.45], lo: [K, 0.2] },
  bars: { rim: 0x282830, frame: 0x787880, empty: 0x181820, green: [0xfff8b0, 0xf0d820], yellow: [0xffd8a0, 0xf08818], red: [0xffb0a0, 0xe02828] },
};
