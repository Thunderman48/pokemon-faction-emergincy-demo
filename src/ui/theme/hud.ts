// The new match interface (research/Game-UI.md). All orders, prices, queues and messages come from Hud; this class arranges
// the parts (see theme.css for the two arrangements) and fills the panels: a proper sheet for one squad, every squad with
// its own health when there are many, the whole army when nothing is selected, and the queue of a building.
import { isWorkerSquad, siteWaits } from '../../client/economy';
import { DATA } from '../../data';
import { BUILDINGS, ECON } from '../../data/economy';
import type { Struct } from '../../sim/game';
import type { Building } from '../../sim/map';
import type { Squad } from '../../sim/world';
import type { Selection } from '../commandCards';
import { el, img } from '../dom';
import { Hud } from '../hud';
import { icon } from '../icons';
import { itemIcon, itemName } from '../production';
import { pokeName, TEXT } from '../strings';
import { RECIPE, symbolOf, themedIcon } from './icons';
import { newUi } from './index';

const QUEUE = 5;
const pct = (v: number) => `${Math.round(Math.max(0, Math.min(1, v)) * 100)}%`;
const level = (v: number) => (v <= 0.2 ? 'red' : v <= 0.5 ? 'yellow' : 'green');
const ic = (id: string, cls = 'n-i') => `<img class="${cls}" src="${icon(id)}" alt="">`;
const bar = (v: number, cls = '', text = '') => `<span class="n-bar ${cls || level(v)}"><i style="width:${pct(v)}"></i>${text ? `<b>${text}</b>` : ''}</span>`;
const STATES = new Set(['stun', 'freeze', 'burn', 'poison', 'taunt', 'root']);

/** Changes only what differs, so a button under the pointer (and its tooltip) stays the same element while bars move. */
function patch(to: Element, from: Element) {
  const a = [...to.childNodes], b = [...from.childNodes];
  b.forEach((n, k) => {
    const o = a[k];
    if (!o) { to.appendChild(n); return; }
    if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) { to.replaceChild(n, o); return; }
    if (!(n instanceof Element)) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; return; }
    const e = o as Element;
    for (const { name } of [...e.attributes]) if (!n.hasAttribute(name)) e.removeAttribute(name);
    for (const { name, value } of [...n.attributes]) if (e.getAttribute(name) !== value) e.setAttribute(name, value);
    patch(e, n);
  });
  for (const o of a.slice(b.length)) o.remove();
}

export class NextHud extends Hud {
  private html = '';

  constructor(...a: ConstructorParameters<typeof Hud>) {
    super(...a);
    const root = this.root, find = (q: string) => root.querySelector<HTMLElement>(q)!;
    root.classList.add('n-hud');
    // ---- the top: menu, tier and clock on the left; the economy on the right
    const top = el('div', 'n-top'), left = el('div', 'n-top-l');
    const menu = find('.menu-btn'); menu.innerHTML = `${ic('menu')}<span>${TEXT.menu}</span>`;
    const help = find('.help-btn'); help.innerHTML = ic('help');
    left.append(find('.top-left'), find('.top-center'));
    top.append(left, find('.top-right'));
    // ---- the minimap with the whole army and free workers above it (StarCraft II)
    const mapCol = el('div', 'n-mapcol'), quick = el('div', 'n-quick');
    const all = el('button', 'n-quick-b'); all.innerHTML = `${ic('army')}<b></b><kbd>F2</kbd>`; all.title = TEXT.g.armyTip; all.addEventListener('click', () => this.selectArmy());
    const idle = el('button', 'n-quick-b idle'); idle.innerHTML = `${ic('worker')}<b></b><kbd>F1</kbd>`; idle.title = TEXT.g.eco.idle; idle.addEventListener('click', () => this.selectIdleWorker());
    quick.append(all, idle); this.quick = [all, idle];
    mapCol.append(quick, find('.minimap-box'));
    // ---- the selection with the control groups as tabs on it
    const mid = el('div', 'n-mid'); this.selPanel.className = 'n-sel';
    mid.append(this.groupBars[0], this.selPanel);
    // ---- the commands with the Build button on them
    const right = el('div', 'n-right'); right.append(this.buildBtn, this.cardEl);
    this.portraitBox.remove();
    this.console.append(mapCol, mid, right);
    root.prepend(top);
    this.buildBtn.innerHTML = `${ic('build')}<span>${TEXT.g.build.button}</span><kbd>B</kbd>`;
    // (pointerdown, so a redraw between press and release can't swallow it)
    this.selPanel.addEventListener('pointerdown', (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-sq],[data-cancel],[data-kind]'); if (!t) return;
      e.preventDefault();
      const w = this.ctx.world;
      if (t.dataset.sq) { const s = w.squadById.get(Number(t.dataset.sq)); if (!s) return; if (e.shiftKey) this.ctx.sel.remove(s); else this.ctx.sel.set([s]); }
      else if (t.dataset.cancel) { const b = this.ctx.sel.building; if (b) this.ctx.issue({ t: 'cancelItem', b: b.id, k: Number(t.dataset.cancel) }); }
      else { const l = w.squads.filter((s) => s.team === this.ctx.localTeam && s.species === t.dataset.kind && !s.g?.until); if (l.length) this.ctx.sel.set(l); }
    });
  }
  private quick: HTMLButtonElement[] = [];

  dispose() { this.root.classList.remove('n-hud'); super.dispose(); }

  // ---------------- commands ----------------

  protected drawCard() {
    super.drawCard();
    this.card.forEach((c, i) => {
      if (!c) return;
      const b = this.slots[i], s = symbolOf(c.icon);
      b.dataset.kind = c.icon.startsWith('poke:') ? 'face' : c.place ? 'pic' : 'sym';
      // (plain orders are pale: as a button's colour a deeper blue-grey, so the white symbol shows)
      if (s) b.style.setProperty('--tone', s[1] === '#dfe7ee' ? '#6f7f98' : s[1]);
      const look = newUi()?.look;
      if (s && look && RECIPE[look].tile) b.querySelector<HTMLImageElement>('.slot-icon')!.src = themedIcon(c.icon, look, true)!;
    });
  }

  // ---------------- groups, army, free workers ----------------

  protected updateGroups() {
    super.updateGroups();
    const w = this.ctx.world, sel = this.ctx.sel, chosen = [...sel.ids].sort().join();
    this.groupBars[0].querySelectorAll<HTMLButtonElement>('.group-btn').forEach((b, k) => {
      const l = sel.groups[k + 1].map((id) => w.squadById.get(id)).filter((s): s is Squad => !!s), hp = l.length ? l.reduce((a, s) => a + s.hp / s.maxHp, 0) / l.length : 0;
      b.style.setProperty('--hp', pct(hp)); b.dataset.hp = level(hp);
      b.classList.toggle('on', l.length > 0 && l.map((s) => s.id).sort().join() === chosen);
      b.querySelector('.group-count')!.textContent = l.length ? `${l.length}` : '';
    });
    const army = w.squads.filter((s) => s.team === this.ctx.localTeam && !isWorkerSquad(s) && !s.g?.until && s.members.length).length, idle = this.idleWorkers().length;
    [army, idle].forEach((n, k) => { this.quick[k].querySelector('b')!.textContent = `${n}`; this.quick[k].classList.toggle('none', !n); });
  }

  // ---------------- the selection ----------------

  protected drawPanel(sel: Selection) {
    this.console.dataset.sel = sel.kind === 'squads' && sel.squads.length > 1 ? 'many' : sel.kind;
    const h = sel.kind === 'none' ? this.armyHtml() : sel.kind === 'building' ? this.buildingHtml(sel.building, sel.player) : sel.squads.length === 1 ? this.squadHtml(sel.squads[0]) : this.manyHtml(sel.squads);
    if (h === this.html) return;
    this.html = h;
    const t = el('div'); t.innerHTML = h; patch(this.selPanel, t);
  }

  private face(species: string) { return this.ctx.portraits[species] ?? icon('hero'); }

  /** Nothing selected: every kind you have, with how many squads and their health; a press selects them. */
  private armyHtml() {
    const N = TEXT.g.nui, w = this.ctx.world, mine = w.squads.filter((s) => s.team === this.ctx.localTeam && s.members.length && !s.g?.until);
    const block = (title: string, sym: string, l: Squad[]) => {
      const kinds = new Map<string, Squad[]>(); for (const s of l) kinds.set(s.species, [...(kinds.get(s.species) ?? []), s]);
      const cells = [...kinds].sort((a, b) => b[1].length - a[1].length).map(([k, q]) => `<button class="n-cell" data-kind="${k}" title="${pokeName(k)}"><img src="${this.face(k)}" alt="">${bar(q.reduce((a, s) => a + s.hp / s.maxHp, 0) / q.length)}<em>${q.length}</em></button>`).join('');
      return `<section class="n-block"><h3>${ic(sym)}${title}<b>${l.length}</b></h3><div class="n-cells">${cells || `<p class="n-none">${N.nobody}</p>`}</div></section>`;
    };
    return `<div class="n-army">${block(N.army, 'army', mine.filter((s) => !isWorkerSquad(s)))}${block(N.workers, 'worker', mine.filter(isWorkerSquad))}</div>`;
  }

  /** Many squads: each with its own members and health (never merged by kind); the leading kind is marked (Tab changes it). */
  private manyHtml(l: Squad[]) {
    const N = TEXT.g.nui, lead = l[0].species, max = 24, n = l.reduce((a, s) => a + s.members.length, 0);
    const cell = (s: Squad) => `<button class="n-cell${s.species === lead ? ' lead' : ''}${s.g?.evo ? ' busy' : ''}" data-sq="${s.id}" title="${pokeName(s.species)}"><img src="${this.face(s.species)}" alt="">${bar(s.hp / s.maxHp)}<em>${s.members.length}</em></button>`;
    return `<div class="n-many${l.length <= 14 ? ' few' : ''}"><h3><b>${N.squads(l.length)}</b><span>${N.pokemon(n)}</span>${l.length > max ? `<span>${TEXT.more(l.length - max)}</span>` : ''}</h3><div class="n-cells">${l.slice(0, max).map(cell).join('')}</div></div>`;
  }

  private squadHtml(s: Squad) {
    const N = TEXT.g.nui, g = s.g, G = this.ctx.world.game, sp = DATA.species[s.species], enemy = s.team !== this.ctx.localTeam, max = s.slots.length;
    const job = g && !enemy ? this.jobText(s, g) : TEXT.orders[s.order?.type ?? 'idle'] ?? '';
    const pips = max > 1 && max <= DATA.engine.pipsMaxMembers ? Array.from({ length: max }, (_, k) => `<i class="${k < s.members.length ? 'on' : ''}"></i>`).join('') : '';
    const states = (g?.st ?? []).filter((q) => STATES.has(q.k)).slice(0, 5).map((q) => ic(`st:${q.k}`)).join('');
    const stat = (id: string, name: string, v: string) => `<span class="n-stat" title="${name}">${ic(id)}<b>${v}</b><small>${name}</small></span>`;
    const stats = g && G ? stat('atk', N.atk, `${Math.round(G.fx.baseHit(s) * 5 * G.fx.power(s, null, null))}`) + stat('def', N.def, `${Math.round(G.fx.defOf(s))}`) + stat('spd', N.spd, s.speed.toFixed(1)) + stat('kills', N.kills, `${g.kills}`) : '';
    const item = g?.item ? TEXT.g.items[g.item] : null, passive = g ? TEXT.g.passives[g.passive] : null;
    const trait = (sym: string, kind: string, t: [string, string] | null) => `<div class="n-trait${t ? '' : ' empty'}" title="${t?.[1] ?? ''}"><span class="n-slot">${t ? ic(sym) : ''}</span><div><small>${kind}</small><b>${t?.[0] ?? TEXT.itemNone}</b><p>${t?.[1] ?? ''}</p></div></div>`;
    return `<div class="n-one${enemy ? ' enemy' : ''}"><div class="n-face"><img src="${this.face(s.species)}" alt=""></div>
      <div class="n-main"><header><h2>${pokeName(s.species)}</h2><span class="n-tag">${enemy ? TEXT.enemy : TEXT.classes[sp?.class ?? 'none']}</span>${states}<span class="n-job">${g?.evo ? '' : job}</span></header>
      ${bar(s.hp / s.maxHp, '', `${Math.ceil(s.hp)} / ${Math.round(s.maxHp)}`)}
      ${g?.evo ? bar(1 - g.evo.left / g.evo.total, 'work', TEXT.g.jobs.evolving) : ''}
      <div class="n-crew">${pips ? `<span class="n-pips">${pips}</span>` : ''}<span>${TEXT.members(s.members.length, max)}</span>${sp?.class === 'worker' && g ? `<span class="n-stam" title="${TEXT.staminaLong}">${TEXT.stamina}${bar(g.stam / ECON.stamina.max, 'stam')}</span>` : ''}</div>
      <div class="n-stats">${stats}</div></div>
      <div class="n-traits">${trait(g?.item ? `item:${g.item}` : '', TEXT.item, item as [string, string] | null)}${trait('star', TEXT.passive, passive as [string, string] | null)}</div></div>`;
  }

  private buildingHtml(b: Building, player: boolean) {
    const N = TEXT.g.nui, w = this.ctx.world, st = w.game?.struct(b.id) as Struct | undefined, key = st?.key ?? (b.kind === 'altar' ? `altar${b.variant}` : b.kind);
    const pic = this.buildingPortrait(b) ?? icon(`b:${key}`), hp = st ? st.hp / st.maxHp : 1;
    let work = '', aside = '';
    if (st?.construction) {
      const wait = player ? siteWaits(w, st) : null;
      work = `${bar(st.progress, 'work', TEXT.g.progress(Math.round(st.progress * 100)))}<p class="n-note${wait ? ' warn' : ''}">${ic('log')}${TEXT.g.woodLeft(st.wood, st.woodNeed)}${wait === 'builder' ? ` · ${TEXT.g.eco.waits.builder}` : ''}</p>`;
    } else if (st && player && st.queue.length) {
      const q = st.queue[0], rest = Array.from({ length: Math.max(QUEUE - 1, st.queue.length - 1) }, (_, k) => st.queue[k + 1]);
      work = `<div class="n-queue"><button class="n-cell now" data-cancel="0" title="${TEXT.g.queueTip}"><img src="${itemIcon(q, this.ctx.portraits)}" alt=""></button><div class="n-now"><b>${itemName(q)}</b>${bar(1 - q.left / q.total, 'work', `${Math.ceil(q.left / 20)} s`)}</div>${rest.map((r, k) => (r ? `<button class="n-cell" data-cancel="${k + 1}" title="${itemName(r)}: ${TEXT.g.queueTip}"><img src="${itemIcon(r, this.ctx.portraits)}" alt=""></button>` : `<span class="n-cell empty">${k + 2}</span>`)).join('')}</div>`;
    } else if (st && player) {
      const inside = w.squads.filter((s) => s.team === st.team && (s.g?.inside === st.id || (s.g?.ph === 'resting' && s.g.job && 'b' in s.g.job && s.g.job.b === st.id)));
      const room = st.kind === 'center' ? ECON.slots.center : st.kind === 'campfire' ? ECON.slots.campfire : st.kind === 'mine' ? ECON.slots.mine : BUILDINGS[st.key].shelter;
      if (inside.length || ['center', 'campfire', 'mine'].includes(st.kind)) work = `<div class="n-queue"><span class="n-inside">${N.inside} <b>${inside.length}/${room}</b></span>${inside.map((s) => `<button class="n-cell" data-sq="${s.id}"><img src="${this.face(s.species)}" alt="">${bar(s.hp / s.maxHp)}</button>`).join('')}</div>`;
      if (st.kind === 'command' || st.kind === 'storehouse') { const n = w.squads.filter((s) => s.team === st.team && s.g?.job?.k === 'gather' && w.game!.dropOff(s) === st).length; aside = `<p class="n-note">${ic('gather')}${TEXT.g.eco.bringing(n)}</p>`; }
    }
    return `<div class="n-one build${player ? '' : ' enemy'}"><div class="n-face pic"><img src="${pic}" alt=""></div><div class="n-main"><header><h2>${TEXT.buildings[key] ?? key}</h2>${b.kind === 'command' ? `<span class="n-tag">${TEXT.tierBadge(st?.tier ?? b.tier)}</span>` : ''}${player ? '' : `<span class="n-tag">${TEXT.enemy}</span>`}</header>
      ${bar(hp, '', st ? `${Math.ceil(st.hp)} / ${st.maxHp}` : '')}${work || `<p class="n-desc">${TEXT.buildingDesc[key] ?? ''}</p>`}${aside}</div></div>`;
  }
}

/** A small button for the Dev Mode page. */
export const symbolImg = (id: string) => img(icon(id), 'n-i');
