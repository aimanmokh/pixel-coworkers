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
    expect(mainIssues([...DEFAULT_PIECES, p('kiosk', 23, 25)])).toMatch(/Check-in kiosk at 23,25 .*walkway/);
    expect(mainIssues([...DEFAULT_PIECES, p('coatrack', 21, 24)])).toMatch(/walkway/);
  });

  it('the shipped canteen keeps its water cooler out of the line from the door to the counter', () => {
    expect(mainIssues([...DEFAULT_PIECES, p('cooler', 34, 8)])).toMatch(/Water cooler at 34,8 .*walkway/);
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
    const studio = swapped((q) => q.kind === 'drawingDesk', p('drawingDesk', 38, 27));
    expect(mainIssues(studio)).toMatch(/Drawing desk at 38,27 .*Material shelf/);
  });
});

describe('roofs: a pergola never stands just in front of a counter or machine (round 2: pergola over the kitchen)', () => {
  it('rejects a pergola with a vending machine two tiles behind it, through a wall', () => {
    expect(issues(TINY_SHELL, p('vending', 10, 3), p('pergola', 12, 2))).toMatch(/Pergola at 12,2 .*Snack machine at 10,3/);
    expect(issues(TINY_SHELL, p('vending', 9, 3), p('pergola', 12, 2))).not.toMatch(/Pergola/);
    expect(issues(TINY_SHELL, p('vending', 10, 3), p('pergola', 12, 7))).not.toMatch(/Pergola/);
  });

  it('the shipped terrace keeps its pergola clear of the kitchen run, wherever the run ends', () => {
    const oldKitchen = swapped((q) => q.kind === 'coffee', p('coffee', 32, 2));
    expect(mainIssues(oldKitchen)).toMatch(/Pergola at 37,4 .*Coffee counter at 32,2/);
    const oldTerrace = oldKitchen.map((q) => (q.kind === 'pergola' ? p('pergola', 37, 2) : q));
    expect(mainIssues(oldTerrace)).toMatch(/Pergola at 37,2 .*Coffee counter at 32,2/);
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
