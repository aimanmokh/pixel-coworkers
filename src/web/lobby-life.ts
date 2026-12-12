import type { AgentEvent } from '../core/types';

/**
 * What the lobby, the mail room and the game lounge remember of the work going on (the lobby
 * detail pass): parcels for helpers out, refused calls shredded, letters in each lead's pigeonhole,
 * a jammed or finished print, the last test run on the lounge TV, the day's best clean streak on
 * the arcade, the reception bell, the site on the kiosk, the titles on the logo ticker, and when
 * each place was last left (for the mess it leaves). Pure state, fed events and positions; the
 * renderer only reads `view()`.
 */

/** Who an event belongs to: its lead (the session itself, or a helper's parent) and whether it came from a helper. */
export interface Who {
  readonly lead: string;
  readonly helper: boolean;
}

/** Places whose last use leaves a trace. */
export interface Occupancy {
  readonly pod: boolean;
  readonly pingpong: boolean;
  readonly sofa: boolean;
  readonly kiosk: boolean;
}
type Place = keyof Occupancy;

export interface LobbyState {
  readonly helpersOut: number;
  readonly shredded: number;
  readonly shredAt: number | null;
  /** Letters waiting per lead, and the leads in pigeonhole order (first come, first cubby). */
  readonly letters: ReadonlyMap<string, number>;
  readonly cubbies: readonly string[];
  readonly jamAt: number | null;
  readonly printDoneAt: number | null;
  readonly lastTest: { readonly ok: boolean; readonly at: number } | null;
  readonly streak: number;
  readonly best: number;
  /** When the best streak last went up (the arcade flashes a new record). */
  readonly recordAt: number | null;
  readonly bellAt: number | null;
  readonly site: { readonly host: string; readonly at: number } | null;
  /** Active session titles, newest first. */
  readonly titles: readonly string[];
  /** When each place was last left; null while in use or never used. */
  readonly left: Readonly<Record<Place, number | null>>;
}

const TEST_RUN = /\b(test|tests|vitest|jest|pytest|mocha|phpunit|rspec|cargo test|go test)\b/i;
/** Does this shell label run a test suite? */
export function isTestRun(label: string): boolean {
  return TEST_RUN.test(label);
}

const HOST = /(?:https?:\/\/)?(?:www\.)?((?:[a-z0-9-]+\.)+[a-z]{2,})(?=[/:?#\s]|$)/i;
/** The site a browser call is on, from its label, without "www.". */
export function hostOf(label: string): string | null {
  const m = HOST.exec(label);
  return m ? m[1]!.toLowerCase() : null;
}

/** Streaks shorter than this are not worth a fanfare. */
const RECORD_MIN = 5;
const MAX_CUBBIES = 12;
const MAX_TITLES = 4;

type Pending = 'publish' | 'test' | 'mail' | 'other';

export class LobbyLife {
  private readonly helpers = new Set<string>();
  private readonly pending = new Map<string, Pending>();
  private readonly letterCount = new Map<string, number>();
  private readonly cubbyOrder: string[] = [];
  private readonly titleBySid = new Map<string, { title: string; at: number }>();
  private readonly lastUse: Record<Place, boolean> = { pod: false, pingpong: false, sofa: false, kiosk: false };
  private readonly leftAt: Record<Place, number | null> = { pod: null, pingpong: null, sofa: null, kiosk: null };
  private shredded = 0;
  private shredAt: number | null = null;
  private jamAt: number | null = null;
  private printDoneAt: number | null = null;
  private lastTest: LobbyState['lastTest'] = null;
  private streak = 0;
  private best = 0;
  private recordAt: number | null = null;
  private bellAt: number | null = null;
  private site: LobbyState['site'] = null;

  /** Feed one event. `live` is false while replaying history: nothing rings or flashes then. */
  push(ev: AgentEvent, now: number, who: Who, live: boolean): void {
    switch (ev.t) {
      case 'subagent_start':
        this.helpers.add(ev.sid);
        return;
      case 'turn_end':
      case 'session_end':
        this.helpers.delete(ev.sid);
        if (!who.helper) this.letterCount.delete(who.lead);
        if (ev.t === 'session_end' && !who.helper) this.titleBySid.delete(ev.sid);
        return;
      case 'title':
        this.titleBySid.set(ev.sid, { title: ev.title, at: now });
        return;
      case 'prompt':
        if (live && !who.helper) this.bellAt = now;
        return;
      case 'notice':
        if (ev.kind === 'peer') this.letter(who.lead);
        return;
      case 'tool_start':
        return this.started(ev, now);
      case 'tool_end':
        return this.ended(ev, now, who, live);
      default:
        return;
    }
  }

  /** Where people are now: a place that empties records when it was left. */
  observe(now: number, occ: Occupancy): void {
    for (const place of Object.keys(occ) as Place[]) {
      if (occ[place]) this.leftAt[place] = null;
      else if (this.lastUse[place]) this.leftAt[place] = now;
      this.lastUse[place] = occ[place];
    }
  }

  view(_now: number): LobbyState {
    return {
      helpersOut: this.helpers.size,
      shredded: this.shredded,
      shredAt: this.shredAt,
      letters: new Map(this.letterCount),
      cubbies: [...this.cubbyOrder],
      jamAt: this.jamAt,
      printDoneAt: this.printDoneAt,
      lastTest: this.lastTest,
      streak: this.streak,
      best: this.best,
      recordAt: this.recordAt,
      bellAt: this.bellAt,
      site: this.site,
      titles: [...this.titleBySid.values()].sort((a, b) => b.at - a.at).slice(0, MAX_TITLES).map((t) => t.title),
      left: { ...this.leftAt },
    };
  }

  private started(ev: Extract<AgentEvent, { t: 'tool_start' }>, now: number): void {
    const kind: Pending = ev.kind === 'publish' ? 'publish' : ev.kind === 'mcp' ? 'mail' : ev.kind === 'bash' && isTestRun(ev.label) ? 'test' : 'other';
    this.pending.set(ev.id, kind);
    if (ev.kind === 'browser') {
      const host = hostOf(ev.label) ?? hostOf(ev.detail ?? '');
      if (host) this.site = { host, at: now };
    }
  }

  private ended(ev: Extract<AgentEvent, { t: 'tool_end' }>, now: number, who: Who, live: boolean): void {
    const kind = this.pending.get(ev.id) ?? 'other';
    this.pending.delete(ev.id);
    if (ev.denied) {
      this.shredded += 1;
      if (live) this.shredAt = now;
      return;
    }
    this.count(ev.ok, now);
    if (kind === 'publish') {
      if (ev.ok) this.printDoneAt = now;
      else if (live) this.jamAt = now;
    }
    if (kind === 'test') this.lastTest = { ok: ev.ok, at: now };
    if (kind === 'mail' && ev.ok) this.letter(who.lead);
  }

  private count(ok: boolean, now: number): void {
    if (!ok) {
      this.streak = 0;
      return;
    }
    this.streak += 1;
    if (this.streak > this.best) {
      this.best = this.streak;
      if (this.best >= RECORD_MIN) this.recordAt = now;
    }
  }

  private letter(lead: string): void {
    if (!this.cubbyOrder.includes(lead) && this.cubbyOrder.length < MAX_CUBBIES) this.cubbyOrder.push(lead);
    this.letterCount.set(lead, (this.letterCount.get(lead) ?? 0) + 1);
  }
}
