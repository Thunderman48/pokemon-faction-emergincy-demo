// What a match draws over the map besides Pokémon and buildings: flags on the capture points, what workers carry, the
// rally point's line, the ghost of a building being placed (Warcraft III: green and red tiles), skill areas while aiming,
// zones on the ground, sleeping and status marks, and the bars over buildings. View only: read from the match each frame.
import { DATA } from '../data';
import { inTheWay, siteWaits } from '../client/economy';
import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import { ECON } from '../data/economy';
import { SKILLS, type ZoneKind } from '../data/skills';
import type { Projection } from '../geo/projection';
import type { Struct } from '../sim/game';
import { pixelIcon as icon } from '../ui/icons';
import { drawHpBar } from './hpBars';
import { drawPos, memberShown } from './picking';
import { TEAM_COLORS } from './rings';
import type { DynArt } from './dynArt';
import type { ViewCtx } from './View';

const iconTex = new Map<string, Texture>();
function tex(name: string): Texture | null {
  const have = iconTex.get(name);
  if (have) return have;
  const im = new Image();
  im.src = icon(name);
  if (!im.complete || !im.naturalWidth) { im.onload = () => { const t = Texture.from(im); t.source.scaleMode = 'nearest'; iconTex.set(name, t); }; return null; }
  const t = Texture.from(im);
  t.source.scaleMode = 'nearest';
  iconTex.set(name, t);
  return t;
}

/** A pole with a cloth in the owner's colour, drawn in code on the art-pixel grid. */
function flagTex(color: number, frame: number): Texture {
  const c = document.createElement('canvas');
  c.width = 22; c.height = 40;
  const g = c.getContext('2d')!, hex = (v: number) => `#${v.toString(16).padStart(6, '0')}`, dark = ((color >> 1) & 0x7f7f7f);
  g.fillStyle = '#3a2c20'; g.fillRect(3, 2, 3, 38);
  g.fillStyle = '#8a6a44'; g.fillRect(4, 2, 1, 37);
  g.fillStyle = '#f8d038'; g.fillRect(3, 0, 3, 3);
  for (let x = 0; x < 14; x++) {
    const y = 4 + Math.round(Math.sin((x + frame * 3) / 3) * 1.2);
    g.fillStyle = '#202028'; g.fillRect(6 + x, y - 1, 1, 13);
    g.fillStyle = hex(x % 7 > 4 ? dark : color); g.fillRect(6 + x, y, 1, 11);
    // a Poké Ball on the cloth
    if (x >= 4 && x <= 9) { g.fillStyle = '#f8f8f8'; g.fillRect(6 + x, y + 3, 1, 5); g.fillStyle = '#202028'; g.fillRect(6 + x, y + 5, 1, 1); }
  }
  const t = Texture.from(c);
  t.source.scaleMode = 'nearest';
  return t;
}

const ZONE: Partial<Record<ZoneKind, number>> = { sun: 0xf8a030, rain: 0x4888f0, snow: 0xd8f4ff, trick: 0xf878b8, misty: 0xf8a8d8, aqua: 0x58a0f8, fire: 0xf06020, wish: 0xf8e070, future: 0xf060b0, toxic: 0xa040a0, scorch: 0xd84010, judge: 0xf8e8a0, dome: 0xf8d870, gravity: 0x7050a0, perish: 0x503070, time: 0x60b0f8, rift: 0xf060c0 };

export class MatchOverlay {
  /** On the ground, under the units. */
  readonly ground = new Graphics();
  /** Over the units, in world pixels. */
  readonly over = new Container();
  private g = new Graphics();
  private ghost = new Sprite();
  private pool: Sprite[] = [];
  private used = 0;
  private flags = new Map<string, Texture>();
  private flagSprites: Sprite[] = [];

  constructor(private objects: () => Container) {
    this.ghost.alpha = 0.65;
    this.over.addChild(this.ghost, this.g);
  }

  private mark(name: string, x: number, y: number, scale = 1, alpha = 1) {
    const t = tex(name);
    if (!t) return;
    let s = this.pool[this.used];
    if (!s || s.destroyed) { s = new Sprite(); s.anchor.set(0.5); this.over.addChild(s); this.pool[this.used] = s; }
    this.used++;
    s.visible = true; s.texture = t; s.alpha = alpha;
    s.scale.set(scale);
    s.position.set(Math.round(x), Math.round(y));
  }

  clear() { for (const s of this.flagSprites) s.destroy(); this.flagSprites = []; this.ground.clear(); this.g.clear(); this.ghost.visible = false; for (const s of this.pool) s.visible = false; }

  update(ctx: ViewCtx, proj: Projection, dyn: DynArt | null, time: number, zoom: number) {
    const w = ctx.world, G = w.game, g = this.ground, o = this.g, map = w.map, px = 1 / zoom;
    g.clear(); o.clear();
    this.used = 0;
    this.ghost.visible = false;
    if (!G) { for (const s of this.pool) s.visible = false; return; }
    const seen = (x: number, y: number) => ctx.fog.visibleAt(x, y);
    const ellipse = (gr: Graphics, x: number, y: number, r: number, z = map.heightAt(x, y)) => { const [sx, sy] = proj.p(x, y, z); return gr.ellipse(sx, sy, r * proj.T * Math.SQRT2, (r * proj.T * Math.SQRT2) / 2); };

    // ---- capture points: the ring to stand in, how far the capture is, and the flag
    G.points.forEach((p, k) => {
      const x = p.x + 0.5, y = p.y + 0.5, z = map.heightAt(x, y);
      const explored = !ctx.fog.enabled || ctx.fog.drawState(p.x, p.y) > 0;
      let s = this.flagSprites[k];
      if (!s || s.destroyed) { s = this.flagSprites[k] = new Sprite(); s.anchor.set(0.2, 0.97); this.objects().addChild(s); }
      const mined = G.structs.some((b) => b.point === k);
      s.visible = explored && !mined;
      if (!explored || mined) return;
      const color = p.team >= 0 ? TEAM_COLORS[p.team] : 0xd8d8e0, up = p.prog / (ECON.capture.sec * 20);
      ellipse(g, x, y, ECON.capture.tiles, z).stroke({ color, width: 2, alpha: 0.65 }).fill({ color, alpha: 0.08 });
      if (p.prog > 0 && p.team < 0 && p.by >= 0) ellipse(g, x, y, ECON.capture.tiles * Math.min(1, up), z).fill({ color: TEAM_COLORS[p.by], alpha: 0.3 });
      const fr = Math.floor(time * 5) % 6, key = `${color}:${fr}`;
      let t = this.flags.get(key);
      if (!t) this.flags.set(key, (t = flagTex(color, fr)));
      s.texture = t;
      const [sx, sy] = proj.p(x, y, z);
      s.position.set(Math.round(sx), Math.round(sy - (p.team >= 0 ? 0 : 0)));
      s.zIndex = x + y + z;
      s.tint = seen(x, y) || p.team === ctx.localTeam ? 0xffffff : 0x909098;
    });

    // ---- zones on the ground
    for (const q of G.zones) {
      if (!seen(q.x, q.y)) continue;
      const c = q.plate && q.z === 'judge' ? PLATE_COLOR[q.plate] ?? 0xf8e8a0 : ZONE[q.z] ?? 0xffffff;
      if (q.z === 'judge' && q.plate === 'dread' && q.team !== ctx.localTeam) continue; // (Dread Plate: no warning)
      if (q.z === 'rift') {
        const [ax, ay] = proj.p(q.x, q.y, map.heightAt(q.x, q.y));
        if (q.plate) { o.circle(ax, ay - 12, 7 + Math.sin(time * 30)).fill({ color: 0xf8f0a0 }).circle(ax, ay - 12, 11).stroke({ color: 0xf8d030, width: 2, alpha: 0.8 }); continue; }
        const [bx, by] = proj.p(q.tx, q.ty, map.heightAt(q.tx, q.ty));
        g.moveTo(ax, ay).lineTo(bx, by).stroke({ color: c, width: 9, alpha: 0.35 }).moveTo(ax, ay).lineTo(bx, by).stroke({ color: 0xffffff, width: 2, alpha: 0.9 });
        continue;
      }
      const pulse = 0.5 + 0.5 * Math.sin(time * 6 + q.id);
      ellipse(g, q.x, q.y, q.r).fill({ color: c, alpha: q.z === 'dome' ? 0.12 : 0.16 + 0.06 * pulse }).stroke({ color: c, width: 2, alpha: 0.6 + 0.3 * pulse });
      if (q.at && !q.fired) { const left = Math.max(0, (q.at - w.tick) / 20); ellipse(g, q.x, q.y, q.r * Math.max(0, 1 - left / 2.2)).stroke({ color: 0xffffff, width: 2, alpha: 0.8 }); }
      // a little weather inside
      const n = Math.round(q.r * 5);
      for (let k = 0; k < n; k++) {
        const a = k * 2.399 + q.id, r = Math.sqrt((k + 0.5) / n) * q.r, X = q.x + Math.cos(a) * r, Y = q.y + Math.sin(a) * r, [sx, sy] = proj.p(X, Y, map.heightAt(q.x, q.y));
        const f = (time * (q.z === 'rain' ? 2.4 : 0.8) + k * 0.37) % 1;
        if (q.z === 'rain') o.moveTo(sx, sy - 34 * (1 - f)).lineTo(sx - 1, sy - 34 * (1 - f) + 6).stroke({ color: 0x90b8f8, width: 1, alpha: 0.8 });
        else if (q.z === 'snow') o.rect(sx + Math.sin(f * 9 + k) * 3, sy - 30 * (1 - f), 2, 2).fill({ color: 0xffffff, alpha: 0.9 });
        else if (q.z === 'fire' || q.z === 'scorch') o.circle(sx, sy - 12 * f, 3 * (1 - f)).fill({ color: f < 0.4 ? 0xf8d060 : 0xe84818, alpha: 1 - f });
        else if (q.z === 'toxic') o.circle(sx, sy - 10 * f, 4 * (1 - f * 0.5)).fill({ color: 0xa050b0, alpha: 0.35 * (1 - f) });
        else if (q.z === 'dome') { if (k % 3 === 0) o.circle(sx, sy - 26 * Math.sqrt(Math.max(0, 1 - (r / q.r) ** 2)), 1.5).fill({ color: 0xf8e8a0, alpha: 0.7 * pulse }); }
        else if (k % 2 === 0) o.rect(sx, sy - 16 * f, 2, 2).fill({ color: c, alpha: 0.9 * (1 - f) });
      }
      if (q.z === 'dome') { const [sx, sy] = proj.p(q.x, q.y, map.heightAt(q.x, q.y)), R = q.r * proj.T * Math.SQRT2; o.arc(sx, sy, R, Math.PI, 0).lineTo(sx + R, sy).ellipse(sx, sy, R, R / 2).stroke({ color: 0xf8e080, width: 2, alpha: 0.55 }); }
    }

    // ---- what workers carry, sleep, stamina gone, and marks of the big ones
    for (const m of w.members) {
      const q = m.squad.g;
      if (!q || !memberShown(ctx, m)) continue;
      const [wx, wy, wz] = drawPos(ctx, m);
      const head = () => { const [sx, sy] = proj.p(wx, wy, wz), a = ctx.sprites[m.squad.species]?.box; return [sx, sy + (a ? a.top : -20)] as const; };
      if (q.load || q.wood) { const [hx, hy] = head(); this.mark(q.wood ? 'log' : q.load!.res === 'berry' ? 'berry' : q.load!.res === 'stone' ? 'stone' : 'mega', hx, hy + 1, 0.75); }
      if (q.ph === 'resting' || q.ph === 'ground' || q.act?.kind === 'rest' || q.st.some((s) => s.k === 'sleep')) {
        const [hx, hy] = head(), f = (time * 0.7 + (m.id % 7) * 0.14) % 1;
        this.mark('zzz', hx + 5 + f * 4, hy - f * 8, 0.6, 1 - f);
      }
      if (m === m.squad.members[0]) {
        const st = q.st.find((s) => ['stun', 'freeze', 'burn', 'poison', 'taunt', 'root'].includes(s.k));
        if (st) { const [hx, hy] = head(); this.mark(`st:${st.k}`, hx, hy - 6 + Math.sin(time * 5) * 1.5, 0.8); }
        else if (q.rank > 0 && G.has(m.squad.team, 'veteranSquads')) { const [hx, hy] = head(); this.mark('chevron', hx, hy - 3, 0.5 + q.rank * 0.1); }
      }
      if (q.evo) {
        const [sx, sy] = proj.p(wx, wy, wz), f = 1 - q.evo.left / q.evo.total, c = q.evo.mega ? [0xf878d8, 0x78d8f8, 0xf8e878][Math.floor(time * 8 + m.id) % 3] : 0xffffff;
        for (let k = 0; k < 4; k++) { const r = ((f * 3 + k / 4) % 1); o.ellipse(sx, sy - r * 26, 13 * (1 - r * 0.6), 6 * (1 - r * 0.6)).stroke({ color: c, width: 2, alpha: 1 - r }); }
      }
      const sp = m.squad.species;
      if (sp.endsWith('Mega') || q.st.some((s) => s.k === 'awake')) { const [sx, sy] = proj.p(wx, wy, wz); g.ellipse(sx, sy, 20 + Math.sin(time * 4) * 2, 10 + Math.sin(time * 4)).stroke({ color: [0xf878d8, 0x78d8f8, 0xf8e878][Math.floor(time * 3) % 3], width: 2, alpha: 0.8 }); }
      if (q.passive === 'multitype') { const c = PLATE_COLOR[G.fx.plateOf(m.squad)] ?? 0xffffff, [sx, sy] = proj.p(wx, wy, wz); g.ellipse(sx, sy, 24, 12).fill({ color: c, alpha: 0.25 }).stroke({ color: c, width: 2, alpha: 0.7 }); }
    }

    // ---- worker squads with nothing to do, sites that wait, and who brings loads to the selected drop-off
    for (const s of w.squads) {
      if (s.team !== ctx.localTeam || !s.g || s.g.job || s.order || s.g.evo || s.g.inside || !s.members.length || DATA.species[s.species].class !== 'worker') continue;
      const m = s.members[0], [wx, wy, wz] = drawPos(ctx, m), [sx, sy] = proj.p(wx, wy, wz), a = ctx.sprites[s.species]?.box;
      this.mark('fx:bangI#f89030', sx, sy + (a ? a.top : -20) - 4 + Math.abs(Math.sin(time * 4)) * -3, 0.9);
    }
    for (const b of G.structs) {
      if (b.team !== ctx.localTeam || !b.construction) continue;
      const why = siteWaits(w, b);
      if (!why || time % 1.4 > 1) continue;
      const [sx, sy] = proj.p(b.x + b.w / 2, b.y + b.h / 2, b.level + 0.6);
      this.mark(why === 'wood' ? 'log' : 'build', sx, sy, 1.3);
    }
    const drop = ctx.sel.building ? G.struct(ctx.sel.building.id) : undefined;
    if (drop && drop.team === ctx.localTeam && !drop.construction && (drop.kind === 'command' || drop.kind === 'storehouse')) for (const s of w.squads) {
      const j = s.g?.job;
      if (s.team !== ctx.localTeam || j?.k !== 'gather' || G.dropOff(s) !== drop) continue;
      const mine = j.res === 'mega' ? G.struct(j.node) : undefined, x = mine ? mine.x + mine.w / 2 : (j.node % map.n) + 0.5, y = mine ? mine.y + mine.h / 2 : Math.floor(j.node / map.n) + 0.5;
      const [ax, ay] = proj.p(x, y, map.heightAt(x, y)), [bx, by] = proj.p(drop.x + drop.w / 2, drop.y + drop.h / 2, drop.level), n = Math.max(1, Math.floor(Math.hypot(bx - ax, by - ay) / 12)), c = j.res === 'berry' ? 0x78b0f8 : j.res === 'stone' ? 0xe0e0e8 : 0xe0a0f8;
      for (let k = 0; k < n; k++) { const f = ((k + (time * 1.2) % 1) / n) % 1; g.circle(ax + (bx - ax) * f, ay + (by - ay) * f, 1.5).fill({ color: c, alpha: 0.75 }); }
    }

    // ---- the selected building's rally point
    const sel = ctx.sel.building ? G.struct(ctx.sel.building.id) : undefined;
    if (sel?.rally && sel.team === ctx.localTeam) {
      const [ax, ay] = proj.p(sel.x + sel.w / 2, sel.y + sel.h / 2, sel.level), [bx, by] = proj.p(sel.rally.x, sel.rally.y, map.heightAt(sel.rally.x, sel.rally.y));
      const n = Math.max(1, Math.floor(Math.hypot(bx - ax, by - ay) / 10));
      for (let k = 0; k < n; k++) { const f = ((k + (time * 2) % 1) / n) % 1; o.circle(ax + (bx - ax) * f, ay + (by - ay) * f, 1.6).fill({ color: 0x78f858, alpha: 0.9 }); }
      this.mark('rally', bx + 3, by - 8, 1);
    }

    // ---- buildings about to be placed: the player's own plans, and the ghost under the cursor
    for (const s of w.squads) {
      const j = s.g?.job;
      if (s.team !== ctx.localTeam || j?.k !== 'place') continue;
      const [bw, bh] = G.foot(j.key), c = [[j.x, j.y], [j.x + bw, j.y], [j.x + bw, j.y + bh], [j.x, j.y + bh]].flatMap(([x, y]) => proj.p(x, y, map.level[map.idx(j.x, j.y)]));
      g.poly(c).fill({ color: 0x78f858, alpha: 0.16 }).stroke({ color: 0x78f858, width: 2, alpha: 0.7 });
    }
    const pl = ctx.placing;
    if (pl) {
      const [bw, bh] = G.foot(pl.key), z = map.level[map.idx(Math.min(map.n - 1, Math.max(0, pl.x)), Math.min(map.n - 1, Math.max(0, pl.y)))];
      const mine = pl.key === 'mine'; // (it stands on a point: the words say what is missing)
      for (let j = pl.y; j < pl.y + bh; j++) for (let i = pl.x; i < pl.x + bw; i++) {
        // (what is in the way shows in red over the ghost building)
        const bad = !pl.ok && !mine && inTheWay(w, i, j, z, (a, b) => !ctx.fog.enabled || ctx.fog.drawState(a, b) > 0);
        (bad ? o : g).poly([[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].flatMap(([x, y]) => proj.p(x + (x === i ? 0.05 : -0.05), y + (y === j ? 0.05 : -0.05), z))).fill({ color: pl.ok ? 0x58e858 : bad ? 0xf03030 : 0xe8c040, alpha: bad ? 0.7 : 0.45 });
      }
      if (pl.key === 'watchtower') ellipse(g, pl.x + bw / 2, pl.y + bh / 2, ECON.tower.range + (G.has(ctx.localTeam, 'longRangeTowers') ? ECON.tower.longRange : 0), z).stroke({ color: 0xf8f8f0, width: 2, alpha: 0.6 }).fill({ color: 0xf8f8f0, alpha: 0.06 });
      const variant = pl.key === 'altar1' ? 1 : 0, kind = pl.key.startsWith('altar') ? 'altar' : pl.key;
      const a = dyn?.readyArt(`${kind}:1:${variant}:${ctx.localTeam}:`);
      if (a) { const [sx, sy] = proj.p(pl.x, pl.y, z); this.ghost.visible = true; this.ghost.texture = a.tex; this.ghost.tint = pl.ok ? 0xc8ffc8 : 0xffb0b0; this.ghost.position.set(Math.round(sx - a.ax), Math.round(sy - a.ay)); }
      else if (dyn) void dyn.artOf({ kind, w: bw, h: bh, tier: 1, construction: false, variant, team: ctx.localTeam } as Parameters<DynArt['artOf']>[0]);
    }
    // ---- a skill being aimed: its area at the cursor, its range round the squad
    const aim = ctx.aiming;
    if (aim) {
      const s = SKILLS[aim.id];
      for (const q of ctx.sel.squads(w)) if (q.g?.skills.includes(aim.id) && s?.range) ellipse(g, q.x, q.y, G.fx.rangeOf(q, aim.id) + 0.4).stroke({ color: 0xffffff, width: 1.5 * Math.max(1, px), alpha: 0.4 });
      if (aim.at) ellipse(g, aim.at.x, aim.at.y, s?.area ?? 0.6).fill({ color: s?.c ?? 0xffffff, alpha: 0.25 }).stroke({ color: 0xffffff, width: 2, alpha: 0.85 });
    }
    for (let k = this.used; k < this.pool.length; k++) if (!this.pool[k].destroyed) this.pool[k].visible = false;
  }

  /** Bars over buildings (screen space): under construction, damaged, selected or with Alt held. */
  bars(ctx: ViewCtx, proj: Projection, bars: Graphics, dyn: DynArt | null, ox: number, oy: number, zoom: number) {
    const G = ctx.world.game;
    if (!G) return;
    for (const b of G.structs as Struct[]) {
      const mine = b.team === ctx.localTeam, q = dyn?.known.get(b.id);
      if (!mine && (!q || !ctx.fog.visibleAt(b.x + b.w / 2, b.y + b.h / 2))) continue;
      const hurt = b.hp < b.maxHp - 1 && !b.construction, show = b.construction || ctx.showAllBars || ctx.sel.building?.id === b.id || (hurt && ctx.world.tick - b.hurtAt < 200) || b.hp < b.maxHp * 0.5;
      if (!show) continue;
      const [sx, sy] = proj.p(b.x + b.w / 2, b.y + b.h / 2, b.level), top = q?.art ? q.sprite.y : sy - 40;
      const X = ox + sx * zoom, Y = oy + Math.min(sy, top) * zoom - 2;
      drawHpBar(bars, X, Y, Math.max(zoom, 1.6), b.hp / b.maxHp);
      const it = b.queue[0], f = b.construction ? b.progress : mine && it ? 1 - it.left / it.total : -1;
      if (f >= 0) { const W = 34, x0 = Math.round(X - W / 2), y0 = Math.round(Y + 3); bars.rect(x0 - 1, y0 - 1, W + 2, 5).fill(0x283038).rect(x0, y0, W, 3).fill(0x485058).rect(x0, y0, Math.round(W * f), 3).fill(b.construction ? 0xf8c840 : 0x58a8f8); }
    }
  }
}

export const PLATE_COLOR: Record<string, number> = {
  blank: 0xe8e0c8, flame: 0xf08030, splash: 0x6890f0, zap: 0xf8d030, meadow: 0x78c850, icicle: 0x98d8d8, fist: 0xc03028, toxic: 0xa040a0, earth: 0xe0c068, sky: 0xa890f0,
  mind: 0xf85888, insect: 0xa8b820, stone: 0xb8a038, spooky: 0x705898, draco: 0x7038f8, dread: 0x705848, iron: 0xb8b8d0, pixie: 0xee99ac,
};
