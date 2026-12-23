// The connection between the two players: WebRTC data channels, browser to browser (wiki/UI-and-Art.md, Roadmap D5).
// Main way: a short room code through PeerJS's free public signaling service (it only introduces the two browsers).
// Backup: copy-and-paste codes, with no server at all. Public STUN servers tell each browser its own address; no relay
// (TURN) server is used: that is still the owner's decision, so some strict networks can't connect.
import type { DataConnection, Peer } from 'peerjs';

export interface Link {
  send(m: unknown): void;
  onMessage: (m: unknown) => void;
  onClose: () => void;
  close(): void;
}
const ICE: RTCIceServer[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }];
const PREFIX = 'pokemon-factions-demo-';
/** Letters and digits that can't be mistaken for each other. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (v) => ALPHABET[v % ALPHABET.length]).join('');

/** A test server instead of the public one: ?peer=host:port (automatic checks). */
function peerOptions() {
  const at = new URLSearchParams(location.search).get('peer');
  const base = { config: { iceServers: ICE }, debug: 0 };
  if (!at) return base;
  const [host, port] = at.split(':');
  return { ...base, host, port: Number(port), path: '/', secure: false, config: { iceServers: [] } };
}

function wrap(c: DataConnection, peer: Peer): Link {
  const l: Link = { send: (m) => { if (c.open) void c.send(m); }, onMessage: () => {}, onClose: () => {}, close: () => { c.close(); peer.destroy(); } };
  let closed = false;
  const bye = () => { if (!closed) { closed = true; l.onClose(); } };
  c.on('data', (d) => l.onMessage(d));
  c.on('close', bye);
  c.on('error', bye);
  // (a browser that vanished never says goodbye: watch the connection itself too)
  c.peerConnection?.addEventListener('connectionstatechange', () => { if (['failed', 'closed'].includes(c.peerConnection.connectionState)) bye(); });
  return l;
}

export interface Pending { promise: Promise<Link>; cancel(): void }

/** Opens a room; resolves when the friend joins. Rejects with 'noServer' when the service can't be reached. */
export function hostRoom(code: string, onOpen: () => void): Pending {
  let peer: Peer | null = null, dead = false;
  const promise = (async () => {
    const { Peer } = await import('peerjs');
    return new Promise<Link>((res, rej) => {
      if (dead) return;
      peer = new Peer(PREFIX + code, peerOptions());
      const t = setTimeout(() => rej(new Error('noServer')), 15000);
      peer.on('open', () => { clearTimeout(t); onOpen(); });
      peer.on('error', () => { clearTimeout(t); rej(new Error('noServer')); });
      let taken = false;
      peer.on('connection', (c) => { if (taken) { c.close(); return; } taken = true; c.on('open', () => res(wrap(c, peer!))); });
    });
  })();
  return { promise, cancel: () => { dead = true; peer?.destroy(); } };
}

export function joinRoom(code: string): Pending {
  let peer: Peer | null = null, dead = false;
  const promise = (async () => {
    const { Peer } = await import('peerjs');
    return new Promise<Link>((res, rej) => {
      if (dead) return;
      peer = new Peer(peerOptions());
      let open = false;
      const t = setTimeout(() => rej(new Error(open ? 'failed' : 'noServer')), 20000);
      peer.on('error', (e) => { clearTimeout(t); rej(new Error((e as { type?: string }).type === 'peer-unavailable' ? 'failed' : 'noServer')); });
      peer.on('open', () => {
        open = true;
        const c = peer!.connect(PREFIX + code.toUpperCase().trim(), { reliable: true, serialization: 'json' });
        c.on('open', () => { clearTimeout(t); res(wrap(c, peer!)); });
        c.on('error', () => { clearTimeout(t); rej(new Error('failed')); });
      });
    });
  })();
  return { promise, cancel: () => { dead = true; peer?.destroy(); } };
}

// ---------------------------------------------------------------- copy-and-paste codes

const pack = (d: RTCSessionDescriptionInit) => btoa(unescape(encodeURIComponent(JSON.stringify([d.type === 'offer' ? 0 : 1, d.sdp]))));
const unpack = (s: string): RTCSessionDescriptionInit => { const [t, sdp] = JSON.parse(decodeURIComponent(escape(atob(s.replace(/\s+/g, ''))))) as [number, string]; if (typeof sdp !== 'string') throw new Error('bad'); return { type: t ? 'answer' : 'offer', sdp }; };

/** Every address is gathered first, so one code is enough (nothing trickles in later). */
function gathered(pc: RTCPeerConnection): Promise<void> {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((r) => { const t = setTimeout(r, 4000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); r(); } }); });
}
function chanLink(pc: RTCPeerConnection, ch: RTCDataChannel): Link {
  const l: Link = { send: (m) => { if (ch.readyState === 'open') ch.send(JSON.stringify(m)); }, onMessage: () => {}, onClose: () => {}, close: () => { ch.close(); pc.close(); } };
  let closed = false;
  const bye = () => { if (!closed) { closed = true; l.onClose(); } };
  ch.onmessage = (e) => l.onMessage(JSON.parse(e.data as string));
  ch.onclose = bye;
  pc.addEventListener('connectionstatechange', () => { if (['failed', 'closed'].includes(pc.connectionState)) bye(); });
  return l;
}
const iceServers = () => (new URLSearchParams(location.search).has('peer') ? [] : ICE);

export class ManualHost {
  private pc = new RTCPeerConnection({ iceServers: iceServers() });
  private ch = this.pc.createDataChannel('game', { ordered: true });
  async offer(): Promise<string> { await this.pc.setLocalDescription(await this.pc.createOffer()); await gathered(this.pc); return pack(this.pc.localDescription!); }
  async accept(answer: string): Promise<Link> {
    await this.pc.setRemoteDescription(unpack(answer));
    return new Promise((res, rej) => { const t = setTimeout(() => rej(new Error('failed')), 20000); const ok = () => { clearTimeout(t); res(chanLink(this.pc, this.ch)); }; if (this.ch.readyState === 'open') ok(); else this.ch.onopen = ok; });
  }
  cancel() { this.pc.close(); }
}
export class ManualJoin {
  private pc = new RTCPeerConnection({ iceServers: iceServers() });
  private link: Promise<Link>;
  constructor() { this.link = new Promise((res) => { this.pc.ondatachannel = (e) => { const ch = e.channel, ok = () => res(chanLink(this.pc, ch)); if (ch.readyState === 'open') ok(); else ch.onopen = ok; }; }); }
  async answer(offer: string): Promise<string> { await this.pc.setRemoteDescription(unpack(offer)); await this.pc.setLocalDescription(await this.pc.createAnswer()); await gathered(this.pc); return pack(this.pc.localDescription!); }
  opened(): Promise<Link> { return this.link; }
  cancel() { this.pc.close(); }
}
