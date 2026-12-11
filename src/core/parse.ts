import { toolKind } from './kinds';
import { isSecretPath, redact, REDACT_LIMIT } from './redact';
import type { AgentEvent, DiffLine, TodoItem, TodoStatus } from './types';

/**
 * Turns one Claude Code transcript line into zero or more AgentEvents.
 * The transcript format is undocumented, so every field is read defensively
 * and anything unknown is ignored rather than thrown on.
 */
type Rec = Readonly<Record<string, unknown>>;

const MAX_TEXT = 240;
const MAX_LINE = 90;
const MAX_DIFF_LINES = 12;
const OUTPUT_TAIL = 4;

const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const clip = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const clean = (s: string, n = MAX_TEXT): string => clip(redact(s.slice(0, REDACT_LIMIT)).replace(/\s+/g, ' ').trim(), n);
const basename = (p: string): string => p.split(/[\\/]/).filter(Boolean).pop() ?? p;

export interface ParseOptions {
  /** Accept subagent (sidechain) lines; their events are keyed by agentId. */
  readonly sidechain?: boolean;
  /**
   * Per-stream memory of tool calls that touched secret files, so their
   * results are hidden too. Pass the same Set for every line of one file.
   */
  readonly secretIds?: Set<string>;
}

const SECRET_IN_COMMAND = /(^|[\s/'"])(\.env(\.[\w-]+)?|id_(rsa|dsa|ecdsa|ed25519)|[\w-]+\.(pem|key|p12|pfx)|credentials[\w.-]*|\.npmrc|\.netrc)(?=$|[\s'"])/i;
const HIDDEN_OUTPUT: readonly string[] = ['[hidden: secret file]'];

export function parseLine(raw: string, opts: ParseOptions = {}): AgentEvent[] {
  let rec: unknown;
  try {
    rec = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!isRec(rec)) return [];
  const side = rec.isSidechain === true;
  if (side && !opts.sidechain) return [];
  const sid = side ? str(rec.agentId) : str(rec.sessionId);
  if (!sid) return [];
  const parsed = Date.parse(str(rec.timestamp));
  const ts = Number.isNaN(parsed) ? 0 : parsed;

  switch (rec.type) {
    case 'attachment':
      return parseQueued(rec, sid, ts);
    case 'ai-title': {
      const title = clean(str(rec.aiTitle), 60);
      return title ? [{ t: 'title', sid, ts, title }] : [];
    }
    case 'assistant':
      return remember(parseAssistant(rec, sid, ts), rec, opts.secretIds);
    case 'user':
      return hideSecrets(parseUser(rec, sid, ts), opts.secretIds);
    case 'system':
      return parseSystem(rec, sid, ts);
    default:
      return [];
  }
}

function touchesSecret(input: Rec): boolean {
  const file = str(input.file_path) || str(input.notebook_path) || str(input.path);
  return (file !== '' && isSecretPath(file)) || SECRET_IN_COMMAND.test(str(input.command).slice(0, 2000));
}

function remember(events: AgentEvent[], rec: Rec, secretIds: Set<string> | undefined): AgentEvent[] {
  if (!secretIds) return events;
  const content = contentOf(rec);
  const blocks = Array.isArray(content) ? content.filter(isRec) : [];
  for (const b of blocks) {
    if (b.type === 'tool_use' && isRec(b.input) && touchesSecret(b.input)) secretIds.add(str(b.id));
  }
  return events;
}

function hideSecrets(events: AgentEvent[], secretIds: Set<string> | undefined): AgentEvent[] {
  if (!secretIds || secretIds.size === 0) return events;
  return events.map((ev) => {
    if (ev.t !== 'tool_end' || !secretIds.has(ev.id)) return ev;
    secretIds.delete(ev.id);
    return { ...ev, output: HIDDEN_OUTPUT };
  });
}

function contentOf(rec: Rec): unknown {
  return isRec(rec.message) ? rec.message.content : undefined;
}

const TURN_ENDING = new Set(['end_turn', 'max_tokens', 'stop_sequence', 'refusal']);

function parseAssistant(rec: Rec, sid: string, ts: number): AgentEvent[] {
  if (rec.isApiErrorMessage === true) return [{ t: 'api_error', sid, ts }];
  const content = contentOf(rec);
  const blocks = Array.isArray(content) ? content.filter(isRec) : [];
  const events = blocks.flatMap((b): AgentEvent[] => {
    if (b.type === 'thinking' || b.type === 'redacted_thinking') return [{ t: 'thinking', sid, ts }];
    if (b.type === 'text') {
      const text = clean(str(b.text));
      return text ? [{ t: 'say', sid, ts, text }] : [];
    }
    if (b.type === 'tool_use') return [toolStart(b, sid, ts), ...todoEvents(b, sid, ts)];
    return [];
  });
  const stop = isRec(rec.message) ? rec.message.stop_reason : undefined;
  return typeof stop === 'string' && TURN_ENDING.has(stop) ? [...events, { t: 'turn_end', sid, ts }] : events;
}

function parseUser(rec: Rec, sid: string, ts: number): AgentEvent[] {
  if (rec.isMeta === true || rec.isCompactSummary === true) return [];
  const content = contentOf(rec);
  const blocks = Array.isArray(content) ? content.filter(isRec) : [];
  const results = blocks.filter((b) => b.type === 'tool_result');
  const denied = typeof rec.toolDenialKind === 'string' && rec.toolDenialKind !== '';
  if (results.length > 0) return results.map((b) => toolEnd(b, sid, ts, denied));

  const origin = isRec(rec.origin) ? str(rec.origin.kind) : '';
  if (origin && origin !== 'human') return [];
  return promptEvents(textOf(content), sid, ts);
}

function textOf(content: unknown): string {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .filter(isRec)
    .filter((b) => b.type === 'text')
    .map((b) => str(b.text))
    .join('\n');
}

/** A message the person typed while the agent was busy is stored as a queued_command attachment. */
function parseQueued(rec: Rec, sid: string, ts: number): AgentEvent[] {
  const a = isRec(rec.attachment) ? rec.attachment : null;
  if (!a || a.type !== 'queued_command' || a.isMeta === true) return [];
  const origin = isRec(a.origin) ? str(a.origin.kind) : '';
  if (origin && origin !== 'human') return [];
  return promptEvents(textOf(a.prompt), sid, ts);
}

/** Context the harness wraps around what the person typed: IDE selections, reminders, instructions. */
const TAGGED_BLOCK = /<([A-Za-z][\w-]*)(?:\s[^>]*)?>[\s\S]*?<\/\1>/g;
const MAX_PROMPT_SCAN = 60_000;

function promptEvents(text: string, sid: string, ts: number): AgentEvent[] {
  const raw = text.trim();
  if (raw.startsWith('[Request interrupted')) return [{ t: 'interrupt', sid, ts }];
  const human = raw.slice(0, MAX_PROMPT_SCAN).replace(TAGGED_BLOCK, '').trim();
  if (!human || human.startsWith('<')) return [];
  return [{ t: 'prompt', sid, ts, text: clean(human) }];
}

function parseSystem(rec: Rec, sid: string, ts: number): AgentEvent[] {
  switch (rec.subtype) {
    case 'compact_boundary':
      return [{ t: 'compact', sid, ts }];
    case 'api_error':
      return [{ t: 'api_error', sid, ts }];
    case 'turn_duration':
      return [{ t: 'turn_end', sid, ts }];
    default:
      return [];
  }
}

function toolEnd(b: Rec, sid: string, ts: number, denied: boolean): AgentEvent {
  return {
    t: 'tool_end',
    sid,
    ts,
    id: str(b.tool_use_id),
    ok: b.is_error !== true && !denied,
    output: outputTail(b.content),
    ...(denied ? { denied: true } : {}),
  };
}

function outputTail(content: unknown): string[] {
  const text = Array.isArray(content)
    ? content.filter(isRec).map((c) => str(c.text)).join('\n')
    : str(content);
  const tail = text.length > REDACT_LIMIT ? text.slice(-REDACT_LIMIT) : text;
  return redact(tail)
    .split(/\r?\n/)
    .map((l) => l.replace(/\x1b\[[0-9;]*m/g, '').trimEnd())
    .filter((l) => l.trim() !== '')
    .slice(-OUTPUT_TAIL)
    .map((l) => clip(l, MAX_LINE));
}

function toolStart(b: Rec, sid: string, ts: number): AgentEvent {
  const tool = str(b.name);
  const input = isRec(b.input) ? b.input : {};
  const { label, lines } = describeTool(tool, input);
  const target = tool === 'SendMessage' ? clean(str(input.to), 80) : '';
  return {
    t: 'tool_start',
    sid,
    ts,
    id: str(b.id),
    tool,
    kind: toolKind(tool),
    label: clean(label, MAX_LINE),
    lines,
    ...(target ? { target } : {}),
  };
}

const STATUSES: readonly TodoStatus[] = ['pending', 'in_progress', 'completed'];

function todoEvents(b: Rec, sid: string, ts: number): AgentEvent[] {
  const input = isRec(b.input) ? b.input : {};
  if (b.name !== 'TodoWrite' || !Array.isArray(input.todos)) return [];
  const items: TodoItem[] = input.todos.filter(isRec).map((t) => ({
    text: clean(str(t.content) || str(t.activeForm), MAX_LINE),
    status: STATUSES.find((s) => s === t.status) ?? 'pending',
  }));
  return [{ t: 'todos', sid, ts, items }];
}

interface Description {
  readonly label: string;
  readonly lines: readonly DiffLine[];
}

const HIDDEN: readonly DiffLine[] = [{ sign: ' ', text: '[hidden: secret file]' }];

function describeTool(tool: string, input: Rec): Description {
  const file = str(input.file_path) || str(input.notebook_path);
  const secret = file !== '' && isSecretPath(file);
  const guard = (lines: readonly DiffLine[]): readonly DiffLine[] => (secret ? HIDDEN : lines);

  switch (tool) {
    case 'Read':
      return { label: basename(file), lines: [] };
    case 'Grep':
      return { label: `grep "${str(input.pattern)}"`, lines: [] };
    case 'Glob':
      return { label: str(input.pattern), lines: [] };
    case 'Edit':
      return { label: basename(file), lines: guard(diffLines(str(input.old_string), str(input.new_string))) };
    case 'MultiEdit':
      return { label: basename(file), lines: guard(firstEditDiff(input.edits)) };
    case 'Write':
      return { label: basename(file), lines: guard(addedLines(str(input.content))) };
    case 'Bash':
    case 'PowerShell':
      return { label: `$ ${str(input.command).split('\n')[0] ?? ''}`, lines: [] };
    case 'WebSearch':
      return { label: str(input.query), lines: [] };
    case 'WebFetch':
      return { label: hostOf(str(input.url)), lines: [] };
    case 'Agent':
    case 'Task':
      return { label: str(input.description) || 'subagent', lines: [] };
    case 'SendMessage':
      return { label: str(input.summary) || str(input.message).split('\n')[0] || 'message', lines: [] };
    case 'Workflow':
      return { label: str(input.name) || 'workflow', lines: [] };
    case 'Skill':
      return { label: str(input.skill), lines: [] };
    case 'ToolSearch':
      return { label: str(input.query), lines: [] };
    case 'TodoWrite':
      return { label: 'todo list', lines: todoLines(input.todos) };
    case 'AskUserQuestion':
      return { label: firstQuestion(input.questions), lines: [] };
    default:
      return { label: mcpLabel(tool), lines: [] };
  }
}

function mcpLabel(tool: string): string {
  if (!tool.startsWith('mcp__')) return tool;
  const [, server = '', ...rest] = tool.split('__');
  return `${server.replace(/^claude_ai_/, '')} › ${rest.join('__')}`;
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

function firstQuestion(questions: unknown): string {
  const first = Array.isArray(questions) ? questions.find(isRec) : undefined;
  return first ? str(first.question) : 'question';
}

function firstEditDiff(edits: unknown): readonly DiffLine[] {
  const first = Array.isArray(edits) ? edits.find(isRec) : undefined;
  return first ? diffLines(str(first.old_string), str(first.new_string)) : [];
}

function todoLines(todos: unknown): readonly DiffLine[] {
  if (!Array.isArray(todos)) return [];
  return todos
    .filter(isRec)
    .slice(0, MAX_DIFF_LINES)
    .map((t) => ({ sign: t.status === 'completed' ? '+' : ' ', text: clean(str(t.content), MAX_LINE) }));
}

/** Redact the whole block first, so multi-line secrets (private keys) are caught before splitting. */
const toLines = (s: string): string[] => redact(s).split(/\r?\n/);
const line = (sign: DiffLine['sign'], text: string): DiffLine => ({ sign, text: clip(text, MAX_LINE) });

function addedLines(content: string): readonly DiffLine[] {
  return toLines(content).slice(0, MAX_DIFF_LINES).map((l) => line('+', l));
}

/** Old/new snippets with their common leading and trailing lines removed. */
export function diffLines(oldText: string, newText: string): readonly DiffLine[] {
  const a = toLines(oldText);
  const b = toLines(newText);
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  const removed = a.slice(head, a.length - tail).filter((l) => l !== '');
  const added = b.slice(head, b.length - tail).filter((l) => l !== '');
  const keepRemoved = Math.min(removed.length, Math.max(4, MAX_DIFF_LINES - added.length));
  return [
    ...removed.slice(0, keepRemoved).map((l) => line('-', l)),
    ...added.slice(0, MAX_DIFF_LINES - keepRemoved).map((l) => line('+', l)),
  ];
}
