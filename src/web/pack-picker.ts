import { artOf, validateCharacters, type ArtStyle, type CharactersConfig } from '../core/sprite-pack';
import type { PackSummary } from './people/pack-loader';

/**
 * "Character art" row in the Look panel: Anime, Classic and every installed pack, with the chosen
 * pack's licence note. Choosing saves characters.json (applies to everyone, in every open view).
 * Also shows the non-blocking notice when a pack cannot be loaded. DOM nodes only, no HTML strings.
 */

export interface PackPickerActions {
  readonly list: () => Promise<PackSummary[]>;
  readonly current: () => unknown;
  readonly save: (doc: CharactersConfig) => Promise<void>;
}

const NOTICE_MS = 9000;

interface ArtChoice {
  readonly pack: string | null;
  readonly art?: ArtStyle;
}

/** The document with another choice of art: the scale stays, and a pack leaves the built-in choice as it was. */
export function withArt(prev: CharactersConfig | null, to: ArtChoice): CharactersConfig {
  const art = to.art ?? prev?.art;
  return { version: 1, pack: to.pack, ...(prev?.scale !== undefined ? { scale: prev.scale } : {}), ...(art ? { art } : {}) };
}

const sentence = (s: string): string => (/[.!?]$/.test(s) ? s : `${s}.`);

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

export class PackPicker {
  private packs: readonly PackSummary[] = [];
  private status = '';

  constructor(
    private readonly root: HTMLElement,
    private readonly actions: PackPickerActions,
  ) {}

  /** Re-read the installed packs (call when the panel opens). */
  async refresh(): Promise<void> {
    try {
      this.packs = await this.actions.list();
      this.status = '';
    } catch {
      this.packs = [];
      this.status = 'Could not list character packs.';
    }
    this.render();
  }

  render(): void {
    const config = validateCharacters(this.actions.current());
    const chosen = config?.pack ?? null;
    const art = chosen === null ? artOf(config) : null;
    const group = el('div', 'look-options');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Character art');
    group.append(
      this.choice('Anime', art === 'anime', { pack: null, art: 'anime' }),
      this.choice('Classic', art === 'classic', { pack: null, art: 'classic' }),
      ...this.packs.map((p) => this.choice(p.name, p.id === chosen, { pack: p.id })),
    );
    const row = el('div', 'look-row');
    row.append(el('span', 'look-label', 'Art (all)'), group);
    const active = this.packs.find((p) => p.id === chosen);
    const note = active ? `Licence: ${sentence(active.license)} While a pack is on, the choices below only change the built-in people.` : this.packs.length === 0 ? 'Drop a pack into ~/.bullpen/characters/<name>/ to use your own art.' : '';
    this.root.replaceChildren(row, ...(note || this.status ? [el('p', 'pack-note', this.status || note)] : []));
  }

  private choice(label: string, pressed: boolean, to: ArtChoice): HTMLButtonElement {
    const b = el('button', 'look-word', label);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(pressed));
    b.addEventListener('click', () => void this.pick(to));
    return b;
  }

  private async pick(to: ArtChoice): Promise<void> {
    try {
      await this.actions.save(withArt(validateCharacters(this.actions.current()), to));
      this.status = '';
    } catch (e: unknown) {
      this.status = e instanceof Error ? e.message : 'Saving failed.';
    }
    this.render();
  }
}

/** A short message at the bottom of the stage that never blocks the office; null hides it. */
export function showPackNotice(node: HTMLElement, message: string | null): void {
  node.textContent = message ?? '';
  node.hidden = message === null;
  if (message === null) return;
  const shown = message;
  window.setTimeout(() => {
    if (node.textContent === shown) node.hidden = true;
  }, NOTICE_MS);
}
