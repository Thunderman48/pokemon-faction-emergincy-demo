// Words beside things on the map: what a building would get from the spot it is about to stand on (and why it can't stand
// there), and what a bush, a rock, a mine or a capture point holds. It keeps to the side, so it never hides the spot.
import { spotInfo, whatBlocks } from '../client/economy';
import { DATA } from '../data';
import { ECON } from '../data/economy';
import type { Controls, Thing } from '../input/controls';
import type { Squad } from '../sim/world';
import type { View, ViewCtx } from '../views/View';
import { el, img } from './dom';
import { icon } from './icons';
import { pokeName, TEXT } from './strings';

type Line = [icon: string, text: string, mood: 'good' | 'bad' | ''];

export class FieldInfo {
  readonly el = el('div', 'box field-info');
  private sig = '';
  constructor(private ctx: ViewCtx, private controls: Controls, private getView: () => View | null) { this.el.style.display = 'none'; }

  update() {
    const G = this.ctx.world.game, v = this.getView(), pl = this.ctx.placing;
    if (!G || !v) { this.hide(); return; }
    if (pl) {
      const [w, h] = G.foot(pl.key), at = v.screenAt(pl.x + w, pl.y + h / 2);
      this.show(TEXT.buildings[pl.key], this.spot(), at.x + 26 * v.zoom, at.y - 60);
      return;
    }
    const t = this.controls.pointed();
    if (!t) { this.hide(); return; }
    const q = this.thing(t);
    if (!q) { this.hide(); return; }
    const at = v.screenAt(t.x + 0.6, t.y);
    this.show(q[0], q[1], at.x + 18 * v.zoom, at.y - 44);
  }

  private spot(): Line[] {
    const G = this.ctx.world.game!, pl = this.ctx.placing!, H = TEXT.g.spot, team = this.ctx.localTeam, fog = this.ctx.fog, out: Line[] = [];
    const why = G.placeProblem(team, pl.key, pl.x, pl.y);
    if (why) {
      const by = why === 'blocked' ? whatBlocks(this.ctx.world, pl.key, pl.x, pl.y, (a, b) => !fog.enabled || fog.drawState(a, b) > 0) : null;
      return [['stop', by ? H.blocks[by] : (TEXT.g.note[why] ?? (() => why))(''), 'bad']];
    }
    const among = this.ctx.sel.squads(this.ctx.world).filter((s: Squad) => s.team === team && DATA.species[s.species].class === 'worker');
    const i = spotInfo(this.ctx.world, team, pl.key, pl.x, pl.y, (a, b) => !fog.enabled || fog.drawState(a, b) > 0, among.length ? among : undefined);
    if (pl.key === 'storehouse' || pl.key === 'command') {
      out.push(i.berries + i.stones ? ['berry', H.deposits(i.berries, i.stones), i.berries + i.stones > 2 ? 'good' : ''] : ['berry', H.noDeposits, 'bad']);
      if (i.berries + i.stones) out.push(['returnCargo', i.saves >= 2 ? H.saves(Math.round(i.saves)) : H.savesNone, i.saves >= 4 ? 'good' : i.saves < 2 ? 'bad' : '']);
    } else if (pl.key === 'campfire' || pl.key === 'center') out.push(i.workers ? ['zzz', H.rest(i.workers, Math.round(i.workerDist)), i.workerDist < 7 ? 'good' : ''] : ['zzz', H.restNone, 'bad']);
    else if (pl.key === 'watchtower') out.push(['shieldI', H.covers(i.covers), i.covers > 1 ? 'good' : '']);
    out.push(i.tree < 9 ? ['log', H.wood(Math.round(i.tree)), ''] : ['log', H.woodFar, 'bad']);
    out.push(i.builder ? ['build', H.builder(pokeName(i.builder.species), Math.round(i.builderDist)), ''] : ['build', H.noBuilder, 'bad']);
    return out;
  }

  private thing(t: Thing): [string, Line[]] | null {
    const G = this.ctx.world.game!, H = TEXT.g.spot, w = this.ctx.world, on = (node: number) => w.squads.filter((s) => s.team === this.ctx.localTeam && s.g?.job?.k === 'gather' && s.g.job.node === node).length;
    const crew = (node: number, res: 'berry' | 'stone' | 'mega'): Line => { const n = on(node), m = ECON.crowd[res]; return ['fx:gearI#8898b8', H.crew(n, m), n >= m ? '' : 'good']; };
    if (t.bush !== undefined) { const v = G.bushes.get(t.bush) ?? 0; return [H.bush, [['berry', H.left(Math.floor(v), ECON.bush.max), v < ECON.bush.max * ECON.bush.readyShare ? 'bad' : ''], crew(t.bush, 'berry'), ['clock', H.regrows, '']]]; }
    if (t.rock !== undefined) return [H.rock, [['stone', H.leftOnly(Math.floor(G.rocks.get(t.rock) ?? 0)), ''], crew(t.rock, 'stone')]];
    if (t.point !== undefined) { const p = G.points[t.point]; return [H.point, [['point', p.team < 0 ? H.pointFree : p.team === this.ctx.localTeam ? H.pointMine : H.pointFoe, p.team === this.ctx.localTeam ? 'good' : '']]]; }
    const b = t.b !== undefined ? G.struct(t.b) : undefined;
    if (b && b.kind === 'mine' && b.team === this.ctx.localTeam && !b.construction) return [TEXT.buildings.mine, [crew(b.id, 'mega')]];
    return null;
  }

  private hide() { if (this.sig) { this.sig = ''; this.el.style.display = 'none'; } }
  private show(title: string, lines: Line[], x: number, y: number) {
    const sig = JSON.stringify([title, lines]);
    if (sig !== this.sig) {
      this.sig = sig;
      this.el.innerHTML = '';
      this.el.appendChild(el('b', 'fi-title', title));
      for (const [ic, text, mood] of lines) { const r = el('div', `fi-line ${mood}`); r.append(img(icon(ic), 'fi-icon'), el('span', '', text)); this.el.appendChild(r); }
      this.el.style.display = 'block';
    }
    const root = this.el.parentElement!.getBoundingClientRect(), W = this.el.offsetWidth, H = this.el.offsetHeight;
    // (no room on the right: to the left of the building, well clear of it)
    const over = x + W > root.width - 8, X = over ? Math.max(8, x - W - 230) : x;
    this.el.style.transform = `translate(${Math.round(X)}px, ${Math.round(Math.max(60, Math.min(root.height - H - 8, y)))}px)`;
  }
}
