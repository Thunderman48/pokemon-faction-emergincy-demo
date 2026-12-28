// Design 2, after Pokémon FireRed and LeafGreen: battle data boxes, the violet-framed menu, the gold-edged message box.
import type { Design } from './index';
import { edge, paint } from './paint';
import './firered.css';

const box = (line: string, a: string, b: string, fill: string) => edge({ hi: [line, a, b, fill], lo: [line, a, b, fill], fill, r: 2 }, 5);
/** The battle data box: dark outline, a light inner line, cream, and a shadow that leans to the right below it. */
const data = (line: string, inner: string, fill: string, shadow: string) => edge({ hi: [line, inner, fill], lo: [line, '#c8c090', fill], fill, r: 2, drop: [shadow, 2, 2] }, 7);
export const firered: Design = {
  id: 'firered',
  art: () => ({
    '--win': edge({ hi: ['#383840', '#706880', '#a8a0c0', '#706880'], lo: ['#383840', '#706880', '#a8a0c0', '#706880'], fill: '#f8f8f8', r: 1 }, 6),
    '--gold': edge({ hi: ['#383840', '#f0d878', '#c8a848', '#ffffff', '#183848'], lo: ['#383840', '#a07828', '#c8a848', '#ffffff', '#183848'], fill: '#285068', r: 2 }, 6),
    '--data': data('#404838', '#ffffff', '#f8f8d8', '#48605080'), '--data-foe': data('#602820', '#ffffff', '#f8e0d0', '#60282080'),
    '--key': box('#a8a0c0', '#ffffff', '#ffffff', '#f8f8f8'), '--key-hi': box('#706880', '#ffffff', '#f0f0ff', '#e8ecfc'), '--key-on': box('#d83020', '#ffffff', '#fff0d8', '#ffe8c0'), '--key-off': box('#c0bcc8', '#e4e4e4', '#dcdcdc', '#d4d4d4'), '--go': box('#602010', '#ff9870', '#e85038', '#d83828'),
    '--cell': box('#404838', '#f8f8d8', '#90c0a0', '#78b090'), '--cell-on': box('#d83020', '#ffffff', '#f8d878', '#f8c848'), '--cell-foe': box('#602820', '#f8e0d0', '#e09880', '#d08068'),
    '--row': box('#404838', '#ffffff', '#f8f8d8', '#f8f8d8'), '--row-on': box('#d83020', '#ffffff', '#fff4c0', '#fff0b0'), '--row-off': box('#a0a090', '#d8d8c8', '#c8c8b8', '#c8c8b8'),
    // the round patch of grass a Pokémon stands on
    '--ground': paint(80, 26, (i, j) => { const x = (i - 39.5) / 38, y = (j - 12.5) / 11.5, d = x * x + y * y; return d > 1 ? '' : d > 0.86 ? '#88c070' : d > 0.72 ? '#a8dc88' : (j + ((i * 7) % 5)) % 9 === 0 ? '#b0e090' : '#b8e898'; }),
  }),
  symbols: { line: '#383840', hi: ['#ffffff', 0.35], lo: ['#404048', 0.22] },
  bars: { rim: 0xf8f8d8, frame: 0x404838, empty: 0x506858, green: [0xb0f8c8, 0x58d080], yellow: [0xf8e8a0, 0xf8c030], red: [0xf8b0a0, 0xf05838] },
};
