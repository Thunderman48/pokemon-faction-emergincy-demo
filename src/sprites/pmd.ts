// Loads PMD Collab sprite sheets (see public/sprites/manifest.json, made by scripts/fetch-sprites.mjs).
// Each sheet has 8 rows (directions) and one column per frame; frames are centred on the Pokémon.
import { CONFIG } from '../config';
import { TEXT } from '../ui/strings';

/** The PMD animations the game uses. Hurt, Faint and Shoot exist only for some species. */
export type AnimName = 'idle' | 'walk' | 'attack' | 'hurt' | 'faint' | 'shoot' | 'sleep';
const OPTIONAL_ANIMS: AnimName[] = ['hurt', 'faint', 'shoot', 'sleep'];

export interface AnimInfo {
  img: HTMLImageElement;
  fw: number;
  fh: number;
  durations: number[]; // seconds per frame
  total: number;
  frames: number;
  /** Feet position for this animation: px below the frame centre. */
  footY: number;
  /** Where the Pokémon stands in each frame, from the PMD Shadow sheet: [x, y] px from the frame centre,
   *  indexed (row * frames + frame) * 2. Null if the sheet has no markers. */
  anchor: Float32Array | null;
}

export interface SpeciesSprites {
  key: string;
  name: string;
  shadow: number; // PMD shadow size 0–2
  /** idle, walk and attack always; hurt, faint and shoot when the sprite has them. */
  anims: Record<'idle' | 'walk' | 'attack', AnimInfo> & Partial<Record<AnimName, AnimInfo>>;
  /** Feet position: px below the frame centre. */
  footY: number;
  /** Visible body box around the feet point, in sprite px (for clicking). */
  box: { left: number; right: number; top: number; bottom: number };
  /** PMD portrait (40×40, Normal emotion) for the HUD, or null if the manifest has none. */
  portrait: string | null;
}

interface ManifestAnim { file: string; shadowFile?: string; fw: number; fh: number; hit?: number; durations: number[] }
interface ManifestEntry { name: string; id: string; shadow: number; anims: Record<string, ManifestAnim>; portrait?: string }

const LOAD_TIMEOUT_MS = 15000;

/** Rejects if the promise doesn't settle in time, so a stalled download shows an error instead of hanging. */
function withTimeout<T>(p: Promise<T>, what: string): Promise<T> {
  return new Promise((res, rej) => {
    const t = setTimeout(() => rej(new Error(TEXT.loadTimeout(what))), LOAD_TIMEOUT_MS);
    p.then((v) => { clearTimeout(t); res(v); }, (e) => { clearTimeout(t); rej(e); });
  });
}

/** A download that fails for a moment (the server is busy, the signal drops) is tried again before the game gives up. */
const RETRY_MS = [400, 1200, 3000];
async function again<T>(load: () => Promise<T>): Promise<T> {
  for (const wait of RETRY_MS) { try { return await load(); } catch { await new Promise((r) => setTimeout(r, wait)); } }
  return load();
}

const loadImage = (src: string) => again(() => loadImageOnce(src));
function loadImageOnce(src: string): Promise<HTMLImageElement> {
  return withTimeout(new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = () => rej(new Error(TEXT.loadError(src)));
    img.src = src;
  }), src);
}

/** The sprites loaded so far, by Pokémon. The whole roster is hundreds of files, so a Pokémon's sheets are only
 *  downloaded when a match (or the sandbox) needs it; every portrait is known from the start. */
export class SpriteBank {
  readonly loaded: Record<string, SpeciesSprites> = {};
  readonly portraits: Record<string, string> = {};
  private manifest: Record<string, ManifestEntry> = {};
  private going = new Map<string, Promise<void>>();
  constructor(private base = 'sprites/') {}

  async init() {
    this.manifest = await again(async () => {
      const res = await withTimeout(fetch(`${this.base}manifest.json`), `${this.base}manifest.json`);
      if (!res.ok) throw new Error(TEXT.loadError(`${this.base}manifest.json (${res.status})`));
      return res.json();
    });
    // (Mega Audino has no PMD Collab sprite yet: it borrows Audino's)
    if (this.manifest.audino && !this.manifest.audinoMega) this.manifest.audinoMega = this.manifest.audino;
    for (const [k, e] of Object.entries(this.manifest)) if (e.portrait) this.portraits[k] = `${this.base}${this.dir(k)}/${e.portrait}`;
  }
  private dir(key: string) { return key === 'audinoMega' ? 'audino' : key; }
  has(key: string) { return !!this.loaded[key]; }
  known(key: string) { return !!this.manifest[key]; }

  /** Loads these Pokémon (those not loaded yet); resolves when they are all here. */
  async need(keys: readonly string[], onProgress?: (done: number, total: number) => void) {
    const want = [...new Set(keys)].filter((k) => this.manifest[k] && !this.loaded[k]);
    let done = 0;
    onProgress?.(0, want.length);
    await Promise.all(want.map(async (k) => { await this.one(k); onProgress?.(++done, want.length); }));
  }

  private one(key: string): Promise<void> {
    let p = this.going.get(key);
    if (!p) { p = this.load(key).catch((e) => { this.going.delete(key); throw e; }); this.going.set(key, p); }
    return p;
  }

  private async load(key: string) {
    const e = this.manifest[key], dir = `${this.base}${this.dir(key)}/`;
    const want = (['idle', 'walk', 'attack', ...OPTIONAL_ANIMS] as AnimName[]).filter((n) => e.anims[n]);
    const anims = {} as SpeciesSprites['anims'];
    await Promise.all(want.map(async (name) => {
      const a = e.anims[name];
      const [img, sh] = await Promise.all([loadImage(dir + a.file), a.shadowFile ? loadImage(dir + a.shadowFile) : null]);
      const durations = a.durations.map((d) => d * CONFIG.pmdFrameSeconds);
      const info: AnimInfo = { img, fw: a.fw, fh: a.fh, durations, total: durations.reduce((s, d) => s + d, 0), frames: durations.length, footY: 0, anchor: null };
      if (sh) info.anchor = markers(sh, info);
      anims[name] = info;
    }));
    // feet: the Shadow-sheet marker where there is one, else the lowest pixel of the first facing-down frame
    for (const a of Object.values(anims) as AnimInfo[]) a.footY = a.anchor ? a.anchor[1] : scan(a).y1 - 1;
    const { footY, box } = measure(anims.idle, anims.walk);
    this.loaded[key] = { key, name: e.name, shadow: e.shadow, anims, footY, box, portrait: e.portrait ? dir + e.portrait : null };
  }
}

/** Centre of the shadow marker in every frame of every row (8 rows), relative to the frame centre. */
function markers(img: HTMLImageElement, a: AnimInfo): Float32Array | null {
  const c = document.createElement('canvas');
  c.width = img.width; c.height = img.height;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  const d = ctx.getImageData(0, 0, img.width, img.height).data;
  const rows = Math.round(img.height / a.fh);
  const out = new Float32Array(rows * a.frames * 2);
  for (let r = 0; r < rows; r++)
    for (let f = 0; f < a.frames; f++) {
      let sx = 0, sy = 0, n = 0;
      for (let y = 0; y < a.fh; y++)
        for (let x = 0; x < a.fw; x++)
          if (d[((r * a.fh + y) * img.width + f * a.fw + x) * 4 + 3] > 0) { sx += x; sy += y; n++; }
      if (!n) return null;
      out[(r * a.frames + f) * 2] = sx / n + 0.5 - a.fw / 2;
      out[(r * a.frames + f) * 2 + 1] = sy / n + 0.5 - a.fh / 2;
    }
  return out;
}

/** Ground point of a frame (px from the frame centre). `keep` is how much of the frame's own movement
 *  away from the first frame (an attack lunge) is kept: 0 = the Pokémon stays planted, 1 = full PMD lunge. */
export function frameAnchor(a: AnimInfo, row: number, frame: number, keep = 0): [number, number] {
  const m = a.anchor;
  if (!m) return [0, a.footY];
  const i = (row * a.frames + frame) * 2, i0 = row * a.frames * 2;
  return [m[i] + (m[i0] - m[i]) * keep, m[i + 1] + (m[i0 + 1] - m[i + 1]) * keep];
}

function scan(a: AnimInfo) {
  const c = document.createElement('canvas');
  c.width = a.fw; c.height = a.fh;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(a.img, 0, 0, a.fw, a.fh, 0, 0, a.fw, a.fh);
  const d = ctx.getImageData(0, 0, a.fw, a.fh).data;
  let x0 = a.fw, x1 = 0, y0 = a.fh, y1 = 0;
  for (let y = 0; y < a.fh; y++)
    for (let x = 0; x < a.fw; x++)
      if (d[(y * a.fw + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return { x0: x0 - a.fw / 2, x1: x1 + 1 - a.fw / 2, y0: y0 - a.fh / 2, y1: y1 + 1 - a.fh / 2 };
}

/** Find where the feet are and how big the body is, from the facing-down frames. */
function measure(idle: AnimInfo, walk: AnimInfo) {
  const w = scan(walk), i = scan(idle);
  const footY = walk.footY;
  return {
    footY,
    box: { left: Math.min(i.x0, w.x0), right: Math.max(i.x1, w.x1), top: Math.min(i.y0, w.y0) - footY, bottom: Math.max(i.y1, w.y1) - footY + 2 },
  };
}

/** Frame index at time t (attack and idle/walk all loop). */
export function frameAt(a: AnimInfo, t: number): number {
  let r = t % a.total;
  for (let f = 0; f < a.frames; f++) {
    r -= a.durations[f];
    if (r < 0) return f;
  }
  return a.frames - 1;
}
