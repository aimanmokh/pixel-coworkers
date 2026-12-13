import type { AgentEvent, ToolKind } from '../core/types';

/**
 * Small "tells" read off the event stream, per session, for the overlay and the panel:
 * - stuck (UI-F04): the oldest tool still running past STUCK_MS;
 * - diff stamps (UI-F05): "+12 −3" when an edit lands;
 * - turn receipts (UI-F06): what a turn did, from your prompt to its end.
 * Pure bookkeeping: times come in as arguments.
 */

/** A tool running longer than this reads as stuck (a hung command, a slow build). */
export const STUCK_MS = 90_000;
/** How long a diff stamp floats. */
export const STAMP_MS = 1800;

/** m:ss, or h:mm:ss past an hour. */
export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

interface OpenTool {
  readonly kind: ToolKind;
  readonly label: string;
  readonly since: number;
  readonly background: boolean;
  readonly adds: number;
  readonly dels: number;
}

interface Turn {
  readonly since: number;
  edits: number;
  runs: number;
  reads: number;
  fails: number;
}

export interface Stamp {
  readonly sid: string;
  readonly text: string;
  readonly born: number;
}

export interface Stuck {
  readonly label: string;
  readonly kind: ToolKind;
  readonly ms: number;
}

const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;

export class Tells {
  private readonly open = new Map<string, Map<string, OpenTool>>();
  private readonly turns = new Map<string, Turn>();
  private stampList: Stamp[] = [];

  apply(ev: AgentEvent, now: number): void {
    switch (ev.t) {
      case 'prompt':
        this.turns.set(ev.sid, { since: now, edits: 0, runs: 0, reads: 0, fails: 0 });
        return;
      case 'tool_start':
        return this.started(ev, now);
      case 'tool_end':
        return this.ended(ev, now);
      case 'turn_end':
      case 'session_end':
      case 'interrupt':
        this.open.delete(ev.sid);
        return;
      default:
        return;
    }
  }

  private started(ev: Extract<AgentEvent, { t: 'tool_start' }>, now: number): void {
    const tools = this.open.get(ev.sid) ?? new Map<string, OpenTool>();
    const adds = ev.lines.filter((l) => l.sign === '+').length;
    const dels = ev.lines.filter((l) => l.sign === '-').length;
    tools.set(ev.id, { kind: ev.kind, label: ev.label || ev.tool, since: now, background: ev.background === true, adds, dels });
    this.open.set(ev.sid, tools);
    const turn = this.turns.get(ev.sid);
    if (!turn) return;
    if (ev.kind === 'edit') turn.edits += 1;
    else if (ev.kind === 'bash') turn.runs += 1;
    else if (ev.kind === 'read') turn.reads += 1;
  }

  private ended(ev: Extract<AgentEvent, { t: 'tool_end' }>, now: number): void {
    const tools = this.open.get(ev.sid);
    const tool = tools?.get(ev.id);
    tools?.delete(ev.id);
    if (!ev.ok && !ev.denied) {
      const turn = this.turns.get(ev.sid);
      if (turn) turn.fails += 1;
    }
    if (tool && ev.ok && tool.kind === 'edit' && tool.adds + tool.dels > 0) {
      this.stampList = [...this.stampList.filter((s) => now - s.born < STAMP_MS && s.sid !== ev.sid), { sid: ev.sid, text: `+${tool.adds} −${tool.dels}`, born: now }];
    }
  }

  /** The oldest foreground tool past STUCK_MS (a question for you is never "stuck": it is waiting). */
  stuck(sid: string, now: number): Stuck | null {
    const tools = [...(this.open.get(sid)?.values() ?? [])].filter((t) => !t.background && t.kind !== 'ask' && now - t.since >= STUCK_MS);
    if (tools.length === 0) return null;
    const oldest = tools.reduce((a, b) => (b.since < a.since ? b : a));
    return { label: oldest.label, kind: oldest.kind, ms: now - oldest.since };
  }

  /** Diff stamps still floating. */
  stamps(now: number): readonly Stamp[] {
    return this.stampList.filter((s) => now - s.born >= 0 && now - s.born < STAMP_MS);
  }

  /** "2 edits · 1 run · 1 fail · 3:12" for the turn so far, or '' when it used no tools. */
  receipt(sid: string, now: number): string {
    const t = this.turns.get(sid);
    if (!t) return '';
    const parts = [
      t.edits > 0 ? plural(t.edits, 'edit') : '',
      t.runs > 0 ? plural(t.runs, 'run') : '',
      t.reads > 0 ? plural(t.reads, 'read') : '',
      t.fails > 0 ? plural(t.fails, 'fail') : '',
    ].filter(Boolean);
    return parts.length === 0 ? '' : [...parts, clock(now - t.since)].join(' · ');
  }
}
