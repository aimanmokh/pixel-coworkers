import { describe, expect, it } from 'vitest';
import { MAIN } from '../src/core/floors/main';
import { spineSigns } from '../src/web/spine-signs';

describe('direction signs along the spine (ENG-14)', () => {
  it('hangs one over each row of doors off the spine, naming the rooms either side', () => {
    const signs = spineSigns(MAIN);
    expect(signs.map((s) => [s.y, s.left, s.right])).toEqual([
      [5, 'BOSS', null],
      [12, 'LIB', 'CAFE'],
      [20, null, 'STUDIO'],
      [25, 'ENG', 'BOARD'],
    ]);
  });
});
