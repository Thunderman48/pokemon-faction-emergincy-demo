// 1. Dawn Battle, after Warcraft III's menus: a wide landscape at sunrise with an army ready to march, a big carved
// logo in the sky, and heavy wood and iron plates hanging on chains at the right.
import { bayer, clamp, css, fbm, grass, mixCol, noise, pine, Pix, ridge, rng, type Col } from './paint';
import { column, type Actor, type Frame, type HomeStyle, type State } from './style';

const SKY = [0x1c1c4c, 0x282460, 0x3c3074, 0x583c84, 0x7c448c, 0xa8508c, 0xd06480, 0xec8468, 0xf8ac60, 0xfcd080, 0xfce8a8];
const WOOD: Col[] = [0xa86c3c, 0x8c5430, 0x744428, 0x5c3420], IRON: Col[] = [0xc8d0d8, 0x8890a0, 0x586074, 0x343c50];

/** A flag on a pole, waving. */
export function flag(g: CanvasRenderingContext2D, x: number, y: number, h: number, w: number, c: Col, t: number, pole: Col = 0x3c2820) {
  g.fillStyle = css(pole); g.fillRect(x, y - h, 1, h); g.fillStyle = '#f8e8a0'; g.fillRect(x - 1, y - h - 2, 3, 2);
  const fh = Math.round(w * 0.62);
  for (let i = 0; i < w; i++) { const d = Math.round(Math.sin(t * 4.2 - i * 0.55) * (i / w) * 1.8), s = Math.sin(t * 4.2 - i * 0.55 + 0.8); g.fillStyle = css(mixCol(c, s > 0 ? 0xffffff : 0x000000, Math.abs(s) * 0.22)); g.fillRect(x + 1 + i, y - h + d, 1, fh - (i > w - 4 ? Math.abs(((i - w + 4) * 2)) : 0)); }
}

function scenery(f: Frame, sunX: number, hy: number) {
  const { w, h } = f, p = new Pix(w, h);
  p.ramp(0, hy + 4, SKY, 0.05, 3);
  p.glow(sunX, hy - h * 0.13, w * 0.42, h * 0.36, 0xfcd890, 0.8, 9);
  // long thin clouds, lit from below by the sun
  for (let y = 4; y < hy - 8; y++) for (let x = 0; x < w; x++) { const v = fbm(x / 46, y / 5.5, 21, 4), k = (y / hy) * 0.1; if (v > 0.6 - k + bayer(x, y) * 0.05) { const under = fbm(x / 46, (y + 2) / 5.5, 21, 4) < 0.6 - k; p.set(x, y, mixCol(p.get(x, y), under ? 0xfcc890 : 0x6c3c78, under ? 0.75 : 0.4)); } }
  for (const [x, y, r] of [[sunX, hy - h * 0.13, h * 0.055]]) { p.disc(x, y, r + 1.5, 0xfce8a8); p.disc(x, y, r, 0xfffce0); }
  ridge(p, { y: hy - 1, amp: h * 0.19, scale: w * 0.2, seed: 41, cols: [0xe08c84, 0xa8608c, 0x7c4c84], haze: 0xf0a078, to: hy + 8, light: sunX > w / 2 ? 1 : -1, sharp: 1.6 });
  ridge(p, { y: hy + 5, amp: h * 0.13, scale: w * 0.12, seed: 57, cols: [0xa85c78, 0x744470, 0x503860], haze: 0xc8707c, to: hy + 12, sharp: 1.2 });
  // dark woods at the foot of the hills
  p.glow(sunX, hy - 2, w * 0.24, h * 0.1, 0xfcc880, 0.5, 5);
  const r = rng(5); for (let x = -3; x < w + 4; x += 2 + r() * 3) pine(p, x, hy + 11 + r() * 2, 6 + r() * 8, [0x744860, 0x4c3454, 0x342848], sunX > x ? 1 : -1, (x * 7) | 0);
  return p;
}

export const dawn: HomeStyle = {
  id: 'dawn',
  logo: { top: [0xfffce0, 0xfce890, 0xf8c850, 0xe89830], edge: 0xa85020, side: 0x6c2c1c, rim: 0x241428, shine: 0xffffff, depth: 3 },
  layout({ w, h, px, shape }) {
    const u = (v: number) => Math.ceil(v / px);
    if (shape === 'tall') { const bw = Math.min(w - 16, 120), bh = u(52), y = h - (bh * 4 + 9 + 28); return { logo: { x: Math.round(w * 0.05), y: 12, w: Math.round(w * 0.9) }, buttons: column((w - bw) / 2, y, bw, bh, 3), small: [{ x: 6, y: h - 20, w: 56, h: 16 }, { x: w - 62, y: h - 20, w: 56, h: 16 }], party: { x: 0, y: Math.round(h * 0.36), w, h: y - Math.round(h * 0.36) - 6 } }; }
    const low = shape === 'low', bw = low ? 124 : Math.round(clamp(w * 0.29, 84, 104)), bh = low ? 26 : 21, x = w - bw - (low ? 16 : 12), n = bh * 4 + 15, y = low ? 14 : Math.round(h * 0.33);
    return { logo: { x: low ? 16 : Math.round(w * 0.045), y: low ? 10 : 9, w: Math.round(low ? w * 0.42 : clamp(w * 0.56, 120, 190)) }, buttons: column(x, y, bw, bh, 5), small: [{ x, y: y + n + 7, w: (bw >> 1) - 2, h: low ? 20 : 15 }, { x: x + (bw >> 1) + 2, y: y + n + 7, w: (bw >> 1) - 2, h: low ? 20 : 15 }], party: { x: 0, y: Math.round(h * 0.56), w: x - 8, h: Math.round(h * 0.42) } };
  },
  scene(f, party) {
    const { w, h, shape } = f, tall = shape === 'tall', hy = Math.round(h * (tall ? 0.36 : 0.53)), field = tall ? w : w * 0.66, sunX = Math.round(field * (tall ? 0.5 : 0.6)), p = scenery(f, sunX, hy);
    // the river across the valley, with the sun lying on it
    const ry0 = hy + 12, ry1 = hy + 12 + Math.round(h * 0.09);
    for (let y = ry0; y < ry1 + 10; y++) for (let x = 0; x < w; x++) { const z = (y - ry0) / (ry1 - ry0), g = Math.abs(x - sunX) / (w * (0.06 + z * 0.1)), s = noise(x / (3 + z * 7), y * 1.4, 9); p.set(x, y, g < 1 && s > 0.3 + g * 0.45 ? 0xfcecb0 : s > 0.66 ? 0xe89080 : s > 0.36 ? 0xa86080 : 0x744c7c); }
    // the far bank, and the near hill where the army stands
    const bank = (x: number) => ry1 - 5 + fbm(x / 26, 1, 12) * 13;
    grass(p, bank, h, [0x8c8450, 0x6c7448, 0x506044, 0x3c5040], 31, { blades: 0.6, near: h * 0.9 });
    for (let x = 0; x < w; x++) { const y = Math.round(bank(x)); p.set(x, y - 1, 0xf8d8a8); p.set(x, y, 0xc89c70); p.set(x, y + 1, 0xa07c5c); }
    const hill = (x: number) => { const q = clamp(x / field); return hy + h * (tall ? 0.19 : 0.215) - Math.exp(-(((q - 0.62) / 0.2) ** 2)) * h * 0.05 + (1 - q) * h * 0.02 + fbm(x / 16, 2, 44) * 4 + (tall ? 0 : clamp((x - field) / (w - field)) * h * 0.09); };
    grass(p, hill, h, [0x7c9450, 0x587848, 0x3c5c40, 0x2c4838], 71, { blades: 2.2 });
    // the hill's edge catches the sun
    for (let x = 0; x < w; x++) { const y = Math.round(hill(x)), k = clamp(1 - Math.abs(x - sunX) / (w * 0.5)); p.set(x, y, mixCol(0x8ca058, 0xfce8a0, k)); if (k > bayer(x, y)) p.set(x, y + 1, 0xc8b868); }
    // darker toward the corners, so the eye goes to the light
    p.each((x, y, c) => { const v = clamp((y - h * 0.8) / (h * 0.3)) * 0.5; return v > bayer(x, y) * 0.9 ? mixCol(c, 0x182430, 0.35) : null; });
    const lead = party.find((s) => s === 'kangaskhan') ?? party[3] ?? 'kangaskhan', rest = party.filter((s) => s !== lead && s !== 'regigigas' && s !== 'arceus').slice(0, 7), actors: Actor[] = [], lx = Math.round(field * (tall ? 0.56 : 0.62)), ly = Math.round(hill(lx) + 7);
    actors.push({ species: lead, anim: 'idle', dir: 2, x: lx, y: ly, shadow: 0.45, tint: [0xf89858, 0.1] });
    // two ranks behind the leader, looking the same way: at the enemy over the river
    rest.forEach((s, k) => { const back = k % 2, c = k >> 1, x = lx - 30 - c * 25 - back * 11, y = Math.round((tall ? hill(x) : hill(x)) + 16 + back * 19 + (c % 2) * 3); actors.push({ species: s, anim: 'idle', dir: 2, x: tall ? Math.max(12, Math.min(w - 12, lx - 44 + c * 27 + back * 13)) : x, y: tall ? ly + 24 + back * 19 : y, shadow: 0.4, tint: [0x382850, 0.12] }); });
    // the enemy over the river: small, dark, under red flags
    const r = rng(8), foes: [number, number, number][] = [], ey = ry0 + 1; for (let k = 0; k < 26; k++) foes.push([field * 0.72 + r() * (w * 0.34) * (tall ? 0.6 : 1), ey - r() * 3, r()]);
    // the boards hang from the top of the screen
    if (!tall) { const L = dawn.layout(f), r = L.buttons[0]; for (const q of [0.16, 0.84]) for (let y = 0; y < L.buttons[3].y + 4; y++) link(p, r.x + Math.round(r.w * q), y); for (const s of L.small) for (const q of [0.2, 0.8]) for (let y = L.buttons[3].y + 8; y < s.y + 1; y++) link(p, s.x + Math.round(s.w * q), y); }
    return {
      still: p, actors,
      under(g, t) {
        for (const [x, y, q] of foes) { const b = Math.sin(t * 3 + q * 9) > 0.4 ? 1 : 0; g.fillStyle = '#2c2040'; g.fillRect(x, y - 4 - b, 3, 4); g.fillRect(x - 1, y - 3 - b, 5, 2); }
        for (const q of [0.76, 0.86, 0.95]) flag(g, Math.round(tall ? w * q : lerpX(field, w, q)), ey - 2, 13, 8, 0xe04040, t + q * 9, 0x2c2040);
        const r2 = rng(3); for (let k = 0; k < 14; k++) { const x = sunX + (r2() - 0.5) * w * 0.3, y = ry0 + 2 + r2() * (ry1 - ry0 - 5); if (Math.sin(t * 2.4 + r2() * 20) > 0.5) { g.fillStyle = '#fffce0'; g.fillRect(x | 0, y | 0, 2 + r2() * 4, 1); } }
        // birds in the morning sky
        for (let k = 0; k < 5; k++) { const x = ((t * 5 + k * 9 + w * 0.2) % (w + 40)) - 20, y = hy * 0.62 + (k % 3) * 4 + Math.sin(t + k) * 2, u = Math.sin(t * 7 + k * 2) > 0; g.fillStyle = '#3c2850'; g.fillRect(x | 0, y | 0, 1, 1); g.fillRect((x | 0) - 2, (y | 0) + (u ? -1 : 0), 2, 1); g.fillRect((x | 0) + 1, (y | 0) + (u ? -1 : 0), 2, 1); }
        flag(g, lx - 15, ly - 1, Math.round(h * 0.2), 17, 0x3878d8, t);
      },
      over(g, t) { const r3 = rng(17); for (let k = 0; k < 16; k++) { const s = 4 + r3() * 7, x = (r3() * w + t * s) % w, y = h * 0.62 + r3() * h * 0.36 - ((t * s * 0.3 + r3() * 40) % 30); if (Math.sin(t * 2 + k) > -0.2) { g.fillStyle = 'rgba(252,224,150,0.8)'; g.fillRect(x | 0, y | 0, 1, 1); } } },
    };
  },
  plate(p, k, s) { board(p, k, s); },
  smallPlate(p, k, s) { board(p, k + 9, s, true); },
  text: { size: 0.44, main: 0.44, color: ['#fce8b8', '#fffce8', '#f8d888'], shadow: '@ @ 0 #2c1810', align: 'center', small: '#f0d8a8' },
};
const lerpX = (field: number, w: number, q: number) => field * 0.72 + (w * 0.34) * (q - 0.74) * 4;

/** A plank with iron ends and rivets, hanging on two short chains. */
function board(p: Pix, k: number, s: State, small = false) {
  const { w, h } = p, y0 = 0, r = rng(k * 13 + 5);
  for (let y = y0; y < h - 1; y++) for (let x = 0; x < w; x++) {
    const e = Math.min(x, w - 1 - x, y - y0, h - 2 - y);
    if ((x === 0 || x === w - 1) && (y === y0 || y === h - 2)) continue;
    if (e === 0) { p.set(x, y, 0x24141c); continue; }
    const v = noise(x / 15, y * 0.9, k + 3) * 0.75 + noise(x / 4, y * 2, k + 9) * 0.25, seam = !small && Math.abs(y - (y0 + (h - 1 - y0) * 0.5)) < 0.6;
    let c = WOOD[clamp(Math.floor((v + (bayer(x, y) - 0.5) * 0.18) * 4), 0, 3)];
    if (seam) c = 0x4c2c1c;
    if (y === y0 + 1) c = 0xc88c50; if (y === h - 3) c = 0x44281c;
    if (s === 1) c = mixCol(c, 0xf8b050, 0.3); if (s === 2) c = mixCol(c, 0x201018, 0.3);
    p.set(x, y, c);
  }
  const iw = small ? 4 : 8;
  for (const side of [0, 1]) for (let y = y0 + 1; y < h - 2; y++) for (let i = 1; i < iw; i++) { const cut = i > iw - 3 && (y - y0) % 7 === 3, x = side ? w - 1 - i : i; if (cut) continue; p.set(x, y, i === iw - 1 ? 0x24141c : y === y0 + 1 || i === 1 ? IRON[0] : y > h - 5 ? IRON[3] : IRON[(r() > 0.75 ? 2 : 1)]); }
  if (!small) for (const x of [4, w - 5]) for (const y of [y0 + 4, h - 6]) { p.set(x, y, 0xf0f4f8); p.set(x, y + 1, IRON[3]); }
  if (s === 1) for (let x = 0; x < w; x++) for (const y of [y0, h - 2]) if (x && x < w - 1) p.set(x, y, 0xf8d060);
  if (s === 1) for (let y = y0 + 1; y < h - 2; y++) { p.set(0, y, 0xf8d060); p.set(w - 1, y, 0xf8d060); }
}
/** One pixel row of a chain. */
function link(p: Pix, x: number, y: number) { const q = y % 5; if (q === 4) { p.set(x, y, IRON[1]); p.set(x + 1, y, 0x24202c); return; } p.set(x - 1, y, q === 0 || q === 3 ? 0x24202c : IRON[1]); p.set(x, y, q === 0 || q === 3 ? IRON[0] : 0x24202c); p.set(x + 1, y, q === 0 || q === 3 ? 0x24202c : IRON[2]); }
