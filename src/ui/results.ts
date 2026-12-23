// The end of a match: Victory or Defeat and both sides' numbers (StarCraft's score screen, a Pokémon window's look).
import type { Game, TeamGame } from '../sim/game';
import { el, shield } from './dom';
import { TEXT } from './strings';

export function showResults(g: Game, team: number, won: boolean, seconds: number, again: (() => void) | null, title: () => void, watch: () => void): HTMLElement {
  const R = TEXT.g.results, root = el('div', 'results'), box = el('div', 'box results-box');
  // (the loser still has a Command Center: it surrendered or left)
  const loser = won ? 1 - team : team, gaveUp = g.structs.some((b) => b.team === loser && b.kind === 'command' && !b.construction);
  box.append(el('div', `results-title ${won ? 'win' : 'lose'}`, won ? R.win : R.lose), el('div', '', gaveUp ? (won ? R.winLeft : R.loseLeft) : won ? R.winSub : R.loseSub));
  const s = Math.floor(seconds);
  box.appendChild(el('div', 'pm-sub', `${R.time} ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`));
  const table = el('table'), head = el('tr');
  head.append(el('th', '', ''), el('th', '', R.you), el('th', '', R.them));
  table.appendChild(head);
  const keys: (keyof TeamGame['stats'])[] = ['berries', 'stones', 'mega', 'trained', 'lost', 'kills', 'built', 'razed'];
  keys.forEach((k, i) => { const r = el('tr'); r.append(el('td', '', R.rows[i]), el('td', '', String(Math.round(g.tg[team].stats[k]))), el('td', '', String(Math.round(g.tg[1 - team].stats[k])))); table.appendChild(r); });
  box.appendChild(table);
  const line = el('div', 'line'), btn = (t: string, f: () => void, main = false) => { const b = el('button', `box btn${main ? ' start-btn' : ''}`, t); b.addEventListener('click', f); line.appendChild(b); };
  if (again) btn(R.again, again, true);
  btn(R.title, title);
  btn(R.watch, watch);
  box.appendChild(line);
  root.appendChild(box);
  shield(root);
  return root;
}
