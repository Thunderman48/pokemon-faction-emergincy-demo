// The living portrait (StarCraft's talking heads, Pokémon's battle platform): the selected Pokémon's own sprite, idling on a
// small platform, attacking when it attacks. Drawn at a whole number of screen pixels per art pixel.
import type { Squad } from '../../sim/world';
import { frameAnchor, type AnimInfo, type SpeciesSprites } from '../../sprites/pmd';
import type { SkinId } from './index';

/** Platform: rim, top, light. */
const GROUND: Record<SkinId, [string, string, string]> = { guild: ['#23324f', '#3a5480', '#5577ad'], council: ['#7d5a24', '#c79a45', '#ecca7c'], gear: ['#2f8f52', '#58c274', '#8fe09a'] };
/** Down and to the left: towards the words beside it. */
const ROW = 7;

export class LivingPortrait {
  readonly el = document.createElement('canvas');
  private t = 0;
  private last = '';
  constructor(private skin: SkinId, w: number, h: number) { this.el.width = w; this.el.height = h; this.el.className = 'm-live'; }

  draw(sp: SpeciesSprites | undefined, s: Squad, dt: number, tick: number) {
    this.t += dt;
    const hit = s.members.some((m) => m.atkStart >= 0 && tick - m.atkStart < 22), a: AnimInfo | undefined = sp && (hit ? sp.anims.attack : sp.anims.idle);
    if (!sp || !a) { this.clear(); return; }
    let left = this.t % Math.max(0.01, a.total), f = 0;
    while (f < a.frames - 1 && left >= a.durations[f]) left -= a.durations[f++];
    const key = `${sp.key}|${hit}|${f}`;
    if (key === this.last) return;
    this.last = key;
    const g = this.el.getContext('2d')!, W = this.el.width, H = this.el.height, tall = sp.box.bottom - sp.box.top, wide = sp.box.right - sp.box.left;
    const k = Math.max(2, Math.min(4, Math.floor(Math.min((H * 0.8) / Math.max(8, tall), (W * 0.92) / Math.max(8, wide)))));
    const cx = Math.round(W / 2), fy = Math.round(H * 0.8);
    g.clearRect(0, 0, W, H); g.imageSmoothingEnabled = false;
    this.platform(g, cx, fy, k, Math.min(Math.floor(W / 2 / k) - 1, Math.round(wide * 0.62) + 4));
    const row = Math.min(ROW, Math.round(a.img.height / a.fh) - 1), [ax, ay] = frameAnchor(a, row, f, 0.12);
    g.drawImage(a.img, f * a.fw, row * a.fh, a.fw, a.fh, Math.round(cx - (a.fw / 2 + ax) * k), Math.round(fy - (a.fh / 2 + ay) * k), a.fw * k, a.fh * k);
  }
  private platform(g: CanvasRenderingContext2D, cx: number, cy: number, k: number, r: number) {
    const [rim, top, light] = GROUND[this.skin], q = Math.max(3, Math.round(r * 0.34));
    for (let j = -q; j <= q + 2; j++) for (const [dy, c, n] of [[2, rim, 0], [0, top, 0], [0, light, 3]] as const) {
      const y = j - dy; if (Math.abs(y) > q - n) continue;
      const w = Math.round((r - n * 1.6) * Math.sqrt(Math.max(0, 1 - (y / (q - n + 0.4)) ** 2)));
      if (c === light && y > -1) continue;
      g.fillStyle = c; g.fillRect(cx - w * k, cy + j * k, w * 2 * k, k);
    }
  }
  clear() { if (!this.last) return; this.last = ''; this.el.getContext('2d')!.clearRect(0, 0, this.el.width, this.el.height); }
}
