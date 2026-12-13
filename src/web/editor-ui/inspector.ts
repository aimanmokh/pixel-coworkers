import { setRoomProps, deleteRoom as deleteRoomOp, type RoomProps } from '../../core/editor/building-rooms';
import { propsCommand } from '../../core/editor/commands';
import { boundsOf, orientationFor, streetSide } from '../../core/layout-doc/orient';
import type { LayoutDoc, PieceDoc, RoomDoc, Rotation } from '../../core/layout-doc/types';
import { PIECES } from '../../core/pieces';
import { rectTiles } from '../../core/plan-derive';
import { rotateBuildingTo } from '../editor/tools/building-tools';
import { runOp } from '../editor/tools/common';
import { button, el } from './dom';
import type { EditorHost } from './host';
import { icon } from './icons';
import { field, floorSwatches, group, head, ROOM_TYPE_NAMES, roomTypeSelect, rotation, segmented, sprite, stat } from './inspector-parts';
import { nameError } from './manager-state';
import { optionsStamp, toolOptions } from './tool-options';

/**
 * The inspector: what is selected and what can be done to it. Nothing selected shows the active
 * building tool's options, or the building itself (size, which side faces the street, counts);
 * one piece shows its name, size, rotation, chairs, its own problems, Duplicate and Delete;
 * several pieces can be turned, duplicated or deleted together; a room shows its name, use and
 * floor. Every change is one command, so Ctrl+Z undoes it.
 */

const SIDES = [['north', 'Top'], ['east', 'Right'], ['south', 'Bottom'], ['west', 'Left']] as const;

export class Inspector {
  readonly node: HTMLElement;
  private readonly body: HTMLElement;
  private shown = '';

  constructor(private readonly host: EditorHost) {
    this.body = el('div', { className: 'ed-insp-body' });
    this.node = el('section', { className: 'ed-panel ed-inspector', attrs: { 'aria-labelledby': 'ed-insp-title' } }, this.body);
  }

  render(): void {
    const { api, building } = this.host;
    const doc = api.doc();
    const sel = api.selection();
    const pieces = doc.furniture.filter((p) => sel.pieces.has(p.id));
    const room = doc.rooms.find((r) => sel.rooms.has(r.id));
    const nothing = pieces.length === 0 && !room;
    const stamp = JSON.stringify([pieces, room, pieces.map((p) => api.issuesOf(p.id).length), nothing ? [api.tool(), optionsStamp(building), doc.orientation, doc.footprint, doc.rooms.length, doc.furniture.length, doc.name] : null]);
    if (stamp === this.shown) return;
    this.shown = stamp;
    const focused = (document.activeElement as HTMLElement | null)?.dataset.fid;
    const view = pieces.length === 1 ? this.piece(pieces[0]!) : pieces.length > 1 ? this.many(pieces) : room ? this.room(room) : (toolOptions(api.tool(), building) ?? this.building(doc));
    this.body.replaceChildren(...view);
    if (focused) this.body.querySelector<HTMLElement>(`[data-fid="${focused}"]`)?.focus();
  }

  private building(doc: LayoutDoc): HTMLElement[] {
    const b = boundsOf(doc.footprint);
    const desks = doc.furniture.filter((p) => p.kind === 'desk' || p.kind === 'deskBack').length;
    const street = streetSide(doc.orientation);
    return [
      head('Building', doc.name),
      el('dl', { className: 'ed-stats' }, stat('Size', `${b.x1 - b.x0 + 1} × ${b.y1 - b.y0 + 1} tiles`), stat('Rooms', String(doc.rooms.length)), stat('Desks', String(desks)), stat('Pieces', String(doc.furniture.length))),
      group('Street side of the plan', segmented('Street side', SIDES, street, (side) => rotateBuildingTo(this.host.api, orientationFor(side)), 'street')),
      el('p', { className: 'ed-hint', textContent: 'Click a piece or a room to edit it, or pick a piece from the catalog below.' }),
    ];
  }

  private piece(p: PieceDoc): HTMLElement[] {
    const { api } = this.host;
    const spec = PIECES[p.kind];
    const own = api.issuesOf(p.id);
    return [
      head(api.pieceName(p.id), spec.label, sprite(spec.sprite, 48, 40)),
      ...this.sizeField(p),
      this.turn(p.kind, p.rot ?? 0),
      ...(spec.seats === 'optional' ? [this.chairs(p)] : []),
      ...(own.length > 0 ? [el('ul', { className: 'ed-insp-issues' }, ...own.map((i) => el('li', {}, icon('warning', 12), el('span', { textContent: i.message }))))] : []),
      this.actions(1),
    ];
  }

  private many(pieces: readonly PieceDoc[]): HTMLElement[] {
    const kinds = [...new Set(pieces.map((p) => PIECES[p.kind].label))];
    const bad = pieces.filter((p) => this.host.api.issuesOf(p.id).length > 0).length;
    const rots = new Set(pieces.map((p) => p.rot ?? 0));
    return [
      head(`${pieces.length} pieces`, kinds.slice(0, 4).join(', ') + (kinds.length > 4 ? '…' : '')),
      pieces.some((p) => this.host.catalog.entry(p.kind).rotates) ? rotation(rots.size === 1 ? [...rots][0]! : null, (by) => this.host.api.rotate(by)) : fixed('These pieces do not turn.'),
      ...(bad > 0 ? [el('p', { className: 'ed-insp-issues', textContent: `${bad} of them ${bad === 1 ? 'has a problem' : 'have problems'}.` })] : []),
      this.actions(pieces.length),
    ];
  }

  /** Turn buttons for a piece the catalog says turns; a note for round, square or wall-bound ones. */
  private turn(kind: PieceDoc['kind'], rot: Rotation): HTMLElement {
    return this.host.catalog.entry(kind).rotates ? rotation(rot, (by) => this.host.api.rotate(by)) : fixed('This piece does not turn.');
  }

  private sizeField(p: PieceDoc): HTMLElement[] {
    const sizes = PIECES[p.kind].sizes;
    if (sizes.length < 2) return [];
    const current = `${p.w ?? sizes[0]![0]}x${p.h ?? sizes[0]![1]}`;
    const select = el('select', { id: 'ed-insp-size', className: 'ed-select', attrs: { 'data-fid': 'size' } }, ...sizes.map(([w, h]) => el('option', { value: `${w}x${h}`, textContent: `${w} × ${h}`, selected: `${w}x${h}` === current })));
    select.addEventListener('change', () => {
      const [w, h] = select.value.split('x').map(Number) as [number, number];
      this.host.api.run(propsCommand(this.host.api.doc(), p.id, { w, h }));
    });
    return [field('Size', select, 'ed-insp-size')];
  }

  private chairs(p: PieceDoc): HTMLElement {
    const box = el('input', { type: 'checkbox', id: 'ed-insp-chairs', checked: p.chairs === true, attrs: { 'data-fid': 'chairs' } });
    box.addEventListener('change', () => this.host.api.run(propsCommand(this.host.api.doc(), p.id, { chairs: box.checked })));
    return el('label', { className: 'ed-check', htmlFor: 'ed-insp-chairs' }, box, el('span', { textContent: 'Chairs for hired agents' }));
  }

  private actions(n: number): HTMLElement {
    const { api } = this.host;
    return el('div', { className: 'ed-actions' },
      button(n === 1 ? 'Duplicate' : `Duplicate ${n} pieces`, () => api.duplicate(), { title: 'Duplicate (Ctrl+D)', attrs: { 'data-fid': 'dup' } }, icon('duplicate', 14), el('span', { textContent: 'Duplicate' })),
      button(n === 1 ? 'Delete' : `Delete ${n} pieces`, () => api.remove(), { className: 'ed-btn ed-danger', title: 'Delete (Del)', attrs: { 'data-fid': 'del' } }, icon('trash', 14), el('span', { textContent: 'Delete' })));
  }

  private setRoom(r: RoomDoc, props: RoomProps, label: string): boolean {
    return runOp(this.host.api, label, (d) => setRoomProps(d, r.id, props));
  }

  private room(r: RoomDoc): HTMLElement[] {
    const name = el('input', { id: 'ed-insp-name', className: 'ed-input', value: r.name, maxLength: 64, attrs: { 'data-fid': 'name', autocomplete: 'off' } });
    const why = el('p', { className: 'ed-field-error', attrs: { 'aria-live': 'polite' } });
    const commit = (): void => {
      const error = nameError(name.value, 'room');
      why.textContent = error ?? '';
      name.setAttribute('aria-invalid', String(error !== null));
      if (!error && name.value.trim() !== r.name && !this.setRoom(r, { name: name.value }, `Rename ${r.name}`)) why.textContent = this.host.api.status();
    };
    name.addEventListener('change', commit);
    name.addEventListener('keydown', (e) => e.key === 'Enter' && commit());
    const tiles = r.rects.flatMap(rectTiles).length;
    return [
      head(r.name, `${ROOM_TYPE_NAMES[r.type]} · ${tiles} tiles${r.outdoor ? ' · open air' : ''}`),
      field('Name', name, 'ed-insp-name'), why,
      field('Used as', roomTypeSelect('ed-insp-type', r.type, (type) => this.setRoom(r, { type }, `Retype ${r.name}`)), 'ed-insp-type'),
      floorSwatches(r.floor, (floor) => this.setRoom(r, { floor }, `Paint ${r.name}`)),
      el('div', { className: 'ed-actions' }, button('Delete room', () => runOp(this.host.api, `Delete ${r.name}`, (d) => deleteRoomOp(d, r.id)), { className: 'ed-btn ed-danger', title: 'Delete the room (its walls and furniture stay)', attrs: { 'data-fid': 'del-room' } }, icon('trash', 14), el('span', { textContent: 'Delete room' }))),
    ];
  }
}

function fixed(text: string): HTMLElement {
  return el('p', { className: 'ed-hint', textContent: text });
}
