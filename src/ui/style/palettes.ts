// Colour sets for the UI style catalogue: flat colours only, shared by all window designs. The same window in another set
// feels like another style (owner, 2026-12-25), so every design can take every set.
export interface Palette {
  /** Outline, frame, its light and dark edge, inner line, body, the body's second tone (plates, slots). */
  o: string; f: string; h: string; s: string; i: string; b: string; d: string;
  /** Words, their flat shadow, and quieter words. */
  t: string; ts: string; m: string;
  /** What is chosen: its fill and the words on it. */
  a: string; at: string;
  /** A title band and the words on it. */
  c: string; ct: string;
}
type Hue = [f: string, h: string, s: string, dark: string];
const HUE: Record<string, Hue> = {
  red: ['#c04434', '#e07858', '#8c2c2c', '#8c2c2c'], blue: ['#3c70c0', '#78a4e4', '#28488c', '#2c5098'], teal: ['#2c9c90', '#68ccb8', '#1c6864', '#1c6864'], green: ['#4c9450', '#88c070', '#306840', '#2c6440'],
  gold: ['#e0a440', '#f8d078', '#a86c28', '#845018'], purple: ['#8458a8', '#b48cd0', '#5c3c80', '#64408c'], grey: ['#b4b8c0', '#d8dce0', '#787c88', '#585c6c'], slate: ['#647088', '#98a4b8', '#444c64', '#48546c'], brown: ['#a07048', '#d0a070', '#6c4830', '#84543c'], white: ['#e8ecf0', '#ffffff', '#a8b0bc', '#50586c'],
};
/** Dark and light bodies: body, second tone, words, shadow, quiet words, outline. */
const BODY: Record<string, [string, string, string, string, string, string]> = {
  Ink: ['#2c2c38', '#3c3c4c', '#f4f4f4', '#14141c', '#a8acbc', '#14141c'],
  Navy: ['#24304c', '#344464', '#f4f4f4', '#101828', '#a4b4d0', '#101828'],
  Black: ['#1c1c20', '#303036', '#f4f4f4', '#000000', '#a4a4ac', '#08080c'],
  White: ['#f8f8f8', '#dce0e8', '#383c48', '#ccd0d8', '#646a7c', '#30343f'],
  Cream: ['#f8f0dc', '#e4d0a4', '#483830', '#dcccac', '#7c6450', '#402c24'],
};
const make = (hue: string, body: string): Palette => {
  const [f, h, s, dark] = HUE[hue], [b, d, t, ts, m, o] = BODY[body], light = body === 'White' || body === 'Cream';
  // (the chosen row: the set's own dark tone under light words, or the bright frame colour under dark words)
  const bright = !light && (hue === 'gold' || hue === 'grey' || hue === 'white');
  return { o, f, h, s, i: light ? '#c8ccd4' : mix(f, b, 0.6), b, d, t, ts, m, a: bright ? f : dark, at: bright ? '#1c1c24' : '#ffffff', ...band(f, s) };
};
/** The frame colour with white words if they can be read on it, else its darker tone, else dark words. */
const band = (f: string, s: string) => { const [c, ct] = ([[f, '#ffffff'], [s, '#ffffff'], [f, '#1c1c24']] as const).find(([x, y]) => contrast(x, y) >= 4.5)!; return { c, ct }; };
export const mix = (a: string, b: string, t: number) => `#${[1, 3, 5].map((k) => Math.round(parseInt(a.slice(k, k + 2), 16) * (1 - t) + parseInt(b.slice(k, k + 2), 16) * t).toString(16).padStart(2, '0')).join('')}`;
/** A pressed button: the chosen colour, well darkened, under light words. */
export const pressed = (p: Palette) => mix(p.a, p.o, 0.62);
/** By name: hue + body, such as 'redInk'. */
export const palette = (id: string): Palette => { const m = /^([a-z]+)([A-Z][a-z]+)$/.exec(id)!; return make(m[1], m[2]); };
export const HUES = Object.keys(HUE), BODIES = Object.keys(BODY);

const lum = (c: string) => [1, 3, 5].map((k) => parseInt(c.slice(k, k + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((a, v, k) => a + v * [0.2126, 0.7152, 0.0722][k], 0);
/** How well words stand out (WCAG; 4.5 is the least for small text). */
export const contrast = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
