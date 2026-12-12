import { EngActivity, type Command } from '../core/eng-activity';
import type { AgentEvent } from '../core/types';

/**
 * Engineering's slice of the world state: what its props show this frame. Built from the event
 * stream (EngActivity) and from where the people are, kept in one object so the shared WorldState
 * only grows by one field.
 */

export interface EngView {
  /** The last command at the terminal and how it ended. */
  readonly command: Command | null;
  readonly apiErrorAt: number | null;
  /** Crumpled paper waiting in the bin. */
  readonly binPapers: number;
  /** When the whiteboard's todo was ticked off (the board's session). */
  doneAt(text: string): number | null;
  /** Context-window share (0..1) of whoever owns each desk. */
  readonly deskContext: ReadonlyMap<number, number>;
  /** Subagents out working for each desk's owner. */
  readonly deskSubagents: ReadonlyMap<number, number>;
  /** When each desk's owner last came back from the filing cabinet. */
  readonly deskFolderAt: ReadonlyMap<number, number>;
  /** Someone stands at the front of this 1x1 piece (the water cooler glugs only then). */
  inUse(at: { readonly x: number; readonly y: number }): boolean;
}

/** The people EngWorld needs to know about (a Character, narrowed). */
export interface EngPerson {
  readonly sid: string;
  readonly desk: number | null;
  readonly parent: string | null;
  act(): string | null;
  isSubagent(): boolean;
  readonly arrived: boolean;
  /** Where they stand, in floor tiles (fractional). */
  readonly tile?: readonly [number, number];
}

/** How near the front of a piece (in tiles) someone must stand to be using it. */
const USE_REACH = 0.9;

export class EngWorld {
  private readonly activity = new EngActivity();
  private readonly folders = new Map<number, number>();
  private night = false;

  apply(ev: AgentEvent, now: number): void {
    this.activity.apply(ev, now);
  }

  view(people: readonly EngPerson[], now: number, night: boolean, boardSid: string | null, contextOf: (sid: string) => number | null): EngView {
    if (night && !this.night) this.activity.clean();
    this.night = night;
    const deskContext = new Map<number, number>();
    const deskSubagents = new Map<number, number>();
    const deskOf = new Map(people.filter((p) => p.desk !== null).map((p) => [p.sid, p.desk!] as const));
    for (const p of people) {
      if (p.desk === null) continue;
      const share = contextOf(p.sid);
      if (share !== null) deskContext.set(p.desk, share);
      if (p.act() === 'read' && p.arrived) this.folders.set(p.desk, now);
    }
    for (const p of people) {
      const desk = p.isSubagent() && p.parent ? deskOf.get(p.parent) : undefined;
      if (desk !== undefined) deskSubagents.set(desk, (deskSubagents.get(desk) ?? 0) + 1);
    }
    const a = this.activity;
    return {
      command: a.command(),
      apiErrorAt: a.apiErrorAt(),
      binPapers: a.binPapers(),
      doneAt: (text) => (boardSid ? a.doneAt(boardSid, text) : null),
      deskContext,
      deskSubagents,
      deskFolderAt: new Map(this.folders),
      inUse: ({ x, y }) => people.some((p) => p.tile !== undefined && Math.hypot(p.tile[0] - (x + 0.5), p.tile[1] - (y + 1.5)) <= USE_REACH),
    };
  }
}
