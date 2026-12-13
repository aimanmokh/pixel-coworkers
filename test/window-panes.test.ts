import { describe, expect, it } from 'vitest';
import { insideFloor, PLANNING } from '../src/core/building';
import { MAIN } from '../src/core/floors/main';
import { ROWS, WALL_ROWS } from '../src/core/office';
import { planningStretch } from '../src/core/planning-wall';
import { windowCells } from '../src/web/iso-panes';
import { leftWallArtSpots, leftWindowAt, wallArtSpots } from '../src/web/iso-shell';

const rows = Array.from({ length: ROWS - WALL_ROWS }, (_, i) => i + WALL_ROWS).filter((y) => insideFloor(1, y));
const stretch = (): { from: number; to: number } => {
  const s = planningStretch(PLANNING!);
  return { from: s.from, to: s.from + s.len - 1 };
};
const room = (name: string): { y0: number; y1: number } => {
  const r = MAIN.rooms.find((q) => q.name === name)!.rect;
  return { y0: r.y, y1: r.y + r.h - 1 };
};

describe('lit window panes at night', () => {
  it('light exactly the left-wall windows the shell draws, never solid wall or a bay behind tall furniture', () => {
    const lit = windowCells().filter((c) => c.axis === 'y').map((c) => c.y);
    expect(lit).toEqual(rows.filter((y) => leftWindowAt(1, y)));
  });

  it('leaves Engineering its window bay past the planning wall, and no window behind the board, light or file wall', () => {
    const eng = room('Engineering');
    const { from, to } = stretch();
    const panes = rows.filter((y) => y >= eng.y0 && y <= eng.y1 && leftWindowAt(1, y));
    expect(panes.length).toBeGreaterThanOrEqual(2);
    for (const y of panes) expect(y < from || y > to, `pane at ${y}`).toBe(true);
  });

  it('opens left-wall windows in whole bays of two panes, never a lone pane', () => {
    const panes = rows.filter((y) => leftWindowAt(1, y));
    for (const y of panes) expect(panes.includes(y - 1) || panes.includes(y + 1), `pane at ${y}`).toBe(true);
  });
});

describe('the planning wall on the tall left wall', () => {
  it('hangs on the left wall over Engineering', () => {
    const eng = room('Engineering');
    const { from, to } = stretch();
    expect(PLANNING!.side).toBe('left');
    expect(from).toBeGreaterThanOrEqual(eng.y0);
    expect(to).toBeLessThanOrEqual(eng.y1);
  });

  it("hangs Engineering's clock at the far end of the file wall, beside the pinboard, showing the hour mirrored for the mirrored sprite", () => {
    const clock = leftWallArtSpots(15.5).find((s) => s.name === 'iso-wall-clock')!;
    expect(clock.y).toBe(PLANNING!.files.from + 0.5);
    expect(clock.frame).toBe(9);
  });

  it('hangs no picture over the planning wall, a window or the library plaque', () => {
    const { from, to } = stretch();
    for (const s of leftWallArtSpots(12)) {
      const y = Math.floor(s.y);
      if (s.name !== 'iso-wall-clock') expect(y < from - 1 || y > to + 1, `${s.name} at ${s.y}`).toBe(true);
      expect(leftWindowAt(1, y), `${s.name} at ${s.y}`).toBe(false);
    }
  });
});

describe('the back wall', () => {
  it('never hangs a picture behind tall furniture against it (the archive rows, the library shelving)', () => {
    const tall = MAIN.furniture.filter((f) => ['archiveRow', 'shelf', 'bookcase', 'fridge', 'vending', 'cabinet', 'lockers'].includes(f.kind) && f.rect.y === WALL_ROWS);
    for (const s of wallArtSpots(12)) {
      for (const f of tall) expect(s.x < f.rect.x || s.x > f.rect.x + f.rect.w, `${s.name} at ${s.x}`).toBe(true);
    }
  });
});
