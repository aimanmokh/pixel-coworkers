import { ROOM_TYPES, type RoomType, type Rotation } from '../../core/layout-doc/types';
import { FLOOR_FINISHES } from '../../core/plan-derive';
import { drawSpriteFit } from '../atlas';
import { button, el } from './dom';
import { icon } from './icons';

/** Small controls the inspector and the tool options share. */

export const ROOM_TYPE_NAMES: Readonly<Record<RoomType, string>> = {
  work: 'Work floor', boss: 'Boss office', meeting: 'Meeting room', library: 'Library', archive: 'Archive', canteen: 'Canteen',
  studio: 'Studio', lobby: 'Lobby', mail: 'Mail and print', lounge: 'Lounge', server: 'Server room', corridor: 'Corridor', terrace: 'Terrace', other: 'Other',
};

export const FLOOR_NAMES: Readonly<Record<string, string>> = {
  'iso-floor-oak': 'Oak', 'iso-floor-terrazzo': 'Terrazzo', 'iso-floor-vinyl': 'Vinyl', 'iso-floor-carpet-forest': 'Forest carpet',
  'iso-floor-carpet-sage': 'Sage carpet', 'iso-floor-carpet-warm': 'Warm carpet', 'iso-floor-deck': 'Decking',
};

export function sprite(name: string, w: number, h: number): HTMLCanvasElement {
  const c = el('canvas', { width: w, height: h, className: 'ed-insp-art', attrs: { 'aria-hidden': 'true' } });
  const ctx = c.getContext('2d');
  if (ctx) drawSpriteFit(ctx, name, w, h);
  return c;
}

export const field = (label: string, control: HTMLElement, id: string): HTMLElement => el('div', { className: 'ed-field' }, el('label', { htmlFor: id, textContent: label }), control);
export const stat = (label: string, value: string): HTMLElement => el('div', { className: 'ed-stat' }, el('dt', { textContent: label }), el('dd', { textContent: value }));
export const group = (label: string, control: HTMLElement): HTMLElement => el('div', { className: 'ed-field' }, el('span', { className: 'ed-label', textContent: label }), control);

export function head(title: string, sub: string, art?: HTMLElement): HTMLElement {
  return el('header', { className: 'ed-insp-head' }, art ?? null, el('div', {}, el('h3', { id: 'ed-insp-title', textContent: title }), el('p', { className: 'ed-sub', textContent: sub })));
}

/** A row of pressed/unpressed choices (a segmented control). */
export function segmented<T extends string | number>(label: string, choices: readonly (readonly [T, string])[], current: T | null, pick: (v: T) => void, fid: string): HTMLElement {
  return el('div', { className: 'ed-seg', attrs: { role: 'group', 'aria-label': label } },
    ...choices.map(([v, text]) => button(text, () => pick(v), { className: 'ed-btn ed-seg-btn', attrs: { 'aria-pressed': String(v === current), 'data-fid': `${fid}-${v}` } })));
}

export function roomTypeSelect(id: string, current: RoomType, change: (t: RoomType) => void): HTMLSelectElement {
  const select = el('select', { id, className: 'ed-select', attrs: { 'data-fid': id } }, ...ROOM_TYPES.map((t) => el('option', { value: t, textContent: ROOM_TYPE_NAMES[t], selected: t === current })));
  select.addEventListener('change', () => change(select.value as RoomType));
  return select;
}

export function floorSwatches(current: string, pick: (finish: string) => void): HTMLElement {
  const row = el('div', { className: 'ed-swatches', attrs: { role: 'group', 'aria-label': 'Floor finish' } });
  for (const finish of Object.keys(FLOOR_FINISHES)) {
    const name = FLOOR_NAMES[finish] ?? finish;
    row.append(button(`${name} floor`, () => pick(finish), { className: 'ed-swatch', title: name, attrs: { 'aria-pressed': String(finish === current), 'data-fid': `floor-${finish}` } }, sprite(finish, 34, 20)));
  }
  return group(`Floor · ${FLOOR_NAMES[current] ?? current}`, row);
}

const ROTATIONS: readonly Rotation[] = [0, 90, 180, 270];

/** Turn buttons either side of the four angles; `rot` null for a mixed selection. */
export function rotation(rot: Rotation | null, turn: (by: 90 | 180 | 270) => void): HTMLElement {
  const seg = el('div', { className: 'ed-seg', attrs: { role: 'group', 'aria-label': 'Rotation' } },
    button('Turn the other way (Shift+R)', () => turn(270), { className: 'ed-btn ed-icon-btn', title: 'Turn the other way (Shift+R)', attrs: { 'data-fid': 'rot-l' } }, icon('rotateBack', 14)),
    ...ROTATIONS.map((r) => button(`${r}°`, () => rot !== null && r !== rot && turn(((r - rot + 360) % 360) as 90 | 180 | 270), { className: 'ed-btn ed-seg-btn', disabled: rot === null, attrs: { 'aria-pressed': String(r === rot), 'data-fid': `rot-${r}` } })),
    button('Turn clockwise (R)', () => turn(90), { className: 'ed-btn ed-icon-btn', title: 'Turn clockwise (R)', attrs: { 'data-fid': 'rot-r' } }, icon('rotate', 14)));
  return group('Rotation', seg);
}
