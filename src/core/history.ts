import type { AgentEvent } from './types';

/**
 * The full record of each session, for the click-to-open session view:
 * every prompt, reply, tool call with its whole output, hire and milestone.
 * Nothing in the chat should be missing here.
 */

export type EntryKind = 'you' | 'reply' | 'thought' | 'tool' | 'note' | 'event';
export type ToolStatus = 'running' | 'ok' | 'fail' | 'denied';

export interface Entry {
  readonly id: number;
  readonly kind: EntryKind;
  readonly at: number;
  readonly title: string;
  readonly body: string;
  readonly tool?: string;
  readonly toolKind?: string;
  readonly status?: ToolStatus;
  readonly output?: string;
}

const DEFAULT_LIMIT = 400;

export class History {
  private entries = new Map<string, Entry[]>();
  private versions = new Map<string, number>();
  private toolOwner = new Map<string, string>();
  private seq = 0;

  constructor(private readonly limit = DEFAULT_LIMIT) {}

  list(sid: string): readonly Entry[] {
    return this.entries.get(sid) ?? [];
  }

  /** Increases whenever a session's record changes, so views know when to redraw. */
  version(sid: string): number {
    return this.versions.get(sid) ?? 0;
  }

  forget(sid: string): void {
    this.entries.delete(sid);
    this.versions.delete(sid);
  }

  apply(ev: AgentEvent, now: number): void {
    switch (ev.t) {
      case 'prompt':
        return this.add(ev.sid, { kind: 'you', at: now, title: 'You', body: ev.text });
      case 'say':
        return this.add(ev.sid, { kind: 'reply', at: now, title: 'Reply', body: ev.text });
      case 'thinking': {
        if (!ev.text && !ev.durationMs) {
          return this.last(ev.sid)?.title === 'Thinking' ? undefined : this.event(ev.sid, now, 'Thinking');
        }
        const secs = ev.durationMs ? Math.max(1, Math.round(ev.durationMs / 1000)) : 0;
        return this.add(ev.sid, {
          kind: 'thought',
          at: now,
          title: secs ? `Thought for ${secs}s` : 'Thought',
          body: ev.text ?? '(content not saved by Claude Code)',
        });
      }
      case 'tool_start':
        this.toolOwner.set(ev.id, ev.sid);
        return this.add(ev.sid, {
          kind: 'tool',
          at: now,
          title: ev.label || ev.tool,
          body: ev.detail ?? ev.label,
          tool: `${ev.id}`,
          toolKind: ev.tool,
          status: 'running',
        });
      case 'tool_end':
        return this.finish(ev.id, ev.ok ? 'ok' : ev.denied ? 'denied' : 'fail', ev.full ?? ev.output.join('\n'));
      case 'subagent_start':
        this.event(ev.parent, now, `Hired ${ev.role}: ${ev.label}`);
        return this.event(ev.sid, now, `Joined as ${ev.role}: ${ev.label}`);
      case 'todos':
        return this.add(ev.sid, {
          kind: 'note',
          at: now,
          title: `Plan ${ev.items.filter((i) => i.status === 'completed').length}/${ev.items.length}`,
          body: ev.items.map((i) => `${i.status === 'completed' ? '✓' : i.status === 'in_progress' ? '▶' : '○'} ${i.text}`).join('\n'),
        });
      case 'notice': {
        const title = ev.kind === 'task' ? '📬 Background task' : ev.kind === 'peer' ? '✉ Message from a teammate' : `⌘ ${ev.text}`;
        return this.add(ev.sid, { kind: ev.kind === 'command' ? 'event' : 'note', at: now, title, body: ev.kind === 'command' ? '' : ev.text });
      }
      case 'turn_end':
        return this.event(ev.sid, now, 'Turn finished');
      case 'compact':
        return this.event(ev.sid, now, 'Context compacted (older messages archived)');
      case 'api_error':
        return this.event(ev.sid, now, 'API error, retrying');
      case 'interrupt':
        return this.event(ev.sid, now, 'Interrupted by you');
      case 'waiting':
        return this.event(ev.sid, now, ev.reason === 'permission' ? 'Waiting for your permission' : 'Waiting for your input');
      default:
        return;
    }
  }

  private last(sid: string): Entry | undefined {
    return this.entries.get(sid)?.at(-1);
  }

  private event(sid: string, at: number, title: string): void {
    this.add(sid, { kind: 'event', at, title, body: '' });
  }

  private add(sid: string, entry: Omit<Entry, 'id'>): void {
    const list = this.entries.get(sid) ?? [];
    const next = [...list, { ...entry, id: ++this.seq }];
    this.entries.set(sid, next.length > this.limit ? next.slice(next.length - this.limit) : next);
    this.bump(sid);
  }

  private finish(toolId: string, status: ToolStatus, output: string): void {
    const sid = this.toolOwner.get(toolId);
    if (!sid) return;
    this.toolOwner.delete(toolId);
    const list = this.entries.get(sid);
    if (!list) return;
    this.entries.set(
      sid,
      list.map((e) => (e.tool === toolId ? { ...e, status, output } : e)),
    );
    this.bump(sid);
  }

  private bump(sid: string): void {
    this.versions.set(sid, (this.versions.get(sid) ?? 0) + 1);
  }
}
