import type { AgentEvent } from './types';

/**
 * What the coding itself looks like from across the room: the build light
 * (last real build/test result), the wall of files touched, and how many
 * dev servers are humming in the rack.
 */

export type BuildState = 'none' | 'running' | 'pass' | 'fail';

export interface FileCard {
  readonly name: string;
  readonly reads: number;
  readonly edits: number;
  readonly added: number;
  readonly removed: number;
}

const BUILD_CMD =
  /\b(test|tests|vitest|jest|pytest|phpunit|mocha|spec|tsc|typecheck|lint|eslint|ruff|build|cargo (build|test|check)|go (build|test|vet)|mvn|gradle)\b/i;
const FILE_TOOLS = new Set(['Read', 'Edit', 'Write', 'MultiEdit', 'NotebookEdit']);
const STOP_TOOLS = new Set(['TaskStop', 'KillShell']);
const MAX_FILES = 60;

interface MutableCard {
  reads: number;
  edits: number;
  added: number;
  removed: number;
  at: number;
}

export class CodeBoard {
  private state: BuildState = 'none';
  private label = '';
  private running = new Map<string, string>();
  private cards = new Map<string, MutableCard>();
  private servers: string[] = [];

  apply(ev: AgentEvent, now: number): void {
    if (ev.t === 'tool_start') return this.started(ev, now);
    if (ev.t === 'tool_end') return this.ended(ev.id, ev.ok);
  }

  build(): { readonly state: BuildState; readonly label: string } {
    return { state: this.state, label: this.label };
  }

  files(limit: number): FileCard[] {
    return [...this.cards.entries()]
      .sort((a, b) => b[1].at - a[1].at)
      .slice(0, limit)
      .map(([name, c]) => ({ name, reads: c.reads, edits: c.edits, added: c.added, removed: c.removed }));
  }

  serversUp(): number {
    return this.servers.length;
  }

  private started(ev: Extract<AgentEvent, { t: 'tool_start' }>, now: number): void {
    if (ev.background) this.servers.push(ev.id);
    else if (STOP_TOOLS.has(ev.tool)) this.servers.shift();
    if (ev.kind === 'bash' && !ev.background && BUILD_CMD.test(ev.label)) {
      const command = ev.label.replace(/^\$\s*/, '');
      this.running.set(ev.id, command);
      this.state = 'running';
      this.label = command;
    }
    if (FILE_TOOLS.has(ev.tool) && ev.label) this.touch(ev.label, ev.kind === 'edit', ev.lines, now);
  }

  private ended(id: string, ok: boolean): void {
    const command = this.running.get(id);
    if (command === undefined) return;
    this.running.delete(id);
    this.state = ok ? 'pass' : 'fail';
    this.label = command;
  }

  private touch(name: string, edit: boolean, lines: readonly { sign: string }[], now: number): void {
    const card = this.cards.get(name) ?? { reads: 0, edits: 0, added: 0, removed: 0, at: now };
    if (edit) {
      card.edits += 1;
      card.added += lines.filter((l) => l.sign === '+').length;
      card.removed += lines.filter((l) => l.sign === '-').length;
    } else {
      card.reads += 1;
    }
    card.at = now;
    this.cards.set(name, card);
    if (this.cards.size > MAX_FILES) {
      const oldest = [...this.cards.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (oldest) this.cards.delete(oldest[0]);
    }
  }
}
