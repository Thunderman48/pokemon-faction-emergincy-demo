// The edges of panels and slots: one worked corner per look, the same on everything.
import type { LookId } from './index';

const svg = (s: string) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
/** Northgard's and Age of Empires IV's panels: a dark rim, a light line, a quiet inner line, and a small cut corner. */
function steel() {
  const oct = (o: number, c: number) => `M${c + o} ${o}H${48 - c - o}L${48 - o} ${c + o}V${48 - c - o}L${48 - c - o} ${48 - o}H${c + o}L${o} ${48 - c - o}V${c + o}Z`;
  const corner = (r: number) => `<g transform="rotate(${r} 24 24)"><path d="M4.5 13.5V9L9 4.5H13.5" fill="none" stroke="#8ea6bb"/><path d="M7 11.2V10L10 7H11.2" fill="none" stroke="#4d657b"/></g>`;
  const panel = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><path d="${oct(0.5, 5)}" fill="#18242f" fill-opacity=".97" stroke="#070c12"/><path d="${oct(1.5, 5)}" fill="none" stroke="#647c92"/><path d="${oct(2.5, 5)}" fill="none" stroke="#0e161f"/><path d="${oct(4.5, 4.5)}" fill="none" stroke="#2c3f50"/>${[0, 90, 180, 270].map(corner).join('')}</svg>`;
  return { '--fr-panel': svg(panel), '--fr-panel-s': '14', '--fr-panel-w': '14px' };
}
/** Carved stone corners round a violet-black panel, in pixels (Songs of Conquest), two screen pixels to one. */
function stone() {
  const paint = (N: number, at: (i: number, j: number) => string) => { const Z = 4, c = document.createElement('canvas'); c.width = c.height = N * Z; const g = c.getContext('2d')!; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const col = at(i, j); if (col) { g.fillStyle = col; g.fillRect(i * Z, j * Z, Z, Z); } } return `url(${c.toDataURL()})`; };
  const panel = paint(24, (i, j) => {
    const x = Math.min(i, 23 - i), y = Math.min(j, 23 - j), d = Math.min(x, y), up = j < 12 ? (y <= x || i < 12) : false, lit = d === y ? j < 12 : i < 12;
    if (x + y === 0) return '';
    if (x < 8 && y < 8 && x + y < 13) { // the corner block
      if (d === 0 || x + y === 1) return '#0c0814';
      if (x === 7 || y === 7 || x + y === 12) return '#130d1e';
      if (d === 1) return lit ? '#c3bdcc' : '#6f6880';
      if (x === 6 || y === 6 || x + y === 11) return lit ? '#5a5369' : '#433c53';
      if ((x === 3 || x === 4) && (y === 3 || y === 4)) return x === 3 && y === 3 ? '#e2c27c' : '#a37c3c';
      if (x === 2 && y === 5 || x === 5 && y === 2) return '#6b6479';
      return (i * 7 + j * 5) % 9 === 0 ? '#7d758c' : up ? '#958da3' : '#878096';
    }
    if (d === 0) return '#0c0814';
    if (d === 1) return lit ? '#8f879d' : '#565069';
    if (d === 2) return lit ? '#5f586e' : '#3d3650';
    if (d === 3) return '#130d1e';
    return d === 4 ? (lit ? '#19122a' : '#2b2340') : '#211934';
  });
  const slot = (rim: string, light: string, dark: string, fill: string) => paint(12, (i, j) => { const x = Math.min(i, 11 - i), y = Math.min(j, 11 - j), d = Math.min(x, y), lit = d === y ? j < 6 : i < 6; if (x + y === 0) return ''; return d === 0 ? rim : d === 1 ? (lit ? light : dark) : d === 2 && lit ? '#0f0a19' : fill; });
  return { '--fr-panel': panel, '--fr-panel-s': '32', '--fr-panel-w': '16px', '--fr-slot': slot('#0c0814', '#6e6680', '#3a334c', '#17112400'.slice(0, 7)), '--fr-slot-hi': slot('#0c0814', '#f3dca0', '#b1864a', '#2b2140'), '--fr-slot-on': slot('#2a1604', '#ffe9ad', '#c07a28', '#6b4420'), '--fr-slot-off': slot('#0c0814', '#3c354b', '#2b2539', '#191426') };
}
export const frames = (l: LookId): Record<string, string> => (l === 'strategy' ? steel() : l === 'shaded' ? stone() : {});
