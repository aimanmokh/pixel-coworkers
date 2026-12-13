import { describe, expect, it } from 'vitest';
import { clearanceIssues } from '../src/core/clearance';
import { DEFAULT_PIECES, MAIN_SHELL } from '../src/core/floors/main';
import type { Rect } from '../src/core/office';
import type { PlacedPiece } from '../src/core/pieces';
import type { FloorShell } from '../src/core/plan-derive';
import { TINY_SHELL } from './helpers/tiny-office';

const p = (kind: PlacedPiece['kind'], x: number, y: number, more: Partial<PlacedPiece> = {}): PlacedPiece => ({ kind, x, y, ...more });
const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const issues = (shell: FloorShell, ...pieces: PlacedPiece[]): string => clearanceIssues(shell, pieces).map((i) => i.message).join('\n');
/** The shipped layout with one piece swapped for another. */
const swapped = (from: (q: PlacedPiece) => boolean, to: PlacedPiece): PlacedPiece[] => DEFAULT_PIECES.map((q) => (from(q) ? to : q));
const mainIssues = (pieces: readonly PlacedPiece[]): string => clearanceIssues(MAIN_SHELL, pieces).map((i) => i.message).join('\n');

describe('walkways: the main walking lines stay clear (round 2: kiosks, coat rack, cooler)', () => {
  const shell: FloorShell = { ...TINY_SHELL, walkways: [r(13, 7, 3, 2)] };

  it('rejects a free-standing piece in a walkway, and lets a rug lie in one', () => {
    expect(issues(shell, p('plant', 14, 8))).toMatch(/Plant at 14,8 .*walkway/);
    expect(issues(shell, p('rug', 13, 7))).toBe('');
  });

  it('the shipped lobby keeps its kiosks, coat rack and bin out of the line from the door', () => {
    // The lanes either side of reception, from the door up to the spine's mouth
    expect(mainIssues([...DEFAULT_PIECES, p('kiosk', 16, 39)])).toMatch(/Check-in kiosk at 16,39 .*walkway/);
    expect(mainIssues([...DEFAULT_PIECES, p('coatrack', 11, 39)])).toMatch(/walkway/);
    expect(mainIssues([...DEFAULT_PIECES, p('bin', 14, 42)])).toMatch(/Waste bin at 14,42 .*walkway/);
  });

  it('the shipped canteen keeps its water cooler out of the line from the door to the counter', () => {
    expect(mainIssues([...DEFAULT_PIECES, p('cooler', 18, 8)])).toMatch(/Water cooler at 18,8 .*walkway/);
  });
});

describe('display fronts: nothing tall stands just in front of a shelf or counter (round 2: drafting table in the shelf)', () => {
  it('rejects a drawing desk two rows in front of a bookshelf', () => {
    expect(issues(TINY_SHELL, p('shelf', 12, 2), p('drawingDesk', 13, 4))).toMatch(/Drawing desk at 13,4 .*in front of the Bookshelf/);
  });

  it('lets low and work pieces stand there, and anything once the front is clear', () => {
    expect(issues(TINY_SHELL, p('shelf', 12, 2), p('rug', 12, 3))).toBe('');
    expect(issues(TINY_SHELL, p('shelf', 12, 2), p('drawingDesk', 13, 5))).toBe('');
  });

  it('the shipped studio keeps its drawing desk out of the material shelf', () => {
    const shelf = DEFAULT_PIECES.find((q) => q.kind === 'materialShelf')!;
    const studio = swapped((q) => q.kind === 'drawingDesk', p('drawingDesk', shelf.x, shelf.y + 2));
    expect(mainIssues(studio)).toMatch(new RegExp(`Drawing desk at ${shelf.x},${shelf.y + 2} .*Material shelf`));
  });
});

describe('roofs: a pergola never stands just in front of a counter or machine (round 2: pergola over the kitchen)', () => {
  it('rejects a pergola with a vending machine two tiles behind it, through a wall', () => {
    expect(issues(TINY_SHELL, p('vending', 10, 3), p('pergola', 12, 2))).toMatch(/Pergola at 12,2 .*Snack machine at 10,3/);
    expect(issues(TINY_SHELL, p('vending', 9, 3), p('pergola', 12, 2))).not.toMatch(/Pergola/);
    expect(issues(TINY_SHELL, p('vending', 10, 3), p('pergola', 12, 7))).not.toMatch(/Pergola/);
  });

  it('the shipped terrace keeps its pergola clear of the kitchen behind the terrace wall', () => {
    expect(mainIssues(DEFAULT_PIECES)).not.toMatch(/Pergola/);
    // Against the kitchen wall, with a machine pushed up to that wall, the pergola would stand on it.
    const machine = swapped((q) => q.kind === 'vending', p('vending', 21, 5));
    const againstWall = machine.map((q) => (q.kind === 'pergola' ? p('pergola', 23, 4) : q));
    expect(mainIssues(againstWall)).toMatch(/Pergola at 23,4 .*Snack machine at 21,5/);
  });
});

describe('the shipped office', () => {
  it('declares its walking lines', () => {
    expect(MAIN_SHELL.walkways?.length ?? 0).toBeGreaterThan(0);
  });

  it('passes every clearance', () => {
    expect(mainIssues(DEFAULT_PIECES)).toBe('');
  });
});

describe('display fronts follow rot, not the footprint shape (EDITOR.md rotation gap)', () => {
  // A coffee counter turned 270 is 1x4 with its front on +x, toward the camera: a fridge there hides it, one behind does not.
  it('flags a fridge in front of a counter turned to face +x, and lets one stand behind it', () => {
    expect(issues(TINY_SHELL, p('coffee', 15, 4, { rot: 270 }), p('fridge', 17, 5))).toMatch(/Fridge at 17,5 .*in front of the Coffee counter/);
    expect(issues(TINY_SHELL, p('coffee', 15, 4, { rot: 270 }), p('fridge', 14, 5))).not.toMatch(/in front of/);
  });

  it('lets a fridge stand behind an unturned counter (front on +y)', () => {
    expect(issues(TINY_SHELL, p('coffee', 14, 6), p('fridge', 15, 4))).not.toMatch(/in front of/);
    expect(issues(TINY_SHELL, p('coffee', 14, 6), p('fridge', 15, 8))).toMatch(/in front of the Coffee counter/);
  });

  it('never flags a counter turned to face away from the camera (90: -x, 180: -y): nothing can hide a front we cannot see', () => {
    // The old shape rule put a 1x4 counter's front on +x whatever its turn: a false "fridge in front of the coffee counter".
    expect(issues(TINY_SHELL, p('coffee', 15, 4, { rot: 90 }), p('fridge', 17, 5))).not.toMatch(/in front of/);
    expect(issues(TINY_SHELL, p('coffee', 15, 4, { rot: 90 }), p('fridge', 13, 5))).not.toMatch(/in front of/);
    expect(issues(TINY_SHELL, p('coffee', 14, 6, { rot: 180 }), p('fridge', 15, 4))).not.toMatch(/in front of/);
  });
});
