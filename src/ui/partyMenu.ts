// The party menu (wiki/Party-and-Items.md): 10 slots, one held item each, and the option picked for each passive and
// skill slot. Layout from the Pokémon games: the party screen (a column of plates, the chosen one lit) on the left; the
// PC box (a grid of portraits) and the summary screen (type label, held item, ability, moves in rows) on the right.
import { DATA } from '../data';
import { EEVEELUTIONS, KITS } from '../data/kits';
import { ITEM_ORDER, MEGA_OF } from '../data/itemsFx';
import { defaultParty, partyChoices } from '../data/parties';
import { STATS } from '../data/stats';
import { evolveTier, type Party } from '../sim/game';
import { skillIcon, skillNotes } from './commandCards';
import { el, img, shield } from './dom';
import { icon } from './icons';
import { pokeName, TEXT } from './strings';
import './party.css';

export class PartyMenu {
  readonly el: HTMLDivElement;
  private slot = 0;
  /** Eevee: which form's kit is shown. */
  private form = '';
  private tab: 'pokemon' | 'kit' | 'item' = 'pokemon';
  private info: HTMLDivElement | null = null;

  constructor(private party: Party, private portraits: Record<string, string>, private onChange: (p: Party) => void) {
    this.el = el('div', 'party-menu');
    shield(this.el);
    this.el.addEventListener('wheel', (e) => e.stopPropagation());
    this.draw();
  }

  private save() { this.onChange(this.party); }
  private face(species: string, cls: string) { return img(this.portraits[species] ?? icon('hero'), cls); }

  private draw() {
    const G = TEXT.g.party, root = this.el;
    root.innerHTML = '';
    const head = el('div', 'box pm-head');
    head.append(el('span', 'pm-title', G.title), el('span', 'pm-hint', G.hint));
    // ---- the party screen: ten plates
    const list = el('div', 'pm-slots');
    this.party.slots.forEach((s, k) => {
      const b = el('button', `box pm-slot ${s.kind}${k === this.slot ? ' active' : ''}`);
      if (s.species) {
        b.appendChild(this.face(s.species, 'pm-face'));
        const t = el('span', 'pm-slot-text');
        t.append(el('span', 'pm-name', pokeName(s.species)), el('span', 'pm-sub', s.kind === 'free' ? TEXT.classes[DATA.species[s.species].class] : TEXT.partySlot[s.kind]));
        b.appendChild(t);
        if (s.item) b.appendChild(img(icon(`item:${s.item}`), 'pm-item'));
      } else b.append(el('span', 'pm-face empty', '+'), el('span', 'pm-sub', G.empty));
      b.addEventListener('click', () => { this.slot = k; this.form = ''; this.tab = s.species ? this.tab : 'pokemon'; this.draw(); });
      list.appendChild(b);
    });
    // ---- the summary
    const s = this.party.slots[this.slot], page = el('div', 'box pm-page');
    const tabs = el('div', 'tabs');
    for (const [id, name] of [['pokemon', G.pick], ['kit', `${G.passive} · ${G.skill(1).replace(/ ?1/, '')}`], ['item', G.item]] as const) {
      const b = el('button', `tab${this.tab === id ? ' active' : ''}`, name);
      b.disabled = id !== 'pokemon' && !s.species;
      b.addEventListener('click', () => { this.tab = id; this.draw(); });
      tabs.appendChild(b);
    }
    page.appendChild(tabs);
    if (s.species) page.appendChild(this.summary(s.species));
    const body = el('div', 'pm-body');
    if (this.tab === 'pokemon' || !s.species) this.pickPokemon(body); else if (this.tab === 'kit') this.pickKit(body, s.species); else this.pickItem(body);
    page.appendChild(body);
    this.info = el('div', 'pm-info', '');
    page.appendChild(this.info);
    const grid = el('div', 'pm-grid');
    grid.append(list, page);
    const reset = el('button', 'box btn', G.reset);
    reset.addEventListener('click', () => { const d = defaultParty(); this.party.slots = d.slots; this.party.picks = {}; this.slot = 0; this.save(); this.draw(); });
    const foot = el('div', 'pm-foot');
    foot.appendChild(reset);
    root.append(head, grid, foot);
  }

  private tell(name: string, text: string) { if (this.info) { this.info.innerHTML = ''; this.info.append(el('b', '', `${name}  `), document.createTextNode(text)); } }

  /** The top of the summary: the line it evolves along, its cost and squad. */
  private summary(species: string) {
    const G = TEXT.g.party, r = el('div', 'pm-summary'), line = DATA.species[species].line;
    const chain = el('div', 'pm-chain');
    const forms = species === 'eevee' ? ['eevee', ...EEVEELUTIONS] : line;
    forms.forEach((f, k) => {
      if (k && species !== 'eevee') chain.appendChild(el('span', 'pm-arrow', '▶'));
      const c = el('span', 'pm-form');
      c.title = `${pokeName(f)}${DATA.species[f].stage === 'first' || DATA.species[f].stage === 'single' ? '' : ` · ${G.needs} ${evolveTier(f)}`}`;
      c.appendChild(this.face(f, 'pm-form-face'));
      chain.appendChild(c);
    });
    const last = line[line.length - 1], mega = MEGA_OF[last];
    if (mega) { chain.appendChild(el('span', 'pm-arrow mega', '▶')); const c = el('span', 'pm-form mega'); c.title = pokeName(mega.to); c.appendChild(this.face(mega.to, 'pm-form-face')); chain.appendChild(c); }
    const st = STATS[species], t = DATA.combat.squadSize[DATA.species[species].stage];
    const text = el('div', 'pm-sumtext');
    const hero = !!DATA.species[species].hero;
    text.append(el('span', 'pm-name', pokeName(species)), el('span', 'pm-sub', `${TEXT.classes[DATA.species[species].class]}${hero ? '' : ` · ${G.squadOf(t)}`}`));
    if (st?.cost) { const c = el('span', 'pm-cost'); c.append(img(icon('berry'), 'tip-res-icon'), document.createTextNode(String(st.cost))); text.appendChild(c); }
    const id = el('div', 'pm-id'), words = el('div');
    words.append(text, el('div', 'pm-role', TEXT.g.home.roles[DATA.species[species].hero ? 'hero' : DATA.species[species].class] ?? ''));
    id.append(this.face(species, 'pm-hero'), words);
    r.append(id, chain);
    return r;
  }

  private pickPokemon(body: HTMLElement) {
    const G = TEXT.g.party, s = this.party.slots[this.slot], used = new Set(this.party.slots.map((q) => q.species).filter(Boolean) as string[]);
    if (this.slot === 0) body.appendChild(el('div', 'pm-sub', G.needWorker));
    const order = ['worker', 'tank', 'bruiser', 'ranged', 'supporter', 'assassin', 'none', 'hero'], all = partyChoices(s.kind);
    for (const cls of order) {
      const list = all.filter((k) => DATA.species[k].class === cls);
      if (!list.length) continue;
      const row = el('div', 'pm-class');
      row.appendChild(el('span', 'label', TEXT.classes[cls]));
      const g = el('div', 'pm-box');
      for (const k of list) {
        const b = el('button', `pm-mon${s.species === k ? ' active' : ''}${used.has(k) && s.species !== k ? ' used' : ''}`);
        b.append(this.face(k, 'pm-mon-face'), el('span', 'pm-mon-name', pokeName(k)));
        b.addEventListener('pointerenter', () => this.tell(pokeName(k), DATA.species[k].evolves.length ? `${G.evolvesTo}: ${DATA.species[k].evolves.map(pokeName).join(', ')}` : ''));
        b.addEventListener('click', () => {
          const at = this.party.slots.findIndex((q) => q.species === k);
          if (at >= 0 && at !== this.slot) { if (this.party.slots[at].kind !== 'free' || s.kind !== 'free') return; const o = this.party.slots[at]; [o.species, s.species] = [s.species, o.species]; [o.item, s.item] = [s.item, o.item]; } else { if (s.species !== k && MEGA_ITEMS.has(s.item ?? '')) s.item = null; s.species = k; }
          this.form = ''; this.save(); this.draw();
        });
        g.appendChild(b);
      }
      row.appendChild(g);
      body.appendChild(row);
    }
    if (s.species) this.kitWords(body, s.species);
    if (s.kind === 'free' && s.species) {
      const b = el('button', 'box btn', G.remove);
      b.addEventListener('click', () => { s.species = null; s.item = null; this.save(); this.draw(); });
      body.appendChild(b);
    }
  }

  /** What the chosen Pokémon can do, in words: its passive and skills as picked (tap to change them). */
  private kitWords(body: HTMLElement, species: string) {
    const G = TEXT.g.party, def = KITS[species];
    if (!def) return;
    const pick = this.party.picks[species] ?? [], g = el('div', 'pm-kit');
    const add = (label: string, id: string | undefined, skill: boolean) => {
      if (!id) return;
      const t = (skill ? TEXT.g.skills[id] : TEXT.g.passives[id]) ?? [id, ''], r = el('button', 'pm-kit-row pm-opt'), tx = el('span', 'pm-opt-text');
      r.appendChild(img(icon(skill ? skillIcon(id) : 'star'), 'pm-opt-icon'));
      tx.append(el('span', 'pm-sub', label), el('span', 'pm-opt-name', t[0]), el('span', 'pm-opt-tip', t[1]));
      r.appendChild(tx);
      r.addEventListener('click', () => { this.tab = 'kit'; this.draw(); });
      g.appendChild(r);
    };
    add(G.passive, def.passives[pick[0] ?? 0], false);
    def.skills.forEach((o, k) => add(k === 3 ? G.ultimate : G.skill(k + 1), o[pick[k + 1] ?? 0], true));
    body.append(el('div', 'cap', TEXT.g.home.whatItDoes), g);
  }

  private pickKit(body: HTMLElement, species: string) {
    const G = TEXT.g.party;
    if (species === 'eevee') {
      const row = el('div', 'pm-forms');
      for (const f of ['eevee', ...EEVEELUTIONS]) { const b = el('button', `pm-form-btn${(this.form || 'eevee') === f ? ' active' : ''}`); b.title = pokeName(f); b.appendChild(this.face(f, 'pm-form-face')); b.addEventListener('click', () => { this.form = f; this.draw(); }); row.appendChild(b); }
      body.append(row, el('div', 'pm-sub', `${pokeName(this.form || 'eevee')} · ${TEXT.classes[DATA.species[this.form || 'eevee'].class]}`));
    }
    const kit = this.form || species, def = KITS[kit];
    if (!def) return;
    const pick = (this.party.picks[kit] ??= [0, 0, 0, 0, 0]);
    const group = (label: string, k: number, opts: string[], skill: boolean) => {
      if (!opts.length) return;
      const r = el('div', 'pm-row');
      r.appendChild(el('span', 'label', label));
      const g = el('div', 'pm-opts');
      opts.forEach((id, o) => {
        const t = (skill ? TEXT.g.skills[id] : TEXT.g.passives[id]) ?? [id, ''], on = (pick[k] ?? 0) === o;
        const b = el('button', `pm-opt${on ? ' active' : ''}`);
        if (skill) b.appendChild(img(icon(skillIcon(id)), 'pm-opt-icon'));
        const tx = el('span', 'pm-opt-text');
        tx.append(el('span', 'pm-opt-name', t[0]), el('span', 'pm-opt-tip', `${t[1]}${skill ? ` ${skillNotes(id).join(' ')}.` : ''}`));
        b.appendChild(tx);
        b.addEventListener('click', () => { pick[k] = o; this.save(); this.draw(); });
        g.appendChild(b);
      });
      r.appendChild(g);
      body.appendChild(r);
    };
    group(G.passive, 0, def.passives, false);
    def.skills.forEach((o, k) => group(k === 3 ? G.ultimate : G.skill(k + 1), k + 1, o, true));
    if (def.mega) { const t = TEXT.g.passives[def.mega]; body.appendChild(el('div', 'pm-sub', `Mega: ${t[0]}. ${t[1]}`)); }
  }

  private pickItem(body: HTMLElement) {
    const G = TEXT.g.party, s = this.party.slots[this.slot], g = el('div', 'pm-items');
    const last = DATA.species[s.species!].line.at(-1)!, own = MEGA_OF[last]?.item;
    const add = (id: string | null, name: string, tip: string) => {
      const b = el('button', `pm-opt item${s.item === id ? ' active' : ''}`);
      b.append(img(icon(id ? `item:${id}` : 'back'), 'pm-opt-icon'));
      const tx = el('span', 'pm-opt-text');
      tx.append(el('span', 'pm-opt-name', name), el('span', 'pm-opt-tip', tip));
      b.appendChild(tx);
      b.addEventListener('click', () => { s.item = id; this.save(); this.draw(); });
      g.appendChild(b);
    };
    add(null, G.noItem, '');
    if (own) add(own, ...(TEXT.g.items[own] as [string, string]));
    for (const id of ITEM_ORDER) if (!MEGA_ITEMS.has(id)) add(id, ...(TEXT.g.items[id] as [string, string]));
    body.appendChild(g);
  }
}
const MEGA_ITEMS = new Set(Object.values(MEGA_OF).map((m) => m.item));
