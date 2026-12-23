// The player's party, kept in this browser.
import { cleanParty, defaultParty } from '../data/parties';
import type { Party } from '../sim/game';

const KEY = 'pokemon-factions.party';
export function loadParty(): Party {
  try { const s = localStorage.getItem(KEY); if (s) return cleanParty(JSON.parse(s)); } catch { /* storage blocked or broken: the starter party */ }
  return defaultParty();
}
export function saveParty(p: Party) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage blocked */ } }
