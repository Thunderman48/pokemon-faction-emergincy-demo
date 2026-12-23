// Effects of a match: skills, heals, evolutions, deposits, falling trees, buildings going up and coming down. Drawn with
// the same painter as the attack effects (recipes.ts), so they follow the chosen VFX style. A skill's look is one of a
// few shapes and a colour (src/data/skills.ts: fx, c), made for this game (wiki/UI-and-Art.md).
import { SKILLS, type FxShape } from '../data/skills';
import type { SimEvent, World } from '../sim/world';
import { PLATE_COLOR } from '../views/matchOverlay';
import type { FxHelpers } from './combatFx';
import type { Painter } from './painter';

interface F { k: string; c: number; t0: number; life: number; x: number; y: number; ax: number; ay: number; r: number; seed: number; text?: string }
const TAU = Math.PI * 2;
const rnd = (s: number, k: number) => { const v = Math.sin(s * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); };
const out3 = (f: number) => 1 - (1 - f) ** 3;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (a: number, b: number, t: number) => (Math.round(lerp(a >> 16, b >> 16, t)) << 16) | (Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t)) << 8) | Math.round(lerp(a & 255, b & 255, t));
/** Shapes that fly from the caster to the target, and how long they take. */
const FLY: Partial<Record<FxShape, number>> = { star: 0.28, orb: 0.32, bolt: 0.24, water: 0.24, leaf: 0.3, ice: 0.26, charm: 0.34, dark: 0.3, psychic: 0.3, spark: 0.16, fire: 0.3, debuff: 0.2, sleep: 0.5 };
const MAX = 140;

export class MatchFx {
  private list: F[] = [];
  private seed = 1;

  private add(k: string, c: number, time: number, life: number, x: number, y: number, ax = x, ay = y, r = 0, delay = 0) {
    if (this.list.length > MAX) this.list.shift();
    this.list.push({ k, c, t0: time + delay, life, x, y, ax, ay, r, seed: this.seed++ });
  }

  /** Takes the match's own events; false for those the attack effects draw. */
  handle(e: SimEvent, time: number, h: FxHelpers, w: World, localTeam: number): boolean {
    const px = h.tilePx * Math.SQRT2;
    switch (e.t) {
      case 'skill': {
        if (!h.visible(e.x, e.y) && !h.visible(e.tx, e.ty)) return true;
        const s = SKILLS[e.id], sq = w.squadById.get(e.squadId), sp = sq?.species ?? '', lift = h.lift(0, sp);
        const [ax, ay] = h.at(e.x, e.y, e.z), [tx, ty] = h.at(e.tx, e.ty, e.tz);
        const plate = e.id === 'judgment' && sq?.g ? PLATE_COLOR[w.game!.fx.plateOf(sq)] ?? 0xf8e8a0 : 0;
        const c = plate || (s?.c ?? 0xffffff), shape = s?.fx ?? 'light';
        const area = (e.r || 0) * px, selfOnly = s?.t === 'self';
        if (e.ph === 'cast') {
          if (sq?.members.length && !['dash', 'none'].includes(shape)) for (const m of sq.members.slice(0, 6)) { const [mx, my] = h.at(m.x, m.y, m.z); this.add('charge', c, time, 0.28, mx, my - lift); }
          if (e.id === 'judgment') { for (let k = 0; k < 9; k++) this.add('rise', c, time, 0.9, ax + (rnd(k, 1) - 0.5) * 60, ay - lift, ax, ay - lift, 0, k * 0.03); return true; }
          if (e.id === 'changePlate') { this.add('ringUp', PLATE_COLOR[sq ? w.game!.fx.plateOf(sq) : 'blank'], time, 0.7, ax, ay, ax, ay, 40); return true; }
          if (selfOnly) return true;
          const from = sq?.members.length ? sq.members.slice(0, 4).map((m) => h.at(m.x, m.y, m.z)) : [[ax, ay] as [number, number]];
          if (shape === 'beam') { for (const [mx, my] of from) this.add('beam', c, time, 0.45, tx, ty - 10, mx, my - lift); }
          else if (shape === 'sound') this.add('cone', c, time, 0.55, tx, ty - 8, ax, ay - lift, (s!.do.find((o) => o.o === 'hit' && o.cone) as { cone?: number } | undefined)?.cone ? 4.5 * px : 3.5 * px);
          else if (shape === 'fire' && s!.do.some((o) => o.o === 'hit' && o.cone)) this.add('flameCone', c, time, 0.65, tx, ty - 6, ax, ay - lift, 4.5 * px);
          else if (shape === 'ice' && s!.do.some((o) => o.o === 'hit' && o.cone)) this.add('iceCone', c, time, 0.6, tx, ty - 6, ax, ay - lift, 5 * px);
          else if (FLY[shape] && !area) for (const [k, [mx, my]] of from.entries()) this.add(`fly:${shape}`, c, time, FLY[shape]!, tx + (rnd(k, 3) - 0.5) * 12, ty - 12, mx, my - lift, 0, k * 0.05);
          return true;
        }
        // it lands
        if (e.id === 'judgment') { for (let k = 0; k < 12; k++) { const a = rnd(k, 5) * TAU, r = Math.sqrt(rnd(k, 6)) * area; this.add('fall', c, time, 0.3, tx + Math.cos(a) * r, ty + (Math.sin(a) * r) / 2, tx, ty, 0, k * 0.025); } this.add('boom', c, time, 0.7, tx, ty, tx, ty, area, 0.12); return true; }
        const X = selfOnly ? ax : tx, Y = selfOnly ? ay : ty, delay = !selfOnly && FLY[shape] && !area ? FLY[shape]! : 0;
        const around = (s?.do.find((o) => o.o === 'hit' && o.around) as { around?: number } | undefined)?.around ?? 0;
        if (around) { this.add('boom', c, time, 0.6, ax, ay, ax, ay, around * px); if (shape === 'spark') for (let k = 0; k < 8; k++) this.add('zig', c, time, 0.3, ax + Math.cos((k / 8) * TAU) * around * px, ay + (Math.sin((k / 8) * TAU) * around * px) / 2, ax, ay - lift, 0, k * 0.02); return true; }
        if (area) this.add(shape === 'heal' || shape === 'charm' ? 'ringUp' : 'boom', c, time, 0.6, X, Y, X, Y, area, delay);
        switch (shape) {
          case 'slash': case 'claw': this.add(shape, c, time, 0.32, X, Y - 12, ax, ay - lift); break;
          case 'punch': case 'kick': this.add('smack', c, time, 0.34, X, Y - 12, ax, ay - lift); break;
          case 'bite': this.add('fangs', c, time, 0.32, X, Y - 12); break;
          case 'slam': this.add('boom', c, time, 0.5, X, Y, X, Y, Math.max(area, 26)); this.add('dust', 0xb09868, time, 0.6, X, Y, X, Y, 26); break;
          case 'dash': this.add('smack', c, time, 0.26, X, Y - 10, ax, ay - lift); break;
          case 'heal': case 'buff': case 'shield': case 'light': case 'work': case 'sleep': case 'charm': case 'leaf': case 'water': case 'dig': case 'psychic':
            if (selfOnly || s?.t === 'ally' || s?.t === 'worker') { this.add(shape === 'shield' ? 'dome' : shape === 'dig' ? 'dust' : 'ringUp', c, time, 0.8, X, Y, X, Y, Math.max(area, 24)); this.add('motes', c, time, 0.9, X, Y - 4, X, Y, 22); } else this.add('pop', c, time, 0.35, X, Y - 12, X, Y, 14, delay);
            break;
          default: this.add('pop', c, time, 0.36, X, Y - 12, X, Y, shape === 'orb' || shape === 'beam' ? 22 : 15, delay);
        }
        return true;
      }
      case 'heal': { if (!h.visible(e.x, e.y)) return true; const [x, y] = h.at(e.x, e.y, e.z); this.add('motes', 0x78f088, time, 0.7, x, y - 6, x, y, 16); return true; }
      case 'evolve': {
        if (!h.visible(e.x, e.y)) return true;
        const [x, y] = h.at(e.x, e.y, w.map.heightAt(e.x, e.y));
        if (e.z) { this.add('boom', e.mega ? 0xf8a8e8 : 0xffffff, time, 0.8, x, y, x, y, e.mega ? 80 : 46); this.add('motes', e.mega ? 0x98e8f8 : 0xf8f0b0, time, 1.2, x, y - 10, x, y, 34); }
        return true;
      }
      case 'hitB': { if (!h.visible(e.x, e.y)) return true; const [x, y] = h.at(e.x, e.y, e.z + 0.4); if (rnd(this.seed, 9) < 0.6) this.add('chips', 0xb8a890, time, 0.4, x, y, x, y, 10); return true; }
      case 'build': {
        if (e.team !== localTeam && !h.visible(e.x + e.w / 2, e.y + e.h / 2)) return true;
        const [x, y] = h.at(e.x + e.w / 2, e.y + e.h / 2, w.map.heightAt(e.x + 0.5, e.y + 0.5)), r = e.w * px * 0.7;
        if (e.what === 'destroyed') { this.add('boom', 0xf89030, time, 1, x, y, x, y, r * 1.4); for (let k = 0; k < 14; k++) this.add('dust', k % 3 ? 0x8a7a68 : 0xf0a040, time, 1.1, x + (rnd(k, 1) - 0.5) * r * 1.6, y - rnd(k, 2) * r * 0.8, x, y, 22, rnd(k, 3) * 0.35); }
        else if (e.what === 'done' || e.what === 'tier') { this.add('ringUp', e.what === 'tier' ? 0xf8d850 : 0xf8f0c8, time, 0.9, x, y, x, y, r); this.add('motes', 0xf8e890, time, 1.1, x, y - r * 0.3, x, y, r); }
        else this.add('dust', 0xb09868, time, 0.7, x, y, x, y, r * 0.8);
        return true;
      }
      case 'tree': { if (!h.visible(e.x, e.y)) return true; const [x, y] = h.at(e.x, e.y, e.z); this.add('timber', 0x58a040, time, 0.7, x, y, x, y, 16); return true; }
      case 'deposit': {
        if (e.team !== localTeam) return true;
        const [x, y] = h.at(e.x, e.y, e.z);
        this.add('gain', [0x78b0f8, 0xd0d0d8, 0xd890f8][e.res], time, 0.9, x, y - 26); this.list[this.list.length - 1].text = `+${e.n}`;
        return true;
      }
      case 'note': case 'point': return true;
      default: return false;
    }
  }

  draw(p: Painter, time: number) {
    this.list = this.list.filter((f) => time - f.t0 < f.life);
    for (const f of this.list) { const t = time - f.t0; if (t >= 0) this.one(p, f, t / f.life, t); }
  }

  private one(p: Painter, f: F, u: number, t: number) {
    const { x, y, c, seed } = f, fade = 1 - u, light = mix(c, 0xffffff, 0.6), dx = x - f.ax, dy = y - f.ay, d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d;
    if (f.k.startsWith('fly:')) {
      const q = u * u * (3 - 2 * u), X = f.ax + dx * q, Y = f.ay + dy * q - Math.sin(u * Math.PI) * Math.min(18, d * 0.15), s = f.k.slice(4);
      p.glow(X, Y, 14, c, 0.6);
      if (s === 'star') p.burst(X, Y, 8, 3, light, 1, t * 16, 0, 1, false);
      else if (s === 'leaf') { const a = t * 14; p.poly([X + Math.cos(a) * 6, Y + Math.sin(a) * 4, X + 2, Y - 2, X - Math.cos(a) * 6, Y - Math.sin(a) * 4, X - 2, Y + 2], c, 1); }
      else if (s === 'ice') p.poly([X + ux * 8, Y + uy * 8, X - uy * 3, Y + ux * 3, X - ux * 7, Y - uy * 7, X + uy * 3, Y - ux * 3], light, 1);
      else if (s === 'spark') { let a = f.ax, b = f.ay; for (let k = 1; k <= 6; k++) { const e = k / 6, nx = f.ax + dx * e + (k < 6 ? (rnd(seed + Math.floor(t * 40), k) - 0.5) * 16 : 0), ny = f.ay + dy * e + (k < 6 ? (rnd(seed + Math.floor(t * 40), k + 9) - 0.5) * 12 : 0); p.line(a, b, nx, ny, 2, k % 2 ? c : light, 1); a = nx; b = ny; } }
      else { p.disc(X, Y, s === 'orb' ? 6 : 4, c, 1, true); p.disc(X, Y, s === 'orb' ? 3 : 2, 0xffffff, 0.9); }
      for (let k = 1; k < 5; k++) { const e = Math.max(0, q - k * 0.06); p.dot(f.ax + dx * e, f.ay + dy * e - Math.sin(e * Math.PI) * Math.min(18, d * 0.15), 3 - k * 0.4, c, 0.8 - k * 0.15); }
      return;
    }
    switch (f.k) {
      case 'charge': for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + seed, r = 14 * (1 - u); p.dot(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7, 2, k % 2 ? c : light, u + 0.2); } p.glow(x, y, 10 * u + 4, c, 0.5); break;
      case 'beam': { const w = 7 * Math.sin(Math.min(1, u * 1.4) * Math.PI) + 1, reach = Math.min(1, u * 5); p.line(f.ax, f.ay, f.ax + dx * reach, f.ay + dy * reach, w * 1.8, c, 0.5 * fade + 0.2); p.line(f.ax, f.ay, f.ax + dx * reach, f.ay + dy * reach, w, light, 0.95); p.line(f.ax, f.ay, f.ax + dx * reach, f.ay + dy * reach, w * 0.4, 0xffffff, 1); if (reach >= 1) p.burst(x, y, 16 * fade + 4, 6, light, fade, t * 9, 0, 1, false); break; }
      case 'cone': for (let k = 0; k < 4; k++) { const q = (u * 1.2 - k * 0.14); if (q <= 0 || q > 1) continue; const r = f.r * q, a = Math.atan2(uy * 1.6, ux); p.arc(f.ax, f.ay, r, a - 0.75, a + 0.75, 5, k % 2 ? c : light, (1 - q) * 0.95); } break;
      case 'flameCone': case 'iceCone': for (let k = 0; k < 26; k++) {
        const q = (u * 1.7 - rnd(seed, k) * 0.7); if (q <= 0 || q > 1) continue;
        const a = Math.atan2(uy * 1.6, ux) + (rnd(seed, k + 40) - 0.5) * 1.1, r = f.r * q, X = f.ax + Math.cos(a) * r, Y = f.ay + Math.sin(a) * r * 0.62 - (f.k === 'flameCone' ? q * 5 : 0);
        if (f.k === 'flameCone') { p.glow(X, Y, 11, 0xf06018, 0.4 * (1 - q)); p.disc(X, Y, 2 + 5 * Math.sin(q * Math.PI), q < 0.35 ? 0xf8f0a0 : q < 0.7 ? 0xf8a030 : 0xd84018, 1 - q * 0.6); } else p.poly([X, Y - 4, X + 2.5, Y, X, Y + 4, X - 2.5, Y], k % 2 ? light : c, 1 - q);
      } break;
      case 'slash': { const a = Math.atan2(uy, ux), q = out3(Math.min(1, u * 2)); p.arc(x - ux * 8, y - uy * 8, 22, a - 1.4, a - 1.4 + 2.8 * q, 9, light, fade); p.arc(x - ux * 8, y - uy * 8, 18, a - 1.3, a - 1.3 + 2.6 * q, 4, c, fade); break; }
      case 'claw': for (let k = -1; k <= 1; k++) { const q = out3(Math.min(1, u * 2.4)), X = x + k * 7; p.line(X + 7, y - 12, X + 7 - 14 * q, y - 12 + 24 * q, 3 * fade + 0.5, light, fade); p.line(X + 8, y - 11, X + 8 - 14 * q, y - 11 + 24 * q, 1.5, c, fade); } break;
      case 'smack': p.burst(x, y, 20 * (0.5 + 0.5 * out3(Math.min(1, u * 3))), 8, c, fade, seed, 0, 1); p.burst(x, y, 11, 5, 0xffffff, u < 0.4 ? 1 : fade, seed + 1, 0, 1, false); p.ring(x, y, 10 + 20 * out3(u), 2, light, fade); break;
      case 'fangs': { const g = Math.max(0, 1 - u * 3) * 14; for (const s of [-1, 1]) for (const q of [-6, 0, 6]) p.poly([x + q - 3, y + s * (g + 10), x + q + 3, y + s * (g + 10), x + q, y + s * g], light, fade); break; }
      case 'pop': p.disc(x, y, f.r * 0.6 * (1 - u), light, fade, true); p.burst(x, y, f.r * (0.6 + 0.6 * out3(u)), f.r * 0.35, c, fade, seed, 0, 1, false); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + seed, r = f.r * 1.5 * out3(u); p.dot(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.7, 2.5, k % 2 ? c : light, fade); } break;
      case 'boom': { const q = out3(u); p.ring(x, y, f.r * q, 4 * fade + 1, light, fade, 0.5); p.ring(x, y, f.r * q * 0.72, 3 * fade + 1, c, fade * 0.9, 0.5); if (u < 0.25) p.glow(x, y - 6, f.r * 0.9, c, 0.7); for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU + seed, r = f.r * q * (0.7 + rnd(seed, k) * 0.4); p.dot(x + Math.cos(a) * r, y + (Math.sin(a) * r) / 2 - Math.sin(u * Math.PI) * 14 * rnd(seed, k + 5), 3, k % 2 ? c : light, fade); } break; }
      case 'ringUp': for (let k = 0; k < 3; k++) { const q = u * 1.25 - k * 0.14; if (q <= 0 || q >= 1) continue; p.ring(x, y - q * 26, f.r * (1 - q * 0.25), 2, k % 2 ? light : c, 1 - q, 0.5); } break;
      case 'dome': p.ring(x, y, f.r, 2, c, fade, 0.5); p.arc(x, y, f.r, Math.PI, TAU, 3, light, fade); p.arc(x, y - 4, f.r * 0.8, Math.PI * 1.1, Math.PI * 1.5, 3, 0xffffff, fade); break;
      case 'motes': for (let k = 0; k < 7; k++) { const q = (u + rnd(seed, k) * 0.5) % 1, X = x + (rnd(seed, k + 3) - 0.5) * f.r * 2, Y = y + (rnd(seed, k + 6) - 0.5) * f.r * 0.8 - q * 22; const a = fade * (1 - q * 0.5); p.line(X - 3, Y, X + 3, Y, 1.5, k % 2 ? c : light, a); p.line(X, Y - 3, X, Y + 3, 1.5, k % 2 ? c : light, a); } break;
      case 'dust': for (let k = 0; k < 6; k++) { const a = rnd(seed, k) * TAU, r = f.r * (0.3 + 0.7 * out3(u)) * (0.6 + rnd(seed, k + 3) * 0.6); p.disc(x + Math.cos(a) * r, y + (Math.sin(a) * r) / 2 - u * 8, (4 + rnd(seed, k + 8) * 4) * (1 - u * 0.5), k % 2 ? c : light, fade * 0.7); } break;
      case 'chips': for (let k = 0; k < 4; k++) { const a = rnd(seed, k) * TAU; p.dot(x + Math.cos(a) * 16 * u, y - 18 * u + 40 * u * u + Math.sin(a) * 5, 2.5, k % 2 ? c : 0x786858, fade); } break;
      case 'timber': { const a = -Math.PI / 2 + u * u * 1.5; p.line(x, y, x + Math.cos(a) * 22, y + Math.sin(a) * 22, 4, 0x8a5a30, fade + 0.2, false); for (let k = 0; k < 9; k++) { const b = rnd(seed, k) * TAU; p.dot(x + Math.cos(a) * 18 + Math.cos(b) * 14 * (0.5 + u), y + Math.sin(a) * 18 + Math.sin(b) * 9 + u * 10, 3, k % 2 ? c : 0x88c860, fade); } break; }
      case 'zig': { let a = f.ax, b = f.ay; const s = Math.floor(t * 30); for (let k = 1; k <= 5; k++) { const e = k / 5, nx = f.ax + dx * e + (k < 5 ? (rnd(seed + s, k) - 0.5) * 14 : 0), ny = f.ay + dy * e + (k < 5 ? (rnd(seed + s, k + 7) - 0.5) * 10 : 0); p.line(a, b, nx, ny, 2, k % 2 ? c : 0xffffff, fade); a = nx; b = ny; } break; }
      case 'rise': { const q = out3(u), Y = y - q * 90; p.glow(x, Y, 14, c, fade); p.disc(x, Y, 4, light, fade + 0.2, true); break; }
      case 'fall': { const Y = lerp(y - 130, y, u * u); p.line(x, Y - 26, x, Y, 3, c, 0.8); p.disc(x, Y, 4, 0xffffff, 1, true); break; }
      case 'gain': p.dot(x, y - u * 18, 1, c, 0); break;
      default: break;
    }
  }

  /** Resource gains drawn as numbers over the drop-off (the view shows them in screen space). */
  gains(time: number): { x: number; y: number; text: string; c: number; a: number }[] {
    return this.list.filter((f) => f.k === 'gain' && time >= f.t0).map((f) => { const u = (time - f.t0) / f.life; return { x: f.x, y: f.y - u * 20, text: f.text ?? '', c: f.c, a: 1 - u * u }; });
  }
}
