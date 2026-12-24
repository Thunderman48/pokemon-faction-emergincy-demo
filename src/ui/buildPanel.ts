// The build menu (owner, 2026-12-24): every building in named rows with its picture, name and price (Northgard's build
// list; Warcraft III's grid keys), and below them, in words, why you would build the one under the pointer and what is
// missing. It opens from the Build button without a worker (Stormgate), or from a selected worker's Build command.
import { BUILDINGS, type BuildKey } from '../data/economy';
import type { ViewCtx } from '../views/View';
import { el, img } from './dom';
import { icon } from './icons';
import { TEXT } from './strings';

const ROWS: [string, BuildKey[]][] = [['economy', ['campfire', 'storehouse', 'mine', 'center', 'command', 'converter']], ['army', ['training', 'lab', 'altar0', 'altar1']], ['defense', ['watchtower', 'safehouse']]];
const KEYS = ['QWERTY', 'ASDFGH', 'ZXCVBN'];

export class BuildPanel {
  readonly el = el('div', 'box build-panel');
  private cells: { b: HTMLButtonElement; key: BuildKey; hot: string }[] = [];
  private words = el('div', 'bp-words');
  private about: BuildKey | null = null;
  isOpen = false;

  constructor(private ctx: ViewCtx, private pick: (k: BuildKey) => void) {
    const B = TEXT.g.build, head = el('div', 'bp-head'), x = el('button', 'bp-x', '✕');
    x.addEventListener('click', () => this.close());
    head.append(el('b', '', B.title), x);
    this.el.appendChild(head);
    ROWS.forEach(([row, keys], r) => {
      const line = el('div', `bp-row ${row}`), g = el('div', 'bp-grid');
      line.append(el('div', 'bp-cap', B.rows[row]), g);
      keys.forEach((key, k) => {
        const b = el('button', 'bp-cell'), price = el('span', 'bp-price');
        (['berry', 'stone', 'mega'] as const).forEach((ic, q) => { const v = BUILDINGS[key].cost[q]; if (v) { const s = el('span', `bp-c c${q}`); s.append(img(icon(ic), 'bp-ci'), document.createTextNode(String(v))); price.appendChild(s); } });
        b.append(el('span', 'bp-key', KEYS[r][k]), img(icon(`b:${key}`), 'bp-pic'), el('span', 'bp-name', TEXT.buildings[key]), price, img(icon('lock'), 'bp-lock'));
        b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { this.about = key; this.tell(); } });
        b.addEventListener('click', () => this.choose(key));
        g.appendChild(b);
        this.cells.push({ b, key, hot: KEYS[r][k] });
      });
      this.el.appendChild(line);
    });
    this.el.appendChild(this.words);
    this.el.style.display = 'none';
  }

  toggle() { if (this.isOpen) this.close(); else this.show(); }
  show() { this.isOpen = true; this.about = null; this.el.style.display = 'block'; this.update(); this.tell(); }
  close() { this.isOpen = false; this.el.style.display = 'none'; }
  /** A hotkey while it is open. */
  key(k: string): boolean { const c = this.cells.find((q) => q.hot === k); if (!this.isOpen || !c) return false; this.choose(c.key); return true; }

  private choose(key: BuildKey) {
    this.about = key;
    if (this.missing(key)) { this.tell(); this.words.classList.remove('shake'); void this.words.offsetWidth; this.words.classList.add('shake'); return; }
    this.close();
    this.pick(key);
  }
  /** Why it can't be built now, in words; '' when it can. */
  private missing(key: BuildKey): string {
    const w = this.ctx.world, S = BUILDINGS[key], t = w.teams[this.ctx.localTeam], B = TEXT.g.build;
    if (t.tier < S.tier) return B.needTier(S.tier);
    const short = S.cost.map((v, k) => (t.res[k] < v ? `${Math.ceil(v - t.res[k])} ${B.res[k]}` : '')).filter(Boolean);
    return short.length ? B.short(short.join(', ')) : '';
  }

  update() {
    if (!this.isOpen) return;
    const t = this.ctx.world.teams[this.ctx.localTeam];
    for (const { b, key } of this.cells) {
      const S = BUILDINGS[key], pic = this.ctx.buildingPic?.(key), i = b.querySelector<HTMLImageElement>('.bp-pic')!;
      if (pic && i.src !== pic) { i.src = pic; i.classList.add('real'); }
      b.classList.toggle('locked', t.tier < S.tier);
      b.querySelectorAll<HTMLElement>('.bp-c').forEach((c) => { const q = Number(c.classList[1][1]); c.classList.toggle('short', t.res[q] < S.cost[q]); });
      b.classList.toggle('poor', t.tier >= S.tier && S.cost.some((v, q) => t.res[q] < v));
    }
    this.tell();
  }
  private said = '';
  private tell() {
    const B = TEXT.g.build, k = this.about, miss = k ? this.missing(k) : '', sig = `${k}|${miss}`;
    if (sig === this.said && this.words.firstChild) return;
    this.said = sig;
    this.words.innerHTML = '';
    if (!k) { this.words.appendChild(el('span', 'bp-hint', B.hint)); return; }
    this.words.append(el('b', '', TEXT.buildings[k]), el('span', 'bp-time', TEXT.g.time(BUILDINGS[k].time)), el('div', '', B.why[k]));
    if (miss) this.words.appendChild(el('div', 'bp-miss', miss));
  }
}
