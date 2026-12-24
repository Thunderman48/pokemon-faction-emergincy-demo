// Title, home, ready screen, multiplayer room, party and credits (owner, 2026-12-24: like real RTS menus: simple, clean).
// References: Northgard's main menu (a column of modes on the left edge, sub-screens open beside it, the scene stays
// bright), StarCraft II since Legacy of the Void (tabs on top, portraits in a grid, one orange READY button), modern
// Pokémon games' big picture cards, and the Pokémon windows of the UI style. research/RTS-Polish.md has the notes.
// The home screen has three versions until the owner picks one (Dev Mode → DEV tab, or ?home=scene|cards|tabs); the
// pages behind it are the same in all three.
import credits from '../../CREDITS.md?raw';
import type { PackId } from '../packs/types';
import type { MapSize } from '../data/mapGen';
import { devChoice } from '../dev/devChoices';
import { hostRoom, joinRoom, ManualHost, ManualJoin, newCode, type Link, type Pending } from '../net/link';
import { NetLobby, type NetStart } from '../net/lockstep';
import { loadParty, saveParty } from '../client/party';
import type { MatchDef } from '../client/maps';
import type { Party } from '../sim/game';
import type { MatchMap } from '../sim/mapGen';
import type { ViewCtx } from '../views/View';
import { el, img, shield } from './dom';
import { icon } from './icons';
import { drawMap } from './mapPreview';
import { PartyMenu } from './partyMenu';
import { pokeName, TEXT } from './strings';
import { wordmark } from './wordmark';
import './screens.css';

export type Mode = 'solo' | 'multi' | 'sandbox' | 'dev';
export interface StartOptions { difficulty?: number; net?: NetStart; map?: MatchMap }
type Screen = 'title' | 'menu' | 'game';
type Page = 'home' | 'solo' | 'multi' | 'sandbox' | 'party' | 'credits';

export interface ScreenHooks {
  /** Game state, once loading is done. */
  ctx(): ViewCtx | null;
  setPack(p: PackId): void;
  openSettings(): void;
  startGame(mode: Mode, o?: StartOptions): void;
  /** The next match's random map of a size (the same one until it is played), or a given one (the host's). */
  nextMap(size: MapSize): { o: MatchMap; def: Promise<MatchDef> };
  thisMap(o: MatchMap): Promise<MatchDef>;
}

const NAV: (Exclude<Page, 'home' | 'credits'>)[] = ['solo', 'multi', 'party', 'sandbox'];
const NAV_ICON: Record<string, string> = { solo: 'attack', multi: 'point', party: 'fx:star#f8d038', sandbox: 'fx:gearI#a8c8f8' };

export class Screens {
  readonly el: HTMLDivElement;
  private title: HTMLDivElement;
  private shell: HTMLDivElement;
  private body: HTMLDivElement;
  private press: HTMLDivElement;
  private load: HTMLDivElement;
  private navItems: HTMLButtonElement[] = [];
  private cursor = 0;
  private ready = false;
  private page: Page = 'home';
  private static difficulty = 1;
  private static size: MapSize = 'small';
  private party = loadParty();
  private pending: Pending | null = null;
  private manual: { cancel(): void } | null = null;
  private lobby: NetLobby | null = null;
  current: Screen = 'title';
  private ac = new AbortController();

  constructor(private hooks: ScreenHooks) {
    this.el = el('div', 'screens');
    // ---------- title ----------
    this.title = el('div', 'scr scr-title');
    const logo = img('', 'wordmark');
    void wordmark(TEXT.gameName).then((u) => { this.logo = u; for (const l of [logo, ...this.el.querySelectorAll<HTMLImageElement>('.wordmark')]) l.src = u; });
    this.press = el('div', 'press', matchMedia('(pointer: coarse)').matches ? TEXT.tapToStart : TEXT.pressStart);
    this.press.style.visibility = 'hidden';
    const loading = document.getElementById('loading');
    this.title.append(logo, el('div', 'title-sub', TEXT.titleSub), this.press);
    if (loading) this.title.appendChild(loading);
    this.title.appendChild(el('div', 'title-foot', TEXT.titleFoot));
    // Dev Mode: the sandbox plus the DEV tab with the owner's open choices (small button, bottom right)
    const devBtn = el('button', 'box btn dev-btn', TEXT.devButton);
    devBtn.title = TEXT.devButtonLong;
    devBtn.addEventListener('click', (e) => { e.stopPropagation(); if (this.ready) hooks.startGame('dev'); });
    this.title.appendChild(devBtn);
    this.title.addEventListener('click', () => { if (this.ready) this.show('menu'); });
    this.shell = el('div', 'shell');
    this.body = el('div', 'shell-body');
    this.load = el('div', 'loadscreen');
    this.load.style.display = 'none';
    this.el.append(this.title, this.shell, this.load);
    shield(this.el);
    this.el.addEventListener('wheel', (e) => e.stopPropagation());
    window.addEventListener('keydown', this.onKey, { signal: this.ac.signal });
  }
  private logo = '';

  /** Removes the screens (they are rebuilt when the language changes); the loading box is handed back to the page. */
  dispose() {
    this.ac.abort();
    this.leaveRoom();
    const l = document.getElementById('loading');
    if (l) document.body.appendChild(l);
    this.el.remove();
  }

  /** Which screen and page are showing, so a rebuilt copy can show the same. */
  get state() { return { screen: this.current, page: this.page, ready: this.ready }; }
  restore(st: { screen: Screen; page: Page; ready: boolean }) {
    if (st.ready) this.setReady();
    this.page = st.page;
    this.show(st.screen);
  }

  /** Loading finished: PRESS START can be used. */
  setReady() {
    this.ready = true;
    this.press.style.visibility = 'visible';
    const l = document.getElementById('loading');
    if (l) l.style.display = 'none';
  }

  show(s: Screen) {
    if (s !== 'menu') this.leaveRoom();
    this.current = s;
    document.body.dataset.screen = s;
    this.title.style.display = s === 'title' ? '' : 'none';
    this.shell.style.display = s === 'menu' ? '' : 'none';
    this.el.style.display = s === 'game' && this.load.style.display === 'none' ? 'none' : '';
    if (s === 'menu') this.go(this.page);
    else this.page = 'home';
  }
  /** After a match: straight back to the home screen, not to the title. */
  home() { this.page = 'home'; this.show('menu'); }

  // ---------------- the frame: navigation, and one page at a time ----------------

  private get look() { return (devChoice('homeStyle') || 'scene') as 'scene' | 'cards' | 'tabs'; }

  private go(page: Page) {
    if (page !== 'multi') this.leaveRoom();
    const look = this.look;
    // (with tabs, the ready screen itself is the home page)
    this.page = page === 'home' && look === 'tabs' ? 'solo' : page;
    const root = this.shell;
    root.innerHTML = '';
    root.className = `shell home-${look} page-${this.page}`;
    this.body = el('div', 'shell-body');
    root.append(this.nav(look), this.body);
    const P = { home: () => this.homePage(look), solo: () => this.soloPage(), multi: () => this.multiPage(), sandbox: () => this.sandboxPage(), party: () => this.partyPage(), credits: () => this.creditsPage() };
    P[this.page]();
  }

  private nav(look: string): HTMLElement {
    const H = TEXT.g.home, nav = el('nav', 'nav'), logo = img(this.logo, 'wordmark nav-logo');
    logo.addEventListener('click', () => this.go('home'));
    nav.appendChild(logo);
    this.navItems = [];
    const list = el('div', 'nav-list');
    if (look === 'cards' && this.page !== 'home') {
      const b = el('button', 'nav-back', `◀ ${TEXT.back}`);
      b.addEventListener('click', () => this.go('home'));
      list.append(b, el('span', 'nav-here', H.nav[this.page] ?? TEXT.creditsTitle));
    } else if (look !== 'cards') NAV.forEach((id, k) => {
      const b = el('button', `nav-item${this.page === id ? ' active' : ''}`);
      b.append(img(icon(NAV_ICON[id]), 'nav-icon'), el('span', '', H.nav[id]));
      b.title = H.help[id];
      b.addEventListener('pointerenter', () => { this.cursor = k; this.mark(); });
      b.addEventListener('click', () => this.go(id));
      list.appendChild(b); this.navItems.push(b);
    });
    this.cursor = Math.max(0, NAV.indexOf(this.page as typeof NAV[number]));
    const foot = el('div', 'nav-foot');
    for (const [name, ic, f] of [[H.settings, 'fx:gearI#d0d8e8', () => this.hooks.openSettings()], [H.credits, 'fx:heartI#f07078', () => this.go('credits')]] as const) {
      const b = el('button', 'nav-small'); b.append(img(icon(ic), 'nav-icon'), el('span', '', name)); b.addEventListener('click', f); foot.appendChild(b);
    }
    nav.append(list, foot);
    this.mark();
    return nav;
  }
  private mark() { this.navItems.forEach((b, k) => b.classList.toggle('cursor', k === this.cursor && this.page === 'home')); }

  private onKey = (e: KeyboardEvent) => {
    if (this.current === 'game' || document.querySelector('.modal[style*="flex"]') || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const k = e.key, enter = k === 'Enter' || k === ' ' || k === 'z' || k === 'Z';
    if (this.current === 'title') { if (this.ready && enter) { this.show('menu'); e.preventDefault(); } return; }
    if (k === 'Escape' || k === 'x' || k === 'X') { if (this.page === 'home' || (this.page === 'solo' && this.look === 'tabs')) this.show('title'); else this.go('home'); return; }
    if (this.page === 'home' && this.navItems.length) {
      if (k === 'ArrowDown' || k === 'ArrowUp') { this.cursor = (this.cursor + (k === 'ArrowDown' ? 1 : NAV.length - 1)) % NAV.length; this.mark(); e.preventDefault(); }
      else if (enter) { this.go(NAV[this.cursor]); e.preventDefault(); }
    } else if (enter && !(e.target instanceof HTMLButtonElement)) { const b = this.body.querySelector<HTMLButtonElement>('.go-btn:not(:disabled)'); if (b) { b.click(); e.preventDefault(); } }
  };

  // ---------------- pages ----------------

  private face(species: string, cls: string) { const i = img(this.hooks.ctx()?.portraits[species] ?? icon('hero'), cls); i.title = pokeName(species); return i; }

  /** Your ten party Pokémon in a row; tap to change them. */
  private partyStrip(party: Party, edit: boolean): HTMLElement {
    const r = el(edit ? 'button' : 'div', 'strip');
    const f = el('span', 'strip-faces');
    for (const s of party.slots) f.appendChild(s.species ? this.face(s.species, 'strip-face') : el('span', 'strip-face empty'));
    r.appendChild(f);
    if (edit) { r.appendChild(el('span', 'strip-edit', TEXT.g.home.edit)); r.title = TEXT.g.home.editTip; r.addEventListener('click', () => this.go('party')); }
    return r;
  }

  private homePage(look: string) {
    const H = TEXT.g.home, mine = el('div', 'box home-party');
    mine.append(el('div', 'cap', H.yourParty), this.partyStrip(this.party, true));
    if (look === 'cards') {
      const row = el('div', 'cards');
      const mons = this.party.slots.map((s) => s.species).filter((s): s is string => !!s);
      const pic: Record<string, string[]> = { solo: [mons[3] ?? 'kangaskhan', mons[2] ?? 'munchlax'], multi: [mons[6] ?? 'eevee', mons[9] ?? 'arceus'], sandbox: [mons[0] ?? 'bidoof', mons[5] ?? 'porygon'] };
      for (const id of ['solo', 'multi', 'sandbox'] as const) {
        const b = el('button', `box card-big card-${id}`), p = el('span', 'card-pic');
        pic[id].forEach((s) => p.appendChild(this.face(s, 'card-face')));
        if (id !== 'sandbox') p.appendChild(el('span', 'card-vs', 'VS'));
        b.append(p, el('span', 'card-name', H.nav[id]), el('span', 'card-text', H.help[id]));
        b.addEventListener('click', () => this.go(id));
        row.appendChild(b);
      }
      this.body.appendChild(row);
    }
    this.body.appendChild(mine);
  }

  /** The map of the next match: a picture, what kind of land it is, and its size. */
  private mapPanel(o: { pick?: (s: MapSize) => void; def: Promise<MatchDef>; map: MatchMap; team?: number }): HTMLElement {
    const H = TEXT.g.home, box = el('div', 'box map-panel'), c = el('canvas', 'map-pic'), frame = el('div', 'map-frame');
    frame.append(c, el('div', 'map-wait', H.mapMaking));
    const k = o.map.kind;
    const head = el('div', 'map-head');
    head.append(el('span', 'map-kind', H.kinds[k][0]), el('span', 'map-size', H.sizes[o.map.size]));
    const legend = el('div', 'legend');
    for (const [cls, t] of [[`t${o.team ?? 0}`, H.legend[0]], [`t${1 - (o.team ?? 0)}`, H.legend[1]], ['pt', H.legend[2]]] as const) { const s = el('span', 'leg'); s.append(el('i', cls), document.createTextNode(t)); legend.appendChild(s); }
    box.append(frame, head, el('div', 'map-text', H.kinds[k][1]), legend);
    if (o.pick) {
      const r = el('div', 'seg');
      for (const s of ['small', 'large'] as const) { const b = el('button', `seg-btn${o.map.size === s ? ' active' : ''}`); b.append(el('b', '', H.sizes[s]), el('span', '', H.sizeTip[s])); b.addEventListener('click', () => o.pick!(s)); r.appendChild(b); }
      box.append(el('div', 'cap', H.mapSize), r);
    }
    box.appendChild(el('div', 'map-note', H.randomNote));
    void o.def.then((d) => { drawMap(c, d, o.team ?? 0); frame.classList.add('done'); }).catch((e) => { frame.lastElementChild!.textContent = String(e); });
    return box;
  }

  /** One side of the match: its colour, who it is, its faction and party. */
  private side(team: number, name: string, party: Party | null, edit: boolean, state?: HTMLElement): HTMLElement {
    const r = el('div', `box side t${team}`), head = el('div', 'side-head');
    head.append(el('span', 'side-name', name));
    // (Fire and Bug come later: owner)
    const f = el('span', 'facs');
    for (const fac of ['normal', 'fire', 'bug'] as const) { const s = el('span', `fac ${fac}${fac === 'normal' ? ' on' : ''}`, TEXT.factions[fac]); if (fac !== 'normal') { s.prepend(img(icon('lock'), 'fac-lock')); s.title = TEXT.lobby.factionLocked; } f.appendChild(s); }
    head.appendChild(f);
    if (state) head.appendChild(state);
    r.appendChild(head);
    if (party) r.appendChild(this.partyStrip(party, edit));
    return r;
  }

  private goBtn(text: string, f: () => void) { const b = el('button', 'go-btn', text); b.addEventListener('click', f); return b; }

  private soloPage() {
    const H = TEXT.g.home, next = this.hooks.nextMap(Screens.size), left = el('div', 'col');
    left.append(this.side(0, TEXT.lobby.you, this.party, true), el('div', 'versus', 'VS'));
    const foe = this.side(1, TEXT.lobby.computer, null, false), levels = el('div', 'levels');
    TEXT.lobby.difficulties.forEach((d, k) => {
      const b = el('button', `level l${k}${Screens.difficulty === k ? ' active' : ''}`), stars = el('span', 'level-stars');
      for (let q = 0; q <= k; q++) stars.appendChild(img(icon('fx:star#f8c838'), 'level-star'));
      b.append(stars, el('span', 'level-name', d), el('span', 'level-text', H.levels[k]));
      b.addEventListener('click', () => { Screens.difficulty = k; for (const x of levels.children) x.classList.toggle('active', x === b); });
      levels.appendChild(b);
    });
    foe.appendChild(levels);
    left.append(foe, el('div', 'goal', H.goal));
    const right = el('div', 'col');
    right.append(this.mapPanel({ def: next.def, map: next.o, pick: (s) => { Screens.size = s; this.go('solo'); } }), this.goBtn(TEXT.lobby.start, () => this.hooks.startGame('solo', { difficulty: Screens.difficulty, map: next.o })));
    this.body.append(left, right);
  }

  private sandboxPage() {
    const H = TEXT.g.home, next = this.hooks.nextMap(Screens.size), left = el('div', 'col'), box = el('div', 'box page-text');
    box.append(el('div', 'page-title', H.nav.sandbox), el('p', '', H.help.sandbox));
    const ul = el('ul'); for (const t of H.sandboxCan) ul.appendChild(el('li', '', t)); box.appendChild(ul);
    left.append(box, this.side(0, TEXT.lobby.you, this.party, true));
    const right = el('div', 'col');
    right.append(this.mapPanel({ def: next.def, map: next.o, pick: (s) => { Screens.size = s; this.go('sandbox'); } }), this.goBtn(TEXT.lobby.start, () => this.hooks.startGame('sandbox', { map: next.o })));
    this.body.append(left, right);
  }

  private partyPage() {
    this.body.appendChild(new PartyMenu(this.party, this.hooks.ctx()?.portraits ?? {}, (p) => { this.party = p; saveParty(p); }).el);
  }

  private creditsPage() {
    const cbox = el('div', 'box credits-box');
    cbox.append(el('div', 'win-title', TEXT.creditsTitle));
    for (const line of TEXT.creditsIntro) cbox.appendChild(el('p', 'credits-line', line));
    const table = el('div', 'credits-table');
    for (const [poke, artists] of parseCredits(credits)) {
      const r = el('div', 'credits-row');
      r.append(el('span', 'credits-poke', pokeName(poke.toLowerCase())), el('span', 'credits-artists', artists.join(', ')));
      table.appendChild(r);
    }
    cbox.appendChild(table);
    this.body.appendChild(cbox);
  }

  // ---------------- multiplayer: a room code, or copy-and-paste codes (Roadmap D5) ----------------

  private leaveRoom() { this.pending?.cancel(); this.pending = null; this.manual?.cancel(); this.manual = null; this.lobby?.leave(); this.lobby = null; }

  /** Step 1: make a room or join one. */
  private multiPage(problem = '') {
    this.leaveRoom();
    this.body.innerHTML = '';
    const H = TEXT.g.home, L = TEXT.g.lobby, wrap = el('div', 'col wide'), row = el('div', 'choices');
    const say = el('div', `room-say${problem ? ' bad' : ''}`, problem);
    const tell = (t: string, bad = false) => { say.textContent = t; say.classList.toggle('bad', bad); };
    const fail = (e: unknown) => this.multiPage(e instanceof Error && e.message === 'noServer' ? L.noServer : L.failed);
    // make a room
    const make = el('div', 'box choice'), hostBtn = this.goBtn(L.host, () => {
      this.leaveRoom();
      const c = newCode();
      tell(L.connecting);
      for (const b of wrap.querySelectorAll('button')) if (!b.closest('details')) b.disabled = true;
      this.pending = hostRoom(c, () => {
        const code = el('div', 'code-big', c), copy = el('button', 'box btn', H.copyCode);
        copy.addEventListener('click', () => { void navigator.clipboard?.writeText(c).then(() => { copy.textContent = H.copied; }, () => {}); });
        make.innerHTML = '';
        make.append(el('div', 'choice-title', L.codeHint), code, copy, el('div', 'waiting', L.waiting));
        tell('');
      });
      this.pending.promise.then((l) => this.enterRoom(l, true), fail);
    });
    make.append(el('div', 'choice-title', H.makeRoom), el('div', 'choice-text', H.makeRoomTip), hostBtn);
    // join one
    const join = el('div', 'box choice'), inp = el('input', 'code-in'), joinBtn = this.goBtn(L.join, () => {
      if (inp.value.trim().length < 5) { tell(L.enter, true); inp.focus(); return; }
      this.leaveRoom();
      tell(L.connecting);
      joinBtn.disabled = hostBtn.disabled = true;
      this.pending = joinRoom(inp.value);
      this.pending.promise.then((l) => this.enterRoom(l, false), fail);
    });
    inp.maxLength = 5; inp.placeholder = '·····'; inp.autocapitalize = 'characters'; inp.autocomplete = 'off'; inp.spellcheck = false; inp.ariaLabel = L.code;
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') joinBtn.click(); });
    join.append(el('div', 'choice-title', H.joinRoom), el('div', 'choice-text', H.joinRoomTip), inp, joinBtn);
    row.append(make, join);
    wrap.append(row, say, this.byHand(tell));
    this.body.appendChild(wrap);
  }

  /** No server: two codes sent by hand. */
  private byHand(tell: (t: string, bad?: boolean) => void): HTMLElement {
    const L = TEXT.g.lobby, man = el('details', 'box byhand'), body = el('div', 'room');
    man.append(el('summary', '', L.manual), body);
    const area = (ro: boolean) => { const t = el('textarea'); t.readOnly = ro; t.addEventListener('keydown', (e) => e.stopPropagation()); return t; };
    const copyBtn = (t: HTMLTextAreaElement) => { const b = el('button', 'opt', L.copy); b.addEventListener('click', () => { t.select(); void navigator.clipboard?.writeText(t.value).catch(() => document.execCommand('copy')); }); return b; };
    const pick = el('div', 'line'), a = el('button', 'opt', L.manualHost), b = el('button', 'opt', L.manualJoin), steps = el('div', 'room');
    a.addEventListener('click', () => {
      this.leaveRoom(); steps.innerHTML = '';
      const h = new ManualHost(), out = area(true), ans = area(false), ok = el('button', 'opt', L.ok);
      this.manual = h;
      steps.append(el('div', '', L.step1), out, copyBtn(out), el('div', '', L.step2), ans, ok);
      void h.offer().then((c) => { out.value = c; });
      ok.addEventListener('click', () => { h.accept(ans.value).then((l) => { this.manual = null; this.enterRoom(l, true); }, () => tell(L.bad, true)); });
    });
    b.addEventListener('click', () => {
      this.leaveRoom(); steps.innerHTML = '';
      const j = new ManualJoin(), inC = area(false), out = area(true), ok = el('button', 'opt', L.ok);
      this.manual = j;
      steps.append(el('div', '', L.step1j), inC, ok, el('div', '', L.step2j), out, copyBtn(out));
      ok.addEventListener('click', () => { j.answer(inC.value).then((c) => { out.value = c; tell(L.waiting); return j.opened(); }).then((l) => { this.manual = null; this.enterRoom(l, false); }, () => tell(L.bad, true)); });
    });
    pick.append(a, b);
    body.append(pick, steps);
    return man;
  }

  /** Step 2: both are here: parties, the map (the host picks its size), READY on both sides, and a short countdown. */
  private enterRoom(link: Link, host: boolean) {
    this.pending = null; // (the link lives on in the room, then in the match)
    const L = TEXT.g.lobby, H = TEXT.g.home, room = new NetLobby(link, host, this.party);
    this.lobby = room;
    let shown = '', def: Promise<MatchDef> | null = null;
    const pickMap = () => { const n = this.hooks.nextMap(Screens.size); def = n.def; room.setMap(n.o); };
    room.onStart = (net) => { this.lobby = null; this.hooks.startGame('multi', { net, map: net.map }); };
    room.onFail = (why) => { if (this.lobby === room) { this.lobby = null; this.multiPage(why === 'version' ? L.version : H.friendLeft); } };
    const draw = () => {
      if (this.page !== 'multi' || this.current !== 'menu') return;
      const key = JSON.stringify([room.them?.slots.map((s) => s.species), room.ready, room.theyReady, room.map, room.left]);
      if (key === shown) return;
      shown = key;
      this.body.innerHTML = '';
      const left = el('div', 'col'), light = (on: boolean) => el('span', `ready-light${on ? ' on' : ''}`, on ? H.readyOn : H.readyOff);
      const me = this.side(host ? 0 : 1, TEXT.lobby.you, this.party, false, light(room.ready)), them = this.side(host ? 1 : 0, L.opponent, room.them, false, light(room.theyReady));
      left.append(...(host ? [me, el('div', 'versus', 'VS'), them] : [them, el('div', 'versus', 'VS'), me]), el('div', 'goal', H.goal));
      const right = el('div', 'col');
      if (room.map) {
        if (!host) def = this.hooks.thisMap(room.map);
        right.appendChild(this.mapPanel({ def: def!, map: room.map, team: host ? 0 : 1, pick: host ? (s) => { Screens.size = s; pickMap(); } : undefined }));
      }
      const go = this.goBtn(room.left !== null ? H.starting(room.left) : room.ready ? H.notReady : H.ready, () => room.setReady(!room.ready));
      go.classList.toggle('waiting-btn', room.ready);
      go.disabled = !room.them || !room.map;
      right.appendChild(go);
      this.body.append(left, right);
    };
    room.onChange = draw;
    if (host) pickMap();
    draw();
  }

  // ---------------- the way into a match ----------------

  /** Loading: the map, both parties, and how far it is. Null hides it. */
  loading(o: { map: MatchMap; def?: MatchDef; parties: Party[]; team: number; foe: string } | null) {
    const root = this.load;
    root.innerHTML = '';
    root.style.display = o ? '' : 'none';
    if (this.current === 'game') this.el.style.display = o ? '' : 'none';
    if (!o) return;
    const H = TEXT.g.home, box = el('div', 'load-box'), c = el('canvas', 'map-pic'), row = el('div', 'load-row');
    const who = (t: number) => { const s = el('div', `load-side t${t}`), f = el('div', 'load-faces'); s.append(el('div', 'side-name', t === o.team ? TEXT.lobby.you : o.foe), f); for (const q of o.parties[t]?.slots ?? []) if (q.species) f.appendChild(this.face(q.species, 'strip-face')); return s; };
    const mid = el('div', 'load-map');
    mid.append(c, el('div', 'map-kind', H.kinds[o.map.kind][0]), el('div', 'map-text', H.kinds[o.map.kind][1]));
    row.append(who(o.team), mid, who(1 - o.team));
    const bar = el('div', 'load-bar'); bar.append(el('i'), el('span', '', TEXT.loading));
    box.append(row, bar, el('div', 'load-tip', H.tips[Math.floor(Math.random() * H.tips.length)]));
    root.appendChild(box);
    if (o.def) drawMap(c, o.def, o.team);
  }
  progress(text: string, share: number) {
    const bar = this.load.querySelector<HTMLElement>('.load-bar');
    if (!bar) return;
    (bar.firstElementChild as HTMLElement).style.width = `${Math.round(share * 100)}%`;
    bar.lastElementChild!.textContent = text;
  }
}

/** Pokémon → artists, from the CREDITS.md sprite table. */
function parseCredits(md: string): [string, string[]][] {
  const out = new Map<string, Set<string>>();
  for (const line of md.split('\n')) {
    const c = line.split('|').map((s) => s.trim());
    if (c.length < 6 || c[1] === 'Pokémon' || c[1].startsWith('---')) continue;
    const artist = c[4].replace(/\s*\(http[^)]*\)/, '');
    if (!out.has(c[1])) out.set(c[1], new Set());
    out.get(c[1])!.add(artist);
  }
  return [...out].map(([k, v]) => [k, [...v]]);
}
