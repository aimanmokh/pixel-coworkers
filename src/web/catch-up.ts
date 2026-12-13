import type { Character } from './character';
import type { SimContext } from './character-types';

/**
 * A viewer who joins a replay meets the office already at work (PPL-14): everyone the hello brings
 * in is put straight at their own place, instead of the whole team walking in from the street at
 * once while the floor stays empty.
 */
export function settleNewcomers(people: Iterable<Character>, before: ReadonlySet<string>, now: number, sim: SimContext): void {
  for (const c of people) {
    if (before.has(c.sid)) continue;
    c.relocate(c.seat(), c.desk, c.homeSeated, sim);
    c.hiddenUntil = now;
  }
}
