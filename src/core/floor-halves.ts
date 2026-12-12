/**
 * The floor under an interior wall tile. A wall stands on the middle line of its tile, so each half
 * of the tile belongs to the room on that side: carpet runs up to the wall on one side and vinyl
 * or oak on the other, instead of a full tile of bare oak strip under every wall. Junction and
 * corner tiles are split in four, each quarter taking the room next to its corner.
 */

export interface Quarter<R> {
  /** 0 = the low-x half, 1 = the high-x half. */
  readonly qx: 0 | 1;
  /** 0 = the low-y half, 1 = the high-y half. */
  readonly qy: 0 | 1;
  /** The room whose floor covers this quarter, or undefined when none is near (paint the default). */
  readonly room: R | undefined;
}

const QUARTERS: readonly (readonly [0 | 1, 0 | 1])[] = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
];

/**
 * The four quarters of wall tile (x, y), in the order back-left, back-right, front-left,
 * front-right. Each looks across the wall first, then along it, then diagonally.
 */
export function wallTileFloors<R>(x: number, y: number, axis: 'x' | 'y', roomAt: (x: number, y: number) => R | undefined): Quarter<R>[] {
  return QUARTERS.map(([qx, qy]) => {
    const dx = qx === 1 ? 1 : -1;
    const dy = qy === 1 ? 1 : -1;
    const across: readonly [number, number] = axis === 'y' ? [x + dx, y] : [x, y + dy];
    const along: readonly [number, number] = axis === 'y' ? [x, y + dy] : [x + dx, y];
    const room = [across, along, [x + dx, y + dy] as const].map(([cx, cy]) => roomAt(cx, cy)).find((r) => r !== undefined);
    return { qx, qy, room };
  });
}
