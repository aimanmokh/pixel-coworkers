import { describe, expect, it } from 'vitest';
import { nearTiles, pickAction, promptText, seeWorkOf, type Surroundings } from '../src/web/boss-interact';

const base: Surroundings = {
  tile: { x: 10, y: 10 },
  people: [],
  seat: { x: 2, y: 2 },
  slots: {},
};

describe('what E does next to the boss', () => {
  it('nothing in the open', () => {
    expect(pickAction(base)).toBeNull();
  });

  it('talks to an agent next to the boss, diagonals included', () => {
    const near = { ...base, people: [{ sid: 'far', tile: { x: 13, y: 10 }, waiting: false }, { sid: 'ada', tile: { x: 11, y: 11 }, waiting: false }] };
    expect(pickAction(near)).toEqual({ kind: 'talk', sid: 'ada' });
  });

  it('answers whoever waits on you first, and the nearest of two otherwise', () => {
    const two = { ...base, people: [{ sid: 'bo', tile: { x: 11, y: 11 }, waiting: false }, { sid: 'cy', tile: { x: 10, y: 11 }, waiting: false }] };
    expect(pickAction(two)).toEqual({ kind: 'talk', sid: 'cy' });
    const waiting = { ...base, people: [{ sid: 'bo', tile: { x: 10, y: 11 }, waiting: false }, { sid: 'ada', tile: { x: 9, y: 9 }, waiting: true }] };
    expect(pickAction(waiting)).toEqual({ kind: 'answer', sid: 'ada' });
  });

  it('sits down from a tile beside the boss chair', () => {
    expect(pickAction({ ...base, tile: { x: 3, y: 2 } })).toEqual({ kind: 'sit' });
    expect(pickAction({ ...base, tile: { x: 3, y: 3 } })).toBeNull();
  });

  it('uses the coffee, the whiteboard and a sofa from their spots, facing them', () => {
    const slots = { coffee: [{ x: 10, y: 10, face: 'up' as const }], board: [{ x: 4, y: 4, face: 'up' as const }], lounge: [{ x: 6, y: 6, face: 'left' as const }] };
    expect(pickAction({ ...base, slots })).toEqual({ kind: 'use', station: 'coffee', face: 'up' });
    expect(pickAction({ ...base, slots, tile: { x: 4, y: 4 } })).toEqual({ kind: 'use', station: 'board', face: 'up' });
    expect(pickAction({ ...base, slots, tile: { x: 6, y: 6 } })).toEqual({ kind: 'use', station: 'lounge', face: 'left' });
  });

  it('puts a person before the furniture', () => {
    const slots = { coffee: [{ x: 10, y: 10, face: 'up' as const }] };
    expect(pickAction({ ...base, slots, people: [{ sid: 'ada', tile: { x: 11, y: 10 }, waiting: false }] })?.kind).toBe('talk');
  });

  it('words the prompt for each', () => {
    expect(promptText({ kind: 'answer', sid: 'a' })).toBe('E: answer · Q: see work');
    expect(promptText({ kind: 'talk', sid: 'a' })).toBe('E: talk · Q: see work');
    expect(promptText({ kind: 'sit' })).toBe('E: sit');
    expect(promptText({ kind: 'use', station: 'coffee', face: 'up' })).toBe('E: coffee');
    expect(promptText({ kind: 'use', station: 'board', face: 'up' })).toBe('E: whiteboard');
    expect(promptText({ kind: 'use', station: 'tv', face: 'up' })).toBe('E: sit on sofa');
  });
});

describe('Q: see the work of the agent E would talk to', () => {
  it('names the agent for talk and answer, nobody otherwise', () => {
    expect(seeWorkOf({ kind: 'talk', sid: 'a' })).toBe('a');
    expect(seeWorkOf({ kind: 'answer', sid: 'b' })).toBe('b');
    expect(seeWorkOf({ kind: 'pet' })).toBeNull();
    expect(seeWorkOf({ kind: 'sit' })).toBeNull();
    expect(seeWorkOf(null)).toBeNull();
  });
});

describe('the tiles the boss counts as standing on', () => {
  it('is just the tile under the feet in the middle of it', () => {
    expect(nearTiles({ x: 4.5, y: 6.5 }, 0.3)).toEqual([{ x: 4, y: 6 }]);
  });

  it('adds the tiles the body reaches into near an edge or a corner, nearest first', () => {
    expect(nearTiles({ x: 4.9, y: 6.5 }, 0.3)).toEqual([{ x: 4, y: 6 }, { x: 5, y: 6 }]);
    const corner = nearTiles({ x: 4.85, y: 6.9 }, 0.3);
    expect(corner[0]).toEqual({ x: 4, y: 6 });
    expect(corner.slice(1)).toEqual([{ x: 4, y: 7 }, { x: 5, y: 6 }, { x: 5, y: 7 }]);
  });
});
