import { boundsOf, streetSide } from '../../core/layout-doc/orient';
import { ROOM_TYPES, type LayoutDoc, type PieceDoc, type RoomDoc, type RoomType, type Rotation } from '../../core/layout-doc/types';
import { PIECES, type PieceKind } from '../../core/pieces';
import { FLOOR_FINISHES, rectTiles } from '../../core/plan-derive';
import { drawSpriteFit } from '../atlas';
import { button, el } from './dom';
import type { EditorHost } from './host';
import { icon } from './icons';
import { nameError } from './manager-state';

/**
 * The inspector: what is selected and what can be done to it. Nothing selected shows the building
 * (size, street side, counts); one piece shows its size, rotation, chairs, its own problems, and
 * Duplicate and Delete; several pieces can be turned, duplicated or deleted together; a room shows
 * its name, type and floor. Every change is one command, so Ctrl+Z undoes it.
 */

export const ROOM_TYPE_NAMES: Readonly<Record<RoomType, string>> = {
  work: 'Work floor', boss: 'Boss office', meeting: 'Meeting room', library: 'Library', archive: 'Archive', canteen: 'Canteen',
  studio: 'Studio', lobby: 'Lobby', mail: 'Mail and print', lounge: 'Lounge', server: 'Server room', corridor: 'Corridor', terrace: 'Terrace', other: 'Other',
};

export const FLOOR_NAMES: Readonly<Record<string, string>> = {
  'iso-floor-oak': 'Oak', 'iso-floor-terrazzo': 'Terrazzo', 'iso-floor-vinyl': 'Vinyl', 'iso-floor-carpet-forest': 'Forest carpet',
  'iso-floor-carpet-sage': 'Sage carpet', 'iso-floor-carpet-warm': 'Warm carpet', 'iso-floor-deck': 'Decking',
};

const SIDE_NAMES = { north: 'top', east: 'right', south: 'bottom', west: 'left' } as const;
const ROTATIONS: readonly Rotation[] = [0, 90, 180, 270];

function sprite(name: string, w: number, h: number): HTMLCanvasElement {
  const c = el('canvas', { width: w, height: h, className: 'ed-insp-art', attrs: { 'aria-hidden': 'true' } });
  const ctx = c.getContext('2d');
  if (ctx) drawSpriteFit(ctx, name, w, h);
  return c;
}

const field = (label: string, control: HTMLElement, id: string): HTMLElement => el('div', { className: 'ed-field' }, el('label', { htmlFor: id, textContent: label }), control);
const stat = (label: string, value: string): HTMLElement => el('div', { className: 'ed-stat' }, el('dt', { textContent: label }), el('dd', { textContent: value }));

export class Inspector {
  readonly node: HTMLElement;
  private readonly body: HTMLElement;
  private shown = '';

  constructor(private readonly host: EditorHost) {
    this.body = el('div', { className: 'ed-insp-body' });
    this.node = el('section', { className: 'ed-panel ed-inspector', attrs: { 'aria-labelledby': 'ed-insp-title', 'aria-live': 'off' } }, this.body);
  }

  render(): void {
    const { api } = this.host;
    const doc = api.doc();
    const sel = api.selection();
    const sig = `${[...sel.pieces].join()}|${[...sel.rooms].join()}`;
    const stamp = `${sig}#${JSON.stringify([doc.furniture.filter((p) => sel.pieces.has(p.id)), doc.rooms.filter((r) => sel.rooms.has(r.id)), api.issues().length, sel.pieces.size + sel.rooms.size === 0 ? doc : null])}`;
    if (stamp === this.shown) return;
    this.shown = stamp;
    const focused = (document.activeElement as HTMLElement | null)?.dataset.fid;
    const pieces = doc.furniture.filter((p) => sel.pieces.has(p.id));
    const room = doc.rooms.find((r) => sel.rooms.has(r.id));
    const view = pieces.length === 1 ? this.piece(pieces[0]!) : pieces.length > 1 ? this.many(pieces) : room ? this.room(room) : this.building(doc);
    this.body.replaceChildren(...view);
    if (focused) this.body.querySelector<HTMLElement>(`[data-fid="${focused}"]`)?.focus();
  }

  private head(title: string, sub: string, art?: HTMLElement): HTMLElement {
    return el('header', { className: 'ed-insp-head' }, art ?? null, el('div', {}, el('h3', { id: 'ed-insp-title', textContent: title }), el('p', { className: 'ed-sub', textContent: sub })));
  }

  private building(doc: LayoutDoc): HTMLElement[] {
    const b = boundsOf(doc.footprint);
    const desks = doc.furniture.filter((p) => p.kind === 'desk' || p.kind === 'deskBack').length;
    return [
      this.head('Building', doc.name),
      el('dl', { className: 'ed-stats' }, stat('Size', `${b.x1 - b.x0 + 1} × ${b.y1 - b.y0 + 1} tiles`), stat('Street', `${SIDE_NAMES[streetSide(doc.orientation)]} of the plan`),
        stat('Rooms', String(doc.rooms.length)), stat('Desks', String(desks)), stat('Pieces', String(doc.furniture.length))),
      el('p', { className: 'ed-hint', textContent: 'Click a piece or a room to edit it, or pick a piece from the catalog below.' }),
    ];
  }

  private piece(p: PieceDoc): HTMLElement[] {
    const spec = PIECES[p.kind];
    const own = this.host.api.issues().filter((i) => i.piece === p.id);
    return [
      this.head(spec.label, `At ${p.x}, ${p.y}`, sprite(spec.sprite, 48, 40)),
      ...this.sizeField(p),
      this.rotation(p.rot ?? 0),
      ...(spec.seats === 'optional' ? [this.chairs(p)] : []),
      ...(own.length > 0 ? [el('ul', { className: 'ed-insp-issues' }, ...own.map((i) => el('li', {}, icon('warning', 12), i.message)))] : []),
      this.actions(1),
    ];
  }

  private many(pieces: readonly PieceDoc[]): HTMLElement[] {
    const kinds = [...new Set(pieces.map((p) => PIECES[p.kind].label))];
    return [this.head(`${pieces.length} pieces`, kinds.slice(0, 4).join(', ') + (kinds.length > 4 ? '…' : '')), this.rotation(null), this.actions(pieces.length)];
  }

  private sizeField(p: PieceDoc): HTMLElement[] {
    const sizes = PIECES[p.kind as PieceKind].sizes;
    if (sizes.length < 2) return [];
    const current = `${p.w ?? sizes[0]![0]}x${p.h ?? sizes[0]![1]}`;
    const select = el('select', { id: 'ed-insp-size', className: 'ed-select', attrs: { 'data-fid': 'size' } }, ...sizes.map(([w, h]) => el('option', { value: `${w}x${h}`, textContent: `${w} × ${h}`, selected: `${w}x${h}` === current })));
    select.addEventListener('change', () => {
      const [w, h] = select.value.split('x').map(Number) as [number, number];
      this.host.api.run(this.host.ops.setPiece(p.id, { w, h }));
    });
    return [field('Size', select, 'ed-insp-size')];
  }

  private rotation(rot: Rotation | null): HTMLElement {
    const turn = (by: Rotation): void => this.host.clipboard.rotateSelection(by);
    const seg = el('div', { className: 'ed-seg', attrs: { role: 'group', 'aria-label': 'Rotation' } },
      button('Rotate the other way (Shift+R)', () => turn(270), { className: 'ed-btn ed-icon-btn', title: 'Rotate the other way (Shift+R)', attrs: { 'data-fid': 'rot-l' } }, icon('rotateBack', 14)),
      ...ROTATIONS.map((r) => button(`${r}°`, () => rot !== null && turn(((r - rot + 360) % 360) as Rotation), { className: 'ed-btn ed-seg-btn', disabled: rot === null, attrs: { 'aria-pressed': String(r === rot), 'data-fid': `rot-${r}` } })),
      button('Rotate clockwise (R)', () => turn(90), { className: 'ed-btn ed-icon-btn', title: 'Rotate clockwise (R)', attrs: { 'data-fid': 'rot-r' } }, icon('rotate', 14)));
    return el('div', { className: 'ed-field' }, el('span', { className: 'ed-label', textContent: 'Rotation' }), seg);
  }

  private chairs(p: PieceDoc): HTMLElement {
    const box = el('input', { type: 'checkbox', id: 'ed-insp-chairs', checked: p.chairs === true, attrs: { 'data-fid': 'chairs' } });
    box.addEventListener('change', () => this.host.api.run(this.host.ops.setPiece(p.id, { chairs: box.checked })));
    return el('label', { className: 'ed-check', htmlFor: 'ed-insp-chairs' }, box, el('span', { textContent: 'Chairs for hired agents' }));
  }

  private actions(n: number): HTMLElement {
    const c = this.host.clipboard;
    return el('div', { className: 'ed-actions' },
      button(n === 1 ? 'Duplicate' : `Duplicate ${n}`, () => c.duplicate(), { title: 'Duplicate (Ctrl+D)', attrs: { 'data-fid': 'dup' } }, icon('duplicate', 14), el('span', { textContent: 'Duplicate' })),
      button(n === 1 ? 'Delete' : `Delete ${n}`, () => c.deleteSelection(), { className: 'ed-btn ed-danger', title: 'Delete (Del)', attrs: { 'data-fid': 'del' } }, icon('trash', 14), el('span', { textContent: 'Delete' })));
  }

  private room(r: RoomDoc): HTMLElement[] {
    const { api, ops } = this.host;
    const name = el('input', { id: 'ed-insp-name', className: 'ed-input', value: r.name, maxLength: 64, attrs: { 'data-fid': 'name', autocomplete: 'off' } });
    const why = el('p', { className: 'ed-field-error', attrs: { 'aria-live': 'polite' } });
    const commit = (): void => {
      const error = nameError(name.value);
      why.textContent = error ?? '';
      name.setAttribute('aria-invalid', String(error !== null));
      if (!error && name.value.trim() !== r.name) api.run(ops.setRoom(r.id, { name: name.value.trim() }));
    };
    name.addEventListener('change', commit);
    name.addEventListener('keydown', (e) => e.key === 'Enter' && commit());
    const type = el('select', { id: 'ed-insp-type', className: 'ed-select', attrs: { 'data-fid': 'type' } }, ...ROOM_TYPES.map((t) => el('option', { value: t, textContent: ROOM_TYPE_NAMES[t], selected: t === r.type })));
    type.addEventListener('change', () => api.run(ops.setRoom(r.id, { type: type.value as RoomType })));
    const tiles = r.rects.flatMap(rectTiles).length;
    return [
      this.head(r.name, `${ROOM_TYPE_NAMES[r.type]} · ${tiles} tiles${r.outdoor ? ' · open air' : ''}`),
      field('Name', name, 'ed-insp-name'), why,
      field('Used as', type, 'ed-insp-type'),
      this.floors(r),
      el('div', { className: 'ed-actions' }, button('Delete room', () => api.run(ops.deleteRoom(r.id)), { className: 'ed-btn ed-danger', title: 'Delete the room (its furniture stays)', attrs: { 'data-fid': 'del-room' } }, icon('trash', 14), el('span', { textContent: 'Delete room' }))),
    ];
  }

  private floors(r: RoomDoc): HTMLElement {
    const row = el('div', { className: 'ed-swatches', attrs: { role: 'group', 'aria-label': 'Floor' } });
    for (const finish of Object.keys(FLOOR_FINISHES)) {
      const b = button(`${FLOOR_NAMES[finish] ?? finish} floor`, () => this.host.api.run(this.host.ops.setRoom(r.id, { floor: finish })), { className: 'ed-swatch', title: FLOOR_NAMES[finish] ?? finish, attrs: { 'aria-pressed': String(finish === r.floor), 'data-fid': `floor-${finish}` } }, sprite(finish, 34, 20));
      row.append(b);
    }
    return el('div', { className: 'ed-field' }, el('span', { className: 'ed-label', textContent: `Floor · ${FLOOR_NAMES[r.floor] ?? r.floor}` }), row);
  }
}
