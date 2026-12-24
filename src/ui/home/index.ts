// The home screen: for now only a plain list in the game's own windows (owner, 2026-12-24: the painted versions looked
// AI-made; the next ones follow real menus closely and use art made by people). No drawn scenery or effects here.
import { el } from '../dom';
import { TEXT } from '../strings';
import './home.css';

export type Goal = 'solo' | 'multi' | 'party' | 'sandbox' | 'credits';
const GOALS: Goal[] = ['solo', 'multi', 'party', 'sandbox'];

export class HomeScreen {
  readonly el = el('div', 'home');
  private items: HTMLButtonElement[] = [];
  private cursor = 0;

  constructor(private hooks: { go(g: Goal): void; settings(): void }) {
    const H = TEXT.g.home, list = el('div', 'home-list'), foot = el('div', 'home-foot');
    GOALS.forEach((id, k) => {
      const b = el('button', 'box home-btn', H.nav[id]);
      b.title = H.help[id];
      b.addEventListener('pointerenter', () => this.point(k));
      b.addEventListener('focus', () => this.point(k));
      b.addEventListener('click', () => hooks.go(id));
      this.items.push(b); list.appendChild(b);
    });
    for (const [name, f] of [[H.settings, () => hooks.settings()], [H.credits, () => hooks.go('credits')]] as const) { const b = el('button', 'home-small', name); b.addEventListener('click', f); foot.appendChild(b); }
    this.el.append(el('div', 'home-name', TEXT.gameName), list, foot);
    this.point(0);
  }

  /** The keyboard: up and down move, Enter chooses. */
  move(d: number) { this.point((this.cursor + d + GOALS.length) % GOALS.length); }
  choose() { this.hooks.go(GOALS[this.cursor]); }
  private point(k: number) { this.cursor = k; this.items.forEach((b, i) => b.classList.toggle('on', i === k)); }
}
