import { describe, expect, it } from 'vitest';
import { validateConfig } from '../src/core/configs';
import { MAIN_SHELL } from '../src/core/floors/main';
import { buildingOf, checkLayout, defaultLayout, layoutPlan, MAX_PIECES, MIN_DESKS, parseLayout, validateLayout, type LayoutFile } from '../src/core/layout-file';
import '../src/core/layout-register';
import type { PlacedPiece } from '../src/core/pieces';
import { TINY_PIECES, TINY_SHELL } from './helpers/tiny-office';

const doc = (furniture: readonly PlacedPiece[], floors: Record<string, string> = {}): LayoutFile => ({ version: 2, building: buildingOf(TINY_SHELL), furniture, floors });
const tiny = doc(TINY_PIECES);
const withPiece = (p: PlacedPiece): LayoutFile => doc([...TINY_PIECES, p]);
const without = (kind: PlacedPiece['kind']): LayoutFile => doc(TINY_PIECES.filter((p) => p.kind !== kind));
const check = (l: LayoutFile): ReturnType<typeof checkLayout> => checkLayout(TINY_SHELL, l);
const messages = (l: LayoutFile): string => check(l).map((i) => i.message).join('\n');

describe('the shipped office', () => {
  it('validates as a layout: it is what you get with no layout file', () => {
    expect(checkLayout(MAIN_SHELL, defaultLayout())).toEqual([]);
    expect(validateLayout(defaultLayout())).toEqual(defaultLayout());
    expect(validateLayout(JSON.parse(JSON.stringify(defaultLayout())))).toEqual(defaultLayout());
  });

  it('is what the config store accepts as a layout', () => {
    expect(validateConfig('layout', defaultLayout())).toEqual(defaultLayout());
    expect(validateConfig('layout', { version: 2, building: buildingOf(MAIN_SHELL), furniture: [] })).toBeNull();
  });
});

describe('the layout file schema', () => {
  it('accepts a usable office', () => {
    expect(check(tiny)).toEqual([]);
    expect(validateLayout(tiny, TINY_SHELL)).toEqual(tiny);
  });

  it('refuses anything that is not a v2 layout for this building', () => {
    for (const bad of [null, 3, 'x', [], {}, { version: 2, furniture: [] }, { version: 1, furniture: [] }, { version: 2, building: 'Elsewhere', furniture: [] }, { version: 2, building: buildingOf(TINY_SHELL), furniture: {} }]) {
      expect(parseLayout(bad, TINY_SHELL), JSON.stringify(bad)).toBeNull();
    }
  });

  it('refuses unknown keys, kinds, sizes, non-integer tiles and unknown rooms or floors', () => {
    const bad: unknown[] = [
      { ...tiny, extra: 1 },
      { ...tiny, furniture: [{ kind: 'plant', x: 3, y: 3, colour: 'red' }] },
      { ...tiny, furniture: [{ kind: 'spaceship', x: 3, y: 3 }] },
      { ...tiny, furniture: [{ kind: 'bossChair', x: 3, y: 3 }] },
      { ...tiny, furniture: [{ kind: '__proto__', x: 3, y: 3 }] },
      { ...tiny, furniture: [{ kind: 'plant', x: 3.5, y: 3 }] },
      { ...tiny, furniture: [{ kind: 'plant', x: '3', y: 3 }] },
      { ...tiny, furniture: [{ kind: 'plant', x: -1, y: 3 }] },
      { ...tiny, furniture: [{ kind: 'desk', x: 3, y: 3, w: 4, h: 1 }] },
      { ...tiny, furniture: [{ kind: 'table', x: 3, y: 3, w: 2 }] },
      { ...tiny, furniture: [{ kind: 'plant', x: 3, y: 3, chairs: true }] },
      { ...tiny, floors: { Work: 'iso-road' } },
      { ...tiny, floors: { Nowhere: 'iso-floor-oak' } },
      { ...tiny, floors: { Deck: 'iso-floor-oak' } },
      { ...tiny, floors: [] },
    ];
    for (const b of bad) expect(parseLayout(b, TINY_SHELL), JSON.stringify(b).slice(0, 120)).toBeNull();
  });

  it('caps the number of pieces', () => {
    const many = Array.from({ length: MAX_PIECES + 1 }, () => ({ kind: 'plant', x: 3, y: 3 }));
    expect(parseLayout({ version: 2, building: buildingOf(TINY_SHELL), furniture: many }, TINY_SHELL)).toBeNull();
  });

  it('fills in an empty floors map and keeps repainted rooms', () => {
    expect(parseLayout({ version: 2, building: buildingOf(TINY_SHELL), furniture: TINY_PIECES }, TINY_SHELL)?.floors).toEqual({});
    const repainted = validateLayout(doc(TINY_PIECES, { Work: 'iso-floor-oak' }), TINY_SHELL);
    expect(repainted?.floors).toEqual({ Work: 'iso-floor-oak' });
    expect(layoutPlan(repainted!, TINY_SHELL).rooms.find((r) => r.name === 'Work')!.floor).toBe('iso-floor-oak');
  });
});

describe('placement checks', () => {
  it('refuses furniture outside the building, on walls, in doorways or on the entrance', () => {
    expect(messages(withPiece({ kind: 'plant', x: 22, y: 5 }))).toMatch(/outside/i);
    expect(messages(withPiece({ kind: 'plant', x: 11, y: 3 }))).toMatch(/wall/i);
    expect(messages(withPiece({ kind: 'plant', x: 11, y: 6 }))).toMatch(/doorway/i);
    expect(messages(withPiece({ kind: 'plant', x: 16, y: 8 }))).toMatch(/entrance/i);
  });

  it('refuses overlapping pieces and points at the newcomer', () => {
    const clash = check(withPiece({ kind: 'plant', x: 2, y: 4 }));
    expect(clash[0]!.message).toMatch(/overlaps desk/i);
    expect(clash[0]!.piece).toBe(TINY_PIECES.length);
    expect(clash[0]!.tiles).toEqual([{ x: 2, y: 4 }]);
  });

  it('lets a table stand inside a glass pod, but not two pods overlap', () => {
    const pod: PlacedPiece = { kind: 'pod', x: 6, y: 2, w: 4, h: 4 };
    const room = TINY_PIECES.filter((p) => p.kind !== 'whiteboard' && !(p.kind === 'desk' && p.x === 6));
    expect(messages(doc([...room, { kind: 'whiteboard', x: 1, y: 2 }, pod, { kind: 'roundTable', x: 7, y: 3 }]))).not.toMatch(/overlaps/);
    expect(messages(doc([...TINY_PIECES, { kind: 'pod', x: 14, y: 6, w: 4, h: 4 }, { kind: 'pod', x: 15, y: 6, w: 4, h: 4 }]))).toMatch(/Glass pod .* overlaps Glass pod/);
  });

  it('keeps the whiteboard spot against the back wall and clear of the windows', () => {
    const moved = (x: number, y: number): LayoutFile => doc(TINY_PIECES.map((p) => (p.kind === 'whiteboard' ? { ...p, x, y } : p)));
    expect(messages(moved(3, 3))).toMatch(/back wall/i);
    expect(messages(moved(13, 2))).toMatch(/window/i);
    expect(check(moved(2, 2))).toEqual([]);
  });
});

describe('usability checks', () => {
  it(`needs at least ${MIN_DESKS} desks`, () => {
    const desks = TINY_PIECES.filter((p) => p.kind === 'desk');
    expect(desks).toHaveLength(MIN_DESKS);
    expect(messages(doc(TINY_PIECES.filter((p) => p !== desks[0])))).toMatch(new RegExp(`at least ${MIN_DESKS} desks`));
  });

  it('needs every station the agents walk to', () => {
    expect(messages(without('terminal'))).toMatch(/needs a terminal/i);
    expect(messages(without('coatrack'))).toMatch(/needs a coat rack/i);
    expect(messages(without('whiteboard'))).toMatch(/needs a whiteboard/i);
  });

  it('lets break spots be optional', () => {
    expect(TINY_PIECES.some((p) => p.kind === 'arcade' || p.kind === 'pingpong')).toBe(false);
    expect(check(tiny)).toEqual([]);
  });

  it('points at a desk seat nobody can reach', () => {
    // The desk at 6,4 seats at 7,5: shut it in left, right and below.
    const boxed = doc([...TINY_PIECES, { kind: 'plant', x: 6, y: 5 }, { kind: 'plant', x: 8, y: 5 }, { kind: 'plant', x: 7, y: 6 }]);
    const reach = check(boxed).filter((i) => /can't be reached/.test(i.message));
    expect(reach).toHaveLength(1);
    expect(reach[0]!.message).toMatch(/seat .* can't be reached/);
    expect(reach[0]!.tiles).toEqual([{ x: 7, y: 5 }]);
    expect(TINY_PIECES[reach[0]!.piece!]).toEqual({ kind: 'desk', x: 6, y: 4 });
  });

  it('finds everything cut off when the only doorway is blocked', () => {
    const shut = doc([...TINY_PIECES, { kind: 'plant', x: 10, y: 6 }, { kind: 'plant', x: 10, y: 7 }]);
    const cut = check(shut).filter((i) => /reach/i.test(i.message));
    expect(cut.map((i) => TINY_PIECES[i.piece!]!.kind)).toEqual(expect.arrayContaining(['desk', 'whiteboard', 'coatrack', 'mail', 'printer']));
  });

  it('refuses a piece that blocks another piece\'s slot', () => {
    expect(messages(withPiece({ kind: 'plant', x: 16, y: 11 }))).toMatch(/coffee counter/i);
  });

  it('never puts a work station\'s slot on a chair', () => {
    const extra: PlacedPiece[] = [{ kind: 'table', x: 18, y: 4, chairs: true }, { kind: 'mail', x: 18, y: 2 }];
    const onSeat = doc([...TINY_PIECES, ...extra].filter((p) => p.kind !== 'terminal'));
    expect(messages(onSeat)).toMatch(/chair/i);
  });
});
