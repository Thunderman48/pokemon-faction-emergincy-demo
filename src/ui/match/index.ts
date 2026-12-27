// The remade match interface (owner, 2026-12-26): pixel style, its structure based on the one before the emergency demo.
// Both old arrangements (src/ui/layouts.ts): the StarCraft bar and the Party Bar. Three styles after real pixel Pokémon
// games to compare in Dev Mode → NEW UI, until the owner picks one; `?skin=guild&layout=party` in the link turns one on.
import { setIconSource } from '../icons';
import { matchFrames } from './frames';
import { skinIcon } from './symbols';
import './structure.css';
import './skins.css';

export const SKINS = ['guild', 'council', 'gear'] as const;
export type SkinId = (typeof SKINS)[number];

let now: SkinId | null = (() => { const q = typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('skin') ?? ''; return (SKINS as readonly string[]).includes(q) ? (q as SkinId) : null; })();
export const matchSkin = () => now;
let set: string[] = [];
function apply() {
  const b = document.body;
  for (const k of set) b.style.removeProperty(k);
  set = [];
  if (!now) { delete b.dataset.skin; setIconSource(null); return; }
  b.dataset.skin = now;
  for (const [k, v] of Object.entries(matchFrames(now))) { b.style.setProperty(k, v); set.push(k); }
  const s = now; setIconSource((id) => skinIcon(id, s));
}
/** Main rebuilds the HUD on `newuichange`. */
export function setMatchSkin(s: SkinId | null) { now = s; apply(); window.dispatchEvent(new Event('newuichange')); }
export const startMatchSkin = () => { if (now) apply(); };
