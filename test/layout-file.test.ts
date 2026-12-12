import { describe, expect, it } from 'vitest';
import { validateConfig } from '../src/core/configs';
import { DEFAULT_PIECES, MAIN_SHELL } from '../src/core/floors/main';
import { checkLayout, defaultLayout, layoutPlan, MAX_PIECES, MIN_DESKS, parseLayout, validateLayout, type LayoutFile } from '../src/core/layout-file';
import '../src/core/layout-register';
import type { PlacedPiece } from '../src/core/pieces';

const doc = (furniture: readonly PlacedPiece[], floors: Record<string, string> = {}): LayoutFile => ({ version: 1, furniture, floors });
const withPiece = (p: PlacedPiece): LayoutFile => doc([...DEFAULT_PIECES, p]);
const messages = (l: LayoutFile): string => checkLayout(MAIN_SHELL, l).map((i) => i.message).join('\n');

describe('the layout file schema', () => {
  it('accepts the default office, which is what you get with no layout file', () => {
    expect(validateLayout(defaultLayout())).toEqual(defaultLayout());
    expect(checkLayout(MAIN_SHELL, defaultLayout())).toEqual([]);
  });

  it('survives a JSON round trip', () => {
    expect(validateLayout(JSON.parse(JSON.stringify(defaultLayout())))).toEqual(defaultLayout());
  });

  it('refuses anything that is not a v1 layout', () => {
    for (const bad of [null, 3, 'x', [], {}, { version: 2, furniture: [] }, { version: 1 }, { version: 1, furniture: {} }]) {
      expect(parseLayout(bad), JSON.stringify(bad)).toBeNull();
    }
  });

  it('refuses unknown keys, kinds, sizes and non-integer tiles', () => {
    const base = defaultLayout();
    const bad: unknown[] = [
      { ...base, extra: 1 },
      { ...base, furniture: [{ kind: 'plant', x: 3, y: 3, colour: 'red' }] },
      { ...base, furniture: [{ kind: 'spaceship', x: 3, y: 3 }] },
      { ...base, furniture: [{ kind: 'bossChair', x: 3, y: 3 }] },
      { ...base, furniture: [{ kind: 'plant', x: 3.5, y: 3 }] },
      { ...base, furniture: [{ kind: 'plant', x: '3', y: 3 }] },
      { ...base, furniture: [{ kind: 'desk', x: 3, y: 3, w: 4, h: 1 }] },
      { ...base, furniture: [{ kind: 'table', x: 3, y: 3, w: 2 }] },
      { ...base, furniture: [{ kind: 'plant', x: 3, y: 3, chairs: true }] },
      { ...base, floors: { Library: 'iso-road' } },
      { ...base, floors: { Nowhere: 'iso-floor-oak' } },
      { ...base, floors: { Terrace: 'iso-floor-oak' } },
      { ...base, floors: [] },
    ];
    for (const b of bad) expect(parseLayout(b), JSON.stringify(b).slice(0, 120)).toBeNull();
  });

  it('caps the number of pieces', () => {
    const many = Array.from({ length: MAX_PIECES + 1 }, () => ({ kind: 'plant', x: 3, y: 3 }));
    expect(parseLayout({ version: 1, furniture: many })).toBeNull();
  });

  it('fills in an empty floors map and keeps repainted rooms', () => {
    expect(parseLayout({ version: 1, furniture: DEFAULT_PIECES })?.floors).toEqual({});
    const repainted = validateLayout(doc(DEFAULT_PIECES, { Library: 'iso-floor-oak' }));
    expect(repainted?.floors).toEqual({ Library: 'iso-floor-oak' });
    expect(layoutPlan(repainted!).rooms.find((r) => r.name === 'Library')!.floor).toBe('iso-floor-oak');
  });

  it('is the validator the config store uses', () => {
    expect(validateConfig('layout', defaultLayout())).toEqual(defaultLayout());
    expect(validateConfig('layout', { version: 1, furniture: [] })).toBeNull();
  });
});

describe('placement checks', () => {
  it('refuses furniture outside the building, on walls or in doorways', () => {
    expect(messages(withPiece({ kind: 'plant', x: 19, y: 27 }))).toMatch(/outside/i);
    expect(messages(withPiece({ kind: 'plant', x: 8, y: 3 }))).toMatch(/wall/i);
    expect(messages(withPiece({ kind: 'plant', x: 8, y: 5 }))).toMatch(/doorway/i);
    expect(messages(withPiece({ kind: 'plant', x: 20, y: 25 }))).toMatch(/door/i);
  });

  it('refuses overlapping pieces but lets a table stand inside the glass pod', () => {
    const clash = checkLayout(MAIN_SHELL, withPiece({ kind: 'plant', x: 2, y: 19 }));
    expect(clash[0]!.message).toMatch(/overlaps/i);
    expect(clash[0]!.piece).toBe(DEFAULT_PIECES.length);
    expect(clash[0]!.tiles).toContainEqual({ x: 2, y: 19 });
    expect(DEFAULT_PIECES.some((p) => p.kind === 'pod')).toBe(true);
  });

  it('keeps the whiteboard spot against the back wall and clear of the windows', () => {
    const moved = (x: number, y: number): LayoutFile => doc(DEFAULT_PIECES.map((p) => (p.kind === 'whiteboard' ? { ...p, x, y } : p)));
    expect(messages(moved(13, 3))).toMatch(/back wall/i);
    expect(messages(moved(3, 2))).toMatch(/window/i);
    expect(checkLayout(MAIN_SHELL, moved(10, 2))).toEqual([]);
  });
});

describe('usability checks', () => {
  it(`needs at least ${MIN_DESKS} desks`, () => {
    const desks = DEFAULT_PIECES.filter((p) => p.kind === 'desk');
    const few = doc(DEFAULT_PIECES.filter((p) => p.kind !== 'desk' || desks.indexOf(p) < MIN_DESKS - 1));
    expect(messages(few)).toMatch(/desks/i);
    expect(checkLayout(MAIN_SHELL, doc(DEFAULT_PIECES.filter((p) => p.kind !== 'desk' || desks.indexOf(p) < MIN_DESKS)))).toEqual([]);
  });

  it('needs every station the agents walk to', () => {
    expect(messages(doc(DEFAULT_PIECES.filter((p) => p.kind !== 'terminal')))).toMatch(/terminal/i);
    expect(messages(doc(DEFAULT_PIECES.filter((p) => p.kind !== 'coatrack')))).toMatch(/coat rack/i);
  });

  it('lets break spots go: the office still works without the arcade', () => {
    expect(checkLayout(MAIN_SHELL, doc(DEFAULT_PIECES.filter((p) => p.kind !== 'arcade')))).toEqual([]);
  });

  it('points at a desk seat nobody can reach', () => {
    // Desk at 10,4 seats at 11,5: wall it in with plants left, right and below.
    const boxed = doc([...DEFAULT_PIECES, { kind: 'plant', x: 10, y: 5 }, { kind: 'plant', x: 12, y: 5 }, { kind: 'plant', x: 11, y: 6 }]);
    const issue = checkLayout(MAIN_SHELL, boxed).find((i) => /reach/i.test(i.message));
    expect(issue?.tiles).toContainEqual({ x: 11, y: 5 });
    expect(DEFAULT_PIECES[issue!.piece!]!.kind).toBe('desk');
  });

  it('refuses a piece that blocks another piece\'s slot', () => {
    const blocked = messages(withPiece({ kind: 'plant', x: 3, y: 20 }));
    expect(blocked).toMatch(/coffee counter/i);
  });

  it('never puts a station slot on a chair', () => {
    const onSeat = doc([...DEFAULT_PIECES.filter((p) => p.kind !== 'kiosk'), { kind: 'kiosk', x: 30, y: 19 }]);
    expect(messages(onSeat)).toMatch(/chair|seat/i);
  });
});
