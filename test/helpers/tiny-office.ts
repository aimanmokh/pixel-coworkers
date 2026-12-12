import type { Rect, Slot } from '../../src/core/office';
import type { PlacedPiece } from '../../src/core/pieces';
import type { FloorShell } from '../../src/core/plan-derive';

/**
 * A small synthetic office for layout tests, so they do not depend on the shipped floor plan:
 * a work room (x 1..10) and a lounge (x 12..20) either side of a wall at x 11 with a two-tile
 * doorway, an open-air deck in the lounge's corner, and the entrance in the middle of the lounge
 * (a lift landing, not a street door).
 *
 *   y 2   [wb spot]          | shelf....  term.
 *   y 4    desk   desk       | cab  boss desk
 *   y 7    desk   desk       | cab        archive
 *   y 10  coat mail prnt kiosk| easel coffee.. deck
 */

const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const p = (kind: PlacedPiece['kind'], x: number, y: number): PlacedPiece => ({ kind, x, y });

export const TINY_SHELL: FloorShell = {
  level: 0,
  name: 'Tiny',
  outline: [r(1, 2, 20, 10)],
  rooms: [
    { name: 'Deck', rect: r(19, 10, 2, 2), outdoor: true, floor: 'iso-floor-deck', colour: '#b08a5e' },
    { name: 'Work', rect: r(1, 2, 10, 10), floor: 'iso-floor-carpet-sage', colour: '#95a38e' },
    { name: 'Lounge', rect: r(12, 2, 9, 10), floor: 'iso-floor-oak', colour: '#c6a475' },
  ],
  wallRuns: [{ x: 11, y: 2, len: 10, axis: 'y', kind: 'wall' }],
  doorways: [{ x: 11, y: 6 }, { x: 11, y: 7 }],
  windows: [r(17, 0, 2, 2)],
  standing: [{ x: 20, y: 6, face: 'up' } as Slot],
  entrance: { x: 16, y: 8 },
};

export const TINY_PIECES: readonly PlacedPiece[] = [
  p('desk', 2, 4), p('desk', 6, 4), p('desk', 2, 7), p('desk', 6, 7),
  p('whiteboard', 3, 2),
  p('coatrack', 1, 10), p('mail', 3, 10), p('printer', 5, 10), p('kiosk', 7, 10),
  p('shelf', 12, 2), p('terminal', 17, 2),
  p('cabinet', 13, 5), p('bossDesk', 15, 5), p('archive', 18, 8),
  p('easel', 12, 10), p('coffee', 15, 10),
];
