import { contextText, type ContextReading, type Count, type MemberState, type Progress } from '../core/progress';
import type { AgentEvent, TodoItem, ToolKind } from '../core/types';
import type { Character } from './character';
import { rosterRows } from './roster-groups';
import { toneOf, type Tone } from './status-tone';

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
  browser: 'WEB',
  publish: 'PUB',
  design: 'ART',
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
      return { tag: 'JOIN', text: `${ev.title ?? ev.project} clocked in`, tone: 'neutral' };
    case 'subagent_start':
      return { tag: 'HIRE', text: `${ev.role}: ${hide(ev.label)}`, tone: 'neutral' };
    case 'todos': {
      const done = ev.items.filter((i) => i.status === 'completed').length;
      return { tag: 'PLAN', text: `${done}/${ev.items.length} tasks done`, tone: done === ev.items.length ? 'good' : 'neutral' };
    }
    case 'prompt':
      return { tag: 'NOTE', text: hide(ev.text), tone: 'you' };
    case 'say':
      return { tag: 'SAYS', text: hide(ev.text), tone: 'neutral' };
    case 'tool_start':
      return { tag: TOOL_TAG[ev.kind], text: ev.label || ev.tool, tone: ev.kind === 'ask' ? 'warn' : 'neutral' };
    case 'tool_end':
      if (ev.denied) return { tag: 'DENY', text: 'you said no', tone: 'warn' };
      return ev.ok ? null : { tag: 'FAIL', text: ev.output.at(-1) ?? 'tool failed', tone: 'bad' };
    case 'notice':
      return { tag: ev.kind === 'task' ? 'MAIL' : ev.kind === 'peer' ? 'MSG' : 'CMD', text: hide(ev.text), tone: 'neutral' };
    case 'turn_end':
      return { tag: 'DONE', text: 'turn finished', tone: 'good' };
    case 'compact':
      return { tag: 'PACK', text: 'context compacted', tone: 'neutral' };
    case 'session_end':
      return { tag: 'BYE', text: 'session closed, heading home', tone: 'neutral' };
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
  surf: 'at the browser kiosk',
  publish: 'printing a page',
  design: 'designing',
  skill: 'reading a manual',
  plan: 'planning',
  delegate: 'briefing helpers',
  message: 'talking to a teammate',
  mail: 'calling another team',
  ask: 'asking you',
  think: 'thinking',
  note: 'reading your note',
  speak: 'talking',
  report: 'reporting back',
  archive: 'archiving context',
  other: 'working',
};

function statusText(ch: Character, waiting: boolean): string {
  if (waiting) return 'needs you';
  const act = ch.act();
  if (ch.isAway()) return 'out for lunch';
  if (act === 'note' && ch.isSubagent()) return 'reading the brief';
  if (act) return ACT_WORDS[act] ?? 'working';
  if (ch.isAsleep()) return 'asleep';
  if (ch.isAtCoffee()) return 'coffee break';
  return 'idle';
}

/** What someone is doing, whether they are waiting on you, and the reserved status colour for it. */
export function statusOf(ch: Character, now: number): { text: string; waiting: boolean; tone: Tone } {
  const waiting = ch.isWaiting(now);
  return { text: statusText(ch, waiting), waiting, tone: toneOf({ waiting, act: ch.act(), failStreak: ch.failStreak() }) };
}

/** Teams opened in the roster (lead session ids); closed by default. */
const openTeams = new Set<string>();
let rerender: (() => void) | null = null;

function bindTeams(list: HTMLElement): void {
  if (list.dataset.teams) return;
  list.dataset.teams = '1';
  list.addEventListener('click', (e) => {
    const lead = (e.target as HTMLElement).closest<HTMLElement>('[data-team]')?.dataset.team;
    if (!lead) return;
    if (openTeams.has(lead)) openTeams.delete(lead);
    else openTeams.add(lead);
    rerender?.();
  });
}

function agentRow(ch: Character, now: number, safe: boolean, depth: 0 | 1, contextOf: (sid: string) => ContextReading | null): HTMLElement {
  const { text, waiting, tone } = statusOf(ch, now);
  const li = document.createElement('li');
  li.className = [waiting ? 'waiting' : '', depth === 1 ? 'sub' : ''].join(' ').trim();
  li.dataset.sid = ch.sid;
  li.dataset.tone = tone;
  li.title = 'Click to read everything this agent did';
  const chip = el('span', 'chip');
  chip.style.background = ch.palette.shirt;
  const name = document.createElement('b');
  // Stream-safe hides session titles, project names and task descriptions: first name and agent type only.
  name.textContent = safe ? [ch.firstName(), ch.role].filter(Boolean).join(' · ') : `${ch.firstName()} · ${ch.displayName()}`;
  name.title = safe ? '' : ch.title ? `${ch.title} (${ch.project})` : ch.project;
  const state = el('span', 'state');
  state.append(el('i', 'tone-dot'), text);
  li.append(chip, name, state);
  const ctx = contextOf(ch.sid);
  if (ctx) li.append(contextMeter(ctx));
  return li;
}

function teamRow(lead: string, count: number, open: boolean, busy: number): HTMLElement {
  const li = el('li', 'team');
  const button = el('button', 'team-toggle');
  button.type = 'button';
  button.dataset.team = lead;
  button.setAttribute('aria-expanded', String(open));
  button.append(el('span', 'caret', open ? '▾' : '▸'), `${count} helper${count === 1 ? '' : 's'}`, el('span', 'team-busy', busy > 0 ? `${busy} at work` : 'all idle'));
  li.append(button);
  return li;
}

export function renderRoster(
  list: HTMLElement,
  chars: readonly Character[],
  overflow: number,
  now: number,
  safe = false,
  contextOf: (sid: string) => ContextReading | null = () => null,
): void {
  bindTeams(list);
  rerender = () => renderRoster(list, chars, overflow, now, safe, contextOf);
  const entries = chars.map((ch) => ({ sid: ch.sid, parent: ch.isSubagent() ? ch.parent : null, waiting: ch.isWaiting(now), ch }));
  const items = rosterRows(entries, openTeams).map((row) => {
    if (row.kind === 'agent') return agentRow(row.item.ch, now, safe, row.depth, contextOf);
    const team = chars.filter((c) => c.parent === row.lead);
    return teamRow(row.lead, row.count, row.open, team.filter((c) => c.act() !== null).length);
  });
  if (overflow > 0) {
    const li = document.createElement('li');
    li.className = 'more';
    li.textContent = `+${overflow} more session${overflow > 1 ? 's' : ''} (office is full)`;
    items.push(li);
  }
  list.replaceChildren(...items);
}

/** A short bar showing how full the agent's context window is. */
function contextMeter(c: ContextReading): HTMLElement {
  const meter = el('span', `ctx ${c.level}`);
  meter.style.setProperty('--fill', `${Math.round(c.share * 100)}%`);
  meter.title = `Context ${contextText(c)}`;
  meter.setAttribute('role', 'meter');
  meter.setAttribute('aria-label', `Context ${Math.round(c.share * 100)} percent used`);
  return meter;
}

const TODO_GLYPH: Readonly<Record<TodoItem['status'], string>> = { completed: '✓', in_progress: '▶', pending: '○' };
const MEMBER_GLYPH: Readonly<Record<MemberState, string>> = { done: '✓', working: '▶', failed: '✗' };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text) e.textContent = text;
  return e;
}

function bar(label: string, count: Count): HTMLElement {
  const row = el('div', 'bar-row');
  const pct = count.total === 0 ? 0 : Math.round((count.done / count.total) * 100);
  const track = el('div', 'bar');
  const fill = el('i', pct === 100 ? 'full' : '');
  fill.style.width = `${pct}%`;
  track.append(fill);
  row.append(el('span', 'bar-label', label), track, el('span', 'bar-count', `${count.done}/${count.total}`));
  return row;
}

function item(glyph: string, state: string, text: string, note = ''): HTMLElement {
  const li = el('li', `st-${state}`);
  li.append(el('span', 'glyph', glyph), el('span', 'what', text));
  if (note) li.append(el('span', 'note', note));
  return li;
}

/** Per lead session: its todo list and the helpers it hired, with done/left counts. */
export function renderProgress(root: HTMLElement, leads: readonly Character[], progress: Progress, safe: boolean): void {
  const blocks = leads.flatMap((lead) => {
    const todos = progress.todoList(lead.sid);
    const team = progress.team(lead.sid);
    if (todos.length === 0 && team.length === 0) return [];
    const block = el('section', 'prog');
    const head = el('header', '');
    const chip = el('span', 'chip');
    chip.style.background = lead.palette.shirt;
    head.append(chip, el('b', '', lead.displayName()));
    if (lead.title) head.append(el('span', 'where', lead.project));
    block.append(head);
    if (todos.length > 0) {
      block.append(bar('Tasks', progress.todoCount(lead.sid)));
      const ul = el('ul', 'items');
      todos.forEach((t) => ul.append(item(TODO_GLYPH[t.status], t.status, safe ? '…' : t.text)));
      block.append(ul);
    }
    if (team.length > 0) {
      block.append(bar('Agents', progress.teamCount(lead.sid)));
      const ul = el('ul', 'items');
      team.forEach((m) => ul.append(item(MEMBER_GLYPH[m.state], m.state, safe ? '…' : m.label, m.role)));
      block.append(ul);
    }
    return [block];
  });
  root.replaceChildren(...blocks);
  root.hidden = blocks.length === 0;
}
