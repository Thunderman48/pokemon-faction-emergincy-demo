// Deterministic lockstep (Roadmap D2; Bettner and Terrano, "1500 Archers"): both browsers run the same simulation and
// only send commands. Time is cut into turns of TURN ticks; every turn each side sends one packet with its commands for a
// turn a little ahead, and a turn only runs once the other side's packet for it is here. The delay follows the measured
// round trip. Every few seconds both compare a hash of the match, so a difference is found at once (desync report).
import { cleanParty } from '../data/parties';
import type { Cmd, Command } from '../sim/commands';
import type { Party } from '../sim/game';
import { MAP_KINDS } from '../data/mapGen';
import type { MatchMap } from '../sim/mapGen';
import { dumpWorld, quickHash } from '../sim/hash';
import type { Match } from '../sim/match';
import type { Link } from './link';

/** Ticks in a turn (0.1 s), the least and most turns a command waits, and ticks between two hash checks. */
/** A side that hasn't been heard from for this long (pings come every second) has left. */
const GONE_MS = 30000;
const TURN = 2, MIN_DELAY = 2, MAX_DELAY = 8, CHECK = 100;
/** Both sides must run the same rules: raised when the simulation or its numbers change. */
export const PROTOCOL = 3;

type Msg =
  | { k: 'lobby'; v: number; party: Party; ready: boolean; map?: MatchMap | null; reset?: boolean }
  | { k: 'start'; v: number; seed: number; parties: Party[]; map: MatchMap }
  | { k: 't'; n: number; c: Cmd[] }
  | { k: 'h'; t: number; h: string }
  | { k: 'ping'; at: number } | { k: 'pong'; at: number }
  | { k: 'pause'; on: boolean } | { k: 'bye' };

export interface NetStart { map: MatchMap; seed: number; parties: Party[]; team: number; net: NetGame }

/** The other side may only send what a player can order: no sandbox tools. */
const fair = (c: Cmd) => !!c && typeof c === 'object' && typeof c.t === 'string' && !c.t.startsWith('sb') && c.t !== 'spawnMany' && (!('squads' in c) || (Array.isArray(c.squads) && c.squads.every(Number.isInteger)))
  && (['x', 'y'] as const).every((k) => !(k in c) || Number.isFinite((c as unknown as Record<string, unknown>)[k]));

/** The room, once both are in it: each sees the other's party and the host's map; both press READY, a short countdown,
 *  and the match starts on both sides with the host's seed. */
export class NetLobby {
  them: Party | null = null;
  ready = false;
  theyReady = false;
  map: MatchMap | null = null;
  /** Seconds left before the start (null: not counting). */
  left: number | null = null;
  onChange: () => void = () => {};
  onStart: (n: NetStart) => void = () => {};
  /** 'version': different games; 'left': the friend went away. */
  onFail: (why: 'version' | 'left') => void = () => {};
  private timer: ReturnType<typeof setInterval> | undefined;
  private over = false;

  constructor(private link: Link, readonly host: boolean, private party: Party, private count = 3) {
    link.onMessage = (m) => this.get(m as Msg);
    link.onClose = () => this.fail('left');
    this.tell();
  }
  setParty(p: Party) { this.party = p; this.tell(); }
  setMap(m: MatchMap) { if (!this.host) return; this.map = m; this.ready = this.theyReady = false; this.tell(true); this.check(); }
  setReady(on: boolean) { this.ready = on; this.tell(); this.check(); }
  leave() { this.stop(); this.over = true; this.link.close(); }

  private tell(reset = false) { this.link.send({ k: 'lobby', v: PROTOCOL, party: this.party, ready: this.ready, ...(this.host ? { map: this.map } : {}), ...(reset ? { reset } : {}) } satisfies Msg); }
  private stop() { clearInterval(this.timer); this.timer = undefined; this.left = null; }
  private fail(why: 'version' | 'left') { if (this.over) return; this.over = true; this.stop(); this.onFail(why); }
  private get(m: Msg) {
    if (this.over || !m || typeof m !== 'object') return;
    if ('v' in m && m.v !== PROTOCOL) { this.tell(); this.fail('version'); return; }
    if (m.k === 'lobby') {
      const first = !this.them;
      this.them = cleanParty(m.party); this.theyReady = !!m.ready;
      if (!this.host && m.map) this.map = cleanMap(m.map);
      if (!this.host && m.reset) this.ready = false;
      if (first) this.tell(); // (whoever was here first is told about too)
      this.check();
    } else if (m.k === 'start' && !this.host) this.go(m.seed, m.parties.map(cleanParty), cleanMap(m.map));
  }
  private check() {
    const both = this.ready && this.theyReady && !!this.map;
    if (!both) this.stop();
    else if (!this.timer) {
      if (!this.count) { this.zero(); return; }
      this.left = this.count;
      this.timer = setInterval(() => { this.left = Math.max(0, this.left! - 1); if (this.left === 0) this.zero(); this.onChange(); }, 1000);
    }
    this.onChange();
  }
  private zero() {
    clearInterval(this.timer);
    if (!this.host || this.over) return;
    const seed = crypto.getRandomValues(new Uint32Array(1))[0], parties = [this.party, this.them!].map(cleanParty);
    this.link.send({ k: 'start', v: PROTOCOL, seed, parties, map: this.map! } satisfies Msg);
    this.go(seed, parties, this.map!);
  }
  private go(seed: number, parties: Party[], map: MatchMap) {
    this.stop(); this.over = true;
    this.onStart({ seed, parties, map, team: this.host ? 0 : 1, net: new NetGame(this.link, this.host ? 0 : 1) });
  }
}
const cleanMap = (m: MatchMap): MatchMap => ({ kind: MAP_KINDS.includes(m?.kind) ? m.kind : 'river', size: m?.size === 'large' ? 'large' : 'small', seed: Number.isFinite(m?.seed) ? Math.floor(m.seed) : 1 });

export class NetGame {
  private match: Match | null = null;
  private inbox = new Map<number, Cmd[]>();
  private out: Cmd[] = [];
  private nextSend = 0;
  private seq = [0, 0];
  private hashes = new Map<number, string>();
  private theirs = new Map<number, string>();
  private waited = 0;
  rtt = 0;
  delay = 3;
  /** Milliseconds this side has been waiting for the other's packet. */
  get waitingMs() { return this.waited ? performance.now() - this.waited : 0; }
  paused = false;
  peerPaused = false;
  closed = false;
  desync: string | null = null;
  onChange: () => void = () => {};
  /** Called when the other side's turn arrives (a hidden tab keeps the match going from here: its frames stop). */
  onTurn: () => void = () => {};
  private timer: ReturnType<typeof setInterval> | undefined;
  private heard = performance.now();

  constructor(private link: Link, readonly team: number) {
    link.onMessage = (m) => this.get(m as Msg);
    link.onClose = () => { this.closed = true; clearInterval(this.timer); this.onChange(); };
    let beat = performance.now();
    this.timer = setInterval(() => {
      const now = performance.now();
      // (this side itself stood still, busy painting the map or asleep: that says nothing about the other)
      if (now - beat > 5000) this.heard = now;
      beat = now;
      if (now - this.heard > GONE_MS) { link.close(); this.closed = true; clearInterval(this.timer); this.onChange(); return; }
      link.send({ k: 'ping', at: now } satisfies Msg);
    }, 1000);
  }

  begin(match: Match) {
    this.match = match;
    // nobody can have ordered anything for the first turns
    for (let n = 0; n < this.delay; n++) this.send(n, []);
    this.nextSend = this.delay;
  }

  private send(n: number, c: Cmd[]) {
    // (the same rule on both ends, or the two games would part)
    const ok = c.filter(fair).slice(0, 200);
    this.link.send({ k: 't', n, c: ok } satisfies Msg);
    this.put(this.team, n, ok);
  }
  private put(player: number, n: number, list: Cmd[]) { for (const c of list) this.match!.schedule({ tick: n * TURN, player, seq: this.seq[player]++, c } satisfies Command); }

  /** The local player's order: it leaves with the next turn. */
  issue(c: Cmd) { this.out.push(c); }

  /** May the match run its next tick? Sends what is due first. */
  ready(): boolean {
    const m = this.match;
    if (!m || this.paused || this.peerPaused || this.desync) return false;
    const n = Math.floor(m.tick / TURN);
    if (m.tick % TURN !== 0) return true;
    while (this.nextSend <= n + this.delay) { this.send(this.nextSend++, this.out); this.out = []; }
    const got = this.inbox.get(n);
    if (!got) { if (!this.waited) this.waited = performance.now(); return false; }
    this.waited = 0;
    this.inbox.delete(n);
    this.put(1 - this.team, n, got);
    return true;
  }

  /** After each tick: the regular check that both sides still agree. */
  after() {
    const m = this.match!;
    if (m.tick % CHECK !== 0) return;
    const h = quickHash(m.world);
    this.hashes.set(m.tick, h);
    if (this.hashes.size > 20) this.hashes.delete(this.hashes.keys().next().value!);
    this.link.send({ k: 'h', t: m.tick, h } satisfies Msg);
    this.compare(m.tick);
  }
  private compare(t: number) {
    const a = this.hashes.get(t), b = this.theirs.get(t);
    if (a === undefined || b === undefined) return;
    this.theirs.delete(t);
    if (a === b || this.desync) return;
    const w = this.match!.world;
    this.desync = JSON.stringify({ protocol: PROTOCOL, agent: navigator.userAgent, team: this.team, seed: this.match!.seed, at: t, mine: a, theirs: b, log: this.match!.log.slice(-400), dump: dumpWorld(w) });
    this.onChange();
  }

  private get(m: Msg) {
    if (!m || typeof m !== 'object') return;
    this.heard = performance.now();
    switch (m.k) {
      case 't': if (Number.isInteger(m.n) && Array.isArray(m.c)) this.inbox.set(m.n, m.c.filter(fair).slice(0, 200)); this.onTurn(); break;
      case 'h': this.theirs.set(m.t, m.h); this.compare(m.t); break;
      case 'ping': this.link.send({ k: 'pong', at: m.at } satisfies Msg); break;
      case 'pong': {
        this.rtt = this.rtt ? this.rtt * 0.7 + (performance.now() - m.at) * 0.3 : performance.now() - m.at;
        // one way, plus room for a late packet and a slow frame, in turns
        const want = Math.max(MIN_DELAY, Math.min(MAX_DELAY, Math.ceil((this.rtt * 0.5 + 110) / (TURN * 50))));
        if (want > this.delay) this.delay = want; else if (want < this.delay && Math.random() < 0.1) this.delay--;
        break;
      }
      case 'pause': this.peerPaused = m.on; this.onChange(); break;
      case 'bye': this.closed = true; this.onChange(); break;
      default: break;
    }
  }

  setPause(on: boolean) { this.paused = on; this.link.send({ k: 'pause', on } satisfies Msg); this.onChange(); }
  leave() { clearInterval(this.timer); if (!this.closed) { this.link.send({ k: 'bye' } satisfies Msg); setTimeout(() => this.link.close(), 200); } this.closed = true; }
}
