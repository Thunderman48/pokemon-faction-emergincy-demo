// The map as the ready screen shows it: the land from above with its cliffs shaded, both starts, the capture points and
// the resources (StarCraft II's and Age of Empires IV's lobby maps).
import type { GameMap } from '../sim/map';
import { Ground, Prop } from '../sim/map';
import { TEAM_COLORS } from '../views/rings';

const GROUND: Record<number, number> = { [Ground.Grass]: 0x68b878, [Ground.TallGrass]: 0x3c9058, [Ground.Flowers]: 0x98c080, [Ground.Dirt]: 0xd0a868, [Ground.Paved]: 0xc0c0c8, [Ground.Sand]: 0xe8d498, [Ground.Shallow]: 0x88c8f0, [Ground.Water]: 0x4078d0, [Ground.Bridge]: 0x986840 };
const TREE = [0x307848, 0x205c48, 0xd08038];

export function drawMap(canvas: HTMLCanvasElement, def: { map: GameMap; bases?: { x: number; y: number }[]; points?: { x: number; y: number }[] }, team = 0) {
  const m = def.map, p = m.play, w = p.x1 - p.x0, px = w > 100 ? 3 : 4;
  canvas.width = canvas.height = w * px;
  const g = canvas.getContext('2d')!, img = g.createImageData(w * px, w * px), d = img.data;
  const at = (i: number, j: number) => (m.inside(i, j) ? m.level[m.idx(i, j)] : 0), ramp = (i: number, j: number) => m.inside(i, j) && m.ramp[m.idx(i, j)] >= 0;
  for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) {
    const x = i + p.x0, y = j + p.y0, k = m.idx(x, y), L = m.level[k], tree = m.prop[k] === Prop.Tree, c = tree ? TREE[m.sub[k]] ?? TREE[0] : m.prop[k] === Prop.Rock ? 0x787888 : m.prop[k] === Prop.Bush ? 0x5868d8 : GROUND[m.ground[k]];
    for (let v = 0; v < px; v++) for (let u = 0; u < px; u++) {
      let f = (tree && (v === px - 1 || u === px - 1) ? 0.82 : 1) * (1 + 0.11 * L);
      // a cliff casts its shade on the lower ground in front of it, and has a light rim on top
      if (!ramp(x, y)) { if (v < 2 && at(x, y - 1) > L && !ramp(x, y - 1)) f *= 0.5; else if (u < 1 && at(x - 1, y) > L && !ramp(x - 1, y)) f *= 0.62; else if ((v === px - 1 && at(x, y + 1) > L && !ramp(x, y + 1)) || (u === px - 1 && at(x + 1, y) > L && !ramp(x + 1, y))) f *= 0.8; }
      const o = ((j * px + v) * w * px + i * px + u) * 4;
      d[o] = Math.min(255, (c >> 16) * f); d[o + 1] = Math.min(255, ((c >> 8) & 255) * f); d[o + 2] = Math.min(255, (c & 255) * f); d[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
  for (const q of def.points ?? []) {
    const x = (q.x - p.x0 + 0.5) * px, y = (q.y - p.y0 + 0.5) * px, r = 9;
    for (const [z, col] of [[r + 3, '#202838'], [r, '#d878f0'], [r - 4, '#f8e0ff']] as const) { g.fillStyle = col; g.beginPath(); g.moveTo(x, y - z); g.lineTo(x + z, y); g.lineTo(x, y + z); g.lineTo(x - z, y); g.fill(); }
  }
  (def.bases ?? []).forEach((b, t) => {
    const x = Math.round((b.x - p.x0 + 0.5) * px), y = Math.round((b.y - p.y0 + 0.5) * px), r = 13;
    g.fillStyle = '#202838'; g.fillRect(x - r - 3, y - r - 3, r * 2 + 6, r * 2 + 6);
    g.fillStyle = '#f8f8f0'; g.fillRect(x - r, y - r, r * 2, r * 2);
    g.fillStyle = css(TEAM_COLORS[t]); g.fillRect(x - r + 3, y - r + 3, r * 2 - 6, r * 2 - 6);
    if (t === team) { g.fillStyle = '#f8f8f0'; g.fillRect(x - 3, y - 3, 6, 6); }
  });
}
