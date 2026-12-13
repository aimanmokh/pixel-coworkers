import { orientationFor, streetSide } from '../../core/layout-doc/orient';
import type { Rotation, Side } from '../../core/layout-doc/types';
import { button, el, roveFocus } from './dom';
import { icon, type IconName } from './icons';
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
  { id: 'window', label: 'Windows', icon: 'window', hint: 'Click an outside wall to add a window.' },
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
}

export interface ToolbarState {
  readonly active: string;
  readonly undo: string | null;
  readonly redo: string | null;
  readonly orientation: Rotation;
}

const SIDE_NAMES: Readonly<Record<Side, string>> = { north: 'Top', east: 'Right', south: 'Bottom', west: 'Left' };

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
    this.undoButton.title = s.undo ? `Undo ${s.undo.toLowerCase()} (Ctrl+Z)` : 'Nothing to undo';
    this.redoButton.disabled = s.redo === null;
    this.redoButton.title = s.redo ? `Redo ${s.redo.toLowerCase()} (Ctrl+Y)` : 'Nothing to redo';
    const street = streetSide(s.orientation);
    for (const [side, b] of this.sideButtons) b.setAttribute('aria-pressed', String(side === street));
    if (!this.node.contains(document.activeElement)) this.roveTo(this.tools.get(s.active as EditorTool) ?? this.tools.get('select')!);
  }

  /** Focus the active tool (the editor opening, or F6 cycling). */
  focus(): void {
    (this.node.querySelector<HTMLElement>('.ed-tool[tabindex="0"]') ?? this.tools.get('select')!).focus();
  }

  toggleSides(open = this.sides.hidden): void {
    this.sides.hidden = !open;
    this.turnButton.setAttribute('aria-expanded', String(open));
    if (open) this.sides.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
  }

  private roveTo(target: HTMLElement): void {
    if (!target.classList.contains('ed-tool')) return;
    for (const b of this.node.querySelectorAll<HTMLElement>('.ed-tool')) b.tabIndex = b === target ? 0 : -1;
  }

  private sidePicker(): HTMLElement {
    const grid = el('div', { className: 'ed-sides' });
    const order: (Side | 'hub' | null)[] = [null, 'north', null, 'west', 'hub', 'east', null, 'south', null];
    for (const side of order) {
      if (side === null || side === 'hub') {
        grid.append(el('span', { className: side === 'hub' ? 'ed-sides-hub' : 'ed-sides-gap', attrs: { 'aria-hidden': 'true' } }));
        continue;
      }
      const b = button(`${SIDE_NAMES[side]} of the plan faces the street`, () => (this.h.turn(orientationFor(side)), this.toggleSides(false)), { className: 'ed-side' }, el('span', { textContent: SIDE_NAMES[side] }));
      this.sideButtons.set(side, b);
      grid.append(b);
    }
    const pop = el('div', { className: 'ed-pop ed-turn', hidden: true, attrs: { role: 'group', 'aria-label': 'Which side of the plan faces the street' } },
      el('b', { className: 'ed-pop-title', textContent: 'Street side' }), el('p', { className: 'ed-pop-note', textContent: 'The plan stays as drawn; the building turns on its site and the entrance moves to the street.' }), grid);
    pop.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') return e.stopPropagation(), this.toggleSides(false), this.turnButton.focus();
      if (roveFocus(pop, '.ed-side', e, 'both')) e.preventDefault();
    });
    return pop;
  }
}
