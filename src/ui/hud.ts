// The in-game HUD. Every part is built once here; the layout (src/ui/layouts.ts and layouts/*.css) only
// places, shows or hides the parts, the way each reference RTS arranges them (README → "Layouts and menus"):
// - menu bar: MENU (Warcraft III's F10 menu) and the debug button, which open the Settings window;
// - resources: Berries, Stones, Mega Stones, upkeep and captured points (wiki Economy);
// - tier badge and match clock; party strip (Party Bar layout); idle-worker button (StarCraft II);
// - console: minimap, selection panel, portrait and the 4 × 3 command card.
// Skin: Pokémon menu boxes and the battle HP bar (src/style.css, src/ui/skins/). Icons are pixel art drawn in code.
import { CONFIG } from '../config';
import { ui as sound } from '../client/audio';
import { isWorkerSquad } from '../client/economy';
import { DATA } from '../data';
import { devChoice } from '../dev/devChoices';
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
import { Minimap } from './minimap';
import type { Settings } from './settings';
import { pokeName, TEXT } from './strings';
import { Tooltip } from './tooltip';

const buildingKey = (b: Building) => (b.kind === 'altar' ? `altar${b.variant}` : b.kind);

export class Hud {
  readonly minimap: Minimap;
  /** Set by main: a picture of a building in the current art style, or null if it can't be drawn. */
  buildingPortrait: (b: Building) => string | null = () => null;

  private console: HTMLDivElement;
  private selPanel: HTMLDivElement;
  private portraitBox: HTMLDivElement;
  private cardEl: HTMLDivElement;
  private slots: HTMLButtonElement[] = [];
  private tooltip = new Tooltip();
  private hint: HTMLDivElement;
  private deselect: HTMLButtonElement;
  private help: HTMLDivElement;
  private status: HTMLDivElement;
  private tierEl: HTMLSpanElement;
  private clockEl: HTMLSpanElement;
  private partyCells: { btn: HTMLButtonElement; species: string | null; tier: number; count: HTMLSpanElement }[] = [];
  private idleBtn: HTMLButtonElement;
  private idleCount: HTMLSpanElement;
  private idleNext = 0;

  private card: Card = [];
  private subs: string[] = [];
  private selSig = '';
  private cardSig = '';
  private panelSig = '';
  private clock = 0;
  private fitTop = () => {};
  private frames = 0;
  private fpsAcc = 0;
  private slowAcc = 1;
  private resVals: HTMLSpanElement[] = [];
  private upkeepVal: HTMLSpanElement;
  private pointVal: HTMLSpanElement;
  private toast: HTMLDivElement;
  private toastTimer = 0;
  private cardLook = '';
  private groupBars: HTMLDivElement[];
  /** Removes the window listeners when the HUD is rebuilt (language change). */
  private ac = new AbortController();
  private ro: ResizeObserver;
  private root: HTMLElement;

  constructor(root: HTMLElement, private ctx: ViewCtx, private settings: Settings, private controls: Controls, private getView: () => View | null) {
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

    // ---------- resources, upkeep, points, help ----------
    const res = el('div', 'box resources');
    const resItem = (ic: string, title: string, cls = '') => {
      const r = el('span', `res ${cls}`.trim());
      r.title = title;
      const v = el('span', 'res-val', '0');
      r.append(img(icon(ic), 'res-icon'), v);
      res.appendChild(r);
      return v;
    };
    // Berries, Stones and Mega Stones show the local side's stock in the match (set in the sandbox for now)
    this.resVals = [
      resItem('berry', `${TEXT.berries}: ${TEXT.resourcesNote}`),
      resItem('stone', `${TEXT.stones}: ${TEXT.resourcesNote}`),
      resItem('mega', `${TEXT.megaStones}: ${TEXT.resourcesNote}`),
    ];
    this.upkeepVal = resItem('upkeep', TEXT.upkeepLong, 'extra');
    this.pointVal = resItem('point', TEXT.pointsLong, 'extra');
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
    topRight.append(res, helpBtn);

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

    // ---------- idle workers (StarCraft II) ----------
    this.idleBtn = el('button', 'box idle-btn');
    this.idleBtn.title = TEXT.idleLong;
    const worker = this.partySlots().find((p) => p.kind === 'worker')!.species!;
    if (ctx.portraits[worker]) this.idleBtn.appendChild(img(ctx.portraits[worker], 'idle-icon'));
    this.idleCount = el('span', 'idle-count', '0');
    this.idleBtn.appendChild(this.idleCount);
    this.idleBtn.addEventListener('click', () => this.selectIdleWorker());

    // ---------- control groups (StarCraft II's group tabs above the console; rows in the Party Bar) ----------
    this.groupBars = [el('div', 'box group-bar sc'), el('div', 'group-bar party-groups')];
    for (const bar of this.groupBars)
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
    ctx.say = (k, a) => this.say(k, a);
    controls.cardKey = (k) => this.cardKey(k);
    root.append(this.toast, topLeft, topCenter, topRight, this.help, party, this.idleBtn, this.groupBars[0], this.status, this.hint, this.console, this.tooltip.el, this.deselect);
    shield(topLeft, topCenter, topRight, this.help, party, this.idleBtn, this.groupBars[0], this.console, this.tooltip.el, this.deselect);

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
      if (!this.subs.length) return;
      this.subs.pop();
      this.tooltip.hide();
      e.stopImmediatePropagation();
    }, { capture: true, signal });
  }

  private partySlots() {
    const G = this.ctx.world.game;
    return G ? G.rules.parties[this.ctx.localTeam].slots.map((p) => ({ kind: p.kind, species: p.species, tier: p.kind === 'sub' ? 4 : p.kind === 'legend' ? 5 : 1 })) : DATA.party;
  }

  /** A short message over the console (Warcraft III's yellow lines). */
  say(key: string, arg?: string) {
    const f = TEXT.g.note[key];
    if (!f) return;
    this.toast.textContent = f(arg ?? '');
    this.toast.classList.remove('show');
    void this.toast.offsetWidth;
    this.toast.classList.add('show');
    if (key.startsWith('need') || key === 'blocked') sound.error();
    clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toast.classList.remove('show'), 2600);
  }

  /** Every fighter (F2, StarCraft II). */
  private selectArmy() {
    const l = this.ctx.world.squads.filter((s) => s.team === this.ctx.localTeam && !isWorkerSquad(s) && !s.g?.until && s.members.length);
    if (l.length) this.ctx.sel.set(l); else this.say('noArmy');
  }
  /** Backspace: the camera to each Command Center in turn (StarCraft II). */
  private nextBase() {
    const l = this.ctx.world.game?.structs.filter((b) => b.team === this.ctx.localTeam && b.kind === 'command') ?? [], b = l[this.baseNext++ % Math.max(1, l.length)];
    if (b) this.getView()?.setCenter(b.x + b.w / 2, b.y + b.h / 2);
  }
  private baseNext = 0;

  /** A hotkey of the open card (matches). */
  private cardKey(key: string): boolean {
    if (document.body.dataset.screen !== 'game') return false;
    if (key === 'F1') { this.selectIdleWorker(); return true; }
    if (key === 'F2') { this.selectArmy(); return true; }
    if (key === 'Backspace') { this.nextBase(); return true; }
    if (key === 'Tab') { this.nextLead(); return true; }
    if (!this.ctx.world.game || key.length !== 1) return false;
    const i = this.card.findIndex((c) => c?.key === key);
    if (i < 0) return false;
    this.press(i);
    return true;
  }

  /** Tab: the next kind of Pokémon in the selection leads the card (StarCraft's subgroups). */
  private nextLead() {
    const sq = this.ctx.sel.squads(this.ctx.world);
    if (sq.length < 2) return;
    const lead = sq[0].species, k = sq.findIndex((s) => s.species !== lead);
    if (k > 0) this.ctx.sel.set([...sq.filter((s) => s.species !== lead), ...sq.filter((s) => s.species === lead)]);
  }

  private toggleAuto(i: number): boolean {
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

  private aiming() { const c = this.controls; return !!(c.targeting || c.placing || c.casting); }

  /** Match clock, kept across a rebuild. */
  get clockSeconds() { return this.clock; }
  set clockSeconds(v: number) { this.clock = v; }

  private measureInset() {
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

  private selection(): Selection {
    const sel = this.ctx.sel;
    const b = sel.building;
    if (b) return { kind: 'building', building: b, player: b.team === this.ctx.localTeam };
    const squads = sel.squads(this.ctx.world);
    return squads.length ? { kind: 'squads', squads } : { kind: 'none' };
  }

  private clearSelection() {
    this.ctx.sel.clear();
  }

  private selectSpecies(species: string) {
    const mine = this.ctx.world.squads.filter((s) => s.team === this.ctx.localTeam && (s.species === species || (DATA.species[s.species].megaOf ?? '') === species || DATA.species[s.species].line[0] === species || DATA.species[DATA.species[s.species].megaOf ?? '']?.line[0] === species));
    if (!mine.length) return;
    this.ctx.sel.set(mine);
  }

  private idleWorkers(): Squad[] {
    return this.ctx.world.squads.filter((s) => s.team === this.ctx.localTeam && DATA.species[s.species]?.class === 'worker' && !s.order && !s.g?.job && !s.g?.evo);
  }

  private selectIdleWorker() {
    const idle = this.idleWorkers();
    if (!idle.length) return;
    const s = idle[this.idleNext++ % idle.length];
    this.ctx.sel.set([s]);
    this.getView()?.setCenter(s.x, s.y);
  }

  // ---------------- command card ----------------

  private showTip(c: Cmd, touch: boolean) {
    this.tooltip.show(c, !c.wired && !c.sub && !c.give && !c.place && c.skill === undefined && c.id !== 'back', touch, this.ctx.world.teams[this.ctx.localTeam]?.res);
  }

  private press(i: number) {
    const c = this.card[i];
    if (!c) return;
    const touch = this.controls.touchUsed;
    if (c.lock) { this.showTip(c, true); return; }
    if (c.id === 'back') { this.subs.pop(); this.tooltip.hide(); return; }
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
  private canPay(c: Cmd): boolean {
    const res = this.ctx.world.teams[this.ctx.localTeam].res;
    for (let k = 0; k < 3; k++) if (res[k] < c.price![k]) { this.say(['needBerries', 'needStones', 'needMega'][k]); return false; }
    return true;
  }

  /** Cooldowns, what can be paid, and auto-cast marks, kept up between redraws. */
  private liveCard() {
    const res = this.ctx.world.teams[this.ctx.localTeam]?.res, sq = this.ctx.sel.squads(this.ctx.world)[0], t = this.ctx.world.tick;
    this.card.forEach((c, i) => {
      if (!c) return;
      const b = this.slots[i];
      if (c.price && res) b.classList.toggle('poor', !c.lock && c.price.some((v, k) => res[k] < v));
      if (c.skill !== undefined && sq?.g) {
        const s = SKILLS[sq.g.skills[c.skill]], left = Math.max(0, sq.g.cd[c.skill] - t) / 20;
        b.style.setProperty('--cd', `${s && left > 0 ? Math.min(100, (left / s.cd) * 100) : 0}%`);
        const lab = b.querySelector<HTMLElement>('.slot-cd');
        if (lab) { const txt = left > 0 ? `${Math.ceil(left)}` : sq.g.skills[c.skill] === 'iceShard' ? `×${sq.g.n.shards ?? 0}` : ''; if (lab.textContent !== txt) lab.textContent = txt; }
      }
    });
  }

  private drawCard() {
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
      const res = this.ctx.world.teams[this.ctx.localTeam]?.res;
      const G = this.ctx.world.game;
      if (G) {
        const up = G.upkeep(this.ctx.localTeam), held = G.points.filter((p) => p.team === this.ctx.localTeam).length;
        this.setText(this.upkeepVal, `-${Math.round(up)}`); this.upkeepVal.parentElement!.title = TEXT.g.upkeepVal(Math.round(up));
        this.setText(this.pointVal, `${held}/${G.points.length}`); this.pointVal.parentElement!.title = TEXT.g.pointsVal(held, G.points.length);
      }
      if (res) this.resVals.forEach((v, k) => { const t = String(Math.floor(res[k])); if (v.textContent !== t) v.textContent = t; });
    }
  }

  private setText(e: HTMLElement, t: string) { if (e.textContent !== t) e.textContent = t; }

  /** Group buttons: the first squad's portrait and how many squads, dim when empty. */
  private updateGroups() {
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

  private updateTop() {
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
    const idle = this.idleWorkers().length;
    this.idleCount.textContent = `${idle}`;
    this.idleBtn.classList.toggle('none', idle === 0);
  }

  // ---------------- selection panel and portrait ----------------

  private drawPanel(sel: Selection) {
    const sig = sel.kind === 'squads'
      ? sel.squads.map((s) => `${s.id}:${s.order?.type ?? 'idle'}:${s.hp}:${s.members.length}`).join('|')
      : sel.kind === 'building' ? `b${sel.building.id}:${this.ctx.construction}:${this.ctx.tier}:${this.ctx.packId}` : 'none';
    const live = this.ctx.world.game ? `${Math.floor(this.ctx.world.tick / 5)}` : '';
    if (sig + live === this.panelSig) return;
    this.panelSig = sig + live;
    const p = this.selPanel, top = p.scrollTop;
    p.innerHTML = '';
    p.className = 'box selection';
    this.portraitBox.innerHTML = '';
    this.console.dataset.sel = sel.kind === 'squads' && sel.squads.length > 1 ? 'many' : sel.kind;
    if (sel.kind === 'none' && this.ctx.world.game && devChoice('uiForces') === 'new') { this.drawForces(); p.scrollTop = top; return; }
    if (sel.kind === 'none') { p.appendChild(el('div', 'sel-empty', TEXT.noSelection)); return; }
    if (sel.kind === 'building') { this.drawBuilding(sel.building, sel.player); return; }
    if (sel.squads.length === 1) { this.drawSquad(sel.squads[0]); return; }
    p.classList.add('many');
    const grid = el('div', 'party'), lead = devChoice('uiLead') === 'new' ? sel.squads[0].species : null;
    if (lead) {
      // the leading kind, whose commands the card shows: its picture, its name, its tiles marked
      const face = this.ctx.portraits[lead];
      if (face) this.portraitBox.appendChild(img(face, 'portrait'));
      p.classList.add('headed');
      p.appendChild(this.panelHead(pokeName(lead), TEXT.g.squadsN(sel.squads.length)));
    }
    const max = 12;
    for (const s of sel.squads.slice(0, max)) {
      const face = this.ctx.portraits[s.species];
      const cell = el('button', 'party-cell');
      cell.title = `${pokeName(s.species)} (${s.members.length})`;
      if (s.species === lead) cell.classList.add('lead');
      if (face) cell.appendChild(img(face, 'party-icon'));
      cell.append(el('span', 'party-count', `${s.members.length}`), hpBar(s.hp / s.maxHp, false));
      // StarCraft: click selects just that squad, Shift+click drops it from the selection
      cell.addEventListener('pointerdown', (e) => this.tap(e, () => (e.shiftKey ? this.ctx.sel.remove(s) : this.ctx.sel.set([s]))));
      grid.appendChild(cell);
    }
    if (sel.squads.length > max) grid.appendChild(el('div', 'party-more', TEXT.more(sel.squads.length - max)));
    p.appendChild(grid);
    if (lead) p.scrollTop = top;
  }

  private panelHead(name: string, sub: string) {
    const h = el('div', 'sel-head');
    h.append(el('span', '', name), el('span', 'sel-head-sub', sub));
    return h;
  }

  /** A press on something the panel draws anew several times a second (a click would get lost when its button is replaced):
   *  counts when let go in the same place, not when the finger scrolls. */
  private tap(down: PointerEvent, then: () => void) {
    if (down.button) return;
    const ac = new AbortController(), o = { signal: ac.signal, capture: true };
    window.addEventListener('pointercancel', () => ac.abort(), o);
    window.addEventListener('pointerup', (e) => { if (e.pointerId !== down.pointerId) return; ac.abort(); if (Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < 12) then(); }, o);
  }

  /** Nothing selected: every kind you have (press: select them) and, in the picture box, your Command Center (press: go there). */
  private drawForces() {
    const w = this.ctx.world, team = this.ctx.localTeam, kinds = new Map<string, Squad[]>(), grid = el('div', 'party');
    const mine = w.squads.filter((s) => s.team === team && s.members.length && !s.g?.until);
    for (const s of mine) kinds.set(s.species, [...(kinds.get(s.species) ?? []), s]);
    const worker = (l: Squad[]) => Number(isWorkerSquad(l[0]));
    for (const [sp, l] of [...kinds].sort(([, a], [, b]) => worker(a) - worker(b) || b.length - a.length)) {
      const c = el('button', 'party-cell'), face = this.ctx.portraits[sp];
      c.title = pokeName(sp);
      if (face) c.appendChild(img(face, 'party-icon'));
      c.append(el('span', 'party-count', `×${l.length}`), hpBar(l.reduce((a, s) => a + s.hp / s.maxHp, 0) / l.length, false));
      c.addEventListener('pointerdown', (e) => this.tap(e, () => this.ctx.sel.set(l)));
      grid.appendChild(c);
    }
    this.selPanel.classList.add('many', 'headed');
    this.selPanel.append(this.panelHead(TEXT.g.yourForces, mine.length ? TEXT.g.squadsN(mine.length) : ''), kinds.size ? grid : el('div', 'sel-empty', TEXT.noSelection));
    const cc = w.game!.structs.find((b) => b.team === team && b.kind === 'command');
    if (!cc) return;
    const pic = this.buildingPortrait(cc), b = el('button', 'base-btn');
    b.title = TEXT.buildings.command;
    b.append(img(pic ?? icon('b:command'), pic ? 'portrait building-pic' : 'portrait pixel'), el('span', 'base-tier', TEXT.tierBadge(this.ctx.tier)));
    b.addEventListener('pointerdown', (e) => this.tap(e, () => { this.ctx.sel.selectBuilding(cc); this.getView()?.setCenter(cc.x + cc.w / 2, cc.y + cc.h / 2); }));
    this.portraitBox.appendChild(b);
  }

  private drawSquad(s: Squad) {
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
    const doing = el('div', 'sel-doing');
    if (!g?.evo) doing.appendChild(el('div', 'sel-order', g && !enemy ? this.jobText(s, g) : TEXT.orders[s.order?.type ?? 'idle'] ?? ''));
    if (g && G) doing.appendChild(el('div', 'sel-stats', TEXT.g.stats(Math.round(G.fx.baseHit(s) * 5 * G.fx.power(s, null, null)), Math.round(G.fx.defOf(s)), s.speed.toFixed(1)) + (g.kills ? ` · ${TEXT.g.kills(g.kills)}` : '')));
    info.appendChild(doing);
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
  private jobText(s: Squad, g: SquadGame): string {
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
  private drawStruct(st: Struct, player: boolean) {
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
      info.append(c, el('div', 'sel-order', TEXT.g.woodLeft(st.wood, st.woodNeed)));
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
        b.addEventListener('pointerdown', (e) => this.tap(e, () => this.ctx.issue({ t: 'cancelItem', b: st.id, k })));
        row.appendChild(b);
      });
      info.appendChild(row);
    } else {
      const inside = w.squads.filter((s) => s.team === st.team && (s.g?.inside === st.id || (s.g?.ph === 'resting' && s.g.job && 'b' in s.g.job && s.g.job.b === st.id)));
      const room = st.kind === 'center' ? ECON.slots.center : st.kind === 'campfire' ? ECON.slots.campfire : st.kind === 'mine' ? ECON.slots.mine : BUILDINGS[st.key].shelter;
      if (player && (inside.length || st.kind === 'center' || st.kind === 'campfire' || st.kind === 'mine')) {
        const row = el('div', 'queue');
        for (const s of inside) { const b = el('button', 'queue-item'); if (this.ctx.portraits[s.species]) b.appendChild(img(this.ctx.portraits[s.species], 'queue-icon')); b.addEventListener('pointerdown', (e) => this.tap(e, () => this.ctx.sel.set([s]))); row.appendChild(b); }
        row.appendChild(el('span', 'sel-order', `${inside.length}/${room}`));
        info.appendChild(row);
      }
      info.appendChild(el('div', 'sel-desc', TEXT.buildingDesc[st.key] ?? ''));
    }
    void G;
    this.selPanel.appendChild(info);
  }

  private drawBuilding(b: Building, player: boolean) {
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
