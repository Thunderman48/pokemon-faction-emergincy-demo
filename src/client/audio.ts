// Sound effects made in code (WebAudio): short chip-like tones and noise bursts, no recorded or copied sounds (the wiki
// has no audio design yet; Pokémon cries and music are copyrighted). Off / Low / On in Settings, remembered.
import { SKILLS } from '../data/skills';
import type { SimEvent } from '../sim/world';

const KEY = 'pokemon-factions.sound';
export type SoundLevel = 'off' | 'low' | 'on';
let level: SoundLevel = 'low';
try { const v = localStorage.getItem(KEY); if (v === 'off' || v === 'low' || v === 'on') level = v; } catch { /* storage blocked */ }
export const soundLevel = () => level;
export function setSoundLevel(v: SoundLevel) { level = v; if (master) master.gain.value = GAIN[v]; try { localStorage.setItem(KEY, v); } catch { /* storage blocked */ } }
const GAIN: Record<SoundLevel, number> = { off: 0, low: 0.1, on: 0.24 };

let ac: AudioContext | null = null, master: GainNode | null = null, noise: AudioBuffer | null = null;
/** Browsers only allow sound after a click or key. */
export function wakeAudio() {
  if (ac) { if (ac.state === 'suspended') void ac.resume(); return; }
  try {
    ac = new AudioContext();
    master = ac.createGain(); master.gain.value = GAIN[level]; master.connect(ac.destination);
    noise = ac.createBuffer(1, ac.sampleRate * 0.5, ac.sampleRate);
    const d = noise.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
  } catch { ac = null; }
}

function tone(f0: number, f1: number, sec: number, vol = 0.5, type: OscillatorType = 'square', delay = 0) {
  if (!ac || !master || level === 'off') return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + sec);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + sec);
  o.connect(g).connect(master); o.start(t); o.stop(t + sec + 0.02);
}
function burst(freq: number, sec: number, vol = 0.5, q = 1, delay = 0, type: BiquadFilterType = 'bandpass') {
  if (!ac || !master || !noise || level === 'off') return;
  const t = ac.currentTime + delay, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + sec);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random() * 0.3, sec + 0.02);
}
const jingle = (notes: [number, number][], vol = 0.35) => notes.forEach(([f, at]) => tone(f, f, 0.16, vol, 'square', at));

/** Not the same sound again within a moment (a big fight is hundreds of hits). */
const last = new Map<string, number>();
const free = (k: string, gap: number) => { const n = performance.now(); if (n - (last.get(k) ?? -1e9) < gap) return false; last.set(k, n); return true; };

export const ui = {
  click: () => { if (free('click', 40)) tone(880, 660, 0.05, 0.25); },
  order: () => { if (free('order', 60)) tone(520, 780, 0.07, 0.2, 'triangle'); },
  error: () => { if (free('error', 200)) { tone(200, 150, 0.12, 0.35); tone(160, 120, 0.14, 0.3, 'square', 0.08); } },
  win: () => jingle([[523, 0], [659, 0.14], [784, 0.28], [1047, 0.42], [784, 0.6], [1047, 0.74]]),
  lose: () => jingle([[440, 0], [392, 0.2], [349, 0.4], [262, 0.65]]),
};

/** A match event the player can see or that is theirs. `near`: 0 far off screen … 1 at the camera. */
export function soundFor(e: SimEvent, team: number, near: (x: number, y: number) => number) {
  if (!ac || level === 'off') return;
  switch (e.t) {
    case 'hit': { const v = near(e.x, e.y); if (v > 0.05 && free('hit', 55)) { burst(e.crit ? 1500 : 700 + Math.random() * 400, 0.07, 0.35 * v, 0.8); tone(e.crit ? 420 : 240, 90, 0.06, 0.2 * v, 'triangle'); } break; }
    case 'hitB': { const v = near(e.x, e.y); if (v > 0.05 && free('hitB', 90)) burst(320, 0.12, 0.4 * v, 0.7); break; }
    case 'skill': {
      const v = near(e.x, e.y); if (v <= 0.05 || !free(`s${e.ph}`, 70)) break;
      const fx = SKILLS[e.id]?.fx;
      if (e.ph === 'cast') { if (fx === 'dash') tone(300, 1100, 0.12, 0.2 * v, 'sawtooth'); else if (fx === 'sound') { tone(180, 420, 0.3, 0.3 * v, 'sawtooth'); } else if (fx === 'beam') tone(1400, 300, 0.35, 0.25 * v, 'sawtooth'); else if (fx === 'fire') burst(500, 0.4, 0.35 * v, 0.5); else tone(600, 900, 0.1, 0.18 * v, 'triangle'); }
      else if (fx === 'heal' || fx === 'buff' || fx === 'shield' || fx === 'charm') { tone(700, 1050, 0.12, 0.18 * v, 'triangle'); tone(1050, 1400, 0.14, 0.15 * v, 'triangle', 0.08); }
      else if (fx === 'ice') { tone(1800, 2400, 0.12, 0.16 * v, 'triangle'); burst(4000, 0.1, 0.15 * v); } else if (fx === 'spark') burst(3000, 0.16, 0.3 * v, 2); else burst(260, 0.22, 0.45 * v, 0.6);
      break;
    }
    case 'faint': { const v = near(e.x, e.y); if (v > 0.05 && free('faint', 120)) tone(500, 110, 0.3, 0.22 * v, 'square'); break; }
    case 'sendOut': if (free('send', 150)) tone(400, 1200, 0.16, 0.12, 'triangle'); break;
    case 'tree': { const v = near(e.x, e.y); if (v > 0.1) burst(420, 0.25, 0.3 * v, 0.6); break; }
    case 'build': { const v = Math.max(e.team === team ? 0.35 : 0, near(e.x, e.y)); if (e.what === 'destroyed') { burst(140, 0.7, 0.8 * v, 0.5, 0, 'lowpass'); tone(120, 40, 0.6, 0.4 * v, 'triangle'); } else if (e.what === 'done' && e.team === team) jingle([[523, 0], [784, 0.1]], 0.22); else if (e.what === 'placed' && e.team === team) burst(500, 0.12, 0.3 * v); break; }
    case 'evolve': { const v = near(e.x, e.y); if (v > 0.05 && e.z) jingle(e.mega ? [[523, 0], [784, 0.08], [1047, 0.16], [1568, 0.26]] : [[659, 0], [880, 0.09], [1175, 0.18]], 0.25 * v); break; }
    case 'note': if (e.team !== team) break; if (e.key.startsWith('need') || e.key === 'blocked' || e.key === 'queueFull' || e.key === 'cantReach') ui.error(); else if (e.key === 'trained') tone(660, 880, 0.1, 0.2, 'triangle'); else if (['tierDone', 'heroReady', 'megaDone', 'pointTaken'].includes(e.key)) jingle([[659, 0], [784, 0.1], [988, 0.2]], 0.28); else if (e.key === 'researched') jingle([[784, 0], [988, 0.1]], 0.22); break;
    default: break;
  }
}
