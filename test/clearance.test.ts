import { describe, expect, it } from 'vitest';
import { clearanceIssues } from '../src/core/clearance';
import { checkLayout } from '../src/core/layout-check';
import { DEFAULT_PIECES, MAIN_SHELL } from '../src/core/floors/main';
import type { PlacedPiece } from '../src/core/pieces';
import { TINY_PIECES, TINY_SHELL } from './helpers/tiny-office';

const p = (kind: PlacedPiece['kind'], x: number, y: number, more: Partial<PlacedPiece> = {}): PlacedPiece => ({ kind, x, y, ...more });
const issuesWith = (...extra: PlacedPiece[]): string[] => clearanceIssues(TINY_SHELL, extra).map((i) => i.message);

describe('clearance validator (judge item A3)', () => {
  it('passes the tiny office as it is', () => {
    expect(clearanceIssues(TINY_SHELL, TINY_PIECES)).toEqual([]);
  });

  it('rejects a free-standing prop within 0.25 tile of the slab edge', () => {
    expect(issuesWith(p('beanbag', 20, 4)).join()).toMatch(/Beanbag at 20,4 .*edge/);
  });

  it('says it in plain words, without fractions of a tile or the word slab (QA-42)', () => {
    const msg = issuesWith(p('beanbag', 20, 4)).join();
    expect(msg).toMatch(/Beanbag at 20,4 is too close to the edge of the floor/);
    expect(msg).not.toMatch(/0\.25|slab/);
  });

  it('rejects a free-standing prop hard against an outer wall, but lets wall pieces back onto it', () => {
    expect(issuesWith(p('armchair', 1, 4)).join()).toMatch(/Armchair at 1,4 .*wall/);
    expect(issuesWith(p('vending', 9, 2))).toEqual([]);
  });

  it('rejects a chair with less than half a tile behind it', () => {
    // A table hard against the slab's front edge: its front chairs back onto nothing.
    expect(issuesWith(p('table', 13, 10, { w: 3, h: 1, chairs: true })).join()).toMatch(/chair at 13,11/);
  });

  it('rejects chairs that back onto each other', () => {
    const a = p('table', 13, 7, { w: 2, h: 1, chairs: true });
    const b = p('table', 13, 4, { w: 2, h: 1, chairs: true });
    // a's back chairs sit on y 6, b's front chairs on y 5: back to back with no room to pull out.
    expect(issuesWith(a, b).join()).toMatch(/chair/);
  });

  it('keeps the chairs in a glass pod 0.35 tile inside the glass', () => {
    const pod = p('pod', 13, 3, { w: 5, h: 5 });
    expect(issuesWith(pod, p('huddleTable', 15, 5))).toEqual([]);
    expect(issuesWith(pod, p('table', 14, 4, { w: 3, h: 1, chairs: true })).join()).toMatch(/glass/i);
    expect(issuesWith(p('pod', 13, 2, { w: 5, h: 5 })).join()).toMatch(/Glass pod at 13,2 .*wall/);
  });

  it('rejects person spots in a doorway', () => {
    expect(issuesWith(p('coatrack', 10, 6)).join()).toMatch(/doorway/);
  });
});

describe('the shipped office', () => {
  it('passes every layout check, clearances included', () => {
    expect(checkLayout(MAIN_SHELL, { furniture: DEFAULT_PIECES }).map((i) => i.message)).toEqual([]);
  });
});

describe('wall pieces crossing a wall say so plainly', () => {
  it('reports a desk across the interior wall as standing across it, not "within 0 tile"', () => {
    const msg = clearanceIssues(TINY_SHELL, [{ kind: 'desk', x: 10, y: 4 }]).map((i) => i.message).join('\n');
    expect(msg).toMatch(/Desk at 10,4 stands across a wall/);
    expect(msg).not.toMatch(/within 0 tile/);
  });
});
