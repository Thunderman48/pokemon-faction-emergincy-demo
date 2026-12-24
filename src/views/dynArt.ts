// Matches in the baked styles: buildings that go up, change and come down, trees that fall, bushes that thin out, rocks
// that shrink. Each is drawn once by the art worker and kept; the ground (shadows, worn earth, stumps) is repainted in
// the worker too, a chunk at a time, so the game never waits. What the local player knows is kept here as well: an enemy
// building shows as it was last seen, also after it is gone, until its place is seen again (StarCraft, Warcraft III).
import { Container, Sprite, Texture } from 'pixi.js';
import { DATA } from '../data';
import { ECON } from '../data/economy';
import type { Projection } from '../geo/projection';
import type { GpuScene } from '../gpu/scene';
import { getPixelPack, GPU_PACKS } from '../packs';
import type { PackId } from '../packs/types';
import type { TracedThing, TraceRequest } from '../render/bake';
import type { BakeClient } from '../render/client';
import { Prop, type Building } from '../sim/map';
import type { Struct } from '../sim/game';
import type { ChunkStream, Dress } from './chunkStream';
import type { ViewCtx } from './View';

export interface Known {
  /** The building as last seen (a copy, not the live one). */
  b: Building;
  key: string;
  sprite: Sprite;
  fog: Sprite;
  art: Art | null;
  flame: Sprite | null;
  gone: boolean;
}
interface Art { tex: Texture; white: Texture; w: number; h: number; ax: number; ay: number; data: Uint8ClampedArray }

export class DynArt {
  readonly known = new Map<number, Known>();
  /** The buildings shown changed (x-ray outlines, burning roofs… are worked out again). */
  onChange: () => void = () => {};
  private art = new Map<string, Promise<Art>>();
  private ready = new Map<string, Art>();
  private things = new Map<string, Promise<Dress>>();
  private flames: Texture[] = [];
  private fell: number[] = [];
  private gone: number[] = [];
  private sentSig = '';
  private patching = false;
  private patchAt = 0;
  private dead = false;
  private shadowAt: { x: number; y: number }[] = [];
  private shaded = new Map<number, { x: number; y: number }>();
  private stage = new Map<number, number>();

  constructor(private ctx: ViewCtx, private client: BakeClient, private objects: Container, private fogWorld: Container, private proj: Projection, private stream: ChunkStream | null, private gpu: GpuScene | null = null) {
    // every kind of building in this side's colours is drawn early, so a new one shows at once
    const g = ctx.world.game!;
    for (const b of g.structs) void this.artOf(this.spec(b));
    for (const k of g.bushes.keys()) this.stage.set(k, 3);
    this.sentSig = this.sig();
    for (const b of ctx.world.map.buildings) this.shaded.set(b.id, { x: b.x + b.w / 2, y: b.y + b.h / 2 });
    // (what already changed before this art was made)
    const map = ctx.world.map;
    for (let k = 0; k < map.prop.length; k++) if (g.bushes.has(k) || g.rocks.has(k)) g.changed.push(k);
  }

  private get pack(): PackId { return GPU_PACKS.has(this.ctx.packId) ? 'classic' : this.ctx.packId; }
  private spec(b: Building) { return { kind: b.kind, w: b.w, h: b.h, tier: b.kind === 'command' ? b.tier : 1, construction: b.construction, variant: b.variant, team: b.team }; }
  private keyOf(b: Building) { const s = this.spec(b); return `${s.kind}:${s.tier}:${s.variant}:${s.team}:${s.construction ? 'c' : ''}`; }
  private sig() { return this.ctx.world.map.buildings.map((b) => `${b.id}:${b.tier}:${b.construction}`).join(); }

  /** Draws the buildings a side can build, quietly, one after another. */
  async warm(team: number) {
    for (const construction of [false, true])
      for (const kind of ['campfire', 'storehouse', 'training', 'lab', 'mine', 'center', 'watchtower', 'safehouse', 'command', 'converter'] as const) { if (this.dead) return; const [w, h] = DATA.buildings.footprint[kind]; await this.artOf({ kind, w, h, tier: 1, construction, variant: 0, team }); }
  }

  artOf(spec: ReturnType<DynArt['spec']>): Promise<Art> {
    const key = `${spec.kind}:${spec.tier}:${spec.variant}:${spec.team}:${spec.construction ? 'c' : ''}`;
    let p = this.art.get(key);
    if (!p) {
      p = this.client.trace(this.pack, this.ctx.tileSize, { t: 'building', spec }).then((t) => { const a = toArt(t); this.ready.set(key, a); return a; });
      this.art.set(key, p);
    }
    return p;
  }
  async picture(kind: string, tier: number, team: number): Promise<HTMLCanvasElement | null> {
    const [w, h] = DATA.buildings.footprint[kind as Building['kind']];
    return (await this.artOf({ kind: kind as Building['kind'], w, h, tier, construction: false, variant: 0, team } as Parameters<DynArt['artOf']>[0])).tex.source.resource as HTMLCanvasElement;
  }
  /** A small picture of a building for the build menu, once it has been drawn. */
  menuPic(key: string, team: number): string | null {
    const k = `${key.startsWith('altar') ? 'altar' : key}:1:${key === 'altar1' ? 1 : 0}:${team}:`, a = this.ready.get(k);
    if (!a) return null;
    let url = this.pics.get(k);
    if (!url) {
      const c = document.createElement('canvas'), s = Math.min(1, 72 / Math.max(a.w, a.h));
      c.width = Math.round(a.w * s); c.height = Math.round(a.h * s);
      const g = c.getContext('2d')!; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
      g.drawImage(a.tex.source.resource as HTMLCanvasElement, 0, 0, c.width, c.height);
      this.pics.set(k, (url = c.toDataURL()));
    }
    return url;
  }
  private pics = new Map<string, string>();
  /** Art that is already there (the placement ghost). */
  readyArt(key: string): Art | undefined { return this.ready.get(key); }

  private thing(key: string, q: TraceRequest): Promise<Dress> {
    let p = this.things.get(key);
    if (!p) this.things.set(key, (p = this.client.trace(this.pack, this.ctx.tileSize, q).then((t) => ({ tex: toTex(t.w, t.h, t.data), ax: t.ax, ay: t.ay }))));
    return p;
  }

  /** Can the local player see any of this footprint now? */
  private sees(b: Building): boolean {
    if (b.team === this.ctx.localTeam || !this.ctx.fog.enabled) return true;
    for (let j = b.y; j < b.y + b.h; j++) for (let i = b.x; i < b.x + b.w; i++) if (this.ctx.fog.visibleAt(i + 0.5, j + 0.5)) return true;
    return false;
  }

  update(time: number) {
    const g = this.ctx.world.game, map = this.ctx.world.map;
    if (!g) return; // (a frame drawn while a scene without a match loads)
    // ---- bushes, rocks, trees
    if (g.changed.length) {
      for (const k of new Set(g.changed.splice(0))) this.tile(k);
    }
    // ---- buildings
    let changed = false;
    const live = new Map(map.buildings.map((b) => [b.id, b as Struct]));
    for (const b of live.values()) {
      let q = this.known.get(b.id);
      const key = this.keyOf(b);
      if (q && q.key === key) continue;
      if (!this.sees(b)) continue;
      if (!q) {
        q = { b: snap(b), key: '', sprite: new Sprite(), fog: new Sprite(), art: null, flame: null, gone: false };
        q.sprite.zIndex = b.x + b.y + (b.w + b.h) / 2 + b.level;
        this.objects.addChild(q.sprite);
        this.fogWorld.addChild(q.fog);
        this.known.set(b.id, q);
      }
      q.b = snap(b); q.key = key;
      const rec = q;
      void this.artOf(this.spec(b)).then((a) => { if (this.dead || rec.key !== key || !this.known.has(rec.b.id)) return; this.put(rec, a); this.onChange(); });
      changed = true;
    }
    for (const [id, q] of this.known) if (!live.has(id) && this.sees(q.b)) { this.drop(q); this.known.delete(id); changed = true; }
    for (const q of this.known.values()) if (q.flame) q.flame.texture = this.flames[Math.floor(time * 9 + q.b.id) % this.flames.length];
    if (changed) this.onChange();
    // ---- live GPU styles: shadows of what came and went, now and then
    if (this.gpu && time > this.patchAt) {
      const sig = this.sig();
      if (sig !== this.sentSig) { this.sentSig = sig; const now = new Map(map.buildings.map((b) => [b.id, { x: b.x + b.w / 2, y: b.y + b.h / 2 }])); for (const [id, p] of [...now, ...this.shaded]) if (!now.has(id) || !this.shaded.has(id)) this.shadowAt.push(p); this.shaded = now; }
      if (this.shadowAt.length) { this.gpu.redoShadows(this.shadowAt.splice(0)); this.patchAt = time + 1.5; }
    }
    // ---- the ground under it all, painted again now and then
    if (this.stream && !this.patching && time > this.patchAt && (this.fell.length || this.gone.length || this.sentSig !== this.sig())) {
      this.patching = true;
      const fell = this.fell.splice(0), gone = this.gone.splice(0);
      this.sentSig = this.sig();
      void this.client.patch({ fell, gone, buildings: map.buildings.map(snap) }).then((c) => (this.dead ? undefined : this.stream?.replace(c))).catch(() => {}).finally(() => { this.patching = false; this.patchAt = time + 1.2; });
    }
  }

  private tile(k: number) {
    const g = this.ctx.world.game, map = this.ctx.world.map, v = map.variant[k] % 4;
    if (!g) return;
    if (map.prop[k] === Prop.None) {
      if (this.gpu) { this.gpu.clearTile(k); this.shadowAt.push({ x: (k % map.n) + 0.5, y: Math.floor(k / map.n) + 0.5 }); }
      this.stream?.setTile(k, null);
      (this.stage.get(k) === -1 || g.rocks.has(k) ? this.gone : this.fell).push(k);
      return;
    }
    if (map.prop[k] === Prop.Bush) {
      const f = (g.bushes.get(k) ?? 0) / ECON.bush.max, st = f > 0.66 ? 3 : f > 0.33 ? 2 : f > ECON.bush.readyShare ? 1 : 0;
      if (this.stage.get(k) === st) return;
      this.stage.set(k, st);
      if (this.gpu) { this.gpu.setBush(k, st); return; }
      void this.thing(`bush:${map.sub[k]}:${v % 2}:${st}`, { t: 'bush', color: map.sub[k], v: v % 2, stage: st }).then((d) => { if (!this.dead && this.stage.get(k) === st) this.stream?.setTile(k, d); });
    } else if (map.prop[k] === Prop.Rock) {
      const full = ECON.rock[Math.min(2, map.sub[k])], f = (g.rocks.get(k) ?? 0) / full, size = Math.max(0, Math.ceil(f * (map.sub[k] + 1)) - 1);
      this.stage.set(k, -1);
      if (this.gpu) { this.gpu.setRock(k, size); return; }
      if (size === map.sub[k]) return;
      void this.thing(`rock:${size}:${v % 2}`, { t: 'rock', size, v: v % 2 }).then((d) => { if (!this.dead && this.ctx.world.map.prop[k] === Prop.Rock) this.stream?.setTile(k, d); });
    }
  }

  private put(q: Known, a: Art) {
    q.art = a;
    const [sx, sy] = this.proj.p(q.b.x, q.b.y, q.b.level);
    q.sprite.texture = a.tex; q.fog.texture = a.white;
    q.sprite.position.set(Math.round(sx - a.ax), Math.round(sy - a.ay));
    q.fog.position.copyFrom(q.sprite.position);
    if (q.b.kind === 'campfire' && !q.b.construction && !q.flame) {
      if (!this.flames.length) this.flames = [0, 1, 2, 3].map((f) => { const t = getPixelPack(this.pack).flame(this.ctx.tileSize, f); return Object.assign(toTex(t.w, t.h, t.data), { __a: [t.ax / t.w, t.ay / t.h] }); });
      const an = (this.flames[0] as unknown as { __a: [number, number] }).__a, s = new Sprite(this.flames[0]);
      s.anchor.set(an[0], an[1]);
      const [fx, fy] = this.proj.p(q.b.x + q.b.w / 2, q.b.y + q.b.h / 2, q.b.level + 0.12);
      s.position.set(Math.round(fx), Math.round(fy));
      s.zIndex = q.sprite.zIndex + 0.2;
      this.objects.addChild(s);
      q.flame = s;
    }
  }
  private drop(q: Known) { q.sprite.destroy(); q.fog.destroy(); q.flame?.destroy(); }

  destroy() {
    this.dead = true;
    for (const q of this.known.values()) this.drop(q);
    this.known.clear();
  }
}

const snap = (b: Building): Building => ({ id: b.id, kind: b.kind, x: b.x, y: b.y, w: b.w, h: b.h, team: b.team, level: b.level, tier: b.tier, construction: b.construction, variant: b.variant });

function toTex(w: number, h: number, data: Uint8ClampedArray): Texture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d')!.putImageData(new ImageData(data as Uint8ClampedArray<ArrayBuffer>, w, h), 0, 0);
  const t = Texture.from(c);
  t.source.scaleMode = 'nearest';
  return t;
}
function toArt(t: TracedThing): Art {
  const white = new Uint8ClampedArray(t.data.length);
  for (let k = 0; k < white.length; k += 4) { white[k] = white[k + 1] = white[k + 2] = 255; white[k + 3] = t.data[k + 3]; }
  return { tex: toTex(t.w, t.h, t.data), white: toTex(t.w, t.h, white), w: t.w, h: t.h, ax: t.ax, ay: t.ay, data: t.data };
}
