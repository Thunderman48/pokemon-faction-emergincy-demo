// Designs for the interface (owner, 2026-12-28): twelve pixel looks on the structure from before the emergency demo, each
// after a real pixel game, one after our own title. base.css has the sizes they share; each design has its own file for
// its painted edges and one for its style. Tried out in Dev Mode → DESIGNS (or `?design=title` in the link) until the owner
// picks one; without a design the game looks as it always did.
// (first: the designs' own sheets come after it and win)
import './base.css';
import type { MapBarLook } from '../../views/hpBars';
import { setMapBarLook } from '../../views/hpBars';
import { setIconSource } from '../icons';
import { applyUiStyle, uiStyle } from '../uiStyles';
import { symbol, type Recipe } from './symbols';
import { title } from './title';
import { firered } from './firered';
import { advance } from './advance';
import { moonlighter } from './moonlighter';
import { emerald } from './emerald';
import { emblem } from './emblem';
import { shovel } from './shovel';
import { chained } from './chained';
import { ranger } from './ranger';
import { rogue } from './rogue';
import { loop } from './loop';
import { gameboy } from './gameboy';

export interface Design {
  id: string;
  /** Painted edges and patterns, as CSS variables on the page. */
  art(): Record<string, string>;
  /** Symbols on panels; and on the command keys, if they differ. */
  symbols: Recipe; keys?: Recipe;
  bars: MapBarLook;
  /** Writes a name in the design's own lettering (a picture), or null when plain letters do. */
  letter?(text: string, scale: number): Promise<string> | null;
}
export const DESIGNS: Design[] = [title, firered, advance, moonlighter, emerald, emblem, shovel, chained, ranger, rogue, loop, gameboy];

let now: Design | null = null;
export const design = () => now;
let set: string[] = [];
export function useDesign(id: string | null) {
  const b = document.body;
  for (const k of set) b.style.removeProperty(k);
  set = [];
  now = DESIGNS.find((d) => d.id === id) ?? null;
  if (!now) { delete b.dataset.design; setIconSource(null); applyUiStyle(uiStyle()); }
  else {
    const d = now;
    b.dataset.design = d.id;
    for (const [k, v] of Object.entries(d.art())) { b.style.setProperty(k, v); set.push(k); }
    setIconSource((name) => symbol(name, d.symbols, d.id));
    setMapBarLook(d.bars);
  }
  // (main builds the screens and the HUD again)
  window.dispatchEvent(new Event('designchange'));
}
/** The symbol of a command key. */
export const keySymbol = (name: string) => (now?.keys ? symbol(name, now.keys, `${now.id}!`) : null);
export const linkedDesign = () => new URLSearchParams(location.search).get('design');

/** Lettering already drawn: the panel is written anew a few times a second and must not flicker. */
const drawn = new Map<string, HTMLImageElement>();
/** Fills an element with a name: the design's lettering when it has one, else plain text. */
export function writeName(e: HTMLElement, text: string, scale = 1) {
  e.textContent = text;
  const d = now, pic = d?.letter?.(text, scale);
  if (!pic) return;
  const done = drawn.get(text);
  if (done) { e.replaceChildren(done.cloneNode() as HTMLImageElement); return; }
  void pic.then(async (src) => {
    const i = new Image(); i.src = src; i.alt = text; i.className = 'd-letters'; i.draggable = false;
    await i.decode();
    i.style.width = `${i.naturalWidth * 2}px`; drawn.set(text, i);
    if (now === d && e.textContent === text) e.replaceChildren(i.cloneNode() as HTMLImageElement);
  }).catch(() => {});
}
