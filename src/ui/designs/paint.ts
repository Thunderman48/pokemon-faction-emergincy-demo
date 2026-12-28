// The painter behind every design: panel edges, plates and patterns drawn pixel by pixel, one art pixel being two screen
// pixels. A panel is a list of lines from the outside in, lit from the top left; CSS stretches its middle (border-image).
export const Z = 4;
export type At = (i: number, j: number) => string;
export function paint(W: number, H: number, at: At): string {
  const c = document.createElement('canvas'); c.width = W * Z; c.height = H * Z;
  const g = c.getContext('2d')!;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const q = at(i, j); if (q) { g.fillStyle = q; g.fillRect(i * Z, j * Z, Z, Z); } }
  return `url(${c.toDataURL()})`;
}

export interface Edge {
  /** Lines from the outside in: on the lit sides, and on the dark ones. '' is see-through. */
  hi: string[]; lo?: string[]; fill?: string;
  /** Corner radius in art pixels, or how much is cut off. */
  r?: number; cut?: boolean;
  /** A hard shadow: its colour, how far right and how far down. */
  drop?: [string, number, number];
  /** The top left corner drawn by hand (its upper right half, mirrored over the diagonal and to the other corners): letters of `ink`; '.' keeps the lines, ' ' is see-through. */
  corner?: string[]; ink?: Record<string, string>; shade?: Record<string, string>;
}
/** A box edge for border-image: `C` art pixels of corner on each side, two of middle. Use with border-image-slice C × 4. */
export function edge(e: Edge, C: number): string {
  const lo = e.lo ?? e.hi, r = e.r ?? 0, [dc, dx, dy] = e.drop ?? ['', 0, 0], N = C * 2 + 2, W = N - dx, H = N - dy;
  const inside = (i: number, j: number): number => {
    if (i < 0 || j < 0 || i >= W || j >= H) return -1;
    const x = Math.min(i, W - 1 - i), y = Math.min(j, H - 1 - j);
    const ch = e.corner?.[y < x ? y : x]?.[y < x ? x : y];
    if (ch === ' ') return -1;
    if (x >= r || y >= r) return Math.min(x, y);
    if (e.cut) return x + y - r + 1 < 0 ? -1 : Math.min(x, y, x + y - r + 1);
    return Math.floor(r - Math.hypot(r - x - 0.5, r - y - 0.5) + 0.35);
  };
  return paint(N, N, (i, j) => {
    const d = inside(i, j);
    if (d < 0) { if (dc) for (let a = 0; a <= dx; a++) for (let b = 0; b <= dy; b++) if ((a || b) && inside(i - a, j - b) >= 0) return dc; return ''; }
    const x = Math.min(i, W - 1 - i), y = Math.min(j, H - 1 - j), top = j < H / 2, left = i < W / 2, lit = y <= x ? top : left;
    const ch = e.corner?.[y < x ? y : x]?.[y < x ? x : y];
    if (ch && ch !== '.') return (e.shade && (!top || !left) ? e.shade[ch] : undefined) ?? e.ink![ch];
    return (lit ? e.hi : lo)[d] ?? e.fill ?? '';
  });
}
/** A plate of one fixed height, for shapes whose ends can't be stretched: left end, a middle that repeats, right end. */
export function plate(name: string, H: number, L: number, R: number, at: (x: number, y: number, side: 'l' | 'm' | 'r') => string): Record<string, string> {
  return { [`--${name}-l`]: paint(L, H, (i, j) => at(i, j, 'l')), [`--${name}-m`]: paint(2, H, (_, j) => at(0, j, 'm')), [`--${name}-r`]: paint(R, H, (i, j) => at(i, j, 'r')) };
}

/** A word in hard pixels (nothing blurred): the font drawn small, every pixel on or off, with a shadow below it. */
export async function snapText(text: string, font: string, px: number, top: string, low: string, shadow: string): Promise<string> {
  await Promise.race([document.fonts.load(font), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  const m = document.createElement('canvas').getContext('2d')!; m.font = font;
  const c = document.createElement('canvas'), w = c.width = Math.ceil(m.measureText(text).width) + 6, h = c.height = Math.ceil(px * 1.3) + 4;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.font = font; g.textBaseline = 'top'; g.fillText(text, 2, 2);
  const a = g.getImageData(0, 0, w, h).data, on = (i: number, j: number) => i >= 0 && j >= 0 && a[(j * w + i) * 4 + 3] > 110;
  g.clearRect(0, 0, w, h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = on(i, j) ? (j < px * 0.62 ? top : low) : on(i - 1, j - 1) || on(i, j - 1) || on(i - 1, j) ? shadow : ''; if (q) { g.fillStyle = q; g.fillRect(i, j, 1, 1); } }
  return c.toDataURL();
}
