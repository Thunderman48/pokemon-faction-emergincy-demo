// The in-game HUD. Every part is built once here; the layout (src/ui/layouts.ts and layouts/*.css) only
// places, shows or hides the parts, the way each reference RTS arranges them (README → "Layouts and menus"):
// - menu bar: MENU (Warcraft III's F10 menu) and the debug button, which open the Settings window;
// - resources: Berries, Stones, Mega Stones, upkeep and captured points (wiki Economy);
// - tier badge and match clock; party strip (Party Bar layout); idle-worker button (StarCraft II);
// - console: minimap, selection panel, portrait and the 4 × 3 command card.
// Skin: Pokémon menu boxes and the battle HP bar (src/style.css, src/ui/skins/). Icons are pixel art drawn in code.
import { CONFIG } from '../config';
import { DATA } from '../data';
import { BUILDINGS, ECON } from '../data/economy';
import { SKILLS } from '../data/skills';
import type { SquadGame, Struct } from '../sim/game';
import type { Controls } from '../input/controls';
import type { Building } from '../sim/map';
import type { Squad } from '../sim/world';
import type { View, ViewCtx } from '../views/View';
import { CARD_SLOTS, cardFor, researchName, type Card, type Cmd, type Selection } from './commandCards';
import { el, hpBar, img, shield } from './dom';
import { icon } from './icons';
import { isWorkerSquad, siteWaits, workforce } from '../client/economy';
import { ui as sound } from '../client/audio';
import './eco.css';
import { BuildPanel } from './buildPanel';
import { EcoBar } from './ecoBar';
import { FieldInfo } from './fieldInfo';
import { itemName, Production } from './production';
import { Minimap } from './minimap';
import type { Settings } from './settings';
import { pokeName, TEXT } from './strings';
import { Tooltip } from './tooltip';

const buildingKey = (b: Building) => (b.kind === 'altar' ? `altar${b.variant}` : b.kind);

export class Hud {
  readonly minimap: Minimap;
  /** Set by main: a picture of a building in the current art style, or null if it can't be drawn. */
  buildingPortrait: (b: Building) => string | null = () => null;

  protected console: HTMLDivElement;
  protected selPanel: HTMLDivElement;
  protected portraitBox: HTMLDivElement;
  protected cardEl: HTMLDivElement;
  protected slots: HTMLButtonElement[] = [];
  protected tooltip = new Tooltip();
  protected hint: HTMLDivElement;
  protected deselect: HTMLButtonElement;
  protected help: HTMLDivElement;
  protected status: HTMLDivElement;
  protected tierEl: HTMLSpanElement;
  protected clockEl: HTMLSpanElement;
  protected partyCells: { btn: HTMLButtonElement; species: string | null; tier: number; count: HTMLSpanElement }[] = [];
  protected idleNext = 0;

  protected card: Card = [];
  protected subs: string[] = [];
  protected selSig = '';
  protected cardSig = '';
  protected panelSig = '';
  protected clock = 0;
  protected fitTop = () => {};
  protected frames = 0;
  protected fpsAcc = 0;
  protected slowAcc = 1;
  protected toast: HTMLDivElement;
  protected toastTimer = 0;
  protected cardLook = '';
  protected guide: HTMLDivElement;
  protected guideStep = -1;
  protected eco: EcoBar;
  protected buildBtn: HTMLButtonElement;
  protected panel: BuildPanel;
  protected making: Production;
  protected field: FieldInfo;
  protected feed: HTMLDivElement;
  /** Set by main: pause, and whether the guide shows (solo). */
  guideOn = false;
  protected groupBars: HTMLDivElement[];
  /** Removes the window listeners when the HUD is rebuilt (language change). */
  protected ac = new AbortController();
  protected ro: ResizeObserver;
  protected root: HTMLElement;

  constructor(root: HTMLElement, protected ctx: ViewCtx, protected settings: Settings, protected controls: Controls, protected getView: () => View | null) {
    // ---------- menu bar ----------
    const topLeft = el('div', 'top-left');
    const menuBtn = el('button', 'box menu-btn', TEXT.menu);
    menuBtn.title = TEXT.menuLong;
    menuBtn.addEventListener('click', () => settings.open('display', { inGame: true }));
    const debugBtn = el('button', 'box debug-btn');
    debugBtn.title = TEXT.debugLong;
    debugBtn.appendChild(img(icon('wrench'), 'debug-icon'));
    debugBtn.addEventListener('click', () => settings.open('test', { testOnly: true, inGame: true }));
    topLeft.append(menuBtn, debugBtn);
    const signal = this.ac.signal;
    this.root = root;
    window.addEventListener('keydown', (e) => {
      if (e.key === 'F10' && document.body.dataset.screen === 'game') { e.preventDefault(); if (settings.isOpen) settings.close(); else menuBtn.click(); }
    }, { signal });

    // ---------- tier and clock ----------
    const topCenter = el('div', 'box top-center');
    this.tierEl = el('span', 'tier-badge');
    this.tierEl.title = TEXT.tierLong;
    const clock = el('span', 'clock');
    clock.title = TEXT.clockLong;
    this.clockEl = el('span', 'clock-val', '00:00');
    clock.append(img(icon('clock'), 'res-icon'), this.clockEl);
    topCenter.append(this.tierEl, clock);
    // (a narrow screen, or the sandbox panel open: beside the menu buttons, so the resources never cover it)
    this.fitTop = () => {
      const W = root.clientWidth, r = topRight.getBoundingClientRect(), l = topLeft.getBoundingClientRect(), at = root.getBoundingClientRect().left;
      const tight = r.width > 0 && W / 2 + topCenter.offsetWidth / 2 + 8 > r.left - at;
      topCenter.classList.toggle('tight', tight);
      topCenter.style.setProperty('--tight-left', `${Math.round(l.right - at + 8)}px`);
    };

    // ---------- the economy, and help ----------
    this.eco = new EcoBar(ctx, { select: (l, next) => this.goTo(next ? [l[this.idleNext++ % l.length]] : l, !!next) });
    const helpBtn = el('button', 'box help-btn', TEXT.help);
    this.help = el('div', 'box help');
    this.help.style.display = 'none';
    helpBtn.addEventListener('click', () => {
      const open = this.help.style.display === 'none';
      this.help.style.display = open ? 'block' : 'none';
      if (open) {
        this.help.innerHTML = '';
        for (const l of this.controls.touchUsed ? TEXT.helpTouch : TEXT.helpPc) this.help.appendChild(el('div', '', l));
      }
    });
    const topRight = el('div', 'top-right');
    topRight.append(this.eco.el, helpBtn);

    // ---------- party strip (own layout): the 10 party slots ----------
    const party = el('div', 'box party-strip');
    for (const p of this.partySlots()) {
      const b = el('button', `party-slot ${p.kind}`);
      const face = p.species ? ctx.portraits[p.species] : null;
      if (face) b.appendChild(img(face, 'party-slot-icon'));
      else if (p.species) b.appendChild(img(icon('hero'), 'party-slot-icon pixel'));
      const count = el('span', 'party-slot-count');
      const label = el('span', 'party-slot-info');
      const pname = p.species ? pokeName(p.species) : TEXT.partySlot[p.kind];
      label.append(el('span', 'party-slot-name', pname), el('span', 'party-slot-kind', TEXT.partySlot[p.kind]));
      b.append(label, count, img(icon('lock'), 'over-lock'));
      if (p.species) b.addEventListener('click', () => this.selectSpecies(p.species!));
      this.partyCells.push({ btn: b, species: p.species, tier: p.tier, count });
      party.appendChild(b);
    }

    // ---------- building without looking for a worker, and what is being made (owner, 2026-12-24) ----------
    this.buildBtn = el('button', 'build-btn');
    this.buildBtn.append(img(icon('build'), 'build-btn-icon'), el('span', '', TEXT.g.build.button), el('kbd', '', 'B'));
    this.buildBtn.title = TEXT.g.build.buttonTip;
    this.panel = new BuildPanel(ctx, (k) => controls.startPlacing(k));
    this.buildBtn.addEventListener('click', () => this.toggleBuild());
    this.making = new Production(ctx, (b) => { ctx.sel.selectBuilding(b); this.getView()?.setCenter(b.x + b.w / 2, b.y + b.h / 2); });
    this.field = new FieldInfo(ctx, controls, getView);
    this.feed = el('div', 'feed');

    // ---------- control groups (StarCraft II's group tabs above the console; rows in the Party Bar) ----------
    this.groupBars = [el('div', 'box group-bar sc'), el('div', 'group-bar party-groups')];
    for (const bar of this.groupBars) {
      const all = el('button', 'group-all', TEXT.g.army); all.title = TEXT.g.armyTip; all.addEventListener('click', () => this.selectArmy()); bar.appendChild(all);
      for (let g = 1; g <= 9; g++) {
        const b = el('button', 'group-btn');
        b.title = TEXT.groupLong(g);
        b.append(el('span', 'group-num', `${g}`), img('', 'group-icon'), el('span', 'group-count', ''));
        // tap or click selects (twice quickly jumps the camera); a long press saves the selection (touch)
        let timer = 0, saved = false;
        b.addEventListener('pointerdown', () => { saved = false; timer = window.setTimeout(() => { saved = true; this.controls.group(g, 'save'); navigator.vibrate?.(15); }, CONFIG.input.longPressMs); });
        const cancel = () => clearTimeout(timer);
        b.addEventListener('pointerup', cancel);
        b.addEventListener('pointerleave', cancel);
        b.addEventListener('click', (e) => { if (saved) return; this.controls.group(g, e.ctrlKey || e.metaKey ? 'save' : e.shiftKey ? 'add' : 'select'); });
        bar.appendChild(b);
      }
    }
    party.appendChild(this.groupBars[1]);

    this.status = el('div', 'box status');
    this.status.style.display = 'none';
    this.hint = el('div', 'box target-hint');
    this.hint.style.display = 'none';

    // ---------- console ----------
    this.console = el('div', 'console');
    this.console.dataset.inset = '';
    const mm = el('div', 'box minimap-box');
    this.minimap = new Minimap(ctx, getView, (x, y, right, queue) => controls.orderAt(x, y, right, queue));
    mm.appendChild(this.minimap.el);
    this.selPanel = el('div', 'box selection');
    this.portraitBox = el('div', 'box portrait-box');
    this.cardEl = el('div', 'box card');
    for (let i = 0; i < CARD_SLOTS; i++) {
      const b = el('button', 'slot');
      // a long press on a skill (touch) turns its auto-cast on or off, like a right click
      let hold = 0, held = false;
      b.addEventListener('pointerdown', (e) => { held = false; if (e.pointerType !== 'mouse') hold = window.setTimeout(() => { held = this.toggleAuto(i); if (!held && this.card[i]) { this.showTip(this.card[i]!, true); held = true; } }, CONFIG.input.longPressMs); });
      for (const t of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(t, () => clearTimeout(hold));
      b.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!held) this.toggleAuto(i); });
      b.addEventListener('click', () => { if (!held) this.press(i); held = false; });
      b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && this.card[i]) this.showTip(this.card[i]!, false); });
      b.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') this.tooltip.hide(); });
      this.slots.push(b);
      this.cardEl.appendChild(b);
    }
    this.console.append(mm, this.selPanel, this.portraitBox, this.cardEl);

    root.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') controls.touchUsed = true; }, { capture: true, signal: this.ac.signal });
    this.deselect = el('button', 'box deselect', TEXT.deselect);
    this.deselect.addEventListener('click', () => { if (this.aiming()) this.controls.setTargeting(null); else this.clearSelection(); });

    this.toast = el('div', 'match-toast');
    this.guide = el('div', 'box guide');
    this.guide.style.display = 'none';
    ctx.say = (k, a) => this.say(k, a);
    controls.cardKey = (k) => this.cardKey(k);
    root.append(this.toast, this.guide, topLeft, topCenter, topRight, this.help, party, this.groupBars[0], this.status, this.hint, this.console, this.making.el, this.feed, this.buildBtn, this.panel.el, this.field.el, this.eco.pop, this.tooltip.el, this.deselect);
    shield(this.guide, topLeft, topCenter, topRight, this.help, party, this.groupBars[0], this.console, this.making.el, this.feed, this.buildBtn, this.panel.el, this.eco.pop, this.tooltip.el, this.deselect);

    // keep the camera centred on the part of the screen the layout's bottom block leaves free
    const inset = () => this.measureInset();
    this.ro = new ResizeObserver(inset);
    this.ro.observe(this.console);
    window.addEventListener('layoutchange', () => { this.cardSig = ''; requestAnimationFrame(inset); }, { signal });
    window.addEventListener('resize', inset, { signal });
    inset();

    // Esc closes an open sub-card first (StarCraft's Build menu), before it cancels targeting
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape' || document.body.dataset.screen !== 'game') return;
      if (this.panel.isOpen) { this.panel.close(); e.stopImmediatePropagation(); return; }
      if (!this.subs.length) return;
      this.subs.pop();
      this.tooltip.hide();
      e.stopImmediatePropagation();
    }, { capture: true, signal });
  }

  protected partySlots() {
    const G = this.ctx.world.game;
    return G ? G.rules.parties[this.ctx.localTeam].slots.map((p) => ({ kind: p.kind, species: p.species, tier: p.kind === 'sub' ? 4 : p.kind === 'legend' ? 5 : 1 })) : DATA.party;
  }

  /** News with a place goes to the list at the side (click: go there); the rest is a short message over the console
   *  (Warcraft III's yellow lines). */
  say(key: string, arg?: string, x?: number, y?: number) {
    const f = TEXT.g.note[key];
    if (!f) return;
    if (x !== undefined && y !== undefined && !['cantReach', 'needBerries'].includes(key)) { this.news(key, f(arg ?? ''), x, y); return; }
    this.toast.textContent = f(arg ?? '');
    this.toast.classList.toggle('bad', key.startsWith('need') || ['blocked', 'noTarget', 'queueFull', 'cantReach', 'noWorker'].includes(key));
    if (key.startsWith('need') || key === 'blocked') sound.error();
    this.toast.classList.remove('show');
    void this.toast.offsetWidth;
    this.toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toast.classList.remove('show'), 2600);
  }
  protected news(key: string, text: string, x: number, y: number) {
    const bad = ['tired', 'noMore', 'pointLost', 'heroFell', 'buildLost', 'noRest', 'hungry'].includes(key), b = el('button', `news${bad ? ' bad' : ''}`);
    b.append(img(icon(NEWS_ICON[key] ?? 'star'), 'news-icon'), el('span', '', text));
    b.addEventListener('click', () => { this.getView()?.setCenter(x, y); b.remove(); });
    // (the same news again only counts up)
    const same = [...this.feed.children].find((c) => (c as HTMLElement).dataset.text === text) as HTMLElement | undefined;
    if (same) { const n = Number(same.dataset.n ?? 1) + 1; same.remove(); b.dataset.n = String(n); b.appendChild(el('b', '', `×${n}`)); }
    b.dataset.text = text;
    this.feed.prepend(b);
    while (this.feed.children.length > 4) this.feed.lastChild!.remove();
    window.setTimeout(() => b.classList.add('old'), bad ? 9000 : 5500);
    window.setTimeout(() => b.remove(), bad ? 9600 : 6100);
  }

  /** Every fighter (F2, StarCraft II; the ALL button by the groups). */
  protected selectArmy() {
    const l = this.ctx.world.squads.filter((s) => s.team === this.ctx.localTeam && !isWorkerSquad(s) && !s.g?.until && s.members.length);
    if (l.length) this.goTo(l, false); else this.say('noArmy');
  }
  /** Backspace: the camera to each Command Center in turn (StarCraft II). */
  protected nextBase() {
    const l = this.ctx.world.game?.structs.filter((b) => b.team === this.ctx.localTeam && b.kind === 'command') ?? [], b = l[this.baseNext++ % Math.max(1, l.length)];
    if (b) this.getView()?.setCenter(b.x + b.w / 2, b.y + b.h / 2);
  }
  protected baseNext = 0;

  protected toggleBuild() { this.controls.setTargeting(null); this.eco.close(); this.tooltip.hide(); this.panel.toggle(); }
  protected goTo(l: Squad[], camera: boolean) { this.ctx.sel.set(l); if (camera && l[0]) this.getView()?.setCenter(l[0].x, l[0].y); }

  /** A hotkey of the open card (matches). */
  protected cardKey(key: string): boolean {
    if (document.body.dataset.screen !== 'game') return false;
    if (key === 'F1') { this.selectIdleWorker(); return true; }
    if (key === 'F2') { this.selectArmy(); return true; }
    if (key === 'Backspace') { this.nextBase(); return true; }
    if (key === 'Tab') { this.nextLead(); return true; }
    if (this.panel.key(key)) return true;
    if (key === 'B' && this.ctx.world.game && !this.card.some((c) => c?.key === 'B')) { this.toggleBuild(); return true; }
    if (!this.ctx.world.game || key.length !== 1) return false;
    const i = this.card.findIndex((c) => c?.key === key);
    if (i < 0) return false;
    this.press(i);
    return true;
  }

  /** Tab: the next kind of Pokémon in the selection leads the card (StarCraft's subgroups). */
  protected nextLead() {
    const sq = this.ctx.sel.squads(this.ctx.world);
    if (sq.length < 2) return;
    const lead = sq[0].species, k = sq.findIndex((s) => s.species !== lead);
    if (k > 0) this.ctx.sel.set([...sq.filter((s) => s.species !== lead), ...sq.filter((s) => s.species === lead)]);
  }

  protected toggleAuto(i: number): boolean {
    const c = this.card[i], sq = this.ctx.sel.squads(this.ctx.world);
    if (!c || c.skill === undefined || c.auto === undefined || !sq.length) return false;
    const id = sq[0].g?.skills[c.skill];
    this.ctx.issue({ t: 'auto', squads: sq.filter((q) => q.g?.skills[c.skill!] === id).map((q) => q.id), slot: c.skill, on: !c.auto });
    return true;
  }

  /** Removes the HUD (it is rebuilt when the language changes). */
  dispose() {
    this.ac.abort();
    this.ro.disconnect();
    this.root.innerHTML = '';
  }

  protected aiming() { const c = this.controls; return !!(c.targeting || c.placing || c.casting); }

  /** Match clock, kept across a rebuild. */
  get clockSeconds() { return this.clock; }
  set clockSeconds(v: number) { this.clock = v; }

  protected measureInset() {
    // the bottom block: every visible HUD part that sits on the bottom edge (strip or floating panels)
    // measured from the HUD's own bottom edge (it sits inside the safe area, above the home-indicator strip)
    let h = 0;
    const root = this.root.getBoundingClientRect();
    const H = root.bottom, W = root.width;
    for (const e of document.querySelectorAll<HTMLElement>('#hud .console, #hud .console > *')) {
      const r = e.getBoundingClientRect();
      if (!r.width || !r.height || r.bottom < H - 24 || r.width > W * 0.9 && e !== this.console) continue;
      if (r.height > root.height * 0.6) continue; // side bars are not a bottom block
      h = Math.max(h, H - r.top);
    }
    // the camera centre sits in the middle of the map area above the console (and above the safe strip)
    const gameH = document.getElementById('game')?.clientHeight ?? window.innerHeight;
    this.ctx.viewInsetBottom = h + Math.max(0, gameH - H);
    document.documentElement.style.setProperty('--inset', `${Math.round(h)}px`);
  }

  setStatus(text: string | null) {
    this.status.style.display = text ? 'block' : 'none';
    if (text) this.status.textContent = text;
  }

  /** Called when a match starts. */
  resetClock() { this.clock = 0; }

  refresh() {
    this.settings.refresh();
    this.cardSig = '';
    this.panelSig = '';
    this.slowAcc = 1;
  }

  protected selection(): Selection {
    const sel = this.ctx.sel;
    const b = sel.building;
    if (b) return { kind: 'building', building: b, player: b.team === this.ctx.localTeam };
    const squads = sel.squads(this.ctx.world);
    return squads.length ? { kind: 'squads', squads } : { kind: 'none' };
  }

  protected clearSelection() {
    this.ctx.sel.clear();
  }

  protected selectSpecies(species: string) {
    const mine = this.ctx.world.squads.filter((s) => s.team === this.ctx.localTeam && (s.species === species || (DATA.species[s.species].megaOf ?? '') === species || DATA.species[s.species].line[0] === species || DATA.species[DATA.species[s.species].megaOf ?? '']?.line[0] === species));
    if (!mine.length) return;
    this.ctx.sel.set(mine);
  }

  protected idleWorkers(): Squad[] {
    return this.ctx.world.squads.filter((s) => s.team === this.ctx.localTeam && DATA.species[s.species]?.class === 'worker' && !s.order && !s.g?.job && !s.g?.evo);
  }

  protected selectIdleWorker() {
    const idle = this.idleWorkers();
    if (!idle.length) return;
    const s = idle[this.idleNext++ % idle.length];
    this.ctx.sel.set([s]);
    this.getView()?.setCenter(s.x, s.y);
  }

  // ---------------- command card ----------------

  protected showTip(c: Cmd, touch: boolean) {
    this.tooltip.show(c, !c.wired && !c.sub && !c.give && !c.place && c.skill === undefined && c.id !== 'back', touch, this.ctx.world.teams[this.ctx.localTeam]?.res);
  }

  protected press(i: number) {
    const c = this.card[i];
    if (!c) return;
    const touch = this.controls.touchUsed;
    if (c.lock) { this.showTip(c, true); return; }
    if (c.id === 'back') { this.subs.pop(); this.tooltip.hide(); return; }
    if (c.sub === 'build' && this.ctx.world.game) { this.toggleBuild(); return; }
    if (c.sub) { this.subs.push(c.sub); this.tooltip.hide(); return; }
    if (c.wired === 'stop') { this.controls.stopSelected(); return; }
    if (c.wired === 'hold') { this.controls.holdSelected(); return; }
    if (c.wired === 'reinforce') { this.controls.reinforceSelected(); return; }
    if (c.price && !this.canPay(c)) return;
    // Shift: five at once, as far as the Berries go (StarCraft II)
    if (c.give?.t === 'train' && this.ctx.shiftHeld) for (let k = 1, left = this.ctx.world.teams[this.ctx.localTeam].res[0] - c.price![0]; k < 5 && left >= c.price![0]; k++, left -= c.price![0]) this.ctx.issue(c.give);
    if (c.give) { this.ctx.issue(c.give); if (touch) this.showTip(c, true); if (c.give.t === 'evolve' || c.give.t === 'plate') { this.subs = []; this.tooltip.hide(); } return; }
    if (c.place) { this.subs = []; this.tooltip.hide(); this.controls.startPlacing(c.place); return; }
    if (c.skill !== undefined) { this.tooltip.hide(); this.controls.startCast(c.skill); return; }
    if (c.wired) { this.controls.setTargeting(this.controls.targeting === c.wired ? null : c.wired); return; }
    // not built yet: say so (on touch there is no hover, so the tap shows the tooltip)
    this.showTip(c, true);
    if (!touch) this.slots[i].classList.add('nope');
    setTimeout(() => this.slots[i].classList.remove('nope'), 300);
  }

  /** Says what is missing when a price can't be paid. */
  protected canPay(c: Cmd): boolean {
    const res = this.ctx.world.teams[this.ctx.localTeam].res;
    for (let k = 0; k < 3; k++) if (res[k] < c.price![k]) { this.say(['needBerries', 'needStones', 'needMega'][k]); this.eco.flash(k); return false; }
    return true;
  }

  /** Cooldowns, what can be paid, and auto-cast marks, kept up between redraws. */
  protected liveCard() {
    const res = this.ctx.world.teams[this.ctx.localTeam]?.res, sq = this.ctx.sel.squads(this.ctx.world)[0], t = this.ctx.world.tick;
    // (nobody working and nobody on the way: the worker buttons glow)
    const team = this.ctx.localTeam, none = !this.ctx.world.squads.some((s) => s.team === team && isWorkerSquad(s)) && !this.ctx.world.game?.structs.some((b) => b.team === team && b.queue.length);
    this.card.forEach((c, i) => {
      if (!c) return;
      const b = this.slots[i];
      if (c.price && res) b.classList.toggle('poor', !c.lock && c.price.some((v, k) => res[k] < v));
      if (c.give?.t === 'train') b.classList.toggle('first-step', none && !c.lock && DATA.species[c.give.species].class === 'worker' && !b.classList.contains('poor'));
      if (c.skill !== undefined && sq?.g) {
        const s = SKILLS[sq.g.skills[c.skill]], left = Math.max(0, sq.g.cd[c.skill] - t) / 20;
        b.style.setProperty('--cd', `${s && left > 0 ? Math.min(100, (left / s.cd) * 100) : 0}%`);
        const lab = b.querySelector<HTMLElement>('.slot-cd');
        if (lab) { const txt = left > 0 ? `${Math.ceil(left)}` : sq.g.skills[c.skill] === 'iceShard' ? `×${sq.g.n.shards ?? 0}` : ''; if (lab.textContent !== txt) lab.textContent = txt; }
      }
    });
  }

  protected drawCard() {
    this.card.forEach((c, i) => {
      const b = this.slots[i];
      b.innerHTML = '';
      b.className = 'slot';
      b.disabled = !c;
      b.removeAttribute('title');
      delete b.dataset.cmd;
      if (!c) { b.classList.add('empty'); return; }
      const poke = c.icon.startsWith('poke:') ? this.ctx.portraits[c.icon.slice(5)] : null;
      const bpic = c.place ? this.ctx.buildingPic?.(c.place) : null;
      b.appendChild(img(bpic ?? poke ?? icon(c.icon), bpic ? 'slot-icon building-icon' : poke ? 'slot-icon portrait-icon' : 'slot-icon'));
      if (c.key && c.key.length === 1) b.appendChild(el('span', 'slot-key', c.key));
      b.appendChild(el('span', 'slot-name', c.name));
      if (c.lock) { b.classList.add('locked'); b.appendChild(img(icon('lock'), 'over-lock')); }
      else if (!c.wired && !c.sub && !c.give && !c.place && c.skill === undefined && c.id !== 'back') b.classList.add('unwired');
      if (c.lit) b.classList.add('lit');
      if (c.skill !== undefined) { b.classList.add('skill'); if (c.auto && !c.lock) b.classList.add('auto'); b.appendChild(el('span', 'slot-cd', '')); }
      if (c.price && !c.lit) { const pr = el('span', 'slot-price'); (['berry', 'stone', 'mega'] as const).forEach((ic, k) => { if (c.price![k]) { const q = el('span', `p-${ic}`, String(c.price![k])); pr.appendChild(q); } }); b.appendChild(pr); }
      if (c.sub) b.classList.add('has-sub');
      b.dataset.cmd = c.id;
    });
  }

  // ---------------- per-frame update ----------------

  update(dt: number) {
    const inGame = document.body.dataset.screen === 'game';
    // (a match counts its own ticks, so the clock is right at any speed and the same on both computers)
    if (this.ctx.world.game) this.clock = this.ctx.world.tick / 20;
    else if (inGame && !this.settings.isOpen) this.clock += dt;
    this.frames++;
    this.fpsAcc += dt;
    if (this.fpsAcc >= 0.5) {
      const w = this.ctx.world;
      this.settings.setStats(`${TEXT.fps} ${Math.round(this.frames / this.fpsAcc)}  ·  ${TEXT.squads} ${w.squads.length}  ·  ${TEXT.units} ${w.members.length}`);
      this.frames = 0;
      this.fpsAcc = 0;
    }
    this.minimap.update(dt);

    const sel = this.selection();
    const selSig = sel.kind === 'squads' ? `s${sel.squads.map((s) => s.id).join(',')}` : sel.kind === 'building' ? `b${sel.building.id}` : 'n';
    if (selSig !== this.selSig) {
      this.selSig = selSig;
      this.subs = [];
      this.tooltip.hide();
    }
    // touch has no Esc or right click: the same button backs out of an order first, then clears the selection
    const back = this.aiming(), show = this.controls.touchUsed && (back || sel.kind !== 'none') ? 'block' : 'none', label = back ? TEXT.g.cancel : TEXT.deselect;
    if (this.deselect.style.display !== show) this.deselect.style.display = show;
    if (this.deselect.textContent !== label) this.deselect.textContent = label;
    const sub = this.subs[this.subs.length - 1] ?? null;
    const lead = sel.kind === 'squads' ? sel.squads[0].species : sel.kind === 'building' ? `${sel.building.id}` : '';
    const inMatch = !!this.ctx.world.game;
    const cardSig = `${sel.kind}|${lead}|${sub}|${this.ctx.tier}${inMatch ? `|${Math.floor(this.ctx.world.tick / 5)}|${sel.kind === 'squads' ? sel.squads.length : ''}` : ''}`;
    if (cardSig !== this.cardSig) {
      this.cardSig = cardSig;
      this.card = cardFor(this.ctx.world, sel, sub, this.ctx.tier, this.ctx.localTeam);
      // (a match's card changes with the match: worked out a few times a second, redrawn when it looks different)
      const look = JSON.stringify(this.card.map((q) => q && [q.id, q.name, q.icon, q.lock, q.lit, q.price, q.auto, q.key, q.place ? !!this.ctx.buildingPic?.(q.place) : 0]));
      if (look !== this.cardLook || !inMatch) { this.cardLook = look; this.drawCard(); }
      this.cardEl.classList.toggle('sub-open', !!sub);
    }
    this.field.update();
    this.pointer();
    if (inMatch) this.liveCard();
    const t = this.controls.targeting;
    // Reinforce shows when it's working (owner, 2026-12-09): lit while the repeat is on, pulsing while healing
    const squads = sel.kind === 'squads' ? sel.squads : [];
    const repeat = squads.some((q) => q.reinforceToggle), healing = squads.some((q) => this.ctx.world.healing(q));
    for (const b of this.slots) {
      b.classList.toggle('active', (!!t && b.dataset.cmd === t) || (!!this.controls.casting && b.dataset.cmd === `skill${this.controls.casting.slot + 1}`) || (b.dataset.cmd === 'reinforce' && repeat));
      if (b.dataset.cmd === 'reinforce') b.classList.toggle('healing', healing);
    }
    const cst = this.controls.casting, plc = this.controls.placing;
    let hint = t === 'gather' ? TEXT.g.gatherHint : t === 'rally' ? TEXT.g.rallyHint : t ? TEXT.targetHint[t] ?? '' : cst ? TEXT.g.castHint((TEXT.g.skills[cst.id] ?? [cst.id])[0]) : plc ? `${TEXT.buildings[plc]}: ${TEXT.g.placeHint}` : '';
    if (this.controls.touchUsed) hint = hint.replace(/\s*[(][^)]*Esc[^)]*[)]/, '');
    this.hint.style.display = hint ? 'block' : 'none';
    if (hint && this.hint.textContent !== hint) this.hint.textContent = hint;

    this.slowAcc += dt;
    if (this.slowAcc >= 0.25) {
      this.slowAcc = 0;
      this.drawPanel(sel);
      this.updateTop();
      this.fitTop();
      this.updateGroups();
      this.eco.update(); this.making.update(); this.panel.update();
      this.buildBtn.style.display = this.ctx.world.game ? '' : 'none';
      this.buildBtn.classList.toggle('on', this.panel.isOpen);
      if (this.ctx.world.game) { this.stepGuide(); this.warn(); }
    }
  }

  /** Trouble the player should hear about, each at most once in a while. */
  protected warn() {
    const w = this.ctx.world, G = w.game!, team = this.ctx.localTeam, t = w.tick / 20, f = workforce(w, team), due = (k: string, every: number) => { if (t - (this.warned[k] ?? -1e9) < every && t >= (this.warned[k] ?? 0)) return false; this.warned[k] = t; return true; };
    const at = f.onGround[0];
    if (at && !G.structs.some((b) => b.team === team && (b.kind === 'campfire' || b.kind === 'center')) && due('rest', 90)) this.news('noRest', TEXT.g.note.noRest(''), at.x, at.y);
    const cc = G.structs.find((b) => b.team === team && b.kind === 'command');
    if (cc && t > 40 && w.teams[team].res[0] < 1 && G.upkeep(team) > 0 && due('hungry', 75)) this.news('hungry', TEXT.g.note.hungry(''), cc.x + 2, cc.y + 2);
  }
  protected warned: Record<string, number> = {};

  /** What a right click would do, shown by the pointer (StarCraft's and Age of Empires' cursors). */
  protected pointer() {
    const sel = this.ctx.sel.squads(this.ctx.world), G = this.ctx.world.game;
    let c = '';
    if (G && !this.controls.touchUsed && sel.length && sel[0].team === this.ctx.localTeam && !this.aiming()) {
      const t = this.controls.pointed(), foe = this.ctx.hover && this.ctx.hover.team !== this.ctx.localTeam, workers = sel.some(isWorkerSquad), b = t?.b !== undefined ? G.struct(t.b) : undefined;
      if (foe || (b && b.team !== this.ctx.localTeam)) c = workers && !sel.some((s) => !isWorkerSquad(s)) ? '' : 'attack';
      else if (workers && (t?.bush !== undefined || t?.rock !== undefined || b?.kind === 'mine' && !b.construction)) c = 'gather';
      else if (workers && b && (b.construction || b.hp < b.maxHp - 1)) c = 'build';
    }
    if (c !== this.cursor) { this.cursor = c; document.body.dataset.cur = c; }
  }
  protected cursor = '';

  /** The short guide for new players (solo): one step at a time, done by doing it. */
  protected stepGuide() {
    const G = this.ctx.world.game!, team = this.ctx.localTeam, w = this.ctx.world;
    if (!this.guideOn) { if (this.guide.style.display !== 'none') this.guide.style.display = 'none'; return; }
    const mine = w.squads.filter((s) => s.team === team), has = (k: string) => G.structs.some((b) => b.team === team && b.key === k);
    const done = [
      mine.filter((s) => DATA.species[s.species].class === 'worker').length > 1, G.tg[team].stats.stones > 0 || mine.some((s) => s.g!.job?.k === 'gather' && s.g!.job.res === 'stone'),
      has('campfire') || has('center'), mine.some((s) => DATA.species[s.species].class !== 'worker'), has('mine'), mine.some((s) => DATA.species[s.species].stage !== 'first' && DATA.species[s.species].stage !== 'single'), false,
    ];
    const step = done.indexOf(false);
    if (step === this.guideStep) return;
    this.guideStep = step;
    this.guide.innerHTML = '';
    this.guide.style.display = '';
    const close = el('button', 'guide-close', TEXT.g.guide.close);
    close.addEventListener('click', () => { this.guideOn = false; this.guide.style.display = 'none'; });
    this.guide.append(el('div', 'guide-head', `${TEXT.g.guide.title} ${step + 1}/${done.length}`), el('div', 'guide-text', TEXT.g.guide.steps[step]), close);
  }

  /** Group buttons: the first squad's portrait and how many squads, dim when empty. */
  protected updateGroups() {
    const sel = this.ctx.sel, w = this.ctx.world;
    for (const bar of this.groupBars)
      bar.querySelectorAll<HTMLButtonElement>('.group-btn').forEach((b, k) => {
        const ids = sel.groups[k + 1].filter((id) => w.squadById.has(id));
        const first = ids.length ? w.squadById.get(ids[0])! : null;
        b.classList.toggle('empty', !first);
        const icon = b.querySelector<HTMLImageElement>('.group-icon')!;
        const src = first ? this.ctx.portraits[first.species] ?? '' : '';
        if (icon.getAttribute('src') !== src) { if (src) icon.src = src; else icon.removeAttribute('src'); }
        b.querySelector('.group-count')!.textContent = ids.length > 1 ? `${ids.length}` : '';
      });
  }

  protected updateTop() {
    const tier = this.ctx.tier;
    this.tierEl.textContent = TEXT.tierBadge(tier);
    const s = Math.floor(this.clock);
    this.clockEl.textContent = `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    const mine = this.ctx.world.squads.filter((q) => q.team === this.ctx.localTeam);
    for (const p of this.partyCells) {
      const of = (q: Squad) => (DATA.species[q.species].megaOf ? DATA.species[DATA.species[q.species].megaOf!].line[0] : DATA.species[q.species].line[0]) === p.species;
      const n = p.species ? mine.filter(of).length : 0;
      const locked = !p.species || tier < p.tier;
      p.btn.classList.toggle('locked', locked);
      p.btn.classList.toggle('alive', n > 0);
      p.count.textContent = n ? `${n}` : '';
      const sq = p.species ? mine.filter(of) : [];
      p.btn.style.setProperty('--hp', `${sq.length ? Math.round((sq.reduce((a, q) => a + q.hp / q.maxHp, 0) / sq.length) * 100) : 0}%`);
      const name = p.species ? pokeName(p.species) : '';
      const kind = TEXT.partySlot[this.partySlots()[this.partyCells.indexOf(p)].kind];
      p.btn.title = !p.species ? `${kind}: ${TEXT.partyEmpty}` : tier < p.tier ? `${kind}: ${TEXT.heroLocked(name, p.tier)}` : `${kind}: ${name}. ${TEXT.partyAlive(n)}`;
    }
  }

  // ---------------- selection panel and portrait ----------------

  protected drawPanel(sel: Selection) {
    const sig = sel.kind === 'squads'
      ? sel.squads.map((s) => `${s.id}:${s.order?.type ?? 'idle'}:${s.hp}:${s.members.length}`).join('|')
      : sel.kind === 'building' ? `b${sel.building.id}:${this.ctx.construction}:${this.ctx.tier}:${this.ctx.packId}` : 'none';
    const live = this.ctx.world.game ? `${Math.floor(this.ctx.world.tick / 5)}` : '';
    if (sig + live === this.panelSig) return;
    this.panelSig = sig + live;
    const p = this.selPanel;
    p.innerHTML = '';
    p.className = 'box selection';
    this.portraitBox.innerHTML = '';
    this.console.dataset.sel = sel.kind === 'squads' && sel.squads.length > 1 ? 'many' : sel.kind;
    if (sel.kind === 'none') { p.appendChild(el('div', 'sel-empty', TEXT.noSelection)); return; }
    if (sel.kind === 'building') { this.drawBuilding(sel.building, sel.player); return; }
    if (sel.squads.length === 1) { this.drawSquad(sel.squads[0]); return; }
    p.classList.add('many');
    const grid = el('div', 'party');
    const max = 12;
    for (const s of sel.squads.slice(0, max)) {
      const face = this.ctx.portraits[s.species];
      const cell = el('button', 'party-cell');
      cell.title = `${pokeName(s.species)} (${s.members.length})`;
      if (face) cell.appendChild(img(face, 'party-icon'));
      cell.append(el('span', 'party-count', `${s.members.length}`), hpBar(s.hp / s.maxHp, false));
      // StarCraft: click selects just that squad, Shift+click drops it from the selection
      cell.addEventListener('click', (e) => {
        if (e.shiftKey) this.ctx.sel.remove(s);
        else this.ctx.sel.set([s]);
      });
      grid.appendChild(cell);
    }
    if (sel.squads.length > max) grid.appendChild(el('div', 'party-more', TEXT.more(sel.squads.length - max)));
    p.appendChild(grid);
  }

  protected drawSquad(s: Squad) {
    const face = this.ctx.portraits[s.species], g = s.g, G = this.ctx.world.game;
    const sp0 = DATA.species[s.species];
    const kit = sp0 ? { cls: sp0.class, passive: sp0.kit?.passive ?? '' } : null;
    const enemy = s.team !== this.ctx.localTeam;
    if (face) this.portraitBox.appendChild(img(face, 'portrait'));
    const info = el('div', 'sel-info');
    const name = el('div', 'sel-name', pokeName(s.species));
    if (enemy) name.appendChild(el('span', 'sel-tag enemy', TEXT.enemy));
    const cls = TEXT.classes[kit?.cls ?? 'none'];
    info.append(name, el('div', 'sel-sub', g ? `${cls} · ${TEXT.g.hpNums(Math.ceil(s.hp), Math.round(s.maxHp))} ${TEXT.hp}` : `${cls} · ${TEXT.squadInfo(s.members.length)}`), hpBar(s.hp / s.maxHp, true));
    // member pips: how many of the squad's Pokémon are alive (Reinforce brings the rest back)
    const max = s.slots.length;
    if (max > 1) {
      const pips = el('div', 'pips');
      pips.title = TEXT.membersLong;
      // big squads (the Dev Mode trial of 15 or 20) show the count only
      if (max <= DATA.engine.pipsMaxMembers) for (let k = 0; k < max; k++) pips.appendChild(el('span', k < s.members.length ? 'pip on' : 'pip'));
      pips.appendChild(el('span', 'pip-text', TEXT.members(s.members.length, max)));
      info.appendChild(pips);
    }
    if (kit?.cls === 'worker') {
      const st = hpBar(g ? g.stam / ECON.stamina.max : 1, true, TEXT.stamina, 'stamina');
      st.title = TEXT.staminaLong;
      info.appendChild(st);
    }
    if (g?.evo) { const c = el('div', 'build-bar'); c.style.setProperty('--p', `${Math.round((1 - g.evo.left / g.evo.total) * 100)}%`); c.appendChild(el('span', '', TEXT.g.jobs.evolving)); info.appendChild(c); }
    else info.appendChild(el('div', 'sel-order', g && !enemy ? this.jobText(s, g) : TEXT.orders[s.order?.type ?? 'idle'] ?? ''));
    if (g && G) info.appendChild(el('div', 'sel-stats', TEXT.g.stats(Math.round(G.fx.baseHit(s) * 5 * G.fx.power(s, null, null)), Math.round(G.fx.defOf(s)), s.speed.toFixed(1)) + (g.kills ? ` · ${TEXT.g.kills(g.kills)}` : '')));
    // held item and passive
    const passive = g ? TEXT.g.passives[g.passive] : kit ? TEXT.passiveNames[kit.passive] : null;
    const row = el('div', 'sel-slots');
    const itemL = el('span', 'slot-pill');
    itemL.title = TEXT.itemLong;
    if (g?.item) { itemL.title = TEXT.g.items[g.item]?.[1] ?? ''; itemL.append(img(icon(`item:${g.item}`), 'pill-icon'), el('span', '', TEXT.g.items[g.item]?.[0] ?? g.item)); }
    else itemL.append(el('span', 'slots-label', TEXT.item), el('span', '', TEXT.itemNone));
    row.appendChild(itemL);
    if (passive) {
      const pl = el('span', 'slot-pill');
      pl.title = passive[1];
      pl.append(el('span', 'slots-label', TEXT.passive), el('span', '', passive[0]));
      row.appendChild(pl);
    }
    info.appendChild(row);
    this.selPanel.appendChild(info);
  }

  /** What a squad is doing, for the panel. */
  protected jobText(s: Squad, g: SquadGame): string {
    const J = TEXT.g.jobs, j = g.job;
    if (s.order?.type === 'cast') return J.cast;
    if (!j) return s.order?.type === 'attackB' ? TEXT.orders.attack : g.inside ? J.inside : TEXT.orders[s.order?.type ?? 'idle'] ?? '';
    if (g.ph === 'toShelter' || g.ph === 'sheltered') return J.shelter;
    if (g.ph === 'resting' || g.ph === 'ground' || g.ph === 'wait') return j.k === 'heal' ? J.heal : J[g.ph];
    if (g.ph === 'back') return J.back;
    if (j.k === 'gather') return J[j.res];
    if (g.ph === 'tree' || g.ph === 'chop' || g.ph === 'haul') return J.tree;
    return j.k === 'place' ? J.build : J[j.k] ?? '';
  }

  /** A building of a match: HP, progress and wood, what is in training, who is inside. */
  protected drawStruct(st: Struct, player: boolean) {
    const G = this.ctx.world.game!, w = this.ctx.world, pic = this.buildingPortrait(st);
    this.portraitBox.appendChild(img(pic ?? icon(`b:${st.key}`), pic ? 'portrait building-pic' : 'portrait pixel'));
    const info = el('div', 'sel-info'), name = el('div', 'sel-name', TEXT.buildings[st.key] ?? st.key);
    if (!player) name.appendChild(el('span', 'sel-tag enemy', TEXT.enemy));
    const sub = [TEXT.g.hpNums(Math.ceil(st.hp), st.maxHp) + ` ${TEXT.hp}`];
    if (st.kind === 'command') sub.unshift(TEXT.tierBadge(st.tier));
    info.append(name, el('div', 'sel-sub', sub.join(' · ')), hpBar(st.hp / st.maxHp, true));
    if (st.construction) {
      const c = el('div', 'build-bar');
      c.style.setProperty('--p', `${Math.round(st.progress * 100)}%`);
      c.appendChild(el('span', '', TEXT.g.progress(Math.round(st.progress * 100))));
      const wait = player ? siteWaits(w, st) : null;
      info.append(c, el('div', `sel-order${wait ? ' waits' : ''}`, `${TEXT.g.woodLeft(st.wood, st.woodNeed)}${wait === 'builder' ? ` · ${TEXT.g.eco.waits.builder}` : ''}`));
    } else if (player && st.queue.length) {
      const row = el('div', 'queue');
      row.title = TEXT.g.queueTip;
      st.queue.forEach((q, k) => {
        const b = el('button', 'queue-item');
        const face = q.t === 'unit' || q.t === 'hero' ? this.ctx.portraits[q.id] : null;
        const ic = q.t === 'tier' ? 'tierUp' : q.t === 'shard' ? 'shard' : q.t === 'plate' ? q.id : q.id.startsWith('skill') ? 'skill1' : 'research';
        b.appendChild(img(face ?? icon(ic), 'queue-icon'));
        b.title = `${q.t === 'unit' || q.t === 'hero' || q.t === 'shard' ? pokeName(q.id) : q.t === 'tier' ? TEXT.tierBadge(Number(q.id)) : q.t === 'plate' ? TEXT.plates[q.id.slice(6)] : researchName(q.id)}: ${TEXT.g.queueTip}`;
        if (k === 0) b.style.setProperty('--p', `${Math.round((1 - q.left / q.total) * 100)}%`);
        b.addEventListener('click', () => this.ctx.issue({ t: 'cancelItem', b: st.id, k }));
        row.appendChild(b);
      });
      const q0 = st.queue[0];
      info.append(el('div', 'sel-order now', TEXT.g.eco.making(itemName(q0), Math.ceil(q0.left / 20))), row);
    } else {
      const inside = w.squads.filter((s) => s.team === st.team && (s.g?.inside === st.id || (s.g?.ph === 'resting' && s.g.job && 'b' in s.g.job && s.g.job.b === st.id)));
      const room = st.kind === 'center' ? ECON.slots.center : st.kind === 'campfire' ? ECON.slots.campfire : st.kind === 'mine' ? ECON.slots.mine : BUILDINGS[st.key].shelter;
      if (player && (inside.length || st.kind === 'center' || st.kind === 'campfire' || st.kind === 'mine')) {
        const row = el('div', 'queue');
        for (const s of inside) { const b = el('button', 'queue-item'); if (this.ctx.portraits[s.species]) b.appendChild(img(this.ctx.portraits[s.species], 'queue-icon')); b.addEventListener('click', () => this.ctx.sel.set([s])); row.appendChild(b); }
        row.appendChild(el('span', 'sel-order', `${inside.length}/${room}`));
        info.appendChild(row);
      }
      if (player && (st.kind === 'command' || st.kind === 'storehouse')) { const n = w.squads.filter((s) => s.team === st.team && s.g?.job?.k === 'gather' && G.dropOff(s) === st).length; info.appendChild(el('div', 'sel-order now', TEXT.g.eco.bringing(n))); }
      info.appendChild(el('div', 'sel-desc', TEXT.buildingDesc[st.key] ?? ''));
    }
    this.selPanel.appendChild(info);
  }

  protected drawBuilding(b: Building, player: boolean) {
    const st = this.ctx.world.game?.struct(b.id);
    if (st) { this.drawStruct(st, player); return; }
    const key = buildingKey(b);
    const pic = this.buildingPortrait(b);
    this.portraitBox.appendChild(img(pic ?? icon(`b:${key}`), pic ? 'portrait building-pic' : 'portrait pixel'));
    const info = el('div', 'sel-info');
    const name = el('div', 'sel-name', TEXT.buildings[key] ?? key);
    if (!player) name.appendChild(el('span', 'sel-tag enemy', TEXT.enemy));
    info.appendChild(name);
    const sub = [player ? TEXT.yours : TEXT.enemy];
    if (b.kind === 'command') sub.push(TEXT.tierBadge(player ? this.ctx.tier : b.tier));
    info.appendChild(el('div', 'sel-sub', sub.join(' · ')));
    info.appendChild(hpBar(1, true));
    if (b.construction || (player && this.ctx.construction)) {
      const c = el('div', 'build-bar');
      c.appendChild(el('span', '', TEXT.underConstruction));
      info.appendChild(c);
    }
    if (player && TEXT.occupancy[key]) info.appendChild(el('div', 'sel-order', TEXT.occupancy[key]));
    info.appendChild(el('div', 'sel-desc', TEXT.buildingDesc[key] ?? ''));
    this.selPanel.appendChild(info);
  }
}

const NEWS_ICON: Record<string, string> = { trained: 'fx:star#58b060', heroReady: 'hero', tierDone: 'tierUp', researched: 'research', buildDone: 'build', buildLost: 'fx:flameI#f08030', evolved: 'evolve', megaDone: 'mega', tired: 'zzz', noRest: 'zzz', hungry: 'berry', noMore: 'fx:bangI#f89030', pointTaken: 'point', pointLost: 'fx:bangI#e84848', shardDone: 'shard', heroFell: 'fx:bangI#e84848', plateDone: 'plate' };
/** Pointer pictures: the 12-pixel icons at twice their size. */
for (const [id, name] of [['gather', 'gather'], ['build', 'build'], ['attack', 'attack']] as const) {
  const i = new Image();
  i.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 26; const g = c.getContext('2d')!; g.imageSmoothingEnabled = false; g.drawImage(i, 1, 1, 24, 24); document.documentElement.style.setProperty(`--cur-${id}`, `url(${c.toDataURL()}) 4 4`); };
  i.src = icon(name);
}
