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
  return `${Math.round(c.share * 100)}% · ${kilo(c.used)} / ${kilo(c.limit)}`;
}

export class Progress {
  private context = new Map<string, ContextReading>();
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
      case 'context': {
        const share = Math.min(1, ev.used / ev.limit);
        this.context.set(ev.sid, { used: ev.used, limit: ev.limit, share, level: contextLevel(share) });
        return;
      }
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

  contextOf(sid: string): ContextReading | null {
    return this.context.get(sid) ?? null;
  }

  forgetContext(sid: string): void {
    this.context.delete(sid);
  }

  forget(sid: string): void {
    this.todos.delete(sid);
    this.context.delete(sid);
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
