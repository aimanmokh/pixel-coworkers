import { orientationFor, streetSide } from '../../core/layout-doc/orient';
import type { LayoutDoc, Rotation, Side } from '../../core/layout-doc/types';
import { button, el, roveFocus } from './dom';
import { icon, type IconName } from './icons';
import { planThumb } from './plan-thumb';
import { TOOL_KEYS, type EditorTool } from './shortcuts';

/**
 * The tool rail down the left of the stage: the nine tools with their keys, the building's turn on
 * its site (a small street-side picker), undo and redo with what they would undo in the tooltip,
 * and the shortcuts sheet. A role="toolbar" with roving focus: Tab lands on the active tool, the
 * arrows move along the rail.
 */

export interface ToolInfo {
  readonly id: EditorTool;
  readonly label: string;
  readonly icon: IconName;
  /** What the tool does, for the status line. */
  readonly hint: string;
}

export const TOOLS: readonly ToolInfo[] = [
  { id: 'select', label: 'Select', icon: 'select', hint: 'Click a piece or a room to select it. Shift-click adds. Drag to move.' },
  { id: 'footprint', label: 'Building', icon: 'footprint', hint: 'Drag out the building, or drag its edges to resize it.' },
  { id: 'room', label: 'Rooms', icon: 'room', hint: 'Drag a rectangle to make a room. Click one to name it.' },
  { id: 'wall', label: 'Walls', icon: 'wall', hint: 'Drag along tiles to build a wall. Alt-drag erases.' },
  { id: 'door', label: 'Doorways', icon: 'door', hint: 'Click a wall to cut a doorway. Click again to close it.' },
  { id: 'window', label: 'Windows', icon: 'window', hint: 'Click or drag along an outside wall to add a window. Alt-click removes one.' },
  { id: 'floor', label: 'Floors', icon: 'floor', hint: 'Click a room to paint its floor with the inspector\'s finish.' },
  { id: 'furniture', label: 'Furniture', icon: 'furniture', hint: 'Pick a piece in the catalog, then click the floor. R rotates it.' },
  { id: 'entrance', label: 'Entrance', icon: 'entrance', hint: 'Click a tile on the street side for the front door.' },
];

export interface ToolbarHandlers {
  tool(id: EditorTool): void;
  undo(): void;
  redo(): void;
  turn(orientation: Rotation): void;
  help(): void;
  /** The draft, for the picture of the plan in the street-side picker. */
  plan(): LayoutDoc;
}

export interface ToolbarState {
  readonly active: string;
  readonly undo: string | null;
  readonly redo: string | null;
  readonly orientation: Rotation;
}

const SIDE_NAMES: Readonly<Record<Side, string>> = { north: 'Top', east: 'Right', south: 'Bottom', west: 'Left' };
const COMPASS: Readonly<Record<string, Side>> = { ArrowUp: 'north', ArrowRight: 'east', ArrowDown: 'south', ArrowLeft: 'west' };

/** The street-side picker is laid out like a compass round the plan: an arrow picks the side it points at. */
export function compassSide(key: string): Side | null {
  return COMPASS[key] ?? null;
}

/** "Undo: move desk (facing the camera). Ctrl+Z" (the label may hold brackets of its own). */
export function undoTitle(verb: 'Undo' | 'Redo', label: string, keys: string): string {
  return `${verb}: ${label.toLowerCase()}. ${keys}`;
}

function railButton(label: string, name: IconName, key: string | null, onClick: () => void): HTMLButtonElement {
  const b = button(label, onClick, { className: 'ed-tool', title: key ? `${label} (${key})` : label, attrs: { 'aria-label': label } }, icon(name), key ? el('span', { className: 'ed-tool-key', textContent: key, attrs: { 'aria-hidden': 'true' } }) : null);
  b.tabIndex = -1;
  return b;
}

export class Toolbar {
  readonly node: HTMLElement;
  private readonly tools = new Map<EditorTool, HTMLButtonElement>();
  private readonly undoButton: HTMLButtonElement;
  private readonly redoButton: HTMLButtonElement;
  private readonly turnButton: HTMLButtonElement;
  private readonly sides: HTMLElement;
  private readonly sideButtons = new Map<Side, HTMLButtonElement>();
  /** The middle of the compass: the plan from above, so Top and Right mean something. */
  private readonly hub = el('span', { className: 'ed-sides-hub', attrs: { 'aria-hidden': 'true' } });

  constructor(private readonly h: ToolbarHandlers) {
    for (const t of TOOLS) this.tools.set(t.id, railButton(t.label, t.icon, TOOL_KEYS[t.id], () => h.tool(t.id)));
    this.turnButton = railButton('Turn the building', 'building', 'O', () => this.toggleSides());
    this.turnButton.setAttribute('aria-haspopup', 'true');
    this.turnButton.setAttribute('aria-expanded', 'false');
    this.undoButton = railButton('Undo', 'undo', null, () => h.undo());
    this.redoButton = railButton('Redo', 'redo', null, () => h.redo());
    this.sides = this.sidePicker();
    const rail = el('div', { className: 'ed-rail', attrs: { role: 'toolbar', 'aria-label': 'Editing tools', 'aria-orientation': 'vertical' } },
      ...this.tools.values(), el('hr', { className: 'ed-rail-gap' }), this.turnButton, el('hr', { className: 'ed-rail-gap' }), this.undoButton, this.redoButton,
      el('hr', { className: 'ed-rail-gap' }), railButton('Keyboard shortcuts', 'help', '?', () => h.help()));
    rail.addEventListener('keydown', (e) => roveFocus(rail, '.ed-tool', e, 'y') && e.preventDefault());
    rail.addEventListener('focusin', (e) => this.roveTo(e.target as HTMLElement));
    this.node = el('nav', { className: 'ed-toolbar', attrs: { 'aria-label': 'Tools' } }, rail, this.sides);
  }

  render(s: ToolbarState): void {
    for (const [id, b] of this.tools) b.setAttribute('aria-pressed', String(id === s.active));
    this.undoButton.disabled = s.undo === null;
    this.undoButton.title = s.undo ? undoTitle('Undo', s.undo, 'Ctrl+Z') : 'Nothing to undo';
    this.redoButton.disabled = s.redo === null;
    this.redoButton.title = s.redo ? undoTitle('Redo', s.redo, 'Ctrl+Y') : 'Nothing to redo';
    const street = streetSide(s.orientation);
    for (const [side, b] of this.sideButtons) b.setAttribute('aria-pressed', String(side === street));
    if (!this.node.contains(document.activeElement)) this.roveTo(this.tools.get(s.active as EditorTool) ?? this.tools.get('select')!);
  }

  /** Focus the active tool (the editor opening, or F6 cycling). */
  focus(): void {
    (this.node.querySelector<HTMLElement>('.ed-tool[tabindex="0"]') ?? this.tools.get('select')!).focus();
  }

  /** Open or close the street-side picker; closing from inside it gives focus back to its button. */
  toggleSides(open = this.sides.hidden): void {
    const inside = this.sides.contains(document.activeElement);
    this.sides.hidden = !open;
    this.turnButton.setAttribute('aria-expanded', String(open));
    if (open) {
      this.hub.replaceChildren(planThumb(this.h.plan(), 60, 60));
      this.placeSides();
      document.addEventListener('pointerdown', this.outside, true);
      this.sides.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
      return;
    }
    document.removeEventListener('pointerdown', this.outside, true);
    if (inside) this.turnButton.focus();
  }

  /** Beside the turn button, centred on it, inside the rail's column. */
  private placeSides(): void {
    const nav = this.node.getBoundingClientRect();
    const at = this.turnButton.getBoundingClientRect();
    const height = this.sides.offsetHeight;
    const top = at.top + at.height / 2 - height / 2 - nav.top;
    this.sides.style.top = `${Math.max(0, Math.min(top, nav.height - height))}px`;
  }

  private readonly outside = (e: PointerEvent): void => {
    const t = e.target as Node;
    if (!this.sides.contains(t) && !this.turnButton.contains(t)) this.toggleSides(false);
  };

  private roveTo(target: HTMLElement): void {
    if (!target.classList.contains('ed-tool')) return;
    for (const b of this.node.querySelectorAll<HTMLElement>('.ed-tool')) b.tabIndex = b === target ? 0 : -1;
  }

  private sidePicker(): HTMLElement {
    const grid = el('div', { className: 'ed-sides' });
    const order: (Side | 'hub' | null)[] = [null, 'north', null, 'west', 'hub', 'east', null, 'south', null];
    for (const side of order) {
      if (side === 'hub') grid.append(this.hub);
      else if (side === null) grid.append(el('span', { className: 'ed-sides-gap', attrs: { 'aria-hidden': 'true' } }));
      else grid.append(this.sideButton(side));
    }
    const pop = el('div', { className: 'ed-pop ed-turn', hidden: true, attrs: { role: 'group', 'aria-label': 'Which side of the plan faces the street' } },
      el('b', { className: 'ed-pop-title', textContent: 'Street side' }), el('p', { className: 'ed-pop-note', textContent: 'Pick the side of this plan that faces the street. The plan stays as drawn; the building turns on its site and the entrance moves to the street.' }), grid);
    pop.addEventListener('keydown', (e) => this.pickerKey(e));
    return pop;
  }

  private sideButton(side: Side): HTMLButtonElement {
    const b = button(`${SIDE_NAMES[side]} of the plan faces the street`, () => (this.h.turn(orientationFor(side)), this.toggleSides(false)), { className: 'ed-side' }, el('span', { textContent: SIDE_NAMES[side] }));
    this.sideButtons.set(side, b);
    return b;
  }

  /** Esc or O closes the picker; the arrows move round the compass. */
  private pickerKey(e: KeyboardEvent): void {
    if (e.key === 'Escape' || ((e.key === 'o' || e.key === 'O') && !e.ctrlKey && !e.metaKey && !e.altKey)) {
      e.preventDefault();
      e.stopPropagation();
      return this.toggleSides(false);
    }
    const side = compassSide(e.key);
    if (side) {
      e.preventDefault();
      this.sideButtons.get(side)?.focus();
    }
  }
}
