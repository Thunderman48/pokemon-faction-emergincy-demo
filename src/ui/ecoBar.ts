// The economy, all in one place at the top right (owner, 2026-12-24: hard to use, understand and see). For each resource:
// the stock, what comes in a minute and how many worker squads are on it (Age of Empires' counts, Zero-K's and
// Northgard's income); then free, resting and building workers, and the capture points. Hovering (or a tap) opens the
// details in words. research/RTS-Polish.md has the sources.
import { averageCarry, IncomeWatch, RES, workforce, type Workforce } from '../client/economy';
import type { Squad } from '../sim/world';
import type { ViewCtx } from '../views/View';
import { el, img } from './dom';
import { icon } from './icons';
import { TEXT } from './strings';

const ICON = ['berry', 'stone', 'mega'] as const;
export interface EcoHooks { select(s: Squad[], next?: boolean): void }

export class EcoBar {
  readonly el = el('div', 'box eco');
  readonly pop = el('div', 'box eco-pop');
  private res: { stock: HTMLElement; inc: HTMLElement; n: HTMLElement; b: HTMLElement }[] = [];
  private crew: Record<'idle' | 'rest' | 'build', { b: HTMLElement; n: HTMLElement }>;
  private point: HTMLElement;
  private income = new IncomeWatch();
  private open = -1;
  private pinned = false;
  private force: Workforce | null = null;
  private got: { got: number[]; upkeep: number } = { got: [0, 0, 0], upkeep: 0 };

  constructor(private ctx: ViewCtx, private hooks: EcoHooks) {
    const E = TEXT.g.eco;
    ICON.forEach((ic, k) => {
      const b = el('button', 'eco-res'), stock = el('b', 'eco-stock', '0'), inc = el('small', 'eco-inc', ''), n = el('span', 'eco-n', '0'), who = el('span', 'eco-who');
      const col = el('span', 'eco-col'); col.append(stock, inc);
      const face = ctx.world.game?.rules.parties[ctx.localTeam]?.slots[0].species;
      who.append(img((face && ctx.portraits[face]) || icon('fx:gearI#8898b8'), 'eco-w'), n);
      b.append(img(icon(ic), 'res-icon'), col, who);
      this.hold(b, k);
      this.el.appendChild(b);
      this.res.push({ stock, inc, n, b });
    });
    const crew = el('span', 'eco-crew');
    const make = (id: 'idle' | 'rest' | 'build', ic: string) => {
      const b = el('button', `eco-c ${id}`), n = el('span', 'eco-n', '0');
      b.append(img(icon(ic), 'eco-ci'), n); b.title = E[id];
      b.addEventListener('click', () => { const f = this.force; if (!f) return; const l = id === 'idle' ? f.idle : id === 'rest' ? f.resting : f.building; if (l.length) this.hooks.select(l, id === 'idle'); });
      crew.appendChild(b);
      return { b, n };
    };
    this.crew = { idle: make('idle', 'fx:bangI#f89030'), rest: make('rest', 'zzz'), build: make('build', 'build') };
    this.el.appendChild(crew);
    const pt = el('span', 'eco-c point'); this.point = el('span', 'eco-n', '0/5'); pt.append(img(icon('point'), 'eco-ci'), this.point); pt.title = TEXT.pointsLong; this.el.appendChild(pt);
    this.pop.style.display = 'none';
  }

  /** Hover shows the details while the mouse is there; a tap or click keeps them open until the next one. */
  private hold(b: HTMLElement, k: number) {
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse' && !this.pinned) { this.open = k; this.drawPop(); } });
    b.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !this.pinned) { this.open = -1; this.drawPop(); } });
    b.addEventListener('click', () => { if (this.pinned && this.open === k) { this.pinned = false; this.open = -1; } else { this.pinned = true; this.open = k; } this.drawPop(); });
  }
  /** Too little of it for what was just clicked. */
  flash(k: number) { const b = this.res[k].b; b.classList.remove('short'); void b.offsetWidth; b.classList.add('short'); }
  close() { if (this.open < 0) return; this.pinned = false; this.open = -1; this.drawPop(); }

  /** A few times a second. */
  update() {
    const w = this.ctx.world, G = w.game, team = this.ctx.localTeam, stock = w.teams[team]?.res;
    if (!stock) return;
    const set = (e: HTMLElement, t: string) => { if (e.textContent !== t) e.textContent = t; };
    stock.forEach((v, k) => set(this.res[k].stock, String(Math.floor(v))));
    this.el.classList.toggle('plain', !G);
    if (!G) return;
    const f = (this.force = workforce(w, team)), i = (this.got = this.income.read(w, team));
    RES.forEach((r, k) => {
      const net = Math.round(i.got[k] - (k ? 0 : i.upkeep)), q = this.res[k];
      set(q.inc, net > 0 ? `+${net}` : net < 0 ? `−${-net}` : f.on[r].length ? '0' : '');
      q.inc.className = `eco-inc${net > 0 ? ' up' : net < 0 ? ' down' : ''}`;
      set(q.n, String(f.on[r].length));
      // (Berries running out: the army can't be fed or replaced)
      q.b.classList.toggle('low', k === 0 && net < 0 && stock[0] < -net / 2 && f.all.length > 0);
    });
    for (const [id, l] of [['idle', f.idle], ['rest', f.resting], ['build', f.building]] as const) { set(this.crew[id].n, String(l.length)); this.crew[id].b.classList.toggle('none', !l.length); }
    set(this.point, `${G.points.filter((p) => p.team === team).length}/${G.points.length}`);
    if (this.open >= 0) this.drawPop();
  }

  private sig = '';
  private drawPop() {
    const p = this.pop, k = this.open, G = this.ctx.world.game, f = this.force, team = this.ctx.localTeam;
    if (k < 0 || !G || !f) { p.style.display = 'none'; this.sig = ''; return; }
    const E = TEXT.g.eco, i = this.got, mine = f.on[RES[k]], got = Math.round(i.got[k]), lines: [string, string, string?][] = [[E.gathered, `+${got}`, 'up']], tips: string[] = [];
    if (k === 0) { lines.push([E.upkeep, `−${Math.round(i.upkeep)}`, 'down']); const net = got - Math.round(i.upkeep); lines.push([E.net, net > 0 ? `+${net}` : `−${-net}`, net >= 0 ? 'up sum' : 'down sum']); }
    lines.push([E.workersOn, String(mine.length)]);
    const far = averageCarry(G, mine, team);
    if (mine.length) lines.push([E.carry, E.tiles(Math.round(far))]);
    if (!mine.length) tips.push(E.nobody[k]);
    if (far > 9 && k < 2) tips.push(E.farCarry);
    if (f.onGround.length) tips.push(E.noRest);
    else if (f.resting.length > f.all.length * 0.34 && f.all.length > 3) tips.push(E.manyRest);
    if (f.idle.length) tips.push(E.idleTip(f.idle.length));
    if (k === 0 && i.got[0] < i.upkeep && f.all.length) tips.push(E.losing);
    const sig = JSON.stringify([k, lines, tips, mine.length > 0]);
    if (sig === this.sig) return;
    this.sig = sig;
    p.innerHTML = '';
    const head = el('div', 'pop-head'); head.append(img(icon(ICON[k]), 'res-icon'), el('b', '', [TEXT.berries, TEXT.stones, TEXT.megaStones][k]), el('span', 'pop-use', E.use[k]));
    p.appendChild(head);
    for (const [a, b, cls] of lines) { const r = el('div', `pop-line ${cls ?? ''}`); r.append(el('span', '', a), el('b', '', b)); p.appendChild(r); }
    for (const t of tips) p.appendChild(el('div', 'pop-tip', t));
    if (mine.length) { const b = el('button', 'pop-btn', E.selectThem); b.addEventListener('click', () => { this.hooks.select(mine); this.close(); }); p.appendChild(b); }
    p.style.display = 'block';
    const at = this.res[k].b.getBoundingClientRect(), root = p.parentElement!.getBoundingClientRect();
    p.style.right = `${Math.max(8, Math.min(root.width - 290, root.right - at.right - 40))}px`;
    p.style.top = `${at.bottom - root.top + 8}px`;
  }
}
