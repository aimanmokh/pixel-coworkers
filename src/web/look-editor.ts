import { CAST_OPTIONS, type LookChoice } from '../core/cast';
import type { Pose } from './person';
import type { AnimeLook } from './anime/types';
import { asBody, extraFits, ownColours, styleOptions, wearOptions, type LookOption } from './look-anime';
import { animeOf, drawLookPreview, type Dressed } from './anime-life/stage';
import { BOTTOMS, HAIRS, OUTERS, SCARVES, SHOES, SKINS, TEAM_HUES, withChoice, type Look, type Pair } from './people/look';

/**
 * "Look" panel: choose how a project's lead, or the boss, looks (hair, skin, outfit, colours, accessories),
 * with a live preview. Saving writes the project's entry in cast.json; Reset removes it so the
 * generated look comes back. Built from DOM nodes only (no HTML strings).
 */

export interface LookTarget {
  readonly sid: string;
  /** The project the look is for, or null for the boss. */
  readonly project: string | null;
  /** Their first name: who is drawn as a man or a woman follows it, unless picked. */
  readonly name: string | null;
  /** The generated look, before any choice. */
  readonly base: Look;
  /** The project's current choice, if any. */
  readonly choice: LookChoice | undefined;
}

export interface LookEditorActions {
  readonly save: (project: string | null, choice: LookChoice | null) => Promise<void>;
}

const PREVIEW_SCALE = 4;
const POSE: Pose = { dir: 'down', step: 0, seated: false, arms: 'down', frame: 0, headDown: false, lift: 0, blink: false, face: 'happy' };

type Field = keyof LookChoice;
/** No swatch is marked. */
const NOTHING: Pair = ['', ''];

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

export class LookEditor {
  private target: LookTarget | null = null;
  private choice: LookChoice = {};
  private readonly title: HTMLElement;
  private readonly preview: HTMLCanvasElement;
  private readonly rows: HTMLElement;
  private readonly status: HTMLElement;

  constructor(
    private readonly root: HTMLElement,
    private readonly actions: LookEditorActions,
  ) {
    this.title = root.querySelector<HTMLElement>('[data-look-title]')!;
    this.preview = root.querySelector<HTMLCanvasElement>('[data-look-preview]')!;
    this.rows = root.querySelector<HTMLElement>('[data-look-rows]')!;
    this.status = root.querySelector<HTMLElement>('[data-look-status]')!;
    root.querySelector('[data-look-close]')?.addEventListener('click', () => this.close());
    root.querySelector('[data-look-save]')?.addEventListener('click', () => void this.commit(this.choice));
    root.querySelector('[data-look-reset]')?.addEventListener('click', () => void this.commit(null));
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && this.target) this.close();
    });
  }

  open(target: LookTarget): void {
    this.target = target;
    this.choice = { ...(target.choice ?? {}) };
    this.title.textContent = target.project === null ? 'Your look' : `Look for ${target.project}`;
    this.status.textContent = target.project === null ? 'You, the boss. Press B to walk around the office.' : 'Every session in this project will look like this.';
    this.root.hidden = false;
    this.render();
  }

  close(): void {
    this.target = null;
    this.root.hidden = true;
  }

  isOpen(): boolean {
    return this.target !== null;
  }

  /** Redraw the preview (call each frame while open so the blink and idle keep moving). */
  tick(now: number): void {
    if (!this.target) return;
    const ctx = this.preview.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.preview.width, this.preview.height);
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(PREVIEW_SCALE, 0, 0, PREVIEW_SCALE, 0, 0);
    drawLookPreview(ctx, this.dressed(this.target), POSE, now, this.preview.width / PREVIEW_SCALE / 2, this.preview.height / PREVIEW_SCALE - 2);
  }

  private dressed({ sid, name, base }: LookTarget): Dressed {
    return { sid, name, look: withChoice(base, this.choice), choice: this.choice };
  }

  private async commit(choice: LookChoice | null): Promise<void> {
    if (!this.target) return;
    const empty = choice !== null && Object.keys(choice).length === 0;
    this.status.textContent = 'Saving…';
    try {
      await this.actions.save(this.target.project, empty ? null : choice);
      this.close();
    } catch (e: unknown) {
      this.status.textContent = e instanceof Error ? e.message : 'Saving failed.';
    }
  }

  private set<F extends Field>(field: F, value: LookChoice[F]): void {
    const { style, wear, ...rest } = this.choice;
    const kept = { ...rest, ...(style && field !== 'hair' ? { style } : {}), ...(wear && field !== 'outfit' ? { wear } : {}) };
    this.choice = { ...kept, [field]: value };
    this.render();
  }

  private render(): void {
    if (!this.target) return;
    const who = this.dressed(this.target);
    const { look } = who;
    const anime = animeOf(who);
    const bottom = anime && !ownColours(anime) && this.choice.bottom === undefined ? NOTHING : look.bottom;
    const shoe = anime && !ownColours(anime) && this.choice.shoe === undefined ? '' : look.shoe;
    const scarf = look.hair === 'tudung';
    this.rows.replaceChildren(
      ...(anime ? this.animeRows(anime) : this.classicRows(look)),
      this.swatches(scarf ? 'Scarf' : 'Hair colour', 'hairColour', scarf ? SCARVES : HAIRS, look.hairColour),
      this.swatches('Skin', 'skin', SKINS, look.skin),
      this.named(this.target.project === null ? 'Main colour' : 'Team colour', 'team', TEAM_HUES, (h) => h.top, look.top),
      this.named('Trousers', 'bottom', BOTTOMS, (p) => p, bottom),
      ...(look.outfit === 'blazer' ? [this.named('Jacket', 'outer', OUTERS, (p) => p, look.outer)] : []),
      this.swatches('Shoes', 'shoe', SHOES.map((s): Pair => [s, s]), [shoe, shoe]),
      this.extras(look, anime),
    );
  }

  private row(label: string): [HTMLElement, HTMLElement] {
    const row = el('div', 'look-row');
    const group = el('div', 'look-options');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', label);
    row.append(el('span', 'look-label', label), group);
    return [row, group];
  }

  private button(text: string, pressed: boolean, onClick: () => void, colour?: string): HTMLButtonElement {
    const b = el('button', colour ? 'look-swatch' : 'look-word', colour ? '' : text);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(pressed));
    if (colour) {
      b.style.background = colour;
      b.setAttribute('aria-label', text);
      b.title = text;
    }
    b.addEventListener('click', onClick);
    return b;
  }

  private classicRows(look: Look): HTMLElement[] {
    return [
      this.words('Build', 'build', CAST_OPTIONS.build, look.build),
      this.words('Outfit', 'outfit', CAST_OPTIONS.outfit, look.outfit),
      this.words('Hair', 'hair', CAST_OPTIONS.hair, look.hair),
    ];
  }

  private animeRows(now: AnimeLook): HTMLElement[] {
    const bodies = (['m', 'f'] as const).map((body): LookOption => ({ id: body, label: body === 'm' ? 'man' : 'woman', on: body === now.sex, choice: asBody(body, now, this.choice) }));
    return [this.options('Person', bodies), this.options('Hair', styleOptions(now, this.choice)), this.options('Outfit', wearOptions(now, this.choice))];
  }

  private options(label: string, options: readonly LookOption[]): HTMLElement {
    const [row, group] = this.row(label);
    const pick = (choice: LookChoice) => (): void => {
      this.choice = choice;
      this.render();
    };
    group.append(...options.map((o) => this.button(o.label, o.on, pick(o.choice))));
    return row;
  }

  private words<F extends 'build' | 'outfit' | 'hair'>(label: string, field: F, options: readonly NonNullable<LookChoice[F]>[], current: string): HTMLElement {
    const [row, group] = this.row(label);
    group.append(...options.map((o) => this.button(o, o === current, () => this.set(field, o))));
    return row;
  }

  private swatches(label: string, field: 'hairColour' | 'skin' | 'shoe', pairs: readonly Pair[], current: Pair): HTMLElement {
    const [row, group] = this.row(label);
    group.append(...pairs.map((p, i) => this.button(`${label} ${i + 1}`, p[0] === current[0], () => this.set(field, i), p[0])));
    return row;
  }

  private named<T, F extends 'team' | 'bottom' | 'outer'>(label: string, field: F, table: Readonly<Record<string, T>>, pairOf: (v: T) => Pair, current: Pair): HTMLElement {
    const [row, group] = this.row(label);
    group.append(
      ...Object.entries(table).map(([name, v]) => this.button(name, pairOf(v)[0] === current[0], () => this.set(field, name as LookChoice[F]), pairOf(v)[0])),
    );
    return row;
  }

  private extras(look: Look, anime: AnimeLook | null): HTMLElement {
    const [row, group] = this.row('Extras');
    const on = new Set(look.extras);
    group.append(
      ...CAST_OPTIONS.extras.filter((e) => anime === null || extraFits(e, anime)).map((e) =>
        this.button(e, on.has(e), () => {
          const now = CAST_OPTIONS.extras.filter((x) => on.has(x));
          this.set('extras', on.has(e) ? now.filter((x) => x !== e) : [...now, e]);
        }),
      ),
    );
    return row;
  }
}
