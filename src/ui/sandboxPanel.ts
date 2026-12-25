// The Sandbox panel: a docked side panel like the Age of Empires II scenario editor (tabs along the top;
// pick a player, pick a unit, click the map to place it, repeat until you stop), drawn with the Pokémon
// OPTIONS look (label on the left, choices on the right, the chosen one marked with ▶).
// Every action that changes the match is a command, so it works the same in multiplayer later.
// Dev Mode (owner's rule, CLAUDE.md) adds the DEV tab: the choices waiting for the owner, session only.
import { canAttack, DATA } from '../data';
import { devChoices, setDevChoice } from '../dev/devChoices';
import type { Controls } from '../input/controls';
import { quant } from '../sim/commands';
import { LAB_SCENES } from '../dev/labScenes';
import { DEBUG_COLORS, DEBUG_LAYERS } from '../views/debugOverlay';
import { TEAM_COLORS } from '../views/rings';
import type { LabControl } from './labBar';
import type { View, ViewCtx } from '../views/View';
import type { BuildKey } from '../data/economy';
import { MAP_KINDS, type MapKind, type MapSize } from '../data/mapGen';
import { pics, STYLES, styleScreen } from './style/kits';
import { ARRANGEMENTS, LOOKS as LOOKS_NEW, newUi, setNewUi, type Arrangement, type LookId } from './theme';
import { LOOKS, lookScreen } from './style/looks/looks';
import './style/stage.css';
import { el, img, shield } from './dom';
import { icon } from './icons';
import { pokeName, TEXT } from './strings';
import './sandbox.css';

export interface SandboxActions {
  /** Switch which side the player places and commands. */
  setSide(team: number): void;
  toggleFog(): void;
  setDmgNumbers(v: 'off' | 'merged' | 'perHit'): void;
  /** The movement lab (Dev Mode). */
  lab?: LabControl;
  /** Matches: the computer player for the other side, and plenty of everything. */
  ai?: { readonly on: boolean; set(on: boolean): void };
  rich?(): void;
  /** The sandbox again on a new random map (a testing tool; in matches the kind is always random). */
  newMap?(size: MapSize, kind: MapKind | null): void;
}

export type SandboxTab = 'units' | 'players' | 'tools' | 'dev' | 'newui' | 'styles' | 'lab' | 'lab2';
type Tab = SandboxTab;
/** The tool a click on the map uses, so its button stays marked while it is on. */
type ToolId = `place:${string}` | `build:${string}` | `heal:${number}` | `damage:${number}` | 'blast' | null;

/** The size the next sandbox map gets (kept when the panel is rebuilt). */
let mapSize: MapSize = 'small';
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const RES_ICONS = ['berry', 'stone', 'mega'] as const;

export class SandboxPanel {
  readonly el: HTMLDivElement;
  private tabBtns = new Map<Tab, HTMLButtonElement>();
  private pages = new Map<Tab, HTMLDivElement>();
  private actives: (() => void)[] = [];
  private hint: HTMLDivElement;
  private toolId: ToolId = null;
  private tab: Tab = 'units';
  private resInputs: HTMLInputElement[][] = [];
  private ac = new AbortController();

  constructor(
    private ctx: ViewCtx,
    private controls: Controls,
    private getView: () => View | null,
    private actions: SandboxActions,
    startTab: Tab = 'units',
  ) {
    const dev = ctx.mode === 'dev';
    this.el = el('div', 'box sb-panel');
    this.el.appendChild(el('div', 'win-title', dev ? TEXT.sb.devTitle : TEXT.sb.title));
    const bar = el('div', 'tabs');
    const tabs: Tab[] = dev ? ['units', 'players', 'tools', 'dev', 'newui', 'styles', 'lab', 'lab2'] : ['units', 'players', 'tools'];
    for (const t of tabs) {
      const b = el('button', 'tab', TEXT.sb.tabs[t]);
      b.addEventListener('click', () => this.show(t));
      this.tabBtns.set(t, b);
      bar.appendChild(b);
    }
    this.el.appendChild(bar);
    const body = el('div', 'sb-body');
    for (const t of tabs) {
      const p = el('div', 'tab-page sb-page');
      this.pages.set(t, p);
      body.appendChild(p);
    }
    this.el.appendChild(body);
    this.hint = el('div', 'sb-hint');
    this.el.appendChild(this.hint);
    this.buildUnits();
    this.buildPlayers();
    this.buildTools();
    if (dev) { this.buildDev(); this.buildNewUi(); this.buildStyles(); this.buildLab(); this.buildLab2(); }
    controls.onToolEnd = () => { this.toolId = null; this.refresh(); };
    // a tap on the panel counts as touch use too, so the hints name taps, not right clicks
    this.el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') this.controls.touchUsed = true; }, { capture: true });
    shield(this.el);
    this.el.addEventListener('wheel', (e) => e.stopPropagation());
    this.show(this.tabBtns.has(startTab) ? startTab : 'units');
  }

  /** The tab showing (kept when the panel is rebuilt for a language change). */
  get currentTab() { return this.tab; }

  dispose() {
    this.ac.abort();
    this.stopTool();
    this.shown.remove(); document.body.classList.remove('styling');
    this.controls.onToolEnd = null;
    this.el.remove();
  }

  private show(t: Tab) {
    this.tab = t;
    for (const [k, b] of this.tabBtns) b.classList.toggle('active', k === t);
    for (const [k, p] of this.pages) p.style.display = k === t ? '' : 'none';
    document.body.classList.toggle('styling', t === 'styles');
    if (t === 'styles') { document.body.appendChild(this.shown); void this.drawStyle(); } else this.shown.remove();
    this.refresh();
  }

  /** A labelled row; `short`: a very short line under the label, shown always (tooltips never show on a tablet). */
  private row(page: HTMLElement, label: string, title?: string, short?: string) {
    const r = el('div', 'row');
    const l = el('span', 'label', label);
    if (title) l.title = title;
    r.appendChild(l);
    if (short) r.appendChild(el('div', 'sb-short', short));
    page.appendChild(r);
    return r;
  }

  private opt(r: HTMLElement, text: string, on: () => void, isActive?: () => boolean, title?: string) {
    const b = el('button', 'opt', text);
    if (title) b.title = title;
    b.addEventListener('click', () => { on(); this.refresh(); });
    r.appendChild(b);
    if (isActive) this.actives.push(() => b.classList.toggle('active', isActive()));
    return b;
  }

  // ---------------- tools (a click on the map) ----------------

  private useTool(id: ToolId, fn: (sx: number, sy: number) => void) {
    if (this.toolId === id) { this.stopTool(); return; } // pressing the same button again stops it
    this.toolId = id;
    this.controls.setTool(fn);
    this.refresh();
  }

  private stopTool() {
    this.toolId = null;
    this.controls.setTool(null);
    this.refresh();
  }

  private ground(sx: number, sy: number) {
    const g = this.getView()?.screenToGround(sx, sy);
    return g ? { x: quant(g.x), y: quant(g.y) } : null;
  }

  /** A squad under the point, either side (the sandbox can heal or hurt anyone it can see). */
  private squadAt(sx: number, sy: number) {
    return this.getView()?.pickSquad(sx, sy) ?? null;
  }

  // ---------------- UNITS: side + Pokémon list ----------------

  private buildUnits() {
    const p = this.pages.get('units')!;
    const rs = this.row(p, TEXT.sb.side, TEXT.sb.sideLong);
    TEXT.sb.sides.forEach((name, team) => {
      const b = this.opt(rs, name, () => { this.actions.setSide(team); this.stopTool(); }, () => this.ctx.localTeam === team, TEXT.sb.sideLong);
      const sw = el('span', 'swatch');
      sw.style.background = hex(TEAM_COLORS[team]);
      b.prepend(sw);
    });
    p.appendChild(el('div', 'label sb-sub', TEXT.sb.pokemon));
    const grid = el('div', 'sb-grid');
    // every Pokémon that has sprites can be placed (in species order)
    for (const species of Object.keys(DATA.species)) {
      const face = this.ctx.portraits[species] ?? (this.ctx.world.game ? this.ctx.portraits.audino : undefined);
      if (!face) continue;
      const b = el('button', 'sb-mon');
      b.title = pokeName(species);
      b.appendChild(img(face, 'sb-mon-icon'));
      b.appendChild(el('span', 'sb-mon-name', pokeName(species)));
      const id: ToolId = `place:${species}`;
      b.addEventListener('click', () => this.useTool(id, (sx, sy) => {
        const g = this.ground(sx, sy);
        if (!g) return;
        this.ctx.needSprites([species]);
        this.ctx.issue({ t: 'sbSpawn', species, team: this.ctx.localTeam, x: g.x, y: g.y });
        this.ctx.markers.push({ x: g.x, y: g.y, age: 0, color: TEAM_COLORS[this.ctx.localTeam] });
      }));
      this.actives.push(() => b.classList.toggle('active', this.toolId === id));
      grid.appendChild(b);
    }
    p.appendChild(grid);
    if (!this.ctx.world.game) return;
    // finished buildings for the chosen side
    p.appendChild(el('div', 'label sb-sub', TEXT.g.sbBuildings));
    const bg = el('div', 'sb-grid');
    for (const key of [...DATA.buildings.buildMenu, 'mine'] as BuildKey[]) {
      const b = el('button', 'sb-mon');
      b.title = TEXT.buildings[key];
      b.append(img(icon(`b:${key}`), 'sb-mon-icon'), el('span', 'sb-mon-name', TEXT.buildings[key]));
      const id: ToolId = `build:${key}`;
      b.addEventListener('click', () => this.useTool(id, (sx, sy) => {
        const g = this.ground(sx, sy), G = this.ctx.world.game!;
        if (!g) return;
        const [w, h] = G.foot(key), pt = key === 'mine' ? G.points.find((q) => Math.abs(q.x - g.x) < 4 && Math.abs(q.y - g.y) < 4) : null;
        this.ctx.issue({ t: 'sbBuild', key, team: this.ctx.localTeam, x: pt ? pt.x - 1 : Math.round(g.x - w / 2), y: pt ? pt.y - 1 : Math.round(g.y - h / 2) });
      }));
      this.actives.push(() => b.classList.toggle('active', this.toolId === id));
      bg.appendChild(b);
    }
    p.appendChild(bg);
  }

  // ---------------- PLAYERS: resources and tier, per side ----------------

  private buildPlayers() {
    const p = this.pages.get('players')!;
    const labels = [TEXT.berries, TEXT.stones, TEXT.megaStones];
    this.buildMatchRows(p);
    TEXT.sb.sides.forEach((name, team) => {
      const head = el('div', 'sb-player');
      const sw = el('span', 'swatch');
      sw.style.background = hex(TEAM_COLORS[team]);
      head.append(sw, document.createTextNode(name));
      p.appendChild(head);
      const rr = this.row(p, TEXT.sb.resources);
      const inputs: HTMLInputElement[] = [];
      RES_ICONS.forEach((ic, k) => {
        const wrap = el('label', 'sb-res');
        wrap.title = labels[k];
        const inp = el('input', 'sb-num');
        inp.type = 'number';
        inp.min = '0';
        inp.step = '1';
        inp.inputMode = 'numeric';
        inp.addEventListener('change', () => this.setRes(team));
        inp.addEventListener('keydown', (e) => e.stopPropagation());
        wrap.append(img(icon(ic), 'res-icon'), inp);
        rr.appendChild(wrap);
        inputs.push(inp);
      });
      this.resInputs[team] = inputs;
      const rt = this.row(p, TEXT.sb.tier, TEXT.tierLong);
      for (let t = 1; t <= 6; t++)
        this.opt(rt, `${t}`, () => this.ctx.issue({ t: 'sbSetTier', team, tier: t }), () => this.ctx.world.teams[team]?.tier === t);
    });
  }

  private buildMatchRows(p: HTMLElement) {
    const a = this.actions;
    if (!this.ctx.world.game) return;
    if (a.rich) this.opt(this.row(p, TEXT.sb.resources), TEXT.g.sbRich, () => a.rich!());
    if (a.ai) { const r = this.row(p, TEXT.g.sbAi); this.opt(r, TEXT.on, () => a.ai!.set(true), () => a.ai!.on); this.opt(r, TEXT.off, () => a.ai!.set(false), () => !a.ai!.on); }
  }

  private setRes(team: number) {
    const v = this.resInputs[team].map((i) => Math.max(0, Math.floor(Number(i.value) || 0)));
    this.ctx.issue({ t: 'sbSetRes', team, res: [v[0], v[1], v[2]] });
  }

  // ---------------- TOOLS: heal, damage, blast, fog, damage numbers, reset ----------------

  private buildTools() {
    const p = this.pages.get('tools')!;
    const pct = (f: number) => `${Math.round(f * 100)}%`;
    const rh = this.row(p, TEXT.sb.heal);
    for (const f of DATA.sandbox.healFractions) {
      const id: ToolId = `heal:${f}`;
      this.opt(rh, pct(f), () => this.useTool(id, (sx, sy) => {
        const s = this.squadAt(sx, sy);
        if (s) this.ctx.issue({ t: 'sbHeal', squad: s.id, fraction: f });
      }), () => this.toolId === id);
    }
    const rd = this.row(p, TEXT.sb.damage);
    for (const f of DATA.sandbox.damageFractions) {
      const id: ToolId = `damage:${f}`;
      this.opt(rd, pct(f), () => this.useTool(id, (sx, sy) => {
        const s = this.squadAt(sx, sy);
        if (s) this.ctx.issue({ t: 'sbDamage', squad: s.id, fraction: f });
      }), () => this.toolId === id);
    }
    const rb = this.row(p, TEXT.sb.blast);
    const bl = DATA.sandbox.blast;
    this.opt(rb, TEXT.sb.blastBtn(bl.hp, bl.radiusTiles), () => this.useTool('blast', (sx, sy) => {
      const g = this.ground(sx, sy);
      if (g) this.ctx.issue({ t: 'sbBlast', x: g.x, y: g.y });
    }), () => this.toolId === 'blast');
    const rf = this.row(p, TEXT.sb.fog);
    this.opt(rf, TEXT.on, () => { if (!this.ctx.fog.enabled) this.actions.toggleFog(); }, () => this.ctx.fog.enabled);
    this.opt(rf, TEXT.off, () => { if (this.ctx.fog.enabled) this.actions.toggleFog(); }, () => !this.ctx.fog.enabled);
    const rn = this.row(p, TEXT.dmgNumbers, TEXT.dmgNumbersLong);
    for (const v of ['off', 'merged', 'perHit'] as const)
      this.opt(rn, TEXT.dmgNumberModes[v], () => this.actions.setDmgNumbers(v), () => this.ctx.dmgNumbers === v, TEXT.dmgNumbersLong);
    const newMap = this.actions.newMap;
    if (newMap) {
      const rm = this.row(p, TEXT.g.sbMap, TEXT.g.sbMapTip);
      for (const s of ['small', 'large'] as const) this.opt(rm, TEXT.g.home.sizes[s], () => { mapSize = s; }, () => mapSize === s);
      const rk = this.row(p, '');
      for (const k of [null, ...MAP_KINDS]) this.opt(rk, k ? TEXT.g.home.kinds[k][0] : TEXT.g.sbAnyMap, () => newMap(mapSize, k), undefined, TEXT.g.sbMapTip);
    }
    const rr = this.row(p, TEXT.sb.reset);
    this.opt(rr, TEXT.sb.resetBtn, () => { this.stopTool(); this.ctx.sel.clear(); this.ctx.issue({ t: 'sbReset' }); }, undefined, TEXT.sb.resetLong);
  }

  // ---------------- DEV: the owner's open choices ----------------

  /** The new interface, live: look and arrangement (owner, 2026-12-25: "try both… so that I can compare"). */
  private buildNewUi() {
    const p = this.pages.get('newui')!, N = TEXT.g.nui; p.appendChild(el('div', 'sb-note', N.note));
    const pick = (look: LookId | null, arr?: Arrangement) => setNewUi(look ? { look, arr: arr ?? newUi()?.arr ?? 'console' } : null);
    const a = this.row(p, N.use); this.opt(a, N.off, () => pick(null), () => !newUi()); for (const l of LOOKS_NEW) this.opt(a, N.looks[l], () => pick(l), () => newUi()?.look === l);
    const b = this.row(p, N.arr); for (const k of ARRANGEMENTS) this.opt(b, N[k], () => pick(newUi()?.look ?? 'strategy', k), () => newUi()?.arr === k);
  }

  /** The UI styles to choose from (owner, 2026-12-25): pictures drawn over the match, or a menu. */
  private shown = el('div', 'us-stage');
  private styleOf = { id: LOOKS[0].id, what: 'match' as 'match' | 'menu' };
  private drawStyle = async () => {
    const W = this.shown.clientWidth, H = this.shown.clientHeight, m = document.querySelector<HTMLCanvasElement>('.minimap');
    if (!W || !H) return;
    // two screen pixels for one of its own; a small screen shows the tablet picture smaller
    const w = Math.max(590, Math.round(W / 2)), h = Math.max(390, Math.round((w * H) / W)), { id, what } = this.styleOf;
    if (m && !pics.get('map')) { const c = document.createElement('canvas'); c.width = m.width; c.height = m.height; c.getContext('2d')!.drawImage(m, 0, 0); pics.set('map', c); }
    if (LOOKS.some((l) => l.id === id)) {
      const z = Math.min(W / 1180, H / 820), box = el('div', 'us-fit'); box.style.cssText = `width:${W / z}px;height:${H / z}px;transform:scale(${z})`;
      box.appendChild(lookScreen(id, what, m?.toDataURL())); this.shown.replaceChildren(box); return;
    }
    const c = await styleScreen(id, what, w, h);
    if (id === this.styleOf.id && what === this.styleOf.what) this.shown.replaceChildren(c);
  };
  private buildStyles() {
    const p = this.pages.get('styles')!, S = TEXT.g.styles; p.appendChild(el('div', 'sb-note', S.note));
    const a = this.row(p, S.screen); for (const k of ['match', 'menu'] as const) this.opt(a, S[k], () => { this.styleOf.what = k; void this.drawStyle(); }, () => this.styleOf.what === k);
    const n = this.row(p, S.free); for (const k of LOOKS) this.opt(n, S.looks[k.id], () => { this.styleOf.id = k.id; void this.drawStyle(); }, () => this.styleOf.id === k.id);
    const b = this.row(p, S.pixel); for (const k of STYLES) this.opt(b, S.names[k.id], () => { this.styleOf.id = k.id; void this.drawStyle(); }, () => this.styleOf.id === k.id);
    window.addEventListener('resize', () => { if (this.tab === 'styles') void this.drawStyle(); }, { signal: this.ac.signal });
  }

  private buildDev() {
    const p = this.pages.get('dev')!;
    p.appendChild(el('div', 'sb-note', TEXT.sb.devNote));
    for (const c of devChoices()) {
      if (c.lab || c.lab2) continue;
      const r = this.row(p, TEXT.sb.devLabels[c.id] ?? c.id, undefined, TEXT.sb.devShort[c.id]);
      r.classList.add('sb-dev-row');
      for (const o of c.options)
        this.opt(r, TEXT.sb.devOptions[`${c.id}.${o}`] ?? o, () => { setDevChoice(c.id, o); this.syncDev(); }, () => c.value === o);
    }
    // one squad of every Pokémon that can attack, facing an enemy row, to compare every move at once
    const rt = this.row(p, TEXT.sb.testFight, TEXT.sb.testFightLong, TEXT.sb.devShort.testFight);
    this.opt(rt, TEXT.sb.testFightBtn, () => this.testFight(), undefined, TEXT.sb.testFightLong);
    this.syncDev();
  }

  // ---------------- LAB: the movement lab (owner, 2026-12-13) ----------------

  private buildLab() {
    const p = this.pages.get('lab')!;
    const lab = this.actions.lab;
    p.appendChild(el('div', 'sb-note', TEXT.lab.note));
    const rs = this.row(p, TEXT.lab.scenesLabel);
    rs.classList.add('lab-scenes');
    for (const sc of LAB_SCENES)
      this.opt(rs, TEXT.lab.scenes[sc.id] ?? sc.id, () => lab?.run(sc.id), () => lab?.scene === sc.id && !lab.lab2, TEXT.lab.scenesLong[sc.id]);
    // the scene playing, in a very short line
    const ss = el('div', 'sb-short lab-scene-short');
    p.appendChild(ss);
    this.actives.push(() => { ss.textContent = lab?.scene && !lab.lab2 ? TEXT.lab.sceneShort[lab.scene] ?? '' : ''; });
    p.appendChild(el('div', 'sb-sub label', TEXT.lab.ab));
    p.appendChild(el('div', 'sb-note', TEXT.lab.abNote));
    for (const c of devChoices()) {
      if (!c.lab) continue;
      const r = this.row(p, TEXT.sb.devLabels[c.id] ?? c.id, TEXT.lab.switchLong[c.id], TEXT.lab.rowShort[c.id]);
      r.classList.add('sb-dev-row', `lab-ab-${c.id}`);
      for (const o of c.options)
        this.opt(r, TEXT.sb.devOptions[`${c.id}.${o}`] ?? o, () => { setDevChoice(c.id, o); this.syncDev(); }, () => c.value === o, TEXT.lab.optionLong[`${c.id}.${o}`]);
    }
    this.buildOverlay(p);
  }

  // ---------------- LAB2: the LAB2 movement model (owner, 2026-12-16) ----------------

  private buildLab2() {
    const p = this.pages.get('lab2')!;
    const lab = this.actions.lab;
    p.appendChild(el('div', 'sb-note', TEXT.lab2.note));
    const rs = this.row(p, TEXT.lab.scenesLabel);
    rs.classList.add('lab2-scenes');
    for (const sc of LAB_SCENES)
      this.opt(rs, TEXT.lab.scenes[sc.id] ?? sc.id, () => lab?.run(sc.id, true), () => lab?.scene === sc.id && lab.lab2, TEXT.lab.scenesLong[sc.id]);
    const ss = el('div', 'sb-short lab-scene-short');
    p.appendChild(ss);
    this.actives.push(() => { ss.textContent = lab?.scene && lab.lab2 ? TEXT.lab.sceneShort[lab.scene] ?? '' : ''; });
    p.appendChild(el('div', 'sb-sub label', TEXT.lab2.options));
    for (const c of devChoices()) {
      if (!c.lab2) continue;
      const r = this.row(p, TEXT.sb.devLabels[c.id] ?? c.id, TEXT.lab.switchLong[c.id], TEXT.lab.rowShort[c.id]);
      r.classList.add('sb-dev-row', `lab2-row-${c.id}`);
      for (const o of c.options)
        this.opt(r, TEXT.sb.devOptions[`${c.id}.${o}`] ?? o, () => { setDevChoice(c.id, o); this.syncDev(); }, () => c.value === o, TEXT.lab.optionLong[`${c.id}.${o}`]);
    }
    this.buildOverlay(p, 'lab2');
  }

  /** The debug overlay rows and legend (LAB and LAB2 share one overlay; `cls`: the tab's class prefix). */
  private buildOverlay(p: HTMLElement, cls = 'lab') {
    const d = this.ctx.debug;
    if (!d) return;
    const ro = this.row(p, TEXT.lab.overlay);
    ro.classList.add(`${cls}-overlay`);
    this.opt(ro, TEXT.on, () => { d.on = true; }, () => d.on);
    this.opt(ro, TEXT.off, () => { d.on = false; }, () => !d.on);
    const rl = this.row(p, TEXT.lab.layersLabel);
    rl.classList.add(`${cls}-layers`);
    for (const l of DEBUG_LAYERS) {
      const b = this.opt(rl, TEXT.lab.layers[l] ?? l, () => { d.layers[l] = !d.layers[l]; }, () => d.layers[l], TEXT.lab.legend[l]);
      const sw = el('span', 'swatch');
      sw.style.background = hex(DEBUG_COLORS[l]);
      b.prepend(sw);
    }
    const legend = el('div', 'lab-legend');
    for (const l of DEBUG_LAYERS) {
      const line = el('div', 'lab-legend-line');
      const sw = el('span', 'swatch');
      sw.style.background = hex(DEBUG_COLORS[l]);
      line.append(sw, document.createTextNode(TEXT.lab.legend[l] ?? l));
      legend.appendChild(line);
    }
    p.appendChild(legend);
  }

  /** Dev Mode trials that are match settings go to the simulation as commands (they stay in step in every
   *  browser). Sent once per match and value; checked on every refresh, so a new match picks them up too. */
  private devSent = new WeakMap<object, Record<string, string>>();
  private syncDev() {
    if (this.ctx.mode !== 'dev') return;
    const w = this.ctx.world;
    let sent = this.devSent.get(w);
    if (!sent) this.devSent.set(w, (sent = {}));
    // (a scene started from the LAB2 tab runs the LAB2 model, whatever LAB's Bodies row says)
    const lab2 = this.ctx.scene === 'lab' && !!this.actions.lab?.lab2;
    for (const c of devChoices()) {
      const v = lab2 && c.id === 'bodies' ? 'lab2' : c.value;
      if (!c.sim || sent[c.sim.key] === v) continue;
      const value = c.sim.num ? Number(v) : v;
      if (w.dev[c.sim.key] !== value) this.ctx.issue({ t: 'sbSetDev', key: c.sim.key, value });
      sent[c.sim.key] = v;
    }
  }

  private testFight() {
    const v = this.getView();
    if (!v) return;
    const c = v.getCenter();
    const fighters = Object.keys(DATA.species).filter((sp) => this.ctx.portraits[sp] && canAttack(sp) && !DATA.species[sp].hero && !DATA.species[sp].megaOf);
    const me = this.ctx.localTeam, them = 1 - me;
    const gap = DATA.sandbox.testFight.gapTiles, apart = DATA.sandbox.testFight.apartTiles;
    fighters.forEach((sp, k) => {
      const x = quant(c.x + (k - (fighters.length - 1) / 2) * gap);
      this.ctx.issue({ t: 'sbSpawn', species: sp, team: me, x, y: quant(c.y - apart / 2) });
      this.ctx.issue({ t: 'sbSpawn', species: sp, team: them, x, y: quant(c.y + apart / 2) });
    });
  }

  /** Marks the chosen options and shows the hint for the tool that's on. Called after changes and a few times a second. */
  refresh() {
    for (const f of this.actives) f();
    this.syncDev();
    // resource boxes show the match's numbers, except the one being typed in
    this.resInputs.forEach((inputs, team) => {
      const res = this.ctx.world.teams[team]?.res;
      if (!res) return;
      inputs.forEach((inp, k) => { if (document.activeElement !== inp) inp.value = String(res[k]); });
    });
    const touch = this.controls.touchUsed;
    const t = this.toolId;
    const what = !t ? '' : t.startsWith('place:') ? TEXT.sb.placeHint
      : t.startsWith('heal:') ? TEXT.sb.healHint : t.startsWith('damage:') ? TEXT.sb.damageHint : TEXT.sb.blastHint;
    this.hint.textContent = what ? `${what}\n${touch ? TEXT.sb.stopTouch : TEXT.sb.stopPc}` : '';
    this.hint.style.display = what ? '' : 'none';
  }
}
