// The logo's own letters, drawn as heavy strokes (100 units tall), so it reads well and looks the same on every device:
// the pixel fonts' C is easily taken for an O.
type G = CanvasRenderingContext2D;
const line = (g: G, ...p: number[]) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let k = 2; k < p.length; k += 2) g.lineTo(p[k], p[k + 1]); g.stroke(); };
const poly = (g: G, ...ps: number[][]) => { g.beginPath(); for (const p of ps) { g.moveTo(p[0], p[1]); for (let k = 2; k < p.length; k += 2) g.lineTo(p[k], p[k + 1]); g.closePath(); } g.fill('evenodd'); };
const oval = (g: G, x: number, y: number, a: number, b: number, from = 0, to = Math.PI * 2, back = false) => { g.beginPath(); g.ellipse(x, y, a, b, 0, from, to, back); g.stroke(); };
const LETTERS: Record<string, [number, (g: G) => void]> = {
  F: [70, (g) => { line(g, 13, 100, 13, 0); line(g, 0, 13, 70, 13); line(g, 13, 53, 60, 53); }],
  A: [98, (g) => poly(g, [0, 100, 34, 0, 64, 0, 98, 100, 70, 100, 64, 80, 34, 80, 28, 100], [40, 59, 58, 59, 49, 28])],
  C: [90, (g) => oval(g, 51, 50, 38, 37, 0.8, Math.PI * 2 - 0.8)],
  T: [84, (g) => { line(g, 0, 13, 84, 13); line(g, 42, 0, 42, 100); }],
  I: [26, (g) => line(g, 13, 0, 13, 100)],
  O: [104, (g) => oval(g, 52, 50, 39, 37)],
  N: [94, (g) => poly(g, [0, 0, 28, 0, 68, 62, 68, 0, 94, 0, 94, 100, 66, 100, 26, 38, 26, 100, 0, 100])],
  S: [84, (g) => { g.beginPath(); g.moveTo(75, 29); g.bezierCurveTo(68, 15, 56, 13, 42, 13); g.bezierCurveTo(8, 13, 8, 44, 40, 49); g.bezierCurveTo(78, 55, 78, 87, 42, 87); g.bezierCurveTo(26, 87, 14, 84, 8, 70); g.stroke(); }],
  P: [80, (g) => { line(g, 13, 100, 13, 0); g.beginPath(); g.moveTo(13, 13); g.lineTo(42, 13); g.bezierCurveTo(74, 13, 74, 58, 42, 58); g.lineTo(13, 58); g.stroke(); }],
  o: [76, (g) => oval(g, 38, 64, 26, 24)],
  k: [72, (g) => { line(g, 13, 100, 13, 0); line(g, 18, 76, 62, 32); line(g, 32, 58, 64, 100); }],
  'é': [80, (g) => { g.lineWidth = 20; oval(g, 40, 65, 29, 25, 0.35, 0.95, true); g.lineWidth = 12; line(g, 16, 67, 76, 67); g.lineWidth = 17; line(g, 34, 25, 56, 5); }],
  m: [114, (g) => { line(g, 13, 100, 13, 30); for (const x of [13, 57]) { g.beginPath(); g.moveTo(x, 66); g.bezierCurveTo(x, 34, x + 44, 34, x + 44, 66); g.lineTo(x + 44, 100); g.stroke(); } }],
  n: [72, (g) => { line(g, 13, 100, 13, 30); g.beginPath(); g.moveTo(13, 66); g.bezierCurveTo(13, 34, 59, 34, 59, 66); g.lineTo(59, 100); g.stroke(); }],
};
const GAP = 10;
/** Whether every letter of a word has been drawn here. */
export const canLetter = (t: string) => [...t].every((c) => LETTERS[c]);
export const lettersWidth = (t: string) => [...t].reduce((a, c) => a + LETTERS[c][0] + GAP, -GAP) / 100;
/** Writes a word with its top left at (x, y), `h` pixels tall. */
export function letters(g: G, t: string, x: number, y: number, h: number) {
  g.save(); g.translate(x, y); g.scale(h / 100, h / 100); g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = 'butt'; g.lineJoin = 'miter';
  for (const c of t) { const [w, draw] = LETTERS[c]; g.lineWidth = c === c.toLowerCase() || c === 'P' ? 25 : 26; draw(g); g.translate(w + GAP, 0); }
  g.restore();
}
