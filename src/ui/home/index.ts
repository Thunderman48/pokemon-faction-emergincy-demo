// The home screen's skeleton, the same for all six versions: a pixel picture that moves a little, the logo, four main
// buttons one click away, Settings and Credits, and the player's own party standing in the picture (a tap opens it).
import { icon } from '../icons';
import { el, img } from '../dom';
import { TEXT } from '../strings';
import { drawMon, logo, Pix, sheet, type Sheet } from './paint';
import type { Actor, Frame, Goal, HomeStyle, Layout, Rect, Scene, State } from './style';
import { STYLES } from './styles';
import './home.css';

export const GOALS: Goal[] = ['solo', 'multi', 'party', 'sandbox'];
const ICONS: Record<Goal, string> = { solo: 'attack', multi: 'point', party: 'fx:star#f8d038', sandbox: 'fx:gearI#a8c8f8' };
export interface HomeHooks { go(g: Goal | 'credits'): void; settings(): void; party(): string[]; art(key: string, tier: number, team?: number): Promise<HTMLCanvasElement | null> }

export class HomeScreen {
  readonly el = el('div', 'home6');
  private pic = el('canvas', 'home-pic');
  private logoEl = el('div', 'home-logo');
  private buttons: { b: HTMLButtonElement; plates: string[] }[] = [];
  private small: HTMLButtonElement[] = [];
  private partyBtn = el('button', 'home-mons');
  private style: HomeStyle;
  private frame!: Frame;
  private scene: Scene | null = null;
  private still: CanvasImageSource | null = null;
  private mons: { a: Actor; s: Sheet }[] = [];
  private raf = 0;
  private last = 0;
  private made = 0;
  private watch: ResizeObserver;
  cursor = 0;

  constructor(id: string, private hooks: HomeHooks) {
    this.style = STYLES.find((s) => s.id === id) ?? STYLES[0];
    this.el.dataset.look = this.style.id;
    this.el.append(this.pic, this.logoEl);
    const H = TEXT.g.home;
    this.partyBtn.title = H.editTip;
    this.partyBtn.setAttribute('aria-label', H.editTip);
    this.partyBtn.addEventListener('click', () => hooks.go('party'));
    this.el.appendChild(this.partyBtn);
    GOALS.forEach((id2, k) => {
      const b = el('button', 'home-btn'), words = el('span', 'home-words');
      if (this.style.text.icon) b.appendChild(img(icon(ICONS[id2]), 'home-icon'));
      words.appendChild(el('span', 'home-name', H.nav[id2]));
      if (this.style.sub && !k) words.appendChild(el('span', 'home-sub', H.help[id2]));
      b.appendChild(words);
      b.title = H.help[id2];
      b.addEventListener('pointerenter', () => this.point(k));
      b.addEventListener('pointerdown', () => this.show(k, 2));
      for (const e of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(e, () => this.show(k, this.cursor === k ? 1 : 0));
      b.addEventListener('focus', () => this.point(k));
      b.addEventListener('click', () => hooks.go(id2));
      this.buttons.push({ b, plates: [] });
      this.el.appendChild(b);
    });
    for (const [name, f] of [[H.settings, () => hooks.settings()], [H.credits, () => hooks.go('credits')]] as const) { const b = el('button', 'home-small'); b.append(el('span', '', name)); b.addEventListener('click', f); this.small.push(b); this.el.appendChild(b); }
    this.watch = new ResizeObserver(() => void this.build());
    this.watch.observe(this.el);
    this.raf = requestAnimationFrame(this.tick);
  }
  get ready() { return this.el.isConnected && this.el.classList.contains('ready'); }
  dispose() { cancelAnimationFrame(this.raf); this.watch.disconnect(); this.el.remove(); }

  /** The keyboard: up and down move, Enter chooses. */
  move(d: number) { this.point((this.cursor + d + GOALS.length) % GOALS.length); }
  choose() { this.hooks.go(GOALS[this.cursor]); }
  private point(k: number) { const o = this.cursor; this.cursor = k; if (o !== k) this.show(o, 0); this.show(k, 1); }
  private show(k: number, s: State) {
    const { b, plates } = this.buttons[k], T = this.style.text;
    b.dataset.state = String(s);
    b.style.backgroundImage = plates[s] ? `url(${plates[s]})` : '';
    b.style.color = T.color[s];
  }

  private async build() {
    const W = this.el.clientWidth, H = this.el.clientHeight;
    if (!W || !H) return;
    // one picture pixel is this many screen pixels: about 200 rows on a tablet, never too fine to see
    const shape = W / H < 0.85 ? 'tall' : H < 520 ? 'low' : 'wide', px = Math.max(2, shape === 'tall' ? Math.round(W / 170) : shape === 'low' ? 2 : Math.round(H / 205)), f: Frame = { w: Math.ceil(W / px), h: Math.ceil(H / px), px, shape };
    if (this.frame && this.frame.w === f.w && this.frame.h === f.h && this.frame.px === px) return;
    this.frame = f;
    const turn = ++this.made, S = this.style, L: Layout = S.layout(f), at = (e: HTMLElement, r: Rect) => { e.style.left = `${r.x * px}px`; e.style.top = `${r.y * px}px`; e.style.width = `${r.w * px}px`; e.style.height = `${r.h * px}px`; };
    this.el.style.setProperty('--px', `${px}px`);
    const plate = (r: Rect, draw: (p: Pix) => void) => { const p = new Pix(r.w, r.h); draw(p); return p.canvas().toDataURL(); };
    this.buttons.forEach((q, k) => {
      const r = L.buttons[k], T = S.text, size = (k ? T.size : T.main ?? T.size) * r.h * px;
      at(q.b, r);
      q.plates = [0, 1, 2].map((s) => plate(r, (p) => S.plate(p, k, s as State)));
      q.b.style.fontSize = `${Math.max(13, Math.round(size))}px`;
      q.b.style.justifyContent = T.align === 'center' ? 'center' : 'flex-start';
      q.b.style.paddingLeft = T.align === 'left' ? `${(T.pad ?? 0) * px}px` : '0';
      q.b.style.textShadow = T.shadow ? T.shadow.replace(/@/g, `${Math.max(1, Math.round(px / 2))}px`) : 'none';
      this.show(k, this.cursor === k ? 1 : 0);
      // (long words, another language: smaller, never cut off)
      const n = q.b.querySelector<HTMLElement>('.home-words')!; let z = parseFloat(q.b.style.fontSize);
      while (z > 11 && (n.scrollWidth + (T.pad ?? 0) * px + (T.icon ? z * 1.6 : 0) > r.w * px - 6 * px || n.scrollHeight > r.h * px)) q.b.style.fontSize = `${--z}px`;
    });
    this.small.forEach((b, k) => { at(b, L.small[k]); b.style.fontSize = `${Math.max(12, Math.round(L.small[k].h * px * 0.42))}px`; b.style.color = S.text.small ?? S.text.color[0]; if (S.smallPlate) { const [a, h] = [0, 1].map((s) => plate(L.small[k], (p) => S.smallPlate!(p, k, s as State))); b.style.setProperty('--rest', `url(${a})`); b.style.setProperty('--hot', `url(${h})`); } });
    at(this.partyBtn, L.party);
    this.pic.width = f.w; this.pic.height = f.h; this.pic.style.width = `${f.w * px}px`; this.pic.style.height = `${f.h * px}px`;
    const [mark, scene] = await Promise.all([logo(TEXT.gameName, L.logo.w, S.logo), S.scene(f, this.hooks.party(), this.hooks.art)]);
    if (turn !== this.made) return;
    mark.setAttribute('role', 'img'); mark.setAttribute('aria-label', TEXT.gameName);
    mark.style.width = `${mark.width * px}px`; mark.style.height = `${mark.height * px}px`;
    this.logoEl.replaceChildren(mark); this.logoEl.style.left = `${L.logo.x * px}px`; this.logoEl.style.top = `${L.logo.y * px}px`;
    this.scene = scene; this.still = scene.still instanceof Pix ? scene.still.canvas() : scene.still;
    const s = await Promise.all(scene.actors.map(async (a) => (await sheet(a.species, a.anim)) ?? sheet(a.species, 'idle')));
    if (turn !== this.made) return;
    this.mons = scene.actors.map((a, k) => ({ a, s: s[k]! })).filter((q) => q.s);
    this.el.classList.add('ready');
  }

  /** Fifteen pictures a second: the sprites and small lights need no more, and a tablet stays cool. */
  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick);
    if (now - this.last < 62 || !this.still || !this.scene || !this.el.isConnected || !this.el.clientWidth) return;
    this.last = now;
    const g = this.pic.getContext('2d')!, t = now / 1000, c = GOALS[this.cursor];
    g.imageSmoothingEnabled = false;
    g.drawImage(this.still, 0, 0);
    this.scene.under?.(g, t, c);
    const all = this.mons.map(({ a, s }, k) => { let x = a.x; if (a.vx) { const from = a.from ?? -30, to = a.to ?? this.frame.w + 30, n = to - from; x = from + ((((a.x - from + a.vx * t) % n) + n) % n); } return { a, s, x, k }; }).sort((p, q) => p.a.y - q.a.y);
    for (const { a, s, x, k } of all) drawMon(g, s, a.dir, x, a.y, t + k * 0.37, a);
    this.scene.over?.(g, t, c);
  };
}
