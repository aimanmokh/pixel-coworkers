import type { LayoutIssue } from '../core/layout-file';
import { PIECE_KINDS, PIECES, type PieceGroup, type PieceKind } from '../core/pieces';
import { FLOOR_FINISHES } from '../core/plan-derive';
import { drawSpriteFit } from './atlas';
import './layout-editor.css';

/**
 * The layout editor's side panel: a palette of furniture (drawn with the office's own sprites),
 * the selected piece, the floor picker, the problems list and the actions. It only renders state
 * and reports clicks; layout-editor.ts decides what they do.
 */

export interface PanelHandlers {
  pick(kind: PieceKind): void;
  remove(): void;
  chairs(on: boolean): void;
  room(name: string): void;
  floor(sprite: string): void;
  issue(index: number): void;
  undo(): void;
  exportJson(): void;
  importFile(file: File): void;
  importText(text: string): void;
  cancel(): void;
  save(): void;
}

export interface PanelState {
  readonly placing: PieceKind | null;
  readonly selected: { readonly kind: PieceKind; readonly x: number; readonly y: number; readonly chairs: boolean } | null;
  readonly rooms: readonly string[];
  readonly room: string;
  readonly floor: string;
  readonly issues: readonly LayoutIssue[];
  readonly canUndo: boolean;
  readonly dirty: boolean;
  readonly confirmCancel: boolean;
  readonly status: string;
}

const GROUPS: readonly [PieceGroup, string][] = [['work', 'Work'], ['station', 'Stations'], ['meeting', 'Meeting'], ['break', 'Breaks'], ['decor', 'Decor']];
const FLOOR_NAMES: Readonly<Record<string, string>> = {
  'iso-floor-oak': 'Oak', 'iso-floor-terrazzo': 'Terrazzo', 'iso-floor-vinyl': 'Vinyl', 'iso-floor-carpet-forest': 'Forest carpet',
  'iso-floor-carpet-sage': 'Sage carpet', 'iso-floor-carpet-warm': 'Warm carpet', 'iso-floor-deck': 'Decking',
};

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

function preview(sprite: string, w: number, h: number): HTMLCanvasElement {
  const c = el('canvas', { width: w, height: h });
  c.setAttribute('aria-hidden', 'true');
  drawSpriteFit(c.getContext('2d')!, sprite, w, h);
  return c;
}

function paletteSection(h: PanelHandlers): { node: HTMLElement; buttons: Map<PieceKind, HTMLButtonElement> } {
  const buttons = new Map<PieceKind, HTMLButtonElement>();
  const node = el('section', { className: 'le-palette' }, el('h3', { textContent: 'Add furniture' }));
  for (const [group, title] of GROUPS) {
    const grid = el('div', { className: 'le-grid' });
    for (const kind of PIECE_KINDS.filter((k) => PIECES[k].group === group)) {
      const b = el('button', { type: 'button', className: 'le-piece', title: `Place a ${PIECES[kind].label.toLowerCase()}` }, preview(PIECES[kind].sprite, 44, 36), el('span', { textContent: PIECES[kind].label }));
      b.addEventListener('click', () => h.pick(kind));
      buttons.set(kind, b);
      grid.append(b);
    }
    node.append(el('h4', { textContent: title }), grid);
  }
  return { node, buttons };
}

function floorSection(h: PanelHandlers): { node: HTMLElement; select: HTMLSelectElement; swatches: Map<string, HTMLButtonElement> } {
  const select = el('select', { className: 'le-select', id: 'le-room' });
  select.addEventListener('change', () => h.room(select.value));
  const swatches = new Map<string, HTMLButtonElement>();
  const row = el('div', { className: 'le-swatches' });
  for (const sprite of Object.keys(FLOOR_FINISHES)) {
    const b = el('button', { type: 'button', className: 'le-swatch', title: FLOOR_NAMES[sprite] ?? sprite }, preview(sprite, 34, 20));
    b.setAttribute('aria-label', `${FLOOR_NAMES[sprite] ?? sprite} floor`);
    b.addEventListener('click', () => h.floor(sprite));
    swatches.set(sprite, b);
    row.append(b);
  }
  const label = el('label', { htmlFor: 'le-room', textContent: 'Room' });
  return { node: el('section', { className: 'le-floor' }, el('h3', { textContent: 'Floor' }), el('div', { className: 'le-row' }, label, select), row), select, swatches };
}

function button(text: string, onClick: () => void, className = 'snap'): HTMLButtonElement {
  const b = el('button', { type: 'button', className, textContent: text });
  b.addEventListener('click', onClick);
  return b;
}

function importControls(h: PanelHandlers): { node: HTMLElement; paste: HTMLElement } {
  const file = el('input', { type: 'file', accept: 'application/json,.json', hidden: true });
  file.addEventListener('change', () => {
    if (file.files?.[0]) h.importFile(file.files[0]);
    file.value = '';
  });
  const text = el('textarea', { className: 'le-paste-text', rows: 4, placeholder: 'Paste a layout JSON here' });
  text.setAttribute('aria-label', 'Layout JSON');
  const paste = el('div', { className: 'le-paste', hidden: true }, text, button('Load', () => h.importText(text.value)));
  const toggle = (): void => {
    paste.hidden = !paste.hidden;
    if (!paste.hidden) text.focus();
  };
  return { node: el('div', { className: 'le-row' }, file, button('Import file', () => file.click()), button('Paste JSON', toggle), button('Export', () => h.exportJson())), paste };
}

export class LayoutPanel {
  private readonly buttons: Map<PieceKind, HTMLButtonElement>;
  private readonly selection = el('section', { className: 'le-selection' });
  private readonly floor: ReturnType<typeof floorSection>;
  private readonly problems = el('section', { className: 'le-problems' });
  private readonly status = el('p', { className: 'le-status' });
  private readonly undoButton: HTMLButtonElement;
  private readonly saveButton: HTMLButtonElement;
  private readonly cancelButton: HTMLButtonElement;
  private readonly paste: HTMLElement;

  constructor(private readonly root: HTMLElement, private readonly h: PanelHandlers) {
    const palette = paletteSection(h);
    this.buttons = palette.buttons;
    this.floor = floorSection(h);
    const io = importControls(h);
    this.paste = io.paste;
    this.undoButton = button('Undo', () => h.undo());
    this.cancelButton = button('Cancel', () => h.cancel());
    this.saveButton = button('Save', () => h.save(), 'snap le-save');
    this.status.setAttribute('aria-live', 'polite');
    const head = el('header', {}, el('b', { textContent: 'Edit office' }), el('span', { textContent: 'Click a piece, drag to move · arrows nudge · Del removes · Ctrl+Z undoes · E or Esc closes' }));
    const actions = el('footer', {}, io.node, io.paste, el('div', { className: 'le-row le-final' }, this.undoButton, this.cancelButton, this.saveButton), this.status);
    root.replaceChildren(head, el('div', { className: 'le-scroll' }, this.selection, this.problems, this.floor.node, palette.node), actions);
  }

  render(s: PanelState): void {
    for (const [kind, b] of this.buttons) b.setAttribute('aria-pressed', String(s.placing === kind));
    this.renderSelection(s);
    this.renderFloor(s);
    this.renderProblems(s.issues);
    this.undoButton.disabled = !s.canUndo;
    this.saveButton.disabled = !s.dirty;
    this.saveButton.setAttribute('aria-disabled', String(s.issues.length > 0));
    this.cancelButton.textContent = s.confirmCancel ? 'Discard changes?' : 'Cancel';
    this.status.textContent = s.status;
  }

  hidePaste(): void {
    this.paste.hidden = true;
  }

  focusProblems(): void {
    this.problems.querySelector<HTMLElement>('button')?.focus();
  }

  private renderSelection(s: PanelState): void {
    const p = s.selected;
    if (!p) {
      const hint = s.placing ? `Click the floor to place the ${PIECES[s.placing].label.toLowerCase()} (Esc to stop).` : 'Click a piece in the office to select it.';
      return this.selection.replaceChildren(el('h3', { textContent: 'Selected' }), el('p', { className: 'le-muted', textContent: hint }));
    }
    const spec = PIECES[p.kind];
    const kids: Node[] = [el('h3', { textContent: 'Selected' }), el('p', {}, el('b', { textContent: spec.label }), ` at ${p.x}, ${p.y}`)];
    if (spec.seats === 'optional') {
      const box = el('input', { type: 'checkbox', checked: p.chairs, id: 'le-chairs' });
      box.addEventListener('change', () => this.h.chairs(box.checked));
      kids.push(el('label', { className: 'le-check', htmlFor: 'le-chairs' }, box, ' Chairs for hired agents'));
    }
    kids.push(el('p', { className: 'le-muted', textContent: 'No other orientation for this sprite, so it cannot be rotated.' }));
    kids.push(button('Delete', () => this.h.remove(), 'snap le-danger'));
    this.selection.replaceChildren(...kids);
  }

  private renderFloor(s: PanelState): void {
    const select = this.floor.select;
    if (select.options.length !== s.rooms.length) select.replaceChildren(...s.rooms.map((r) => el('option', { value: r, textContent: r })));
    select.value = s.room;
    for (const [sprite, b] of this.floor.swatches) b.setAttribute('aria-pressed', String(sprite === s.floor));
  }

  private renderProblems(issues: readonly LayoutIssue[]): void {
    if (issues.length === 0) return this.problems.replaceChildren(el('p', { className: 'le-ok', textContent: '✓ Everyone can get to work: this office is good to save.' }));
    const items = issues.slice(0, 12).map((issue, i) => {
      const b = button(issue.message, () => this.h.issue(i), 'le-issue');
      return el('li', {}, b);
    });
    const more = issues.length > 12 ? [el('p', { className: 'le-muted', textContent: `…and ${issues.length - 12} more.` })] : [];
    this.problems.replaceChildren(el('h3', { textContent: `Problems (${issues.length})` }), el('ul', {}, ...items), ...more);
  }
}
