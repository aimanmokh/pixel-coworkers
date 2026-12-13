import { describe, expect, it } from 'vitest';
import { DESKS } from '../src/core/building';
import { MAIN } from '../src/core/floors/main';
import { DESKS_KEPT_FOR_LEADS, freeDeskFor, freeHireSpotFor, inRoom, type Seated } from '../src/web/seating';

/** Hand out places one after another, the way the office does as people come in. */
function fill(leads: number, hires: number): { people: Seated[]; hireSpots: Seated[] } {
  const people: Seated[] = [];
  for (let i = 0; i < leads; i++) {
    const desk = freeDeskFor(people)!;
    people.push({ desk, home: DESKS[desk]!.seat });
  }
  const hireSpots: Seated[] = [];
  for (let i = 0; i < hires; i++) {
    const spot = freeHireSpotFor(people);
    if (!spot) break;
    const p = { desk: null, home: spot.slot };
    people.push(p);
    hireSpots.push(p);
  }
  return { people, hireSpots };
}

describe('seating', () => {
  it('puts the first helpers at spare engineering desks', () => {
    const { hireSpots } = fill(2, 3);
    for (const h of hireSpots) expect(inRoom('Engineering', h.home)).toBe(true);
  });

  it('always leaves desks for leads still to come', () => {
    const { people } = fill(2, 20);
    let free = 0;
    for (let i = 0; i < DESKS.length; i++) if (!people.some((p) => p.desk === i || (p.home.x === DESKS[i]!.seat.x && p.home.y === DESKS[i]!.seat.y))) free += 1;
    expect(free).toBe(DESKS_KEPT_FOR_LEADS);
    expect(freeDeskFor(people)).not.toBeNull();
  });

  it('never gives two people the same place', () => {
    const { people } = fill(4, 40);
    const keys = people.map((p) => `${p.home.x},${p.home.y}`);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('never sets a helper to work in the lobby', () => {
    const { hireSpots } = fill(3, 60);
    const lobby = hireSpots.filter((h) => inRoom('Lobby', h.home) && !inPod(h.home));
    expect(lobby).toEqual([]);
  });
});

/** The glass pod stands in the lobby: a meeting room of its own. */
function inPod(t: { x: number; y: number }): boolean {
  const pod = MAIN.furniture.find((f) => f.kind === 'pod')!.rect;
  return t.x >= pod.x && t.x < pod.x + pod.w && t.y >= pod.y && t.y < pod.y + pod.h;
}
