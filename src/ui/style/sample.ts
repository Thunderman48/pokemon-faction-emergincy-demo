// The same small piece of interface for every style, so only the style changes: a window with a list, buttons in each
// state, resources, HP, command slots, a tooltip and two party slots (real PMD portraits).
import { el, img } from '../dom';
import { icon } from '../icons';
import { pokeName, TEXT } from '../strings';
import { dress } from './apply';
import './sample.css';

export function styleSample(id: string, set: string, font?: string): HTMLElement {
  const S = TEXT.g.styles, root = el('div', 'us'), H = TEXT.g.home;
  dress(root, id, set, font);
  const res = el('div', 'us-win us-res');
  for (const [ic, n, d] of [['berry', '245', '+120'], ['stone', '180', '+90'], ['mega', '12', '+4']] as const) { const r = el('span', 'us-r'); r.append(img(icon(ic), 'us-i'), el('b', '', n), el('small', '', d)); res.appendChild(r); }
  const menu = el('div', 'us-win us-menu'); menu.append(el('div', 'us-title', S.title));
  const list = el('div', 'us-list');
  [H.nav.solo, H.nav.multi, H.nav.party, H.nav.sandbox].forEach((t, k) => list.appendChild(el('div', `us-row${k === 1 ? ' on' : ''}`, t))); menu.appendChild(list);
  const info = el('div', 'us-win us-info'), top = el('div', 'us-mon'), words = el('div', 'us-words');
  const hp = (part: number, c: string) => { const b = el('span', 'us-hp'), f = el('i', c); f.style.width = `${part}%`; b.appendChild(f); return b; };
  words.append(el('div', 'us-name', pokeName('kangaskhan')), hp(72, 'g'), el('div', 'us-quiet', S.stats)); top.append(img('sprites/kangaskhan/portrait.png', 'us-face'), words);
  info.append(top, el('div', 'us-text', S.text));
  const btns = el('div', 'us-btns'); (['rest', 'hot', 'down', 'off'] as const).forEach((c, k) => btns.appendChild(el('span', `us-b ${c}`, S.buttons[k]))); info.appendChild(btns);
  const card = el('div', 'us-win us-card'); ['attack', 'move', 'stop', 'hold', 'build', 'skill1'].forEach((ic, k) => { const s = el('span', `us-slot${k === 0 ? ' hot' : k === 5 ? ' off' : ''}`); s.append(el('em', '', 'QWEASD'[k]), img(icon(ic), 'us-i')); card.appendChild(s); });
  const party = el('div', 'us-win us-party'); (['eevee', 'munchlax'] as const).forEach((s, k) => { const r = el('span', 'us-slot us-p'), w = el('span', 'us-pw'); w.append(el('span', '', pokeName(s)), hp(k ? 34 : 100, k ? 'y' : 'g')); r.append(img(`sprites/${s}/portrait.png`, 'us-face sm'), w); party.appendChild(r); });
  root.append(res, menu, info, card, party);
  return root;
}
