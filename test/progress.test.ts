import { describe, expect, it } from 'vitest';
import { Progress } from '../src/core/progress';

describe('Progress', () => {
  it('tracks the latest todo list per session', () => {
    const p = new Progress();
    p.apply({ t: 'todos', sid: 's', ts: 0, items: [{ text: 'a', status: 'completed' }, { text: 'b', status: 'pending' }] }, 1);
    expect(p.todoCount('s')).toEqual({ done: 1, total: 2 });
    p.apply({ t: 'todos', sid: 's', ts: 0, items: [{ text: 'a', status: 'completed' }, { text: 'b', status: 'completed' }] }, 2);
    expect(p.todoCount('s')).toEqual({ done: 2, total: 2 });
  });

  it('counts subagents as team tasks that finish when they end their turn', () => {
    const p = new Progress();
    p.apply({ t: 'subagent_start', sid: 'a1', ts: 0, parent: 's', label: 'Research', role: 'Explore' }, 1);
    p.apply({ t: 'subagent_start', sid: 'a2', ts: 0, parent: 's', label: 'Review', role: 'reviewer' }, 1);
    p.apply({ t: 'turn_end', sid: 'a1', ts: 0 }, 2);
    expect(p.teamCount('s')).toEqual({ done: 1, total: 2 });
    expect(p.team('s').map((m) => m.state)).toEqual(['done', 'working']);
  });

  it('marks a subagent failed on interrupt', () => {
    const p = new Progress();
    p.apply({ t: 'subagent_start', sid: 'a1', ts: 0, parent: 's', label: 'x', role: 'agent' }, 1);
    p.apply({ t: 'interrupt', sid: 'a1', ts: 0 }, 2);
    expect(p.team('s')[0]?.state).toBe('failed');
  });

  it('forgets a session that left the office', () => {
    const p = new Progress();
    p.apply({ t: 'todos', sid: 's', ts: 0, items: [{ text: 'a', status: 'pending' }] }, 1);
    p.apply({ t: 'subagent_start', sid: 'a1', ts: 0, parent: 's', label: 'x', role: 'agent' }, 1);
    p.forget('s');
    expect(p.todoList('s')).toEqual([]);
    expect(p.team('s')).toEqual([]);
    expect(p.latestTodoSession()).toBeNull();
  });

  it('remembers which session changed its plan most recently', () => {
    const p = new Progress();
    p.apply({ t: 'todos', sid: 'x', ts: 0, items: [{ text: 'a', status: 'pending' }] }, 1);
    p.apply({ t: 'todos', sid: 'y', ts: 0, items: [{ text: 'b', status: 'pending' }] }, 5);
    expect(p.latestTodoSession()).toBe('y');
  });
});
