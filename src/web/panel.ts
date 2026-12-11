import type { AgentEvent, ToolKind } from '../core/types';
import type { Character } from './character';

/** Side panel: who is on the team right now, and a running activity log. */

const MAX_LOG = 120;

const TOOL_TAG: Readonly<Record<ToolKind, string>> = {
  read: 'READ',
  edit: 'EDIT',
  bash: 'RUN',
  web: 'WEB',
  plan: 'PLAN',
  agent: 'AGENT',
  skill: 'SKILL',
  mcp: 'CALL',
  ask: 'ASK',
  other: 'TOOL',
};

interface LogLine {
  readonly tag: string;
  readonly text: string;
  readonly tone: 'neutral' | 'good' | 'bad' | 'you' | 'warn';
}

function describe(ev: AgentEvent, safe: boolean): LogLine | null {
  const hide = (s: string): string => (safe ? '…' : s);
  switch (ev.t) {
    case 'session':
      return { tag: 'JOIN', text: `${ev.project} clocked in`, tone: 'neutral' };
    case 'prompt':
      return { tag: 'NOTE', text: hide(ev.text), tone: 'you' };
    case 'say':
      return { tag: 'SAYS', text: hide(ev.text), tone: 'neutral' };
    case 'tool_start':
      return { tag: TOOL_TAG[ev.kind], text: ev.label || ev.tool, tone: ev.kind === 'ask' ? 'warn' : 'neutral' };
    case 'tool_end':
      return ev.ok ? null : { tag: 'FAIL', text: ev.output.at(-1) ?? 'tool failed', tone: 'bad' };
    case 'turn_end':
      return { tag: 'DONE', text: 'turn finished', tone: 'good' };
    case 'compact':
      return { tag: 'PACK', text: 'context compacted', tone: 'neutral' };
    case 'api_error':
      return { tag: 'ERR', text: 'API error, retrying', tone: 'warn' };
    case 'interrupt':
      return { tag: 'STOP', text: 'interrupted by you', tone: 'warn' };
    default:
      return null;
  }
}

export function appendLog(list: HTMLElement, ev: AgentEvent, who: Character | undefined, safe: boolean): void {
  const line = describe(ev, safe);
  if (!line) return;
  const li = document.createElement('li');
  li.className = `tone-${line.tone}`;
  const time = document.createElement('time');
  time.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const chip = document.createElement('span');
  chip.className = 'chip';
  chip.style.background = who?.palette.shirt ?? '#888';
  chip.title = who?.project ?? '';
  const tag = document.createElement('b');
  tag.textContent = line.tag;
  const text = document.createElement('span');
  text.className = 'text';
  text.textContent = line.text;
  li.append(time, chip, tag, text);
  list.prepend(li);
  while (list.childElementCount > MAX_LOG) list.lastElementChild?.remove();
}

const ACT_WORDS: Readonly<Record<string, string>> = {
  read: 'reading files',
  type: 'writing code',
  bash: 'running a command',
  browse: 'researching',
  skill: 'reading a manual',
  plan: 'planning',
  delegate: 'delegating',
  mail: 'calling another team',
  ask: 'asking you',
  think: 'thinking',
  note: 'reading your note',
  speak: 'talking',
  report: 'reporting back',
  archive: 'archiving context',
  other: 'working',
};

export function statusOf(ch: Character, now: number): { text: string; waiting: boolean } {
  if (ch.isWaiting(now)) return { text: 'needs you', waiting: true };
  const act = ch.act();
  if (act) return { text: ACT_WORDS[act] ?? 'working', waiting: false };
  if (ch.isAsleep()) return { text: 'asleep', waiting: false };
  if (ch.isAtCoffee()) return { text: 'coffee break', waiting: false };
  return { text: 'idle', waiting: false };
}

export function renderRoster(list: HTMLElement, chars: readonly Character[], overflow: number, now: number): void {
  const items = chars.map((ch) => {
    const { text, waiting } = statusOf(ch, now);
    const li = document.createElement('li');
    if (waiting) li.className = 'waiting';
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.style.background = ch.palette.shirt;
    const name = document.createElement('b');
    name.textContent = ch.project;
    const state = document.createElement('span');
    state.className = 'state';
    state.textContent = text;
    li.append(chip, name, state);
    return li;
  });
  if (overflow > 0) {
    const li = document.createElement('li');
    li.className = 'more';
    li.textContent = `+${overflow} more session${overflow > 1 ? 's' : ''} (office is full)`;
    items.push(li);
  }
  list.replaceChildren(...items);
}
