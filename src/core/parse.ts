import { toolKind } from './kinds';
import { isSecretPath, redact, REDACT_LIMIT, redactLong } from './redact';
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
const MAX_REPLY = 20_000;
/** Replies keep their paragraphs (for the full reply view); everything else is one line. */
const cleanReply = (s: string): string =>
  clip(
    redact(s.slice(0, REDACT_LIMIT))
      .replace(/\r/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim(),
    MAX_REPLY,
  );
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
const HIDDEN_TEXT = '[hidden: secret file]';
const HIDDEN_OUTPUT: readonly string[] = [HIDDEN_TEXT];
const MAX_FULL = 20_000;
const MAX_DETAIL = 20_000;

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

/** Pending secret-file tool calls remembered per session; the oldest are forgotten past this. */
const MAX_SECRET_IDS = 500;

function remember(events: AgentEvent[], rec: Rec, secretIds: Set<string> | undefined): AgentEvent[] {
  if (!secretIds) return events;
  const content = contentOf(rec);
  const blocks = Array.isArray(content) ? content.filter(isRec) : [];
  for (const b of blocks) {
    if (b.type === 'tool_use' && isRec(b.input) && touchesSecret(b.input)) {
      if (secretIds.size >= MAX_SECRET_IDS) secretIds.delete(secretIds.values().next().value!);
      secretIds.add(str(b.id));
    }
  }
  return events;
}

function hideSecrets(events: AgentEvent[], secretIds: Set<string> | undefined): AgentEvent[] {
  if (!secretIds || secretIds.size === 0) return events;
  return events.map((ev) => {
    if (ev.t !== 'tool_end' || !secretIds.has(ev.id)) return ev;
    secretIds.delete(ev.id);
    return { ...ev, output: HIDDEN_OUTPUT, full: HIDDEN_TEXT };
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
    if (b.type === 'thinking' || b.type === 'redacted_thinking') return [thinkingEvent(b, rec, sid, ts)];
    if (b.type === 'text') {
      const text = cleanReply(str(b.text));
      return text ? [{ t: 'say', sid, ts, text }] : [];
    }
    if (b.type === 'tool_use') return [toolStart(b, sid, ts), ...todoEvents(b, sid, ts), ...handbackEvents(b, sid, ts)];
    return [];
  });
  const stop = isRec(rec.message) ? rec.message.stop_reason : undefined;
  const withContext = [...events, ...contextEvents(rec, sid, ts)];
  return typeof stop === 'string' && TURN_ENDING.has(stop) ? [...withContext, { t: 'turn_end', sid, ts }] : withContext;
}

const STANDARD_WINDOW = 200_000;
const LARGE_WINDOW = 1_000_000;
/** Model ids that name the 1M-token context variant, as in "claude-sonnet-4-5[1m]". */
const LARGE_MODEL = /\[1m\]|-1m\b/i;
const tokens = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

/** The prompt that produced this reply is what fills the window: fresh input plus cached input. */
function contextEvents(rec: Rec, sid: string, ts: number): AgentEvent[] {
  const usage = isRec(rec.message) && isRec(rec.message.usage) ? rec.message.usage : null;
  if (!usage) return [];
  const used = tokens(usage.input_tokens) + tokens(usage.cache_creation_input_tokens) + tokens(usage.cache_read_input_tokens);
  if (used === 0) return [];
  const model = isRec(rec.message) ? str(rec.message.model) : '';
  const large = used > STANDARD_WINDOW || LARGE_MODEL.test(model);
  return [{ t: 'context', sid, ts, used, limit: large ? LARGE_WINDOW : STANDARD_WINDOW, known: large }];
}

function thinkingEvent(b: Rec, rec: Rec, sid: string, ts: number): AgentEvent {
  const text = redactLong(str(b.thinking), MAX_FULL).trim();
  const duration = typeof rec.thinkingDurationMs === 'number' && rec.thinkingDurationMs > 0 ? rec.thinkingDurationMs : 0;
  return { t: 'thinking', sid, ts, ...(text ? { text } : {}), ...(duration ? { durationMs: duration } : {}) };
}

function parseUser(rec: Rec, sid: string, ts: number): AgentEvent[] {
  const content = contentOf(rec);
  const originKind = isRec(rec.origin) ? str(rec.origin.kind) : '';
  if (originKind === 'peer') return noticeEvents('peer', textOf(content), sid, ts);
  if (rec.isMeta === true || rec.isCompactSummary === true) return [];
  const blocks = Array.isArray(content) ? content.filter(isRec) : [];
  const results = blocks.filter((b) => b.type === 'tool_result');
  const denied = typeof rec.toolDenialKind === 'string' && rec.toolDenialKind !== '';
  if (results.length > 0) return results.map((b) => toolEnd(b, sid, ts, denied));

  const origin = isRec(rec.origin) ? str(rec.origin.kind) : '';
  if (origin === 'task-notification') return noticeEvents('task', textOf(content), sid, ts);
  if (origin === 'peer') return noticeEvents('peer', textOf(content), sid, ts);
  if (origin && origin !== 'human') return [];
  const images = blocks.filter((b) => b.type === 'image').length;
  const text = textOf(content);
  return promptEvents(images > 0 ? `${imageTag(images)} ${text}` : text, sid, ts);
}

const imageTag = (n: number): string => (n === 1 ? '[📷 image]' : `[📷 ${n} images]`);

function noticeEvents(kind: 'task' | 'peer', text: string, sid: string, ts: number): AgentEvent[] {
  const summary = /<summary>([\s\S]*?)<\/summary>/.exec(text)?.[1];
  const body = clean((summary ?? text).replace(TAGGED_BLOCK_OPEN, ' '), 400);
  return body ? [{ t: 'notice', sid, ts, kind, text: body }] : [];
}

const TAGGED_BLOCK_OPEN = /<\/?[A-Za-z][\w-]*(?:\s[^>]*)?>/g;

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
  const command = /<command-name>([^<]+)<\/command-name>/.exec(raw)?.[1]?.trim();
  if (command) {
    const args = /<command-args>([^<]*)<\/command-args>/.exec(raw)?.[1]?.trim() ?? '';
    return [{ t: 'notice', sid, ts, kind: 'command', text: clean(args ? `${command} ${args}` : command, 200) }];
  }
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
    full: fullOutput(b.content),
    ...(denied ? { denied: true } : {}),
  };
}

function fullOutput(content: unknown): string {
  const text = Array.isArray(content)
    ? content
        .filter(isRec)
        .map((c) => (c.type === 'image' ? '[image]' : str(c.text)))
        .join('\n')
    : str(content);
  return redactLong(text.replace(/\x1b\[[0-9;]*m/g, '').replace(/\r(?!\n)/g, '\n'), MAX_FULL).trimEnd();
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
  const detail = detailFor(tool, input);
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
    ...(detail ? { detail } : {}),
    ...(input.run_in_background === true ? { background: true } : {}),
  };
}

const s = (v: unknown): string => (typeof v === 'string' ? v : '');

/** The full, readable version of a tool call for the session view. */
function detailFor(tool: string, input: Rec): string {
  const file = s(input.file_path) || s(input.notebook_path);
  const path = file ? redact(file) : '';
  if (file && isSecretPath(file)) return `${path}\n${HIDDEN_TEXT}`;
  const join = (...parts: string[]): string => parts.filter((p) => p.trim() !== '').join('\n');
  const raw = ((): string => {
    switch (tool) {
      case 'Bash':
      case 'PowerShell':
        return `$ ${s(input.command)}`;
      case 'Edit':
        return join(path, diffAll(s(input.old_string), s(input.new_string)));
      case 'MultiEdit':
        return join(path, ...(Array.isArray(input.edits) ? input.edits.filter(isRec).map((e) => diffAll(s(e.old_string), s(e.new_string))) : []));
      case 'Write':
        return join(path, s(input.content));
      case 'Read':
        return join(path, input.offset !== undefined ? `from line ${String(input.offset)}` : '');
      case 'Grep':
        return join(`grep "${s(input.pattern)}"`, s(input.path), s(input.glob));
      case 'Glob':
        return join(s(input.pattern), s(input.path));
      case 'WebSearch':
        return s(input.query);
      case 'WebFetch':
        return join(s(input.url), s(input.prompt));
      case 'Agent':
      case 'Task':
        return join(s(input.description), s(input.subagent_type) ? `(${s(input.subagent_type)})` : '', s(input.prompt));
      case 'SendMessage':
        return join(`to ${s(input.to)}`, s(input.message) || s(input.summary));
      case 'Skill':
        return join(s(input.skill), s(input.args));
      case 'TodoWrite':
        return Array.isArray(input.todos)
          ? input.todos
              .filter(isRec)
              .map((t) => `${t.status === 'completed' ? '[x]' : t.status === 'in_progress' ? '[>]' : '[ ]'} ${s(t.content)}`)
              .join('\n')
          : '';
      default:
        return JSON.stringify(input, null, 2) ?? '';
    }
  })();
  return redactLong(raw, MAX_DETAIL).trimEnd();
}

/** The whole change as - / + lines (common leading and trailing lines dropped). */
function diffAll(oldText: string, newText: string): string {
  const a = oldText.split(/\r?\n/);
  const b = newText.split(/\r?\n/);
  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let tail = 0;
  while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
  return [
    ...a.slice(head, a.length - tail).map((l) => `- ${l}`),
    ...b.slice(head, b.length - tail).map((l) => `+ ${l}`),
  ].join('\n');
}

/** A subagent's last act is handing its report back: that is its final reply and the end of its turn. */
function handbackEvents(b: Rec, sid: string, ts: number): AgentEvent[] {
  if (b.name !== 'SubagentHandback') return [];
  const input = isRec(b.input) ? b.input : {};
  const text = cleanReply(str(input.message));
  return [...(text ? [{ t: 'say', sid, ts, text } as const] : []), { t: 'turn_end', sid, ts }];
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
    case 'SubagentHandback':
      return { label: 'hand back report', lines: [] };
    case 'Artifact':
    case 'ArtifactData':
      return { label: `publish › ${str(input.title) || str(input.name) || 'page'}`, lines: [] };
    case 'TaskCreate':
    case 'TaskUpdate':
      return { label: `task › ${str(input.subject) || str(input.status) || str(input.taskId) || 'update'}`, lines: [] };
    case 'Monitor':
      return { label: str(input.description) || str(input.command) || 'watching', lines: [] };
    case 'TaskStop':
      return { label: 'stop background task', lines: [] };
    case 'ListAgents':
      return { label: 'check who is around', lines: [] };
    default:
      return { label: mcpLabel(tool, input), lines: [] };
  }
}

const words = (s: string): string => s.replace(/_/g, ' ').trim();

/** "browser › left click", "example.com › open /pricing", "figma › use figma"… */
function mcpLabel(tool: string, input: Rec = {}): string {
  if (!tool.startsWith('mcp__')) return tool;
  const [, server = '', ...rest] = tool.split('__');
  const verb = rest.join('__');
  if (/chrome|browser/i.test(server)) return browserLabel(verb, input);
  const name = /^[0-9a-f]{8}-/i.test(server) ? (verb.match(/figma|canva/i)?.[0]?.toLowerCase() ?? 'service') : server.replace(/^claude_ai_/i, '');
  return `${name.toLowerCase()} › ${words(verb)}`;
}

function browserLabel(verb: string, input: Rec): string {
  const url = str(input.url);
  if (verb === 'navigate' && url) {
    try {
      const u = new URL(url);
      return `${u.hostname} › open ${u.pathname === '/' ? '' : u.pathname}`.trim();
    } catch {
      return `browser › open ${url}`;
    }
  }
  if (verb === 'computer') return `browser › ${words(str(input.action) || 'act')}`;
  if (verb === 'find') return `browser › find "${str(input.query)}"`;
  if (verb === 'javascript_tool') return 'browser › run script';
  if (verb === 'browser_batch') return 'browser › several steps';
  return `browser › ${words(verb.replace(/_mcp$/, ''))}`;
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
