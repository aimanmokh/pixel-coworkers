import { DESKS, GRID, SLOTS, isDoorway } from '../../src/core/building';
import { Crowd } from '../../src/core/crowd';
import { TILE } from '../../src/core/office';
import { Reservations } from '../../src/core/reservations';
import type { AgentEvent, ToolKind } from '../../src/core/types';
import { Character, type SimContext } from '../../src/web/character';
import { freeDeskFor, freeHireSpotFor } from '../../src/web/seating';

/**
 * A headless office for crowd tests: real reservations, the real tile crowd and real people, run
 * frame by frame without a browser. Seats and desks are handed out the way the page does it.
 */

export interface OfficeSim {
  readonly chars: Map<string, Character>;
  readonly sim: SimContext;
  lead(sid: string, now: number, asleep?: boolean): Character;
  hire(sid: string, parent: string, now: number): Character;
  push(sid: string, ev: AgentEvent, now: number): void;
  run(fromMs: number, toMs: number, each?: (now: number) => void): void;
}

export function officeSim(hour = 10): OfficeSim {
  const chars = new Map<string, Character>();
  const sim: SimContext = {
    res: new Reservations({ ...SLOTS }, (x, y) => GRID.blocked(x, y), isDoorway),
    crowd: new Crowd(),
    live: false,
    occupied: (tile, who) => sim.res.isTaken(tile, who) || [...chars.values()].some((c) => c.sid !== who && c.currentTile().x === tile.x && c.currentTile().y === tile.y),
    locate: (id) => chars.get(id),
    hour,
    weather: 'clear',
    partnerFor: (who, now) => [...chars.values()].find((c) => c !== who && c.canJoin(now)),
  };
  const people = [...chars.values()];
  return {
    chars,
    sim,
    lead(sid, now, asleep = false) {
      const desk = freeDeskFor([...chars.values()]) ?? 0;
      const ch = new Character(sid, sid, DESKS[desk]!.seat, desk, now, asleep);
      chars.set(sid, ch);
      return ch;
    },
    hire(sid, parent, now) {
      const spot = freeHireSpotFor([...chars.values()]);
      if (!spot) throw new Error('no hire spot');
      const ch = new Character(sid, sid, spot.slot, null, now, false, parent, 'general-purpose', '#f4efe1');
      ch.homeSeated = spot.seated;
      chars.set(sid, ch);
      return ch;
    },
    push(sid, ev, now) {
      chars.get(sid)?.push(ev, now);
    },
    run(fromMs, toMs, each) {
      void people;
      for (let now = fromMs; now <= toMs; now += 33) {
        for (const c of [...chars.values()]) {
          c.update(0.033, now, sim);
          if (c.gone) {
            sim.crowd.release(c.sid);
            sim.res.release(c.sid);
            chars.delete(c.sid);
          }
        }
        each?.(now);
      }
    },
  };
}

let ids = 0;
/** A tool call that starts now and ends `ms` later. */
export function tool(sid: string, kind: ToolKind, at: number, label = 'x', ms = 800): [AgentEvent, AgentEvent] {
  const id = `t${ids++}`;
  return [
    { t: 'tool_start', sid, ts: at, id, tool: kind, kind, label, lines: [] },
    { t: 'tool_end', sid, ts: at + ms, id, ok: true, output: [] },
  ];
}

/** Everyone standing still and in view, as tile points (feet / TILE). */
export function standers(chars: Iterable<Character>, now: number): { sid: string; x: number; y: number; seated: boolean }[] {
  return [...chars]
    .filter((c) => !c.isHidden(now) && !c.street && (c.arrived() || c.isStillOrStuck()))
    .map((c) => ({ sid: c.sid, x: c.x / TILE, y: c.y / TILE, seated: c.seated }));
}

/** Pairs of people standing closer than `gap` tiles. */
export function clashes(people: readonly { sid: string; x: number; y: number }[], gap: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < people.length; i++) {
    for (let j = i + 1; j < people.length; j++) {
      const a = people[i]!;
      const b = people[j]!;
      if (Math.hypot(a.x - b.x, a.y - b.y) < gap) out.push(`${a.sid}~${b.sid} @${a.x.toFixed(2)},${a.y.toFixed(2)}`);
    }
  }
  return out;
}
