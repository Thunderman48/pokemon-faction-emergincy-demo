// Design 10, after PokéRogue: plum-dark panels in a glowing red frame, six-sided battle plates, slanted grey tabs, and a
// grey dotted board on which the symbols stand free, the chosen one between four corners.
import type { Design } from './index';
import { edge, paint, plate } from './paint';
import './rogue.css';

const P = '#302838';
const hexa = (line: string, fill: string, foot: string) => edge({ hi: [line, fill], lo: [line, foot, foot], fill, r: 11, cut: true }, 12);
const brackets = (c: string, fill = '') => paint(26, 26, (i, j) => { const x = Math.min(i, 25 - i), y = Math.min(j, 25 - j); if (x < 1 || y < 1) return ''; return (x < 3 && y < 9) || (y < 3 && x < 9) ? c : fill; });
export const rogue: Design = {
  id: 'rogue',
  art: () => ({
    '--win': edge({ hi: ['#180810', '#e83820', '#a01818', '#501020', P], lo: ['#180810', '#e83820', '#a01818', '#501020', P], fill: P, r: 2 }, 7),
    '--board': edge({ hi: ['#404048', '#c8c8c8', '#a0a0a0'], lo: ['#404048', '#c8c8c8', '#a0a0a0'], r: 3 }, 6),
    '--dots': paint(4, 4, (i, j) => (i % 4 === 1 && j % 4 === 1 ? '#6c6c6c' : '#888888')),
    '--key': brackets(''), '--key-hi': brackets('#38a0d8', '#ffffff30'), '--key-on': brackets('#e83820', '#ffffff40'), '--key-off': brackets(''),
    '--btn': edge({ hi: ['#180810', '#706078', P], lo: ['#180810', '#201828', P], fill: P, r: 1 }, 6), '--go': edge({ hi: ['#180810', '#ffa088', '#e83820'], lo: ['#180810', '#901010', '#e83820'], fill: '#e83820', r: 1 }, 6),
    '--cell': edge({ hi: ['#181020', '#585068', '#403850'], fill: '#403850', r: 1 }, 6), '--cell-on': edge({ hi: ['#e83820', '#ffb0a0', '#584860'], fill: '#584860', r: 1 }, 6), '--cell-foe': edge({ hi: ['#181020', '#a05050', '#683038'], fill: '#683038', r: 1 }, 6),
    '--row': hexa('#181020', P, '#f0f0f0'), '--row-on': hexa('#e83820', '#483c54', '#ffffff'), '--row-off': hexa('#181020', '#585060', '#888090'),
    // black squared paper with a few teal wires
    '--wire': paint(48, 48, (i, j) => (i === j || i === j + 1 ? '#187068' : i % 8 === 0 || j % 8 === 0 ? '#282830' : '#181820')),
    '--scan': paint(2, 4, (_, j) => (j < 2 ? '#e4e4d8' : '#d0d0c4')),
    ...plate('tab', 14, 2, 12, (x, y, s) => (s === 'r' && x > 11 - Math.floor(y * 0.75) + 0 && y > 0 ? '' : s === 'r' && x > 11 - Math.floor(y * 0.75) ? '' : y < 2 ? '#b0b0b0' : y < 8 ? '#909090' : '#808080')),
  }),
  symbols: { line: '#181020', hi: ['#ffffff', 0.4], lo: ['#181020', 0.25] },
  bars: { rim: 0x181020, frame: 0xf0f0f0, empty: 0x181020, green: [0xa0f8a8, 0x30d048], yellow: [0xf8e8a0, 0xe8b018], red: [0xf8b0a0, 0xe83820] },
};
