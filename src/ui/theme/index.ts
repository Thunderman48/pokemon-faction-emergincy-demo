// The new interface (owner, 2026-12-25: practical, all the features, the feeling of a big game; 2026-12-26: in a pixel
// style). One structure in eight pixel styles, each after a real pixel game, and two arrangements, to compare in Dev Mode →
// NEW UI. research/Game-UI.md has the references. A style is its painted edges (frames.ts), how its symbols are shaded
// (icons.ts) and its colours, lettering and finish (looks.css).
//  - console: one bar along the bottom (StarCraft, Warcraft III).  - corners: separate pieces (Northgard).
import { setIconSource } from '../icons';
import { frames } from './frames';
import { themedIcon } from './icons';
import './theme.css';
import './looks.css';

export const LOOKS = ['stone', 'sea', 'wood', 'gold', 'steel', 'banner', 'grid', 'gen5'] as const;
export const ARRANGEMENTS = ['console', 'corners'] as const;
export type LookId = (typeof LOOKS)[number];
export type Arrangement = (typeof ARRANGEMENTS)[number];
export interface NewUi { look: LookId; arr: Arrangement }

/** null: the game's present interface. `?newui=wood-corners` in the link turns it on. */
let now: NewUi | null = (() => {
  const [l, a] = (typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('newui') ?? '').split('-');
  return (LOOKS as readonly string[]).includes(l) ? { look: l as LookId, arr: a === 'corners' ? 'corners' : 'console' } : null;
})();
export const newUi = () => now;
const apply = () => {
  const b = document.body;
  if (now) { b.dataset.look = now.look; b.dataset.arr = now.arr; for (const [k, v] of Object.entries(frames(now.look))) b.style.setProperty(k, v); const l = now.look; setIconSource((id) => themedIcon(id, l)); }
  else { delete b.dataset.look; delete b.dataset.arr; setIconSource(null); }
};
/** Main rebuilds the HUD on `newuichange`. */
export function setNewUi(v: NewUi | null) { now = v; apply(); window.dispatchEvent(new Event('newuichange')); }
export const startNewUi = () => { if (now) apply(); };
