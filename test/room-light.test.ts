import { describe, expect, it } from 'vitest';
import { FLOORS } from '../src/core/building';
import { ceilingSpots, nightGrade } from '../src/web/iso-light';

const MAIN = FLOORS[0]!;
const firstRoom = (x: number, y: number): string | undefined =>
  MAIN.rooms.find((r) => [r.rect, ...(r.more ?? [])].some((q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h))?.name;

describe('night lighting follows the rooms as built', () => {
  it('hangs no ceiling light over an open-air room or a room carved out of another', () => {
    for (const [x, y] of ceilingSpots(MAIN, [])) {
      const room = MAIN.rooms.find((r) => r.name === firstRoom(Math.floor(x), Math.floor(y)));
      expect(room?.outdoor, `${x},${y}`).not.toBe(true);
    }
  });

  it('hangs no ceiling light over a wall', () => {
    const walls = new Set(MAIN.wallRuns.flatMap((r) => Array.from({ length: r.len }, (_, i) => (r.axis === 'x' ? `${r.x + i},${r.y}` : `${r.x},${r.y + i}`))));
    for (const [x, y] of ceilingSpots(MAIN, [])) expect(walls.has(`${Math.floor(x)},${Math.floor(y)}`), `${x},${y}`).toBe(false);
  });

  it('still lights every indoor room', () => {
    const lit = new Set(ceilingSpots(MAIN, []).map(([x, y]) => firstRoom(Math.floor(x), Math.floor(y))));
    for (const r of MAIN.rooms) if (!r.outdoor && !/corridor/i.test(r.name)) expect(lit.has(r.name), r.name).toBe(true);
  });

  it('grades the terrace as outdoors at night and the canteen beside it as indoors', () => {
    const terrace = MAIN.rooms.find((r) => r.outdoor)!.rect;
    const canteen = MAIN.rooms.find((r) => r.name === 'Canteen')!.rect;
    expect(nightGrade(MAIN, terrace.x + 1, terrace.y + 1)).toBe('outdoor');
    expect(nightGrade(MAIN, canteen.x + 1, terrace.y + terrace.h + 2)).toBe('indoor');
    expect(nightGrade(MAIN, 0, 0)).toBeNull();
  });
});
