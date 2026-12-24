// What one home screen version is made of. All six share the same skeleton (src/ui/home/index.ts): a picture, a big
// logo, four main buttons, two small ones, and the player's party standing in the picture.
import type { Pix, Dir, LogoLook, Col } from './paint';

export type Goal = 'solo' | 'multi' | 'party' | 'sandbox';
/** 0 at rest, 1 pointed at, 2 pressed. */
export type State = 0 | 1 | 2;
export interface Rect { x: number; y: number; w: number; h: number }
/** Everything is placed in picture pixels (one is `px` screen pixels), so nothing falls between pixels. */
export interface Frame { w: number; h: number; px: number; shape: 'wide' | 'low' | 'tall' }
export interface Layout { logo: { x: number; y: number; w: number }; buttons: Rect[]; small: Rect[]; /** Clicking here opens the party. */ party: Rect }
export interface Actor { species: string; anim: 'idle' | 'walk' | 'sleep' | 'attack' | 'shoot'; dir: Dir; x: number; y: number; /** Walks from `x` by this many pixels a second, round and round between `from` and `to`. */ vx?: number; from?: number; to?: number; tint?: [Col, number]; shadow?: number; still?: boolean }
export interface Scene { still: Pix | HTMLCanvasElement; actors: Actor[]; /** Drawn over the picture, under the Pokémon. */ under?(g: CanvasRenderingContext2D, t: number, cursor: Goal): void; over?(g: CanvasRenderingContext2D, t: number, cursor: Goal): void }
export interface HomeStyle {
  id: string;
  logo: LogoLook;
  layout(f: Frame): Layout;
  scene(f: Frame, party: string[], art: (key: string, tier: number, team?: number) => Promise<HTMLCanvasElement | null>): Promise<Scene> | Scene;
  /** A button's plate. `k`: which one (0 the main one). */
  plate(p: Pix, k: number, s: State): void;
  smallPlate?(p: Pix, k: number, s: State): void;
  /** Text: size as a share of the button's height, colours by state, where it starts (share of the width; 0.5 is the middle). */
  text: { size: number; main?: number; color: [string, string, string]; shadow?: string; align: 'left' | 'center'; pad?: number; icon?: boolean; small?: string; caps?: boolean };
  /** Shows what the button does, under its name (the main one). */
  sub?: boolean;
}
/** Buttons in a column. */
export function column(x: number, y: number, w: number, h: number, gap: number, first = h): Rect[] { const out: Rect[] = []; for (let k = 0; k < 4; k++) { const q = k ? h : first; out.push({ x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(q) }); y += q + gap; } return out; }
