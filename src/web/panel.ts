import { contextText, type ContextReading, type Count, type MemberState, type Progress, type TeamMember } from '../core/progress';
import type { AgentEvent, TodoItem, ToolKind } from '../core/types';
import type { Character } from './character';
import { rosterRows } from './roster-groups';
import { toneOf, type Tone } from './status-tone';
import { statusText } from './status-text';
import { displaySwatch } from './swatch';
import { portraitUrl, type PortraitSubject } from './people/portrait';
import { bindRosterHover } from './roster-hover';
import { teamSummary, type TeamSummary } from './team-strip';
import { tells, waited } from './tell-hub';
import { clock } from './tells';

/** Side panel: who is on the team right now, and a running activity log. */

export { focusLeads, rosterHovered } from './roster-hover';
export { createNeedsBanner } from './needs-banner';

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

export interface LogLine {
  readonly tag: string;
  readonly text: string;
  readonly tone: LogTone;
}

/** Red is for failures only, amber for asks; work rows say what kind of work it is. */
export type LogTone = 'neutral' | 'good' | 'bad' | 'you' | 'warn' | 'work' | 'read' | 'plan';

const TOOL_TONE: Readonly<Record<ToolKind, LogTone>> = {
  read: 'read',
  edit: 'work',
  bash: 'work',
  web: 'read',
  plan: 'plan',
  agent: 'neutral',
  skill: 'read',
  mcp: 'work',
  ask: 'warn',
  browser: 'read',
  publish: 'work',
  design: 'work',
  other: 'neutral',
};

/** One activity-log row for an event, or null when it adds nothing. `fromHelper`: the event is a hire's. */
export function logLine(ev: AgentEvent, safe: boolean, fromHelper: boolean): LogLine | null {
  const hide = (s: string): string => (safe ? '…' : s);
  switch (ev.t) {
    case 'session':
      return { tag: 'JOIN', text: `${safe ? 'someone' : (ev.title ?? ev.project)} clocked in`, tone: 'neutral' };
    case 'subagent_start':
      return { tag: 'HIRE', text: `${hide(ev.label)} · ${ev.role}`, tone: 'neutral' };
    case 'todos': {
      const done = ev.items.filter((i) => i.status === 'completed').length;
      return { tag: 'PLAN', text: `${done}/${ev.items.length} tasks done`, tone: done === ev.items.length ? 'good' : 'plan' };
    }
    case 'prompt':
      // A hire's prompt is its lead's brief: only your own words get your colour.
      return fromHelper ? { tag: 'BRIEF', text: hide(ev.text), tone: 'neutral' } : { tag: 'NOTE', text: hide(ev.text), tone: 'you' };
    case 'say':
      return { tag: 'SAYS', text: hide(ev.text), tone: 'neutral' };
    case 'tool_start':
      // Hiring is logged once, as the HIRE row of the new helper.
      if (ev.kind === 'agent') return null;
      return { tag: TOOL_TAG[ev.kind], text: hide(ev.label || ev.tool), tone: TOOL_TONE[ev.kind] };
    case 'tool_end':
      if (ev.denied) return { tag: 'DENY', text: 'you said no', tone: 'warn' };
      return ev.ok ? null : { tag: 'FAIL', text: safe ? 'tool failed' : (ev.output.at(-1) ?? 'tool failed'), tone: 'bad' };
    case 'notice':
      return { tag: ev.kind === 'task' ? 'MAIL' : ev.kind === 'peer' ? 'MSG' : 'CMD', text: hide(ev.text), tone: 'neutral' };
    case 'turn_end':
      return { tag: 'DONE', text: 'turn finished', tone: 'good' };
    case 'compact':
      return { tag: 'PACK', text: 'context compacted', tone: 'neutral' };
    case 'session_end':
      return { tag: 'BYE', text: 'session closed, heading home', tone: 'neutral' };
    case 'api_error':
      return { tag: 'ERR', text: 'API error, retrying', tone: 'bad' };
    case 'interrupt':
      return { tag: 'STOP', text: 'interrupted by you', tone: 'warn' };
    default:
      return null;
  }
}

/** A short 24-hour clock (the seconds are in the tooltip). */
export function logTime(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function appendLog(list: HTMLElement, ev: AgentEvent, who: Character | undefined, safe: boolean): void {
  const fromHelper = ev.t === 'subagent_start' || (who?.isSubagent() ?? false);
  const line = logLine(ev, safe, fromHelper);
  if (!line) return;
  const li = document.createElement('li');
  li.className = `tone-${line.tone}`;
  const time = document.createElement('time');
  const at = new Date();
  time.textContent = logTime(at);
  time.title = at.toLocaleTimeString();
  const chip = document.createElement('span');
  chip.className = 'chip';
  chip.style.setProperty('--shirt', who ? displaySwatch(who.palette.shirt) : '#888');
  chip.title = safe ? '' : (who?.project ?? '');
  li.dataset.sid = who?.sid ?? ev.sid;
  const tag = document.createElement('b');
  tag.textContent = line.tag;
  const text = document.createElement('span');
  text.className = 'text';
  // A finished turn carries its receipt: what it did and how long it took (UI-F06).
  const receipt = ev.t === 'turn_end' ? tells.receipt(ev.sid, performance.now()) : '';
  text.textContent = receipt ? `${line.text} · ${receipt}` : line.text;
  if (receipt) text.title = receipt;
  else text.dataset.safe = logLine(ev, true, fromHelper)?.text ?? '';
  li.append(time, chip, tag, text);
  list.prepend(li);
  while (list.childElementCount > MAX_LOG) list.lastElementChild?.remove();
}

/** Stream-safe was switched on: the rows already there give up their text too. */
export function hideLog(list: HTMLElement): void {
  for (const text of list.querySelectorAll<HTMLElement>('[data-safe]')) text.textContent = text.dataset.safe ?? '';
  for (const chip of list.querySelectorAll<HTMLElement>('.chip')) chip.title = '';
}

/** What someone is doing, whether they are waiting on you, and the reserved status colour for it. */
export function statusOf(ch: Character, now: number): { text: string; waiting: boolean; tone: Tone } {
  const waiting = ch.isWaiting(now);
  const tone = toneOf({ waiting, act: ch.act(), failStreak: ch.failStreak() });
  const text = statusText(ch, waiting);
  return { text: tone === 'error' ? failNote(text, ch.failStreak()) : text, waiting, tone };
}

/** A red row names its failure: the status word, then how many tool calls failed in a row. */
export function failNote(text: string, failStreak: number): string {
  return failStreak > 0 ? `${text} · ${failStreak} failed` : text;
}

/** The roster's status line, with how long you have kept them waiting (UI-F03) or how long a tool has hung (UI-F04). */
function rosterStatus(ch: Character, now: number, text: string, waiting: boolean): string {
  const wait = waited(ch.sid, waiting, now);
  if (wait !== null) return `${text} · ${clock(wait)}`;
  const stuck = tells.stuck(ch.sid, now);
  return stuck ? `${text} · ${clock(stuck.ms)}` : text;
}

/** Teams opened in the roster (lead session ids); closed by default. */
const openTeams = new Set<string>();
let rerender: (() => void) | null = null;

function bindTeams(list: HTMLElement): void {
  if (list.dataset.teams) return;
  list.dataset.teams = '1';
  bindRosterHover(list);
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
  const name = document.createElement('b');
  // Stream-safe hides session titles, project names and task descriptions: first name and agent type only.
  name.textContent = safe ? [ch.firstName(), ch.role].filter(Boolean).join(' · ') : `${ch.firstName()} · ${ch.displayName()}`;
  name.title = safe ? '' : ch.title ? `${ch.title} (${ch.project})` : ch.project;
  const state = el('span', 'state');
  const words = rosterStatus(ch, now, text, waiting);
  state.append(el('span', 'state-text', words));
  state.title = words;
  if (tells.stuck(ch.sid, now)) li.classList.add('stuck');
  li.append(avatar(ch, ch.palette.shirt), name, state);
  // Every row keeps a meter slot, so the status column lines up whether or not there is a reading.
  const ctx = contextOf(ch.sid);
  li.append(ctx ? contextMeter(ctx) : el('span', 'ctx none'));
  return li;
}

/** The person's portrait (or their shirt swatch when it cannot be drawn), with the status pip on its corner. */
export function avatar(who: PortraitSubject, shirt: string): HTMLElement {
  const box = el('span', 'avatar');
  box.setAttribute('aria-hidden', 'true');
  const url = portraitUrl(who);
  if (url) {
    const img = el('img', 'portrait');
    img.src = url;
    img.alt = '';
    box.append(img);
  } else {
    const chip = el('span', 'chip');
    chip.style.setProperty('--shirt', displaySwatch(shirt));
    box.append(chip);
  }
  box.append(el('i', 'tone-dot'));
  return box;
}

function teamRow(lead: string, count: number, open: boolean, summary: TeamSummary): HTMLElement {
  const li = el('li', 'team');
  const button = el('button', 'team-toggle');
  button.type = 'button';
  button.dataset.team = lead;
  button.setAttribute('aria-expanded', String(open));
  const strip = el('span', 'team-strip');
  strip.setAttribute('aria-hidden', 'true');
  summary.tones.forEach((t) => strip.append(el('i', `sq-${t}`)));
  if (summary.more > 0) strip.append(el('span', 'team-more', `+${summary.more}`));
  const busy = summary.busy;
  button.append(el('span', 'caret', open ? '▾' : '▸'), el('span', 'team-count', `${count} helper${count === 1 ? '' : 's'}`), strip, el('span', 'team-busy', busy > 0 ? `${busy} at work` : 'all done'));
  li.append(button);
  return li;
}

function summaryOf(team: readonly Character[], now: number, members: readonly TeamMember[]): TeamSummary {
  const state = new Map(members.map((m) => [m.id, m.state]));
  return teamSummary(team.map((c) => ({ waiting: c.isWaiting(now), member: state.get(c.sid) ?? null, failing: c.failStreak() > 0 })));
}

export function renderRoster(
  list: HTMLElement,
  chars: readonly Character[],
  overflow: number,
  now: number,
  safe = false,
  contextOf: (sid: string) => ContextReading | null = () => null,
  teamOf: (lead: string) => readonly TeamMember[] = () => [],
): void {
  bindTeams(list);
  rerender = () => renderRoster(list, chars, overflow, now, safe, contextOf, teamOf);
  const entries = chars.map((ch) => ({ sid: ch.sid, parent: ch.isSubagent() ? ch.parent : null, waiting: ch.isWaiting(now), ch }));
  const items = rosterRows(entries, openTeams).map((row) => {
    if (row.kind === 'agent') return agentRow(row.item.ch, now, safe, row.depth, contextOf);
    const team = chars.filter((c) => c.parent === row.lead);
    return teamRow(row.lead, row.count, row.open, summaryOf(team, now, teamOf(row.lead)));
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
  const track = el('div', 'prog-bar');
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
    chip.style.setProperty('--shirt', displaySwatch(lead.palette.shirt));
    head.append(chip, el('b', '', safe ? lead.firstName() : `${lead.firstName()} · ${lead.displayName()}`));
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
