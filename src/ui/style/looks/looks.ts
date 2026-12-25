// Six interface styles without the pixel rule (owner, 2026-12-25: "it doesn't have to be pixel… I want the best UI style
// possible"). Each is built on ONE signature shape used everywhere, a tiny palette, large plain type, and the Pokémon's own
// portraits as the most important pictures. Flat: no gradients, glows or soft shadows. research/RTS-Polish.md has the sources.
import { pokeName, TEXT } from '../../strings';
import { GLYPH } from './glyphs';
import './looks.css';

export interface Look { id: string; match(): string; menu(): string }
const g = (n: string, c = '') => `<svg class="g ${c}" viewBox="0 0 512 512" aria-hidden="true">${GLYPH[n]}</svg>`;
/** A PMD portrait at a whole-number size, so its pixels stay even. */
const face = (s: string, z: number, c = '') => `<img class="face ${c}" src="sprites/${s}/portrait.png" width="${40 * z}" height="${40 * z}" alt="">`;
const map = (c = '') => `<div class="map ${c}"></div>`;
const facts = () => { const S = TEXT.g.styles, H = TEXT.g.home; return {
  res: [['berry', 245, 120], ['stone', 180, 90], ['mega', 12, 4]] as [string, number, number][], time: '03:17', tier: TEXT.tierBadge(2), name: pokeName('kangaskhan'), kind: S.kind, hp: 620, max: 860, text: S.text,
  stats: [[S.atk, 36], [S.def, 44], [S.spd, 31]] as [string, number][], cmds: (['attack', 'move', 'stop', 'hold', 'build', 'skill'] as const).map((ic, k) => ({ ic, name: S.cmds[k], key: 'QWEASD'[k] })),
  squads: [['kangaskhan', 0.72, 4], ['eevee', 1, 5], ['munchlax', 0.36, 4], ['porygon', 0.9, 4], ['happiny', 1, 3]].map(([s, hp, n]) => ({ s: String(s), hp: +hp, n: +n, name: pokeName(String(s)) })),
  modes: (['solo', 'multi', 'party', 'sandbox'] as const).map((id, k) => ({ id, name: H.nav[id], help: H.help[id], s: ['kangaskhan', 'eevee', 'munchlax', 'bidoof'][k] })), build: TEXT.g.build.button, title: TEXT.gameName, set: H.settings, cred: H.credits, objective: S.objective, idle: 2 }; };
const pc = (v: number) => `${Math.round(v * 100)}%`;
const low = (v: number) => (v < 0.4 ? ' low' : '');
const pips = (n: number, v: number) => `<span class="pips">${Array.from({ length: n }, (_, k) => `<i style="--v:${pc(Math.max(0, Math.min(1, v * n - k)))}"></i>`).join('')}</span>`;

export const LOOKS: Look[] = [
  { // the swallow-tailed flag: every squad carries one, the chosen one's runs out along the screen
    id: 'banner',
    match() { const f = facts(); return `
      <header class="tab">${f.res.map(([i, n, d]) => `<span>${g(i)}<b>${n}</b><small>+${d}</small></span>`).join('')}</header><div class="clock">${f.time}</div>
      <div class="flags">${f.squads.map((q, k) => `<div class="flag${k ? '' : ' on'}${low(q.hp)}">${face(q.s, 1.5)}<em>${q.n}</em><u><i style="width:${pc(q.hp)}"></i></u></div>`).join('')}</div>
      <section class="lead">${face('kangaskhan', 4)}<div class="pennant"><h1>${f.name}</h1>${pips(4, f.hp / f.max)}<p>${f.hp} / ${f.max}</p></div>
      <nav>${f.cmds.map((c, k) => `<button class="coin${k === 0 ? ' on' : ''}${k === 5 ? ' off' : ''}">${g(c.ic)}<kbd>${c.key}</kbd></button>`).join('')}</nav><span class="say">${f.cmds[0].name}</span></section>
      <aside>${map()}<button class="make">${g('build')}${f.build}</button></aside>`; },
    menu() { const f = facts(); return `<div class="rail"></div><div class="hang">${f.modes.map((m, k) => `<button class="${k ? '' : 'on'}">${g(m.id)}<b>${m.name}</b>${face(m.s, 4)}<p>${m.help}</p></button>`).join('')}</div>
      <footer><h1>${f.title}</h1><span>${f.set}</span><span>${f.cred}</span></footer>`; },
  },
  { // the notched panel: small, dark, exact; one very large main button
    id: 'tactic',
    match() { const f = facts(); return `
      <div class="top"><button class="cog">${g('cog')}</button>${f.res.map(([i, n, d]) => `<div class="p res">${g(i)}<b>${n}</b><small>+${d}</small></div>`).join('')}</div>
      <button class="p big">${f.build}<kbd>B</kbd></button>
      <div class="units">${f.squads.map((q, k) => `<div class="p unit${k ? '' : ' on'}${low(q.hp)}">${face(q.s, 1.5)}<div><b>${q.name}</b>${pips(q.n, q.hp)}</div></div>`).join('')}</div>
      <div class="right"><div class="p goal"><small>${f.tier}</small><b>${f.time}</b></div><div class="p obj"><h2>${f.objective}</h2>${pips(5, 0.4)}</div></div>
      <section class="who"><div class="p name">${f.name}<small>${f.kind}</small></div><div class="row"><div class="p pic">${face('kangaskhan', 3)}</div>${f.cmds.map((c, k) => `<button class="p cmd${k === 0 ? ' on' : ''}${k === 5 ? ' off' : ''}">${g(c.ic)}<span>${c.name}</span><kbd>${c.key}</kbd></button>`).join('')}</div>
      <div class="p bar"><i style="width:${pc(f.hp / f.max)}"></i><b>${f.hp}</b><small>/ ${f.max}</small>${f.stats.map(([n, v]) => `<span>${n}<b>${v}</b></span>`).join('')}</div></section><div class="p mapbox">${map()}</div>`; },
    menu() { const f = facts(); return `<h1>${f.title}</h1><nav>${f.modes.map((m, k) => `<button class="p${k ? '' : ' on'}">${g(m.id)}<b>${m.name}</b></button>`).join('')}</nav><section class="p info"><p>${f.modes[0].help}</p><div class="team">${f.squads.map((q) => `<div class="p pic">${face(q.s, 2)}</div>`).join('')}</div>${map()}</section><footer><span>${f.set}</span><span>${f.cred}</span></footer>`; },
  },
  { // the card: your army is a hand of them, and the chosen one is pulled up
    id: 'cards',
    match() { const f = facts(); return `
      <header>${f.res.map(([i, n, d]) => `<span>${g(i)}<b>${n}</b><small>+${d}</small></span>`).join('')}<span class="t">${f.time}</span></header>
      <div class="hand">${f.squads.map((q, k) => `<div class="cd${k ? '' : ' on'}${low(q.hp)}"><u><i style="width:${pc(q.hp)}"></i></u>${face(q.s, 3)}<b>${q.name}</b><em>${q.n}</em></div>`).join('')}</div>
      <section class="orders"><div class="desc"><h1>${f.name}</h1><p>${f.hp} / ${f.max} &ensp; ${f.stats.map(([n, v]) => `${n} ${v}`).join(' &ensp; ')}</p></div><nav>${f.cmds.map((c, k) => `<button class="${k === 0 ? 'on' : ''}${k === 5 ? 'off' : ''}">${g(c.ic)}<span>${c.name}</span></button>`).join('')}</nav></section>
      <aside>${map()}<button class="make">${g('build')}${f.build}</button></aside>`; },
    menu() { const f = facts(); return `<h1>${f.title}</h1><div class="deck">${f.modes.map((m, k) => `<button class="cd${k ? '' : ' on'}">${face(m.s, 5)}<b>${m.name}</b><p>${m.help}</p></button>`).join('')}</div><footer><span>${f.set}</span><span>${f.cred}</span></footer>`; },
  },
  { // the parallelogram: everything leans by the same angle, as in sport graphics
    id: 'lean',
    match() { const f = facts(); return `
      <header><div class="k face0">${face('kangaskhan', 2)}</div>${f.res.map(([i, n, d]) => `<div class="k"><span>${g(i)}<b>${n}</b><small>+${d}</small></span></div>`).join('')}</header><div class="k time"><span>${f.time}</span></div>
      <div class="side">${f.squads.slice(1).map((q) => `<div class="k${low(q.hp)}"><span>${face(q.s, 1.5)}<b>${q.name}</b><em>${q.n}</em></span><i style="width:${pc(q.hp)}"></i></div>`).join('')}</div>
      <section><div class="k port"><div>${face('kangaskhan', 5)}</div></div><div class="who"><h1>${f.name}</h1><div class="k hp"><i style="width:${pc(f.hp / f.max)}"></i><span>${f.hp}<small>/${f.max}</small></span></div><nav>${f.cmds.map((c, k) => `<button class="k${k === 0 ? ' on' : ''}${k === 5 ? ' off' : ''}"><span>${g(c.ic)}${c.name}</span></button>`).join('')}</nav></div></section>
      <aside><div class="k mk"><div>${map()}</div></div><button class="k make"><span>${g('build')}${f.build}</span></button></aside>`; },
    menu() { const f = facts(); return `<div class="slab"></div><div class="hero">${face('kangaskhan', 18)}</div><h1>${f.title.replace(' ', '<br>')}</h1><nav>${f.modes.map((m, k) => `<button class="k${k ? '' : ' on'}"><span>${g(m.id)}${m.name}</span></button>`).join('')}</nav><p class="k note"><span>${f.modes[0].help}</span></p><footer><span>${f.set}</span><span>${f.cred}</span></footer>`; },
  },
  { // the circle on a line: a printed transport map; no panels at all
    id: 'line',
    match() { const f = facts(); return `
      <div class="ln store">${f.res.map(([i, n, d]) => `<span class="st"><i class="o">${g(i)}</i><b>${n}</b><small>+${d}</small></span>`).join('')}</div><div class="time">${f.time}</div>
      <div class="ln army">${f.squads.map((q, k) => `<span class="st${k ? '' : ' on'}${low(q.hp)}"><i class="o ring" style="--v:${pc(q.hp)}">${face(q.s, 1.5)}</i><b>${q.name}</b></span>`).join('')}</div>
      <section><i class="o ring xl" style="--v:${pc(f.hp / f.max)}">${face('kangaskhan', 3)}</i><h1>${f.name}<small>${f.hp} / ${f.max}</small></h1></section>
      <div class="ln orders">${f.cmds.map((c, k) => `<span class="st${k === 0 ? ' on' : ''}${k === 5 ? ' off' : ''}"><i class="o">${g(c.ic)}</i><b>${c.name}</b></span>`).join('')}<span class="st end"><i class="o">${g('build')}</i><b>${f.build}</b></span></div><div class="o mapo">${map()}</div>`; },
    menu() { const f = facts(); return `<h1>${f.title}</h1><svg class="net" viewBox="0 0 1180 820" preserveAspectRatio="xMidYMid slice"><path d="M-20 580H330L490 420H800L990 230H1200" class="a"/><path d="M-20 300H200L520 620H1200" class="b"/><path d="M800 -20V420L640 580V840" class="c"/></svg>${f.modes.map((m, k) => `<button class="stop s${k}${k ? '' : ' on'}"><i class="o">${k ? g(m.id) : face(m.s, 4)}</i><b>${m.name}</b>${k ? '' : `<p>${m.help}</p>`}</button>`).join('')}<footer><span>${f.set}</span><span>${f.cred}</span></footer>`; },
  },
  { // one quiet column: thin type, hairlines, and the whole map left free
    id: 'quiet',
    match() { const f = facts(); return `<aside><div class="res">${f.res.map(([i, n, d]) => `<span>${g(i)}${n}<small>+${d}</small></span>`).join('')}</div>${map()}
      <h1>${f.name}</h1><div class="hp"><i style="width:${pc(f.hp / f.max)}"></i></div><p class="n">${f.hp} / ${f.max}<span>${f.stats.map(([n, v]) => `${n} ${v}`).join('&ensp;')}</span></p>
      <nav>${f.cmds.map((c, k) => `<button class="${k === 0 ? 'on' : ''}${k === 5 ? 'off' : ''}">${g(c.ic)}${c.name}<kbd>${c.key}</kbd></button>`).join('')}</nav>
      <ul>${f.squads.slice(1).map((q) => `<li class="${low(q.hp)}">${face(q.s, 1)}<span>${q.name}<u><i style="width:${pc(q.hp)}"></i></u></span><em>${q.n}</em></li>`).join('')}</ul><button class="make">${f.build}</button></aside><div class="time">${f.time}<small>${f.tier}</small></div>`; },
    menu() { const f = facts(); return `<div class="orb">${face('kangaskhan', 9)}</div><h1>${f.title}</h1><nav>${f.modes.map((m, k) => `<button class="${k ? '' : 'on'}">${m.name}${k ? '' : `<p>${m.help}</p>`}</button>`).join('')}</nav><footer><span>${f.set}</span><span>${f.cred}</span></footer>`; },
  },
];
/** A look's screen as an element that fills its parent. `mapUrl`: the minimap's picture. */
export function lookScreen(id: string, what: 'match' | 'menu', mapUrl = ''): HTMLElement { const l = LOOKS.find((q) => q.id === id) ?? LOOKS[0], e = document.createElement('div'); e.className = `look lk-${l.id} is-${what}`; e.style.setProperty('--map', mapUrl ? `url(${mapUrl})` : 'none'); e.innerHTML = l[what](); return e; }
