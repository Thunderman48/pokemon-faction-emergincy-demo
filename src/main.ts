// Entry point: loads sprites, builds the scene, and runs the game loop with the isometric view.
import { Application, TextureSource } from 'pixi.js';
import './fonts.css';
import './style.css';
import { CONFIG } from './config';
import { DATA, validateData } from './data';
import { Alerts } from './ui/alerts';
import { Controls } from './input/controls';
import { Fog } from './sim/fog';
import { buildGallery, buildLab, buildScene, PLAYER, type SceneDef, type SceneId } from './sim/scene';
import { buildTestMap } from './sim/testMapGen';
import { Match } from './sim/match';
import type { Cmd } from './sim/commands';
import { Selection } from './client/selection';
import { FixedLoop } from './client/loop';
import { benchText, runBenchmark } from './client/benchmark';
import { showBenchResults } from './ui/benchBox';
import { SpriteBank } from './sprites/pmd';
import { Ai } from './ai/ai';
import { soundFor, ui, wakeAudio } from './client/audio';
import { loadParty } from './client/party';
import { defaultParty } from './data/parties';
import { EEVEELUTIONS } from './data/kits';
import { MEGA_OF } from './data/itemsFx';
import { kindOf, type MatchMap } from './sim/mapGen';
import { makeMap, mapId, withRules, type MatchDef } from './client/maps';
import { MAP_KINDS, type MapKind, type MapSize } from './data/mapGen';
import type { Party } from './sim/game';
import { showResults } from './ui/results';
import { el } from './ui/dom';
import type { World } from './sim/world';
import type { NetGame } from './net/lockstep';
import { Hud } from './ui/hud';
import { Screens, type Mode, type StartOptions } from './ui/screens';
import { STYLES } from './ui/home/styles';
import { SandboxPanel } from './ui/sandboxPanel';
import { loadDmgNumbers, loadTiltShift, saveDmgNumbers, saveTiltShift, Settings, type SettingsActions } from './ui/settings';
import { initialLanguage, language, pokeName, setLanguage, TEXT, type Lang } from './ui/strings';
import { researchName } from './ui/commandCards';
import { applyUiStyle, initialUiStyle } from './ui/uiStyles';
import { applyLayout, initialLayout, layoutPicker } from './ui/layouts';
import { IsoView } from './views/isoView';
import type { ViewCtx } from './views/View';
import type { PackId } from './packs/types';
import { hasPack } from './packs';
import { labScene } from './dev/labScenes';
import { startLabScene } from './dev/labRun';
import { devChoices, setDevChoice } from './dev/devChoices';
import { LabBar, type LabControl } from './ui/labBar';
import { newDebugView } from './views/debugOverlay';

const win = window as unknown as { __loadStep?: string; __gameStarted?: boolean; __gameReady?: boolean; __showLoadError?: (m: string) => void };
win.__gameStarted = true;

/** Show the current loading step (and remember it for the error/timeout message in index.html). */
function step(text: string) {
  win.__loadStep = text;
  const el = document.getElementById('loading');
  if (el) el.textContent = `${text}…`;
}

/** LAYOUT row with the schematic picker (lobby and Settings → Display). */
function layoutRow(signal: AbortSignal) {
  const r = document.createElement('div');
  r.className = 'row layout-row';
  const l = document.createElement('span');
  l.className = 'label';
  l.textContent = TEXT.layout;
  r.append(l, layoutPicker(TEXT.layouts, TEXT.layoutsLong, signal));
  return r;
}

/** Life for the home base behind the menus: a few finished buildings, workers at work, and the party strolling about. */
function liven(w: World, party: Party) {
  const G = w.game, at = w.scene.bases?.[0];
  if (!G || !at) return;
  w.teams[0].res = [9e5, 9e5, 9e5];
  const n = w.map.n, mid = { x: n / 2 - at.x, y: n / 2 - at.y }, l = Math.hypot(mid.x, mid.y) || 1;
  /** The free spot nearest a wanted one. */
  const free = (x: number, y: number, a: number, b: number): [number, number] | null => { for (let r = 0; r < 9; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r && w.map.canBuild(Math.round(x) + i - 1, Math.round(y) + j - 1, a + 2, b + 2)) return [Math.round(x) + i, Math.round(y) + j]; return null; };
  for (const [key, d, turn] of [['training', 8, 0.9], ['campfire', 7, -0.5], ['storehouse', 9, -1.3], ['watchtower', 11, 0.1]] as const) {
    const c = Math.cos(turn), s = Math.sin(turn), x = (mid.x * c - mid.y * s) / l, y = (mid.x * s + mid.y * c) / l, [a, b] = G.foot(key), p = free(at.x + x * d, at.y + y * d, a, b);
    if (p) G.addStruct(key, p[0], p[1], 0, true);
  }
  const bushes = [...G.bushes.keys()].sort((p, q) => G.tileD2(p, at.x, at.y) - G.tileD2(q, at.x, at.y));
  party.slots.filter((s) => s.species && s.kind !== 'sub' && s.kind !== 'legend').forEach((s, k) => {
    const a = k * 0.8, x = at.x + (mid.x / l) * 6 + Math.cos(a) * 5, y = at.y + (mid.y / l) * 6 + Math.sin(a) * 5, [i, j] = w.nearestWalkable(Math.floor(x), Math.floor(y)), q = w.addSquad(s.species!, 0, i + 0.5, j + 0.5);
    if (DATA.species[s.species!].class === 'worker') G.smartWork([q], { bush: bushes[k * 2] });
    else w.orderPatrol([q], at.x + (mid.x / l) * 9 + Math.cos(a + 2.4) * 7, at.y + (mid.y / l) * 9 + Math.sin(a + 2.4) * 7);
  });
}

/** Every form the parties can turn into: what a match needs drawn. */
function formsOf(parties: Party[]): string[] {
  const out = new Set<string>();
  for (const p of parties) for (const s of p.slots) {
    if (!s.species) continue;
    const line = s.species === 'eevee' ? ['eevee', ...EEVEELUTIONS] : DATA.species[s.species].line;
    for (const f of line) { out.add(f); const m = MEGA_OF[f]; if (m && s.item === m.item) out.add(m.to); }
    if (s.species === 'castform') for (const f of ['castformSunny', 'castformRainy', 'castformSnowy']) out.add(f);
    if (s.species === 'regigigas') for (const f of ['regirock', 'regice', 'registeel']) out.add(f);
  }
  return [...out];
}

async function main() {
  const host = document.getElementById('game')!;
  const hudRoot = document.getElementById('hud')!;
  setLanguage(initialLanguage());
  applyUiStyle(initialUiStyle()); // before anything is drawn, so the loading box already has the style
  applyLayout(initialLayout());
  const params = new URLSearchParams(location.search);
  const skipMenus = params.has('play'); // ?play: straight into the game (quick checks and tests)
  const playMode = (params.get('mode') ?? 'solo') as Mode; // ?play&mode=sandbox|dev: straight into that mode
  const artParam = params.get('art') as PackId | null; // ?art=<style>: start in that art style

  // the title screen shows while everything loads behind it
  let settings: Settings | null = null;
  let gameCtx: ViewCtx | null = null;
  let setPackHook: (p: PackId) => void = () => {};
  // the menus, Settings and HUD are rebuilt when the language changes; this ends the old ones' listeners
  let uiAc = new AbortController();
  const homeArt = new Map<string, Promise<HTMLCanvasElement | null>>();
  const makeScreens = () => {
    const s = new Screens({
      ctx: () => gameCtx,
      setPack: (p) => setPackHook(p),
      openSettings: () => settings?.open('display'),
      startGame: (m, o) => startGame(m, o),
      nextMap: (size) => nextMap(size),
      thisMap: (o) => mapOf(o),
      // (once drawn it is kept; if the painter is busy with a new match, the home screen does without)
      art: (key, tier, team = 0) => { const id = `${key}${tier}${team}`; let q = homeArt.get(id); if (!q) { q = Promise.race([gameCtx?.buildingArt?.(key, tier, team) ?? Promise.resolve(null), new Promise<null>((r) => setTimeout(() => r(null), 5000))]).catch(() => null); homeArt.set(id, q); void q.then((c) => { if (!c) homeArt.delete(id); }); } return q; },
    });
    document.body.appendChild(s.el);
    return s;
  };
  let screens = makeScreens();
  screens.show('title');
  let startGame = (_m: Mode, _o?: StartOptions) => {};
  // ?home=1..6 (or its name): the home screen's version until the owner picks one
  const wantHome = STYLES.find((s, k) => [s.id, String(k + 1)].includes(params.get('home') ?? ''));
  if (wantHome) setDevChoice('homeStyle', wantHome.id);
  // ---- the next match's random map: made in a worker while the ready screen shows it, and painted ahead
  const made = new Map<string, Promise<MatchDef>>(), upcoming: Partial<Record<MapSize, MatchMap>> = {};
  const mapOf = (o: MatchMap): Promise<MatchDef> => {
    const id = mapId(o);
    let q = made.get(id);
    if (!q) { made.set(id, (q = makeMap(o))); void q.then((d) => paintAhead(d)); for (const k of [...made.keys()]) if (made.size > 3 && k !== id) made.delete(k); }
    return q;
  };
  const nextMap = (size: MapSize) => { const o = (upcoming[size] ??= rollMap(size)); return { o, def: mapOf(o) }; };
  let paintAhead = (_d: MatchDef) => {};
  const newSeed = () => (Math.random() * 0x100000000) >>> 0; // a new seed per match (outside the simulation)
  /** A new random map (always random: owner, 2026-12-24). ?seed= ?kind= ?size= fix it, for checks. */
  const rollMap = (size: MapSize): MatchMap => {
    const seed = Number(params.get('seed') ?? newSeed() % 1e9), kind = params.get('kind') as MapKind | null;
    return { seed, size: (params.get('size') as MapSize | null) ?? size, kind: kind && MAP_KINDS.includes(kind) ? kind : kindOf(seed) };
  };

  const dataProblems = validateData();
  if (dataProblems.length) throw new Error(TEXT.dataError(dataProblems));
  TextureSource.defaultOptions.scaleMode = 'nearest';
  step(TEXT.loadSteps.sprites);
  const bank = new SpriteBank('sprites/');
  await bank.init();
  await bank.need(['bidoof'], (done, total) => step(TEXT.loadSteps.spritesN(done, total)));
  const sprites = bank.loaded;
  step(TEXT.loadSteps.scene);
  // the 64×64 map and the building gallery each keep their own match
  const scenes = new Map<SceneId, { def: SceneDef; match: Match; fog: Fog; center?: { x: number; y: number } }>();
  const newMatch = (def: SceneDef, noFog: boolean, seed = newSeed()) => {
    const match = new Match(def, seed);
    const fog = new Fog(match.world, PLAYER);
    if (noFog) fog.enabled = false;
    return { match, fog };
  };
  /** The living base behind the title and the menus: a new land each time. */
  let homeDef: SceneDef = withRules(await makeMap(rollMap('small')), { parties: [loadParty(), defaultParty()] });
  const sceneState = (name: SceneId) => {
    let st = scenes.get(name);
    if (!st) {
      const def = name === 'duel' ? homeDef : name === 'map' ? buildScene() : name === 'gallery' ? buildGallery() : name === 'lab' ? buildLab() : buildTestMap(Number(name.slice(3)));
      // the gallery, the Lab map and the generated measuring maps have no player units to see with, so fog starts off
      st = { def, ...newMatch(def, name !== 'map' && name !== 'duel') };
      void bank.need([...def.squads.map((q) => q.species)]);
      scenes.set(name, st);
    }
    return st;
  };
  const first = sceneState('duel');
  liven(first.match.world, loadParty());
  let match = first.match;
  let seq = 0;
  /** The computer player, the other browser, and whether the match stands still (a pause, the results). */
  let ai: Ai | null = null, net: NetGame | null = null, frozen = false, over = false, started = false;
  let overlay: HTMLElement | null = null;
  const issue = (c: Cmd) => {
    if (net) { net.issue(c); return; }
    match.schedule({ tick: match.tick, player: ctx.localTeam, seq: seq++, c });
  };
  const ctx: ViewCtx = {
    world: first.match.world, fog: first.fog, sel: new Selection(), localTeam: PLAYER, issue, alpha: 1, sprites, portraits: bank.portraits, needSprites: (k) => { void bank.need(k).catch(() => {}); }, scene: 'duel', packId: 'classic', tier: 1, construction: false, damaged: false, viewInsetBottom: 0, season: 'summer', tiltShift: loadTiltShift(),
    tileSize: CONFIG.tileSize, markers: [], minimap: null, hover: null, showAllBars: false, shiftHeld: false, dmgNumbers: loadDmgNumbers(), mode: 'solo', debug: newDebugView(),
  };
  gameCtx = ctx;
  if (artParam && hasPack(artParam)) ctx.packId = artParam;

  step(TEXT.loadSteps.graphics);
  const app = new Application();
  await app.init({
    resizeTo: host, // the game area (it shrinks when the sandbox panel is docked)
    background: '#10141c',
    antialias: true, // smooth edges for the hand-painted pack; pixel art stays nearest-filtered
    autoStart: false,
    autoDensity: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    preference: 'webgl',
    roundPixels: true,
  });
  app.ticker.stop();
  host.appendChild(app.canvas);

  // The visible screen (owner, 2026-12-08: the iPad was cut off in landscape). Safari's 100vh can be taller than
  // what shows under its bars, and after a turn it reports the new size late: measure the visual viewport, and
  // again once the turn has settled, then resize the canvas and the HUD.
  const fitScreen = () => {
    const vv = window.visualViewport;
    document.documentElement.style.setProperty('--vh', `${Math.round(vv ? vv.height : window.innerHeight)}px`);
    app.resize();
    hudRef?.refresh();
  };
  let hudRef: { refresh(): void } | null = null;
  let fitTimers: number[] = [];
  const fitSoon = () => {
    fitScreen();
    for (const t of fitTimers) clearTimeout(t);
    fitTimers = [150, 400, 800].map((ms) => window.setTimeout(fitScreen, ms));
  };
  window.addEventListener('resize', fitSoon);
  window.addEventListener('orientationchange', fitSoon);
  window.visualViewport?.addEventListener('resize', fitSoon);
  fitScreen();

  const view = new IsoView(app, ctx);
  const loop = new FixedLoop();
  const controls = new Controls(host, ctx, () => view);
  // alerts (owner, 2026-12-23): minimap pings and Space
  ctx.alerts = new Alerts(() => ctx.localTeam);
  controls.alerts = ctx.alerts;

  // art rebuilds run one at a time; clicks during a bake queue one more rebuild
  let running = false, again = false;
  /** Where the camera goes after the next rebuild (a scene switch), so that art loads first. */
  let nextTarget: { x: number; y: number } | undefined;
  const applyArt = async () => {
    hud.refresh();
    if (running) { again = true; return; }
    running = true;
    do {
      again = false;
      try {
        const target = nextTarget;
        nextTarget = undefined;
        await view.rebuild((f, key) => hud.setStatus(TEXT.painting(TEXT.bakeSteps[key] ?? key, Math.round(f * 100))), target);
      } catch (e) {
        hud.setStatus(e instanceof Error ? e.message : String(e));
        running = false;
        return;
      }
    } while (again);
    running = false;
    hud.setStatus(null);
    hud.refresh();
  };
  const switchScene = (name: SceneId) => {
    if (ctx.scene === name) return;
    scenes.get(ctx.scene)!.center = view.getCenter();
    const st = sceneState(name);
    ctx.scene = name;
    match = st.match;
    ctx.world = st.match.world;
    if (st.fog.team !== ctx.localTeam) { const f = new Fog(st.match.world, ctx.localTeam); f.enabled = st.fog.enabled; st.fog = f; }
    ctx.fog = st.fog;
    ctx.sel.clear();
    loop.reset();
    ctx.markers.length = 0;
    const c = st.center ?? st.def.start;
    nextTarget = c;
    void applyArt();
  };
  const settingsActions: SettingsActions = {
    setPack: (p) => { ctx.packId = p; void applyArt(); },
    setDamaged: (d) => { const rebuild = ctx.construction; ctx.construction = false; ctx.damaged = d; if (rebuild && ctx.scene === 'map') void applyArt(); else hud.refresh(); },
    setConstruction: (c) => { ctx.construction = c; ctx.damaged = false; if (ctx.scene === 'map') void applyArt(); else hud.refresh(); },
    setScene: (n) => { if (ctx.mode === 'sandbox' || ctx.mode === 'dev') switchScene(n); },
    setSeason: (s) => { ctx.season = s; hud.refresh(); },
    setTiltShift: (on) => { ctx.tiltShift = on; saveTiltShift(on); hud.refresh(); },
    toggleFog: () => { if (ctx.mode === 'multi') return; ctx.fog.enabled = !ctx.fog.enabled; hud.refresh(); },
    spawn: () => issue({ t: 'spawnMany', count: DATA.stressSpawn.squadsPerPress }),
    benchmark: () => { void benchmark(); },
    quitToTitle: () => {
      leaveMatch();
      ctx.sel.clear();
      controls.setTargeting(null);
      setPanel(false);
      screens.home();
      void freshHome();
    },
    changed: () => hud.refresh(),
    setLanguage: (l) => relanguage(l),
  };
  const makeSettings = () => {
    const s = new Settings(ctx, settingsActions);
    document.body.appendChild(s.el);
    s.displayPage.prepend(layoutRow(uiAc.signal));
    return s;
  };
  const makeHud = (st: Settings) => {
    const h = new Hud(hudRoot, ctx, st, controls, () => view);
    h.buildingPortrait = (b) => view.buildingPortrait(b.id);
    return h;
  };
  settings = makeSettings();
  let hud = makeHud(settings);
  hudRef = { refresh: () => hud.refresh() };

  // ---------- Sandbox panel (Sandbox and Dev Mode) ----------
  /** The tier shown (buildings, unlocks) follows the local side's tier in the match (set in the sandbox). */
  const setTier = (t: number) => { ctx.tier = t; if (ctx.scene === 'map') void applyArt(); else hud.refresh(); };
  // (a match's buildings show their own tier: src/views/dynArt.ts)
  /** Which side the player places and commands (sandbox); the fog follows that side, keeping on/off. */
  const setSide = (team: number) => {
    if (ctx.localTeam === team) return;
    ctx.localTeam = team;
    ctx.sel.clear();
    controls.setTargeting(null);
    const fog = new Fog(match.world, team);
    fog.enabled = ctx.fog.enabled;
    ctx.fog = fog;
    const st = scenes.get(ctx.scene);
    if (st) st.fog = fog;
    hud.refresh();
  };
  // ---------- matches: the computer player, the network, pause and results ----------
  const note = (key: string, arg?: string, x?: number, y?: number) => {
    const name = arg === undefined ? undefined : ['trained', 'heroReady', 'heroFell', 'squadFell', 'evolved', 'megaDone', 'shardDone'].includes(key) ? pokeName(arg) : key === 'researched' ? researchName(arg) : key === 'plateDone' ? TEXT.plates[arg] : arg;
    hud.say(key, name, x, y);
  };
  ctx.onEvent = (e) => {
    if (screens.current !== 'game' || !ctx.world.game) return;
    if (e.t === 'note' && e.team === ctx.localTeam && e.key !== 'squadFell') note(e.key, e.arg, e.x, e.y);
    else if (e.t === 'build' && e.team === ctx.localTeam && (e.what === 'done' || e.what === 'destroyed') && ctx.world.tick > 5) hud.say(e.what === 'done' ? 'buildDone' : 'buildLost', TEXT.buildings[e.kind], e.x + e.w / 2, e.y + e.h / 2);
    const c = view.getCenter();
    soundFor(e, ctx.localTeam, (x, y) => (ctx.fog.visibleAt(x, y) ? Math.max(0, 1 - Math.hypot(x - c.x, y - c.y) / (34 / view.zoom)) : 0));
  };
  for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, wakeAudio, { capture: true });
  document.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest?.('button')) ui.click(); }, { capture: true });
  const closeOverlay = () => { overlay?.remove(); overlay = null; };
  const netBox = el('div', 'box net-box');
  netBox.style.display = 'none';
  document.body.appendChild(netBox);
  const leaveMatch = () => { net?.leave(); net = null; ai = null; frozen = false; over = false; started = false; closeOverlay(); netBox.style.display = 'none'; };
  /** Every frame: what the two browsers have to say to each other, and the end of the match. */
  const watchMatch = () => {
    const G = ctx.world.game;
    if (net) {
      const text = net.desync ? TEXT.g.net.desync : net.closed && !over ? TEXT.g.net.lost : net.peerPaused ? TEXT.g.net.paused : net.waitingMs > 700 ? TEXT.g.net.waiting : '';
      if (netBox.textContent !== text) netBox.textContent = text;
      netBox.style.display = text && screens.current === 'game' ? '' : 'none';
      if (net.desync) (window as unknown as { __desync?: string }).__desync = net.desync;
      // the other side is gone: the match is won
      if (net.closed && !over && G && G.winner < 0) { over = true; window.setTimeout(() => { if (net) results(ctx.localTeam); }, 1200); }
    }
    if (G && G.winner >= 0 && !over && started && ctx.mode !== 'sandbox' && ctx.mode !== 'dev') { over = true; const w = G.winner; window.setTimeout(() => { if (started) results(w); }, 1800); }
  };
  const results = (winner: number) => {
    const G = ctx.world.game;
    if (!G || overlay) return;
    const won = winner === ctx.localTeam;
    (won ? ui.win : ui.lose)();
    ctx.fog.enabled = false;
    if (!net) frozen = true;
    const again = net ? null : () => { const o = lastStart; closeOverlay(); startGame(o.mode, { ...o.opts, map: nextMap(o.opts?.map?.size ?? 'small').o }); };
    overlay = showResults(G, ctx.localTeam, won, ctx.world.tick / 20, again, () => settingsActions.quitToTitle(), () => { closeOverlay(); frozen = false; });
    document.body.appendChild(overlay);
  };
  let lastStart: { mode: Mode; opts?: StartOptions } = { mode: 'solo' };
  const setAi = (on: boolean) => { ai = on ? new Ai(ctx.world, 1 - ctx.localTeam, lastStart.opts?.difficulty ?? 1, (c) => match.schedule({ tick: match.tick, player: 1 - ctx.localTeam, seq: aiSeq++, c })) : null; };
  let aiSeq = 0;
  /** ?auto: the computer plays this side too (checks and demo recordings). */
  let auto: Ai | null = null;
  /** One tick of the match: the computer player's orders, the other browser's, then the simulation. */
  const tickMatch = (): boolean => {
    if (frozen || (!net && settings?.isOpen)) return false;
    if (net) { if (net.closed || !net.ready()) return false; }
    ai?.step();
    auto?.step();
    match.step();
    net?.after();
    ctx.fog.onTick();
    return true;
  };

  /** Multiplayer with this tab in the background: browsers stop its frames, but the other player is still playing, so
   *  the match runs on from the network and a timer. */
  let pumped = 0;
  const pump = () => {
    const now = performance.now();
    if (!document.hidden || !net || !started) { pumped = now; return; }
    let due = Math.min(40, Math.floor((now - pumped) / 50));
    pumped = due >= 40 ? now : pumped + due * 50;
    while (due-- > 0 && tickMatch());
    watchMatch();
  };
  window.setInterval(pump, 100);

  let panel: SandboxPanel | null = null;
  const setPanel = (on: boolean) => {
    const tab = panel?.currentTab;
    panel?.dispose();
    panel = null;
    if (on) {
      panel = new SandboxPanel(ctx, controls, () => view, {
        setSide,
        toggleFog: () => settingsActions.toggleFog(),
        setDmgNumbers: (v) => { ctx.dmgNumbers = v; saveDmgNumbers(v); },
        lab,
        ai: { get on() { return !!ai; }, set: setAi },
        rich: () => { for (const team of [0, 1]) issue({ t: 'sbSetRes', team, res: [5000, 5000, 5000] }); },
        newMap: ctx.mode === 'sandbox' ? (size, kind) => { const seed = newSeed() % 1e9; startGame('sandbox', { ...lastStart.opts, map: { seed, size, kind: kind ?? kindOf(seed) } }); } : undefined,
      }, tab);
      document.body.appendChild(panel.el);
    }
    document.body.classList.toggle('docked', on);
    app.resize();
    hud.refresh();
  };
  // ---------- Movement lab (Dev Mode → LAB; owner 2026-12-13) ----------
  // A scene runs on a fresh match of the Lab map with a fixed seed, its squads placed and its orders given by normal
  // commands, so it plays the same way every time it is started or restarted.
  let labScene_: string | null = null, labStep = false, lab2_ = false;
  const lab: LabControl = {
    get scene() { return labScene_; },
    get lab2() { return lab2_; },
    paused: false,
    speed: 1,
    stepOnce: () => { labStep = true; },
    run: (id: string, lab2 = false) => {
      const sc = labScene(id);
      if (!sc) return;
      labScene_ = id;
      lab2_ = lab2;
      if (ctx.scene !== 'lab') { sceneState('lab').center = sc.cam; switchScene('lab'); }
      const st = scenes.get('lab')!;
      Object.assign(st, newMatch(st.def, true, DATA.sandbox.labSeed));
      if (st.fog.team !== ctx.localTeam) { const f = new Fog(st.match.world, ctx.localTeam); f.enabled = false; st.fog = f; }
      match = st.match;
      ctx.world = match.world;
      ctx.fog = st.fog;
      ctx.sel.clear();
      ctx.markers.length = 0;
      controls.setTargeting(null);
      loop.reset();
      view.clearUnits();
      // the Dev Mode match settings chosen now, the squads, then their HP pools and orders (src/dev/labRun.ts)
      const dev = devChoices().filter((c) => c.sim).map((c) => ({ key: c.sim!.key, value: c.sim!.num ? Number(c.value) : c.value }));
      // (from the LAB2 tab: the LAB2 movement model, whatever LAB's Bodies row says)
      if (lab2) dev.push({ key: 'bodies', value: 'lab2' });
      // (spread out to fit the squad set: the camera follows)
      const cam = startLabScene(match, sc, dev, () => ctx.fog.onTick()).cam;
      view.setZoom(cam.zoom);
      view.setCenter(cam.x, cam.y);
      labBar.refresh();
      panel?.refresh();
    },
  };
  let labBar = new LabBar(lab);
  const labOn = () => ctx.mode === 'dev' && ctx.scene === 'lab' && screens.current === 'game';
  void labStep;

  const benchmark = async () => {
    const r = await runBenchmark(ctx, view, issue, (f) => hud.setStatus(TEXT.benchRunning(Math.round(f * 100))));
    hud.setStatus(null);
    showBenchResults(benchText(r, TEXT.benchLabels));
    (window as unknown as { __bench?: unknown }).__bench = r;
  };
  /** Switch the language: everything with text is rebuilt in place; the match keeps running. */
  const relanguage = (l: Lang) => {
    if (l === language()) return;
    setLanguage(l, true);
    const st = screens.state, open = settings!.isOpen ? settings!.lastOpen : null, clock = hud.clockSeconds;
    uiAc.abort();
    uiAc = new AbortController();
    screens.dispose(); settings!.dispose(); hud.dispose();
    screens = makeScreens();
    settings = makeSettings();
    const guide = hud.guideOn;
    hud = makeHud(settings);
    hud.guideOn = guide;
    hud.clockSeconds = clock;
    screens.restore(st);
    if (open) settings.open(open.tab, open);
    if (panel) setPanel(true);
    hudRef = { refresh: () => hud.refresh() };
    labBar.dispose();
    labBar = new LabBar(lab);
    hud.refresh();
    };

  step(TEXT.loadSteps.painting);
  // the camera is placed first, so the chunks it shows are ready when the art appears
  view.setZoom(CONFIG.camera.startZoom);
  view.setCenter(first.def.start.x, first.def.start.y);
  await view.activate((f, key) => step(TEXT.painting(TEXT.bakeSteps[key] ?? key, Math.round(f * 100))));
  hud.refresh();
  win.__gameReady = true;
  setPackHook = (p) => { ctx.packId = p; void applyArt(); };
  /** The base the camera circles behind the menus. */
  let home = first.def.start;
  ctx.fog.enabled = false;
  let last = performance.now();
  /** Every match starts fresh: a new map (trees grown back), a new seed, both parties; its sprites load first. */
  startGame = (mode: Mode, opts?: StartOptions) => { void beginMatch(mode, opts).catch((e) => { console.error(e); screens.loading(null); hud.setStatus(e instanceof Error ? e.message : String(e)); }); };
  let starting = false;
  paintAhead = (d) => { if (!skipMenus) void view.prebake(d).catch(() => {}); };
  /** Back at the menus after a match: a new living base, made while the old field still shows. */
  const freshHome = async () => {
    const def = withRules(await makeMap(rollMap('small')), { parties: [loadParty(), defaultParty()] });
    if (starting || screens.current === 'game') return;
    homeDef = def;
    scenes.delete('duel');
    ctx.scene = 'duel';
    const st = sceneState('duel');
    liven(st.match.world, loadParty());
    match = st.match; ctx.world = st.match.world; ctx.fog = st.fog; ctx.fog.enabled = false; ctx.localTeam = PLAYER;
    home = st.def.start;
    loop.reset();
    await view.newMatch(undefined, home);
  };
  const beginMatch = async (mode: Mode, opts?: StartOptions) => {
    if (starting) return;
    starting = true;
    try {
      leaveMatch();
      lastStart = { mode, opts };
      const n = opts?.net, parties = n ? n.parties : [loadParty(), defaultParty()];
      ctx.mode = mode;
      const size = opts?.map?.size ?? 'small', map = opts?.map ?? nextMap(size).o;
      const about = { map, parties, team: n ? n.team : PLAYER, foe: mode === 'solo' ? `${TEXT.lobby.computer} · ${TEXT.lobby.difficulties[opts?.difficulty ?? 1]}` : TEXT.g.lobby.opponent };
      screens.loading(about);
      screens.show('game');
      const land = await mapOf(map);
      made.delete(mapId(map)); // (a map is played once; the next match gets a new one)
      for (const k of ['small', 'large'] as const) if (upcoming[k] && mapId(upcoming[k]!) === mapId(map)) delete upcoming[k];
      screens.loading({ ...about, def: land });
      await bank.need(formsOf(parties), (d, t) => screens.progress(TEXT.loadSteps.spritesN(d, t), 0.3 * (d / Math.max(1, t))));
      const team = n ? n.team : PLAYER;
      if (ctx.scene !== 'duel') { ctx.scene = 'duel'; }
      const def = withRules(land, { parties });
      const m = new Match(def, n ? n.seed : newSeed());
      const fog = new Fog(m.world, team);
      scenes.set('duel', { def, match: m, fog });
      match = m;
      ctx.world = m.world; ctx.fog = fog; ctx.localTeam = team; ctx.tier = 1;
      ctx.sel.clear();
      for (const g of ctx.sel.groups) g.length = 0;
      ctx.markers.length = 0;
      controls.setTargeting(null);
      seq = 0; aiSeq = 0;
      loop.reset();
      // the HUD names the party of this match
      hud.dispose(); hud = makeHud(settings!); hudRef = { refresh: () => hud.refresh() };
      setPanel(mode === 'sandbox' || mode === 'dev');
      const at = def.bases![team];
      view.setZoom(CONFIG.camera.startZoom);
      view.setCenter(at.x + 0.5, at.y + 1.5);
      await view.newMatch((f, key) => screens.progress(TEXT.painting(TEXT.bakeSteps[key] ?? key, Math.round(f * 100)), 0.3 + 0.7 * f), { x: at.x + 0.5, y: at.y + 1.5 });
      screens.loading(null);
      if (n) { net = n.net; net.begin(m); net.onChange = () => {}; net.onTurn = pump; }
      else if (mode === 'solo') setAi(true);
      auto = params.has('auto') && (!n || params.has('peer')) ? new Ai(m.world, team, Number(params.get('auto') || 1), issue) : null;
      hud.guideOn = mode === 'solo' && (opts?.difficulty ?? 1) < 2 && !params.has('noguide');
      hud.resetClock();
      hud.refresh();
      started = true;
      // the first thing to do is train workers: their buttons are there at once
      const cc = m.world.game!.structs.find((b) => b.team === team && b.kind === 'command');
      if (cc && mode !== 'dev') ctx.sel.selectBuilding(cc);
      last = performance.now();
    } finally { starting = false; }
  };
  screens.setReady();
  if (skipMenus) startGame(playMode, { difficulty: Number(params.get('ai') ?? 1) });

  let drift = 0, slow = 0;
  /** ?speed=4: a faster match, for checks. */
  const speedUp = Number(params.get('speed') ?? 1);
  loop.maxSteps = Math.max(5, Math.ceil(speedUp * 3));
  const frame = (now: number) => {
    // __timeScale: slow motion for automated checks that film short effects (scripts/checks/vfx.mjs)
    const dt = Math.min(0.25, (now - last) / 1000) * ((window as unknown as { __timeScale?: number }).__timeScale ?? 1);
    last = now;
    const inGame = screens.current === 'game';
    // behind the title and menus the home base goes on living
    if (inGame) {
      // the movement lab: pause, one tick at a time, and slow motion (the view stays live)
      const inLab = labOn();
      watchMatch();
      if (inLab && labStep) { match.step(); ctx.fog.onTick(); loop.reset(); }
      labStep = false;
      loop.frame(inLab ? (lab.paused ? 0 : dt * lab.speed) : ctx.scene === 'duel' && !started ? 0 : dt * speedUp, inLab ? () => { match.step(); ctx.fog.onTick(); return true; } : tickMatch);
      ctx.alpha = loop.alpha;
      ctx.sel.prune(ctx.world);
    } else if (!starting && !screens.covered && ctx.world.scene === homeDef) { loop.frame(dt, () => { match.step(); return true; }); ctx.alpha = loop.alpha; } else ctx.alpha = 1;
    for (const m of ctx.markers) m.age += dt;
    while (ctx.markers.length && ctx.markers[0].age > 0.6) ctx.markers.shift();
    controls.enabled = inGame;
    if (inGame) controls.update(dt);
    else {
      // behind the title and menus the camera drifts slowly around the base
      drift += dt * CONFIG.camera.titleDrift;
      // (toward the middle of the land, so its dark edge stays out of the picture; beside the menu column)
      const mid = ctx.world.map.n / 2, W = innerWidth;
      view.setZoom(Math.max(1, Math.min(2, W / 900)));
      view.setCenter(home.x + (mid - home.x) * 0.3 + Math.cos(drift) * 3, home.y + (mid - home.y) * 0.3 + Math.sin(drift) * 2);
    }
    // the shown tier follows the local side's tier in the match; the panel shows the match's numbers
    const tier = ctx.world.teams[ctx.localTeam]?.tier ?? 1;
    if (tier !== ctx.tier) setTier(tier);
    slow += dt;
    if (slow > 0.25) { slow = 0; panel?.refresh(); }
    labBar.setVisible(labOn());
    if (!screens.covered) { view.render(dt); app.renderer.render(app.stage); }
    hud.update(dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  // for automated checks and debugging from the browser console
  (window as unknown as Record<string, unknown>)['pokemon-factions'] = { get world() { return ctx.world; }, get match() { return match; }, get fog() { return ctx.fog; }, ctx, view, switchScene, lab, setDevChoice, get ai() { return ai; }, get net() { return net; }, get hud() { return hud; }, controls, issue, setAi, bank };
}

main().catch((e) => {
  const msg = `${e instanceof Error ? `${e.message}\n${(e.stack ?? '').split('\n').slice(0, 6).join('\n')}` : e}`;
  if (win.__showLoadError) win.__showLoadError(msg);
  else {
    const l = document.getElementById('loading');
    if (l) l.textContent = msg;
  }
  console.error(e);
});
