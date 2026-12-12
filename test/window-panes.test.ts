import { describe, expect, it } from 'vitest';
import { windowCells } from '../src/web/iso-panes';
import { leftWindowAt, wallArtSpots } from '../src/web/iso-shell';

describe('lit window panes at night', () => {
  it('light exactly the left-wall windows the shell draws, never solid wall or a bay behind tall furniture', () => {
    const lit = windowCells().filter((c) => c.axis === 'y').map((c) => c.y);
    const drawn = Array.from({ length: 27 }, (_, i) => i + 2).filter((y) => leftWindowAt(1, y));
    expect(lit).toEqual(drawn);
  });

  it('leaves Engineering one window bay on the left wall: the cabinets and lockers stand in front of the others', () => {
    const eng = windowCells().filter((c) => c.axis === 'y' && c.y <= 13).map((c) => c.y);
    expect(eng).toEqual([11, 12]);
  });
});

describe('the back wall', () => {
  it("hangs Engineering's clock beside the pinboard, showing the hour it is", () => {
    const clock = wallArtSpots(15.5).find((s) => s.name === 'iso-wall-clock')!;
    expect(clock.x).toBe(16.5);
    expect(clock.frame).toBe(3);
  });

  it('never hangs a picture behind a tall bookshelf', () => {
    for (const s of wallArtSpots(12)) expect(s.x < 18 || s.x > 23, `${s.name} at ${s.x}`).toBe(true);
  });
});
