// Everything being made right now, in one strip (Stormgate's and StarCraft II's production lists): buildings going up,
// Pokémon in training, research, tiers. A click jumps there; a right click or a long press cancels it.
import { siteWaits } from '../client/economy';
import { CONFIG } from '../config';
import type { QueueItem, Struct } from '../sim/game';
import type { ViewCtx } from '../views/View';
import { researchName } from './commandCards';
import { el, img } from './dom';
import { icon } from './icons';
import { pokeName, TEXT } from './strings';

export const itemName = (q: QueueItem) => (q.t === 'unit' || q.t === 'hero' || q.t === 'shard' ? pokeName(q.id) : q.t === 'tier' ? TEXT.tierBadge(Number(q.id)) : q.t === 'plate' ? TEXT.plates[q.id.slice(6)] : researchName(q.id));
export const itemIcon = (q: QueueItem, portraits: Record<string, string>) => ((q.t === 'unit' || q.t === 'hero') && portraits[q.id] ? portraits[q.id] : icon(q.t === 'tier' ? 'tierUp' : q.t === 'shard' ? 'shard' : q.t === 'plate' ? q.id : q.id.startsWith('skill') ? 'skill1' : 'research'));

export class Production {
  readonly el = el('div', 'making');
  private cells = new Map<number, { b: HTMLButtonElement; bar: HTMLElement; n: HTMLElement; t: HTMLElement; sig: string }>();

  constructor(private ctx: ViewCtx, private jump: (b: Struct) => void) {}

  update() {
    const G = this.ctx.world.game, team = this.ctx.localTeam, live = new Set<number>();
    for (const b of G?.structs ?? []) {
      if (b.team !== team || (!b.construction && !b.queue.length)) continue;
      live.add(b.id);
      let c = this.cells.get(b.id);
      if (!c) { c = this.make(b.id); this.cells.set(b.id, c); this.el.appendChild(c.b); }
      const q = b.queue[0], wait = b.construction ? siteWaits(this.ctx.world, b) : null, sig = b.construction ? `c${b.key}${wait}` : `${q.t}${q.id}${b.key}`;
      if (sig !== c.sig) {
        c.sig = sig;
        const pic = b.construction ? this.ctx.buildingPic?.(b.key) : null, name = b.construction ? TEXT.buildings[b.key] : itemName(q);
        (c.b.firstElementChild as HTMLImageElement).src = b.construction ? pic ?? icon(`b:${b.key}`) : itemIcon(q, this.ctx.portraits);
        c.b.title = `${name}${wait ? `: ${TEXT.g.eco.waits[wait]}` : ''}. ${TEXT.g.eco.jumpTip}`;
        c.b.classList.toggle('waits', !!wait); c.b.classList.toggle('site', b.construction);
        c.b.style.setProperty('--wait', wait ? `url(${icon(wait === 'wood' ? 'log' : 'fx:bangI#f89030')})` : 'none');
      }
      const part = b.construction ? b.progress : 1 - q.left / q.total, left = b.construction ? '' : `${Math.ceil(q.left / 20)}`;
      c.bar.style.width = `${Math.round(part * 100)}%`;
      if (c.t.textContent !== left) c.t.textContent = left;
      const more = b.queue.length > 1 ? `×${b.queue.length}` : '';
      if (c.n.textContent !== more) c.n.textContent = more;
    }
    for (const [id, c] of this.cells) if (!live.has(id)) { c.b.remove(); this.cells.delete(id); }
  }

  private make(id: number) {
    const b = el('button', 'making-item'), bar = el('i', 'making-bar'), n = el('span', 'making-n'), t = el('span', 'making-t');
    b.append(img('', 'making-pic'), el('span', 'making-wait'), n, t, bar);
    const struct = () => this.ctx.world.game?.struct(id);
    const cancel = () => { const s = struct(); if (s) this.ctx.issue(s.construction ? { t: 'cancelBuild', b: id } : { t: 'cancelItem', b: id, k: s.queue.length - 1 }); };
    let timer = 0, held = false;
    b.addEventListener('pointerdown', (e) => { held = false; if (e.pointerType !== 'mouse') timer = window.setTimeout(() => { held = true; navigator.vibrate?.(15); cancel(); }, CONFIG.input.longPressMs * 1.6); });
    for (const x of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(x, () => clearTimeout(timer));
    b.addEventListener('contextmenu', (e) => { e.preventDefault(); if (!held) cancel(); });
    b.addEventListener('click', () => { const s = struct(); if (s && !held) this.jump(s); held = false; });
    return { b, bar, n, t, sig: '' };
  }
}
