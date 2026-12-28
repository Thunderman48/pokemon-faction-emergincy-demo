// The screens before a match: title → main menu → lobby → game.
// Structure from StarCraft / Warcraft III (main menu: single player, multiplayer, options, credits; a
// custom-game lobby with player slots, faction, team colour, a map preview and Start); look from the
// Pokémon games (title screen with PRESS START over a moving scene, a start-menu list with a ▶ cursor and
// a help line in a message box at the bottom). References in README → "Layouts and menus".
import credits from '../../CREDITS.md?raw';
import { PACK_IDS, hasPack } from '../packs';
import type { PackId } from '../packs/types';
import { devChoice } from '../dev/devChoices';
import { TEAM_COLORS } from '../views/rings';
import type { ViewCtx } from '../views/View';
import { el, img, shield } from './dom';
import { icon } from './icons';
import { drawMap } from './mapPreview';
import { pokeName, TEXT } from './strings';
import { applyUiStyle, UI_STYLES, uiStyle } from './uiStyles';
import { wordmark } from './wordmark';
import './screens.css';
import './party.css';
import { loadParty, saveParty } from '../client/party';
import type { MatchDef } from '../client/maps';
import type { MapSize } from '../data/mapGen';
import { NetLobby, type NetStart } from '../net/lockstep';
import type { Party } from '../sim/game';
import type { MatchMap } from '../sim/mapGen';
import { hostRoom, joinRoom, ManualHost, ManualJoin, newCode, type Link, type Pending } from '../net/link';
import { PartyMenu } from './partyMenu';

export type Screen = 'title' | 'menu' | 'lobby' | 'party' | 'game';
export type Mode = 'solo' | 'multi' | 'sandbox' | 'dev';

export interface StartOptions { difficulty?: number; net?: NetStart; map?: MatchMap }

export interface ScreenHooks {
  /** Game state, once loading is done. */
  ctx(): ViewCtx | null;
  setPack(p: PackId): void;
  openSettings(): void;
  startGame(mode: Mode, o?: StartOptions): void;
  /** The next match's random map of a size (the same one until it is played), or a given one (the host's). */
  nextMap(size: MapSize): { o: MatchMap; def: Promise<MatchDef> };
  thisMap(o: MatchMap): Promise<MatchDef>;
  /** Extra lobby rows (the layout picker). */
  lobbyRows?(page: HTMLElement, refresh: () => void): void;
}

const MENU: { id: Exclude<Mode, 'dev'> | 'settings' | 'credits' }[] = [
  { id: 'solo' }, { id: 'multi' }, { id: 'sandbox' }, { id: 'settings' }, { id: 'credits' },
];

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

export class Screens {
  readonly el: HTMLDivElement;
  private title: HTMLDivElement;
  private menu: HTMLDivElement;
  private lobby: HTMLDivElement;
  private credits: HTMLDivElement;
  private press: HTMLDivElement;
  private menuItems: HTMLButtonElement[] = [];
  private menuHelp: HTMLDivElement;
  private cursor = 0;
  private ready = false;
  private mode: Exclude<Mode, 'dev'> = 'solo';
  private lobbyTitle: HTMLDivElement;
  private me = el('div');
  private p2: HTMLDivElement;
  private mapCanvas: HTMLCanvasElement;
  private mapName = el('div', 'map-name');
  private mapDesc = el('div', 'map-desc');
  private map: MatchMap | null = null;
  private static size: MapSize = 'small';
  /** The other player, once the room is joined. */
  private net: NetLobby | null = null;
  private startBtn: HTMLButtonElement;
  private multiNote: HTMLDivElement;
  private refreshers: (() => void)[] = [];
  private static lastDifficulty = 1;
  private difficulty = Screens.lastDifficulty;
  private party = loadParty();
  private partyRow: HTMLDivElement;
  private partyHost: HTMLDivElement;
  private room: HTMLDivElement;
  private pending: Pending | null = null;
  private manual: { cancel(): void } | null = null;
  current: Screen = 'title';
  private ac = new AbortController();

  constructor(private hooks: ScreenHooks) {
    this.el = el('div', 'screens');
    // ---------- title ----------
    this.title = el('div', 'scr scr-title');
    const logo = img('', 'wordmark');
    void wordmark(TEXT.gameName).then((u) => { logo.src = u; for (const l of this.el.querySelectorAll<HTMLImageElement>('.wordmark')) l.src = u; });
    this.press = el('div', 'press', matchMedia('(pointer: coarse)').matches ? TEXT.tapToStart : TEXT.pressStart);
    this.press.style.visibility = 'hidden';
    const loading = document.getElementById('loading');
    const foot = el('div', 'title-foot', TEXT.titleFoot);
    this.title.append(logo, el('div', 'title-sub', TEXT.titleSub), this.press);
    if (loading) this.title.appendChild(loading);
    this.title.appendChild(foot);
    // Dev Mode: the sandbox plus the DEV tab with the owner's open choices (small button, bottom right)
    const devBtn = el('button', 'box btn dev-btn', TEXT.devButton);
    devBtn.title = TEXT.devButtonLong;
    devBtn.addEventListener('click', (e) => { e.stopPropagation(); if (this.ready) hooks.startGame('dev'); });
    this.title.appendChild(devBtn);
    this.title.addEventListener('click', () => { if (this.ready) this.show('menu'); });

    // ---------- main menu: a Pokémon start-menu list + a help message box ----------
    this.menu = el('div', 'scr scr-menu');
    const menuLogo = img('', 'wordmark small');
    const list = el('div', 'box menu-list');
    MENU.forEach((m, k) => {
      const b = el('button', 'menu-item', TEXT.mainMenu[m.id]);
      b.addEventListener('pointerenter', () => this.focus(k));
      b.addEventListener('click', () => { this.focus(k); this.choose(); });
      list.appendChild(b);
      this.menuItems.push(b);
    });
    this.menuHelp = el('div', 'box menu-help');
    this.menu.append(menuLogo, list, this.menuHelp);

    // ---------- credits ----------
    this.credits = el('div', 'scr scr-credits');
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
    const back = el('button', 'box btn', TEXT.back);
    back.addEventListener('click', () => this.show('menu'));
    cbox.appendChild(el('div', 'win-foot')).appendChild(back);
    this.credits.appendChild(cbox);

    // ---------- lobby (WC3 / SC2 custom game) ----------
    this.lobby = el('div', 'scr scr-lobby');
    this.lobbyTitle = el('div', 'box lobby-head');
    const grid = el('div', 'lobby-grid');
    const players = el('div', 'box lobby-players');
    players.appendChild(el('div', 'win-title', TEXT.lobby.players));
    players.appendChild(this.me);
    this.partyRow = el('div', 'lobby-party');
    this.partyRow.style.cursor = 'pointer';
    this.partyRow.addEventListener('click', () => this.show('party'));
    players.appendChild(this.partyRow);
    this.room = el('div', 'room');
    this.partyHost = el('div', 'party-host');
    this.p2 = el('div', 'lobby-p2');
    players.appendChild(this.p2);
    const mapBox = el('div', 'box lobby-map');
    mapBox.appendChild(el('div', 'win-title', TEXT.lobby.map));
    this.mapCanvas = el('canvas', 'map-preview');
    this.mapCanvas.width = this.mapCanvas.height = 160;
    mapBox.append(this.mapCanvas, this.mapName, this.mapDesc, el('div', 'map-desc', TEXT.g.lobby.how));
    const sizes = this.row(mapBox, TEXT.g.lobby.size);
    for (const z of ['small', 'large'] as const) this.choice(sizes, TEXT.g.lobby.sizes[z], () => { Screens.size = z; this.pickMap(); }, () => (this.map?.size ?? Screens.size) === z, undefined, () => !this.net || this.net.host);
    const opts = el('div', 'box lobby-opts');
    opts.appendChild(el('div', 'win-title', TEXT.lobby.options));
    hooks.lobbyRows?.(opts, () => this.refreshOpts());
    const rui = this.row(opts, TEXT.ui);
    for (const u of UI_STYLES) this.choice(rui, TEXT.uiStyles[u], () => applyUiStyle(u), () => uiStyle() === u, TEXT.uiStylesLong[u]);
    const ra = this.row(opts, TEXT.art);
    for (const p of PACK_IDS) this.choice(ra, TEXT.packs[p], () => hooks.setPack(p), () => hooks.ctx()?.packId === p, TEXT.packLong[p], () => hasPack(p));
    grid.append(players, mapBox, opts);
    const lfoot = el('div', 'lobby-foot');
    const lback = el('button', 'box btn', TEXT.back);
    lback.addEventListener('click', () => this.show('menu'));
    const party = el('button', 'box btn', TEXT.g.lobby.edit);
    party.addEventListener('click', () => this.show('party'));
    this.multiNote = el('div', 'multi-note', '');
    this.startBtn = el('button', 'box btn start-btn', TEXT.lobby.start);
    this.startBtn.addEventListener('click', () => this.start());
    lfoot.append(lback, party, this.multiNote, this.startBtn);
    this.lobby.append(this.lobbyTitle, grid, lfoot);

    this.el.append(this.title, this.menu, this.credits, this.lobby, this.partyHost);
    shield(this.el);
    this.el.addEventListener('wheel', (e) => e.stopPropagation());
    window.addEventListener('keydown', this.onKey, { signal: this.ac.signal });
    this.focus(0);
  }

  /** Removes the screens (they are rebuilt when the language changes); the loading box is handed back to the page. */
  dispose() {
    this.ac.abort();
    const l = document.getElementById('loading');
    if (l) document.body.appendChild(l);
    this.el.remove();
  }

  /** Which screen and lobby mode are showing, so a rebuilt copy can show the same. */
  get state() { return { screen: this.current, credits: this.credits.style.display !== 'none', mode: this.mode, ready: this.ready }; }
  restore(st: { screen: Screen; credits: boolean; mode: Exclude<Mode, 'dev'>; ready: boolean }) {
    if (st.ready) this.setReady();
    if (st.screen === 'lobby' || st.screen === 'party') this.openLobby(st.mode);
    else this.show(st.credits ? 'credits' : st.screen);
  }

  /** Loading finished: PRESS START can be used and the lobby can draw its map. */
  setReady() {
    this.ready = true;
    this.press.style.visibility = 'visible';
    const l = document.getElementById('loading');
    if (l) l.style.display = 'none';
    if (this.current === 'lobby') this.pickMap();
    this.refreshOpts();
  }

  show(s: Screen | 'credits') {
    if (s !== 'lobby' && s !== 'party') this.stopRoom();
    this.partyHost.innerHTML = '';
    if (s === 'party') this.partyHost.appendChild(new PartyMenu(this.party, this.hooks.ctx()?.portraits ?? {}, (p) => { this.party = p; saveParty(p); this.net?.setParty(p); }, () => this.show('lobby')).el);
    this.current = s === 'credits' ? 'menu' : s;
    document.body.dataset.screen = s === 'credits' ? 'menu' : s;
    this.title.style.display = s === 'title' ? '' : 'none';
    this.menu.style.display = s === 'menu' ? '' : 'none';
    this.credits.style.display = s === 'credits' ? '' : 'none';
    this.lobby.style.display = s === 'lobby' ? '' : 'none';
    this.el.style.display = s === 'game' ? 'none' : '';
    if (s === 'lobby') { this.lobby.classList.toggle('clear', devChoice('uiLobby') === 'new'); this.refreshOpts(); }
  }

  private onKey = (e: KeyboardEvent) => {
    if (this.current === 'game' || document.querySelector('.modal[style*="flex"]')) return;
    const k = e.key;
    if (this.current === 'title' && this.ready && (k === 'Enter' || k === ' ' || k === 'z' || k === 'Z')) { this.show('menu'); e.preventDefault(); return; }
    if (this.current === 'menu' && this.credits.style.display === 'none') {
      if (k === 'ArrowDown') { this.focus((this.cursor + 1) % MENU.length); e.preventDefault(); }
      else if (k === 'ArrowUp') { this.focus((this.cursor + MENU.length - 1) % MENU.length); e.preventDefault(); }
      else if (k === 'Enter' || k === ' ' || k === 'z' || k === 'Z') { this.choose(); e.preventDefault(); }
      else if (k === 'Escape' || k === 'x' || k === 'X') this.show('title');
    } else if (this.credits.style.display !== 'none' && (k === 'Escape' || k === 'x' || k === 'X')) this.show('menu');
    else if (this.current === 'lobby') {
      if (k === 'Escape') this.show('menu');
      else if (k === 'Enter' && this.canStart() && !(e.target instanceof HTMLInputElement)) this.start();
    } else if (this.current === 'party' && k === 'Escape') this.show('lobby');
  };

  private focus(k: number) {
    this.cursor = k;
    this.menuItems.forEach((b, i) => b.classList.toggle('active', i === k));
    this.menuHelp.textContent = TEXT.mainMenuHelp[MENU[k].id];
  }

  private choose() {
    const id = MENU[this.cursor].id;
    if (id === 'settings') this.hooks.openSettings();
    else if (id === 'credits') this.show('credits');
    else this.openLobby(id);
  }

  private openLobby(mode: Exclude<Mode, 'dev'>) {
    this.mode = mode;
    this.lobbyTitle.textContent = TEXT.mainMenu[mode];
    this.p2.innerHTML = '';
    this.me.replaceChildren(this.playerRow(0, TEXT.lobby.you));
    if (mode === 'solo') {
      this.p2.appendChild(this.playerRow(1, TEXT.lobby.computer));
      const r = this.row(this.p2, TEXT.lobby.difficulty);
      const note = el('div', 'lobby-note', TEXT.g.lobby.ai[this.difficulty]);
      TEXT.lobby.difficulties.forEach((d, k) => this.choice(r, d, () => { this.difficulty = Screens.lastDifficulty = k; note.textContent = TEXT.g.lobby.ai[k]; }, () => this.difficulty === k, TEXT.g.lobby.ai[k]));
      this.p2.appendChild(note);
    } else if (mode === 'multi') {
      const r = this.playerRow(1, TEXT.lobby.open);
      r.classList.add('open-slot');
      this.p2.appendChild(r);
      this.buildRoom();
      this.p2.appendChild(this.room);
    } else {
      this.p2.appendChild(el('div', 'lobby-note', TEXT.g.sbNote));
    }
    this.multiNote.style.display = mode === 'multi' ? '' : 'none';
    this.show('lobby');
    this.pickMap();
  }

  /** Alone: a map and off we go. Against a friend: both here, then each says ready. */
  private canStart() { return this.ready && (this.mode === 'multi' ? !!this.net?.them && !!this.net.map : !!this.map); }
  private start() {
    if (!this.canStart()) return;
    if (this.net) this.net.setReady(!this.net.ready);
    else this.hooks.startGame(this.mode, { difficulty: this.difficulty, map: this.map! });
  }

  /** The map of the next match (always random), shown as soon as it is made. */
  private pickMap() {
    if (!this.ready || (this.net && !this.net.host)) return;
    const n = this.hooks.nextMap(Screens.size);
    this.net?.setMap(n.o);
    this.showMap(n.o, n.def);
  }
  private showMap(o: MatchMap, def: Promise<MatchDef>) {
    this.map = o;
    [this.mapName.textContent, this.mapDesc.textContent] = TEXT.g.lobby.kinds[o.kind];
    this.mapCanvas.getContext('2d')!.clearRect(0, 0, this.mapCanvas.width, this.mapCanvas.height);
    const team = this.net && !this.net.host ? 1 : 0;
    void def.then((d) => { if (this.map === o) drawMap(this.mapCanvas, d, team); }, (e) => { this.mapDesc.textContent = String(e); });
    this.refreshOpts();
  }

  // ---------------- multiplayer: a room code, or copy-and-paste codes (Roadmap D5) ----------------

  private stopRoom() { this.pending?.cancel(); this.pending = null; this.manual?.cancel(); this.manual = null; this.net?.leave(); this.net = null; }

  private buildRoom(problem = '') {
    const L = TEXT.g.lobby, box = this.room;
    this.stopRoom();
    box.innerHTML = '';
    const status = el('div', 'room-status', problem), say = (t: string) => { status.textContent = t; };
    const play = (link: Link, host: boolean) => {
      this.pending = null; this.manual = null; // (the link lives on in the room, then in the match)
      this.enterRoom(link, host);
    };
    const fail = (e: unknown) => { say(e instanceof Error && e.message === 'noServer' ? L.noServer : L.failed); hostBtn.disabled = joinBtn.disabled = false; };
    // host
    const top = el('div', 'line'), hostBtn = el('button', 'box btn', L.host), code = el('span', 'room-code', '');
    hostBtn.addEventListener('click', () => {
      this.stopRoom();
      const c = newCode();
      hostBtn.disabled = joinBtn.disabled = true;
      say(L.connecting);
      this.pending = hostRoom(c, () => { code.textContent = c; say(`${L.codeHint}. ${L.waiting}`); });
      this.pending.promise.then((l) => play(l, true), fail);
    });
    top.append(hostBtn, code);
    // join
    const line = el('div', 'line'), inp = el('input'), joinBtn = el('button', 'box btn', L.join);
    inp.maxLength = 5; inp.placeholder = L.code; inp.autocapitalize = 'characters'; inp.spellcheck = false;
    inp.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') joinBtn.click(); });
    joinBtn.addEventListener('click', () => {
      if (inp.value.trim().length < 5) { say(L.enter); return; }
      this.stopRoom();
      hostBtn.disabled = joinBtn.disabled = true;
      say(L.connecting);
      this.pending = joinRoom(inp.value);
      this.pending.promise.then((l) => play(l, false), fail);
    });
    line.append(inp, joinBtn);
    // no server: codes by hand
    const man = el('details'), body = el('div', 'room');
    man.append(el('summary', '', L.manual), body);
    const area = (ro: boolean) => { const t = el('textarea'); t.readOnly = ro; t.addEventListener('keydown', (e) => e.stopPropagation()); return t; };
    const copyBtn = (t: HTMLTextAreaElement) => { const b = el('button', 'opt', L.copy); b.addEventListener('click', () => { t.select(); void navigator.clipboard?.writeText(t.value).catch(() => document.execCommand('copy')); }); return b; };
    const pick = el('div', 'line'), a = el('button', 'opt', L.manualHost), b = el('button', 'opt', L.manualJoin), steps = el('div', 'room');
    a.addEventListener('click', () => {
      this.stopRoom(); steps.innerHTML = '';
      const h = new ManualHost(), out = area(true), ans = area(false), ok = el('button', 'opt', L.ok);
      this.manual = h;
      steps.append(el('div', '', L.step1), out, copyBtn(out), el('div', '', L.step2), ans, ok);
      void h.offer().then((c) => { out.value = c; });
      ok.addEventListener('click', () => { h.accept(ans.value).then((l) => play(l, true), () => say(L.bad)); });
    });
    b.addEventListener('click', () => {
      this.stopRoom(); steps.innerHTML = '';
      const j = new ManualJoin(), inC = area(false), out = area(true), ok = el('button', 'opt', L.ok);
      this.manual = j;
      steps.append(el('div', '', L.step1j), inC, ok, el('div', '', L.step2j), out, copyBtn(out));
      ok.addEventListener('click', () => { j.answer(inC.value).then((c) => { out.value = c; say(L.waiting); return j.opened(); }).then((l) => play(l, false), () => say(L.bad)); });
    });
    pick.append(a, b);
    body.append(pick, steps);
    box.append(top, line, status, man);
  }

  /** Both are here: the other player's row, the host's map, and Start becomes Ready on both sides. */
  private enterRoom(link: Link, host: boolean) {
    const L = TEXT.g.lobby, room = (this.net = new NetLobby(link, host, this.party));
    let map = '', shown = '';
    room.onStart = (net) => { this.net = null; this.hooks.startGame('multi', { net, map: net.map }); };
    room.onFail = (why) => { if (this.net !== room) return; this.net = null; this.openLobby('multi'); this.buildRoom(why === 'version' ? L.version : L.friendLeft); };
    room.onChange = () => {
      if (this.net !== room) return;
      if (!host && room.map && JSON.stringify(room.map) !== map) { map = JSON.stringify(room.map); this.showMap(room.map, this.hooks.thisMap(room.map)); }
      const look = JSON.stringify([room.them?.slots.map((q) => q.species), room.theyReady, room.left]);
      if (look !== shown) {
        shown = look;
        this.p2.innerHTML = '';
        this.p2.append(this.playerRow(host ? 1 : 0, room.them ? L.opponent : TEXT.lobby.open), this.faces(el('div', 'lobby-party still'), room.them), el('div', 'lobby-note', room.left !== null ? L.starting(room.left) : !room.them ? L.connecting : room.theyReady ? L.theyReady : L.theyWait));
      }
      this.refreshOpts();
    };
    this.me.replaceChildren(this.playerRow(host ? 0 : 1, TEXT.lobby.you));
    if (host) this.pickMap();
    room.onChange();
  }
  /** A party's faces in a row. */
  private faces(box: HTMLDivElement, party: Party | null) {
    box.innerHTML = '';
    for (const q of party?.slots ?? []) if (q.species) { const i = img(this.hooks.ctx()?.portraits[q.species] ?? icon('hero'), ''); i.title = pokeName(q.species); box.appendChild(i); }
    return box;
  }

  /** One player slot: team colour, name, faction (Normal; Fire and Bug locked until the owner says), team. */
  private playerRow(team: number, name: string) {
    const r = el('div', 'player-row');
    const sw = el('span', 'swatch');
    sw.style.background = hex(TEAM_COLORS[team]);
    r.style.setProperty('--tc', hex(TEAM_COLORS[team]));
    r.append(sw, el('span', 'player-name', name));
    const f = el('span', 'factions');
    for (const fac of ['normal', 'fire', 'bug'] as const) {
      const b = el('button', 'opt', TEXT.factions[fac]);
      if (fac === 'normal') b.classList.add('active');
      else { b.disabled = true; b.classList.add('soon'); b.title = TEXT.lobby.factionLocked; }
      f.appendChild(b);
    }
    r.append(f, el('span', 'player-team', TEXT.lobby.team(team + 1)));
    return r;
  }

  private row(page: HTMLElement, label: string) {
    const r = el('div', 'row');
    r.appendChild(el('span', 'label', label));
    page.appendChild(r);
    return r;
  }

  private choice(r: HTMLElement, text: string, on: () => void, isActive: () => boolean, title?: string, enabled?: () => boolean) {
    const b = el('button', 'opt', text);
    if (title) b.title = title;
    b.addEventListener('click', () => { on(); this.refreshOpts(); });
    r.appendChild(b);
    this.refreshers.push(() => {
      const ok = enabled ? enabled() : true;
      b.disabled = !ok;
      b.classList.toggle('soon', !ok);
      b.classList.toggle('active', ok && isActive());
    });
  }

  refreshOpts() {
    for (const f of this.refreshers) f();
    this.startBtn.disabled = !this.canStart();
    this.startBtn.textContent = !this.ready ? TEXT.loading : this.mode !== 'multi' ? TEXT.lobby.start : this.net?.ready ? TEXT.g.lobby.notReady : TEXT.g.lobby.ready;
    this.faces(this.partyRow, this.party);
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
