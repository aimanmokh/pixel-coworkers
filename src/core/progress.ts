import type { AgentEvent, TodoItem } from './types';

/**
 * What is done and what is left: the latest todo list of each session, plus
 * every subagent it hired, counted as a team task.
 */

export type MemberState = 'working' | 'done' | 'failed';

export interface TeamMember {
  readonly id: string;
  readonly label: string;
  readonly role: string;
  readonly state: MemberState;
}

export interface Count {
  readonly done: number;
  readonly total: number;
}

export type ContextLevel = 'ok' | 'warm' | 'full';

export interface ContextReading {
  readonly used: number;
  readonly limit: number;
  /** False when the 200k window is only assumed (the transcript never states it). */
  readonly known: boolean;
  /** used / limit, 0..1. */
  readonly share: number;
  readonly level: ContextLevel;
}

export function contextLevel(share: number): ContextLevel {
  if (share >= 0.85) return 'full';
  return share >= 0.6 ? 'warm' : 'ok';
}

const kilo = (n: number): string => (n >= 1_000_000 ? `${Math.round(n / 100_000) / 10}M` : `${Math.round(n / 1000)}k`);

/** "62% · 124k / 200k" */
export function contextText(c: ContextReading): string {
  return `${Math.round(c.share * 100)}% · ${kilo(c.used)} / ${kilo(c.limit)}${c.known ? '' : ' (assumed)'}`;
}

export class Progress {
  private context = new Map<string, ContextReading>();
  private largeWindow = new Set<string>();
  private todos = new Map<string, { items: readonly TodoItem[]; at: number }>();
  private teams = new Map<string, Map<string, TeamMember>>();
  private parentOf = new Map<string, string>();

  apply(ev: AgentEvent, now: number): void {
    switch (ev.t) {
      case 'todos':
        this.todos.set(ev.sid, { items: ev.items, at: now });
        return;
      case 'subagent_start': {
        this.clearFinishedTeam(ev.parent);
        const team = this.teams.get(ev.parent) ?? new Map<string, TeamMember>();
        team.set(ev.sid, { id: ev.sid, label: ev.label, role: ev.role, state: 'working' });
        this.teams.set(ev.parent, team);
        this.parentOf.set(ev.sid, ev.parent);
        return;
      }
      case 'context':
        return this.readContext(ev.sid, ev.used, ev.limit, ev.known);
      case 'compact':
        this.context.delete(ev.sid);
        return;
      case 'turn_end':
        return this.setState(ev.sid, 'done');
      case 'interrupt':
        return this.setState(ev.sid, 'failed');
      default:
        return;
    }
  }

  todoList(sid: string): readonly TodoItem[] {
    return this.todos.get(sid)?.items ?? [];
  }

  todoCount(sid: string): Count {
    const items = this.todoList(sid);
    return { done: items.filter((i) => i.status === 'completed').length, total: items.length };
  }

  team(sid: string): TeamMember[] {
    return [...(this.teams.get(sid)?.values() ?? [])];
  }

  teamCount(sid: string): Count {
    const team = this.team(sid);
    return { done: team.filter((m) => m.state !== 'working').length, total: team.length };
  }

  /** The session whose plan changed most recently: its list goes on the whiteboard. */
  latestTodoSession(): string | null {
    let best: string | null = null;
    let at = -Infinity;
    for (const [sid, t] of this.todos) {
      if (t.at > at) {
        best = sid;
        at = t.at;
      }
    }
    return best;
  }

  /** The lead who hired a helper most recently (a running one before a finished team), or null. */
  latestTeamSession(): string | null {
    const leads = [...this.teams].filter(([, t]) => t.size > 0);
    const busy = leads.filter(([, t]) => [...t.values()].some((m) => m.state === 'working'));
    return (busy.at(-1) ?? leads.at(-1))?.[0] ?? null;
  }

  /** Whose plan goes on the whiteboard: the latest todo list, else the helpers of the lead who hired most recently. */
  boardPlan(): { readonly boardTodos: readonly TodoItem[]; readonly boardTeam: readonly TeamMember[] } {
    const todoSid = this.latestTodoSession();
    const todos = todoSid ? this.todoList(todoSid) : [];
    const teamSid = todos.length === 0 ? this.latestTeamSession() : null;
    return { boardTodos: todos, boardTeam: teamSid ? this.team(teamSid) : [] };
  }

  /** A session once seen with the 1M window keeps it: a smaller prompt after compaction does not shrink it. */
  private readContext(sid: string, used: number, eventLimit: number, eventKnown: boolean): void {
    const largeBefore = this.largeWindow.has(sid);
    if (eventLimit > 200_000) this.largeWindow.add(sid);
    const limit = largeBefore ? Math.max(eventLimit, 1_000_000) : eventLimit;
    const known = eventKnown || largeBefore;
    const share = Math.min(1, used / limit);
    this.context.set(sid, { used, limit, known, share, level: contextLevel(share) });
  }

  contextOf(sid: string): ContextReading | null {
    return this.context.get(sid) ?? null;
  }

  forgetContext(sid: string): void {
    this.context.delete(sid);
    this.largeWindow.delete(sid);
  }

  forget(sid: string): void {
    this.todos.delete(sid);
    this.forgetContext(sid);
    for (const id of this.teams.get(sid)?.keys() ?? []) this.parentOf.delete(id);
    this.teams.delete(sid);
  }

  /** Drop finished team rosters once nobody is working, so old brainstorms don't pile up. */
  clearFinishedTeam(sid: string): void {
    const team = this.teams.get(sid);
    if (team && [...team.values()].every((m) => m.state !== 'working')) this.teams.delete(sid);
  }

  private setState(id: string, state: MemberState): void {
    const parent = this.parentOf.get(id);
    const member = parent ? this.teams.get(parent)?.get(id) : undefined;
    if (parent && member) this.teams.get(parent)!.set(id, { ...member, state });
  }
}
