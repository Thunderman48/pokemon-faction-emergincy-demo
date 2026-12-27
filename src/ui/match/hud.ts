// The remade match interface. Orders, prices, queues and messages come from Hud; this class arranges the parts the way the
// game did before the emergency demo (the StarCraft bar and the Party Bar, src/ui/layouts.ts), with room for everything
// added since, and fills the panels. structure.css places the parts, skins.css and frames.ts give them their style.
import { isWorkerSquad, siteWaits } from '../../client/economy';
import { DATA } from '../../data';
import { BUILDINGS, ECON } from '../../data/economy';
import type { Struct } from '../../sim/game';
import type { Building } from '../../sim/map';
import type { Squad } from '../../sim/world';
import type { Selection } from '../commandCards';
import { el } from '../dom';
import { Hud } from '../hud';
import { icon } from '../icons';
import { layout } from '../layouts';
import { itemIcon, itemName } from '../production';
import { pokeName, TEXT } from '../strings';
import { matchSkin, type SkinId } from './index';
import { LivingPortrait } from './portrait';
import { keyKind, skinIcon } from './symbols';

const QUEUE = 5, MANY = 24;
const pct = (v: number) => `${Math.round(Math.max(0, Math.min(1, v)) * 100)}%`;
const level = (v: number) => (v <= 0.2 ? 'red' : v <= 0.5 ? 'yellow' : 'green');
const ic = (id: string, cls = 'm-i') => `<img class="${cls}" src="${icon(id)}" alt="">`;
const bar = (v: number, cls = '', text = '') => `<span class="m-bar ${cls || level(v)}"><i style="width:${pct(v)}"></i>${text ? `<b>${text}</b>` : ''}</span>`;
const hp = (v: number, text = '') => `<div class="m-hp ${level(v)}"><span class="m-hpl">HP</span>${bar(v)}${text ? `<b class="m-hpn">${text}</b>` : ''}</div>`;
const STATES = new Set(['stun', 'freeze', 'burn', 'poison', 'taunt', 'root']);
const first = (sp: string) => { const d = DATA.species[sp]; return d.megaOf ? DATA.species[d.megaOf].line[0] : d.line[0]; };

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

export class MatchHud extends Hud {
  private html = '';
  private readonly skin: SkinId = matchSkin() ?? 'guild';
  private live = new LivingPortrait(this.skin, 176, 160);
  private pic = el('img', 'm-pic');
  private quick: HTMLButtonElement[] = [];
  private rows: { species: string | null; job: HTMLElement; n: HTMLElement }[] = [];

  constructor(...a: ConstructorParameters<typeof Hud>) {
    super(...a);
    const root = this.root, find = (q: string) => root.querySelector<HTMLElement>(q)!, party = layout() === 'party';
    root.classList.add('m-hud');
    find('.menu-btn').innerHTML = `${ic('menu')}<span>${TEXT.menu}</span>`;
    find('.help-btn').innerHTML = ic('help');

    // ---- top: MENU, tier and clock on the left; the economy on the right (as before, now with income and workers)
    const top = el('div', 'm-top'), left = el('div', 'm-tl'), right = el('div', 'm-tr');
    left.append(find('.top-left'), find('.top-center'));
    right.append(find('.top-right'));
    top.append(left, right);

    // ---- the whole army, free workers and the nine groups, on one strip
    const strip = el('div', 'm-strip');
    const all = el('button', 'm-quick army'); all.innerHTML = `${ic('army')}<b></b>`; all.title = TEXT.g.armyTip; all.addEventListener('click', () => this.selectArmy());
    const idle = el('button', 'm-quick idle'); idle.innerHTML = `${ic('worker')}<b></b>`; idle.title = TEXT.g.eco.idle; idle.addEventListener('click', () => this.selectIdleWorker());
    this.quick = [all, idle];
    strip.append(all, idle, this.groupBars[0]);

    // ---- the console: minimap, selection, portrait, commands
    const mm = find('.minimap-box');
    this.selPanel.className = 'm-sel'; this.portraitBox.className = 'm-face'; this.portraitBox.innerHTML = '';
    this.pic.alt = '';
    this.portraitBox.append(this.live.el, this.pic, el('span', 'm-facetag'));
    this.portraitBox.addEventListener('click', () => this.faceClick());
    const cmd = el('div', 'm-cmd'); cmd.append(this.cardEl);
    this.console.append(mm, this.selPanel, this.portraitBox, cmd);
    this.buildBtn.innerHTML = `${ic('build')}<span>${TEXT.g.build.button}</span><kbd>B</kbd>`;
    cmd.append(this.buildBtn);
    if (party) {
      // ---- the Party Bar: a row for each party slot down the left side, the minimap under the resources
      const side = el('div', 'm-side'), rows = find('.party-strip');
      this.partySlots().forEach((p, k) => {
        const b = rows.children[k] as HTMLElement, job = el('i', 'm-rowjob'), n = el('span', 'm-rown'), h = el('span', 'm-rowhp');
        b.append(h, job, n); this.rows.push({ species: p.species, job, n });
      });
      this.groupBars[1].remove();
      side.append(rows, strip); root.prepend(side);
      right.append(mm);
    } else { find('.party-strip').remove(); this.console.append(strip); }
    root.prepend(top);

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

  dispose() { this.root.classList.remove('m-hud'); super.dispose(); }

  update(dt: number) {
    super.update(dt);
    const s = this.shown();
    if (s) this.live.draw(this.ctx.sprites[s.species], s, dt, this.ctx.world.tick);
  }

  // ---------------- the portrait ----------------

  private shown(): Squad | null { const sel = this.selection(); return sel.kind === 'squads' ? sel.squads[0] : null; }
  /** Nothing selected: the nearest thing to a base, its first Command Center. */
  private base() { return this.ctx.world.game?.structs.find((b) => b.team === this.ctx.localTeam && b.kind === 'command' && !b.construction) ?? null; }
  private faceClick() {
    const s = this.shown(), b = this.ctx.sel.building ?? (s ? null : this.base()), v = this.getView();
    if (s) v?.setCenter(s.x, s.y);
    else if (b) { this.ctx.sel.selectBuilding(b); v?.setCenter(b.x + b.w / 2, b.y + b.h / 2); }
  }
  private drawFace(sel: Selection) {
    const s = sel.kind === 'squads' ? sel.squads[0] : null, b = sel.kind === 'building' ? sel.building : s ? null : this.base(), box = this.portraitBox;
    const has = !!s && !!this.ctx.sprites[s.species];
    box.classList.toggle('foe', (s ? s.team : b?.team ?? this.ctx.localTeam) !== this.ctx.localTeam);
    box.classList.toggle('empty', !s && !b);
    this.live.el.style.display = has ? '' : 'none';
    const src = b ? this.buildingPortrait(b) ?? icon(`b:${b.kind}`) : s && !has ? this.face(s.species) : '';
    this.pic.style.display = src ? '' : 'none';
    if (src && this.pic.getAttribute('src') !== src) this.pic.src = src;
    this.pic.classList.toggle('face', !!s);
    const tag = box.querySelector('.m-facetag')!, text = !s && b && sel.kind === 'none' ? TEXT.tierBadge(this.ctx.tier) : '';
    if (tag.textContent !== text) tag.textContent = text;
  }

  // ---------------- commands ----------------

  protected drawCard() {
    super.drawCard();
    this.card.forEach((c, i) => {
      if (!c) return;
      const b = this.slots[i], face = c.icon.startsWith('poke:') && !!this.ctx.portraits[c.icon.slice(5)], pic = !!c.place && !!this.ctx.buildingPic?.(c.place);
      b.dataset.kind = face ? 'face' : pic ? 'pic' : 'sym';
      b.dataset.tone = keyKind(c.id);
      if (b.dataset.kind === 'sym' && this.skin !== 'guild') { const u = skinIcon(c.icon, this.skin, !/^(item|plate|type):/.test(c.icon)); if (u) b.querySelector<HTMLImageElement>('.slot-icon')!.src = u; }
    });
  }

  // ---------------- groups, army, free workers, party rows ----------------

  protected updateGroups() {
    super.updateGroups();
    const w = this.ctx.world, sel = this.ctx.sel, chosen = [...sel.ids].sort().join();
    this.groupBars[0].querySelectorAll<HTMLButtonElement>('.group-btn').forEach((b, k) => {
      const l = sel.groups[k + 1].map((id) => w.squadById.get(id)).filter((s): s is Squad => !!s), v = l.length ? l.reduce((a, s) => a + s.hp / s.maxHp, 0) / l.length : 0;
      b.style.setProperty('--hp', pct(v)); b.dataset.hp = level(v);
      b.classList.toggle('on', l.length > 0 && l.map((s) => s.id).sort().join() === chosen);
      b.querySelector('.group-count')!.textContent = l.length ? `${l.length}` : '';
    });
    const army = w.squads.filter((s) => s.team === this.ctx.localTeam && !isWorkerSquad(s) && !s.g?.until && s.members.length).length, idle = this.idleWorkers().length;
    [army, idle].forEach((n, k) => { this.quick[k].querySelector('b')!.textContent = `${n}`; this.quick[k].classList.toggle('none', !n); });
    if (this.rows.length) this.updateRows();
  }
  /** What each party slot has in training: how far the first one is and how many are waiting. */
  private updateRows() {
    const q = (this.ctx.world.game?.structs ?? []).filter((b) => b.team === this.ctx.localTeam && !b.construction).flatMap((b) => b.queue.map((i, k) => ({ i, k }))), chosen = this.shown();
    for (const r of this.rows) {
      const l = r.species ? q.filter(({ i }) => (i.t === 'unit' || i.t === 'hero') && first(i.id) === r.species) : [], now = l.filter((x) => x.k === 0).map(({ i }) => 1 - i.left / i.total);
      const row = r.job.parentElement!, v = Number.parseInt(row.style.getPropertyValue('--hp') || '0', 10) / 100;
      r.job.style.width = pct(now.length ? Math.max(...now) : 0);
      const text = l.length ? `+${l.length}` : ''; if (r.n.textContent !== text) r.n.textContent = text;
      row.classList.toggle('making-one', l.length > 0);
      row.dataset.hp = level(v);
      row.classList.toggle('on', !!chosen && !!r.species && chosen.team === this.ctx.localTeam && first(chosen.species) === r.species);
    }
  }

  // ---------------- the selection ----------------

  protected drawPanel(sel: Selection) {
    this.console.dataset.sel = sel.kind === 'squads' && sel.squads.length > 1 ? 'many' : sel.kind;
    this.drawFace(sel);
    const h = sel.kind === 'none' ? this.armyHtml() : sel.kind === 'building' ? this.buildingHtml(sel.building, sel.player) : sel.squads.length === 1 ? this.squadHtml(sel.squads[0]) : this.manyHtml(sel.squads);
    const foe = sel.kind === 'building' ? !sel.player : sel.kind === 'squads' && sel.squads[0].team !== this.ctx.localTeam;
    this.selPanel.classList.toggle('foe', foe);
    if (h === this.html) return;
    this.html = h;
    const t = el('div'); t.innerHTML = h; patch(this.selPanel, t);
  }

  private face(species: string) { return this.ctx.portraits[species] ?? icon('hero'); }
  private cell(attr: string, title: string, src: string, v: number, n: string, cls = '') { return `<button class="m-cell ${cls}" ${attr} title="${title}"><img src="${src}" alt="">${bar(v)}<em>${n}</em></button>`; }

  /** Nothing selected: every kind you have, how many squads and their health; a press selects them. */
  private armyHtml() {
    const N = TEXT.g.nui, mine = this.ctx.world.squads.filter((s) => s.team === this.ctx.localTeam && s.members.length && !s.g?.until);
    const block = (title: string, sym: string, l: Squad[]) => {
      const kinds = new Map<string, Squad[]>(); for (const s of l) kinds.set(s.species, [...(kinds.get(s.species) ?? []), s]);
      const cells = [...kinds].sort((a, b) => b[1].length - a[1].length).map(([k, q]) => this.cell(`data-kind="${k}"`, pokeName(k), this.face(k), q.reduce((a, s) => a + s.hp / s.maxHp, 0) / q.length, `${q.length}`)).join('');
      return `<section class="m-block"><h3 class="m-plate">${ic(sym)}<span>${title}</span><b>${l.length}</b></h3><div class="m-cells">${cells || `<p class="m-none">${N.nobody}</p>`}</div></section>`;
    };
    return `<div class="m-army">${block(N.army, 'army', mine.filter((s) => !isWorkerSquad(s)))}${block(N.workers, 'worker', mine.filter(isWorkerSquad))}</div>`;
  }

  /** Many squads: each with its own members and health; the leading kind, whose commands show, is marked (Tab changes it). */
  private manyHtml(l: Squad[]) {
    const N = TEXT.g.nui, lead = l[0].species, n = l.reduce((a, s) => a + s.members.length, 0);
    const cells = l.slice(0, MANY).map((s) => this.cell(`data-sq="${s.id}"`, pokeName(s.species), this.face(s.species), s.hp / s.maxHp, `${s.members.length}`, `${s.species === lead ? 'lead' : ''}${s.g?.evo ? ' busy' : ''}`)).join('');
    return `<div class="m-many${l.length <= 12 ? ' few' : ''}"><h3 class="m-plate"><span>${pokeName(lead)}</span><b>${N.squads(l.length)}</b><small>${N.pokemon(n)}${l.length > MANY ? ` · ${TEXT.more(l.length - MANY)}` : ''}</small></h3><div class="m-cells">${cells}</div></div>`;
  }

  private squadHtml(s: Squad) {
    const N = TEXT.g.nui, g = s.g, G = this.ctx.world.game, sp = DATA.species[s.species], enemy = s.team !== this.ctx.localTeam, max = s.slots.length;
    const job = g && !enemy ? this.jobText(s, g) : TEXT.orders[s.order?.type ?? 'idle'] ?? '';
    const pips = max > 1 && max <= DATA.engine.pipsMaxMembers ? Array.from({ length: max }, (_, k) => `<i class="${k < s.members.length ? 'on' : ''}"></i>`).join('') : '';
    const states = (g?.st ?? []).filter((q) => STATES.has(q.k)).slice(0, 5).map((q) => ic(`st:${q.k}`)).join('');
    const stat = (id: string, name: string, v: string) => `<span class="m-stat" title="${name}">${ic(id)}<small>${name}</small><b>${v}</b></span>`;
    const stats = g && G ? stat('atk', N.atk, `${Math.round(G.fx.baseHit(s) * 5 * G.fx.power(s, null, null))}`) + stat('def', N.def, `${Math.round(G.fx.defOf(s))}`) + stat('spd', N.spd, s.speed.toFixed(1)) + stat('kills', N.kills, `${g.kills}`) : '';
    const item = g?.item ? TEXT.g.items[g.item] : null, passive = g ? TEXT.g.passives[g.passive] : null;
    const trait = (sym: string, kind: string, t: [string, string] | null) => `<div class="m-trait${t ? '' : ' empty'}" title="${t?.[1] ?? ''}"><span class="m-slot">${t ? ic(sym) : ''}</span><div><small>${kind}</small><b>${t?.[0] ?? TEXT.itemNone}</b><p>${t?.[1] ?? ''}</p></div></div>`;
    const worker = sp?.class === 'worker' && g;
    return `<div class="m-one"><header class="m-plate"><h2>${pokeName(s.species)}</h2><span class="m-tag">${enemy ? TEXT.enemy : TEXT.classes[sp?.class ?? 'none']}</span></header><div class="m-job">${states}<span>${job}</span></div>
      <div class="m-main">${hp(s.hp / s.maxHp, `${Math.ceil(s.hp)}/${Math.round(s.maxHp)}`)}
      ${g?.evo ? bar(1 - g.evo.left / g.evo.total, 'work', TEXT.g.jobs.evolving) : ''}
      <div class="m-crew">${pips ? `<span class="m-pips">${pips}</span>` : ''}<span>${TEXT.members(s.members.length, max)}</span>${worker ? `<span class="m-stam" title="${TEXT.staminaLong}">${TEXT.stamina}${bar(worker.stam / ECON.stamina.max, 'stam')}</span>` : ''}</div>
      <div class="m-stats">${stats}</div></div>
      <div class="m-traits">${trait(g?.item ? `item:${g.item}` : '', TEXT.item, item as [string, string] | null)}${trait('star', TEXT.passive, passive as [string, string] | null)}</div></div>`;
  }

  private buildingHtml(b: Building, player: boolean) {
    const N = TEXT.g.nui, w = this.ctx.world, st = w.game?.struct(b.id) as Struct | undefined, key = st?.key ?? (b.kind === 'altar' ? `altar${b.variant}` : b.kind);
    let work = '', aside = '';
    if (st?.construction) {
      const wait = player ? siteWaits(w, st) : null;
      work = `${bar(st.progress, 'work', TEXT.g.progress(Math.round(st.progress * 100)))}<p class="m-note${wait ? ' warn' : ''}">${ic('log')}${TEXT.g.woodLeft(st.wood, st.woodNeed)}${wait === 'builder' ? ` · ${TEXT.g.eco.waits.builder}` : ''}</p>`;
    } else if (st && player && st.queue.length) {
      const q = st.queue[0], rest = Array.from({ length: Math.max(QUEUE - 1, st.queue.length - 1) }, (_, k) => st.queue[k + 1]);
      work = `<div class="m-now"><button class="m-cell now" data-cancel="0" title="${TEXT.g.queueTip}"><img src="${itemIcon(q, this.ctx.portraits)}" alt=""></button><div><b>${itemName(q)}</b>${bar(1 - q.left / q.total, 'work', `${Math.ceil(q.left / 20)} s`)}</div></div><div class="m-queue">${rest.map((r, k) => (r ? `<button class="m-cell" data-cancel="${k + 1}" title="${itemName(r)}: ${TEXT.g.queueTip}"><img src="${itemIcon(r, this.ctx.portraits)}" alt=""></button>` : `<span class="m-cell empty">${k + 2}</span>`)).join('')}</div>`;
    } else if (st && player) {
      const inside = w.squads.filter((s) => s.team === st.team && (s.g?.inside === st.id || (s.g?.ph === 'resting' && s.g.job && 'b' in s.g.job && s.g.job.b === st.id)));
      const room = st.kind === 'center' ? ECON.slots.center : st.kind === 'campfire' ? ECON.slots.campfire : st.kind === 'mine' ? ECON.slots.mine : BUILDINGS[st.key].shelter;
      if (inside.length || ['center', 'campfire', 'mine'].includes(st.kind)) work = `<div class="m-queue"><span class="m-inside">${N.inside} <b>${inside.length}/${room}</b></span>${inside.map((s) => this.cell(`data-sq="${s.id}"`, pokeName(s.species), this.face(s.species), s.hp / s.maxHp, '')).join('')}</div>`;
      if (st.kind === 'command' || st.kind === 'storehouse') { const n = w.squads.filter((s) => s.team === st.team && s.g?.job?.k === 'gather' && w.game!.dropOff(s) === st).length; aside = `<p class="m-note">${ic('gather')}${TEXT.g.eco.bringing(n)}</p>`; }
    }
    const tag = !player ? TEXT.enemy : b.kind === 'command' ? TEXT.tierBadge(st?.tier ?? b.tier) : '';
    return `<div class="m-one build"><header class="m-plate"><h2>${TEXT.buildings[key] ?? key}</h2>${tag ? `<span class="m-tag">${tag}</span>` : ''}</header><div class="m-main">${hp(st ? st.hp / st.maxHp : 1, st ? `${Math.ceil(st.hp)}/${st.maxHp}` : '')}${work}${aside}${st?.queue.length || st?.construction ? '' : `<p class="m-desc">${TEXT.buildingDesc[key] ?? ''}</p>`}</div></div>`;
  }
}
