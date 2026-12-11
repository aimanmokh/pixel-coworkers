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

export class Progress {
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

  forget(sid: string): void {
    this.todos.delete(sid);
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
