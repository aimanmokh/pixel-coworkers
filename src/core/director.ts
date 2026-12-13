import { holdToRead, readingMs } from './text';
import type { AgentEvent, DiffLine, ToolKind } from './types';

/** The longest a line said mid-task holds the work up while it is read in full. */
const SAY_CAP_MS = 60_000;
/** A lead only shows "reading your note" for your prompt: a long prompt should not keep them from the work for long. */
const NOTE_CAP_MS = 20_000;

/**
 * Turns a bursty stream of real events into a calm, readable sequence of
 * intents for one character. Animation is a lossy summary of the truth:
 * bursts are coalesced, every action is held long enough to see, and the
 * character only leaves a station once the real tool has finished.
 */

export type StationId =
  | 'desk'
  | 'cabinet'
  | 'terminal'
  | 'shelf'
  | 'board'
  | 'boss'
  | 'mail'
  | 'archive'
  | 'peer'
  | 'kiosk'
  | 'print'
  | 'studio'
  | 'here';

export type Act =
  | 'read'
  | 'type'
  | 'bash'
  | 'browse'
  | 'plan'
  | 'delegate'
  | 'surf'
  | 'publish'
  | 'design'
  | 'message'
  | 'skill'
  | 'mail'
  | 'ask'
  | 'other'
  | 'think'
  | 'note'
  | 'speak'
  | 'report'
  | 'archive';

export interface Intent {
  readonly station: StationId;
  readonly act: Act;
  label: string;
  lines: readonly DiffLine[];
  output: readonly string[];
  text: string;
  /** For 'peer' intents: the agent id or name to walk over to. */
  target: string;
  count: number;
  failed: boolean;
  readonly minHold: number;
  readonly pending: Map<string, number>;
  arrivedAt: number | null;
}

export type FlashKind = 'pass' | 'fail' | 'interrupt' | 'error' | 'denied' | 'ship' | 'recover';
export interface Flash {
  readonly kind: FlashKind;
  readonly at: number;
}

interface ActSpec {
  readonly station: StationId;
  readonly act: Act;
  readonly hold: number;
}

const BY_KIND: Readonly<Record<ToolKind, ActSpec>> = {
  read: { station: 'cabinet', act: 'read', hold: 900 },
  edit: { station: 'desk', act: 'type', hold: 1400 },
  bash: { station: 'terminal', act: 'bash', hold: 1200 },
  web: { station: 'shelf', act: 'browse', hold: 1200 },
  plan: { station: 'board', act: 'plan', hold: 1300 },
  agent: { station: 'here', act: 'delegate', hold: 1300 },
  skill: { station: 'shelf', act: 'skill', hold: 1000 },
  mcp: { station: 'mail', act: 'mail', hold: 1200 },
  ask: { station: 'boss', act: 'ask', hold: 1000 },
  browser: { station: 'kiosk', act: 'surf', hold: 1100 },
  publish: { station: 'print', act: 'publish', hold: 1600 },
  design: { station: 'studio', act: 'design', hold: 1500 },
  other: { station: 'here', act: 'other', hold: 700 },
};

const MERGEABLE = new Set<Act>(['read', 'type', 'browse', 'skill', 'mail', 'think', 'report', 'plan', 'bash', 'delegate', 'surf', 'design']);
/** How long a tool may run before we suspect it is waiting on a permission prompt. Slow-by-nature tools get longer. */
const PERMISSION_AFTER: Partial<Record<Act, number>> = {
  read: 3_000,
  type: 3_000,
  plan: 3_000,
  skill: 4_000,
  other: 5_000,
  browse: 9_000,
  surf: 9_000,
  publish: 6_000,
  design: 9_000,
  mail: 9_000,
};
const SUSTAIN_MS = 30_000;
/** After this long with no transcript activity, stop assuming the model is still generating. */
const GENERATING_TIMEOUT_MS = 10 * 60_000;
/** Events after which the model is producing its next step (the transcript only shows thinking once it ends). */
const OPENS_GENERATION = new Set<AgentEvent['t']>(['prompt', 'say', 'thinking', 'tool_end']);
/** Beyond this many queued actions, the oldest are dropped: we are too far behind to show them. */
const MAX_QUEUE = 36;
/** Nothing appears on screen for less than this, however far behind we are: below it, the eye misses it. */
const MIN_VISIBLE_MS = 600;
/** When trimming the backlog, these are the last to go: they carry what the person most needs to see. */
const PROTECTED = new Set<Act>(['report', 'ask', 'note']);
/** Acts whose bubble shows their text in full: held for the whole reading time even when work backs up. */
const READ_IN_FULL = new Set<Act>(['report', 'speak', 'think', 'mail']);
const TOOL_TIMEOUT_MS = 90_000;
const SHIP_CMD = /\bgit\s+(commit|push)\b/i;
const TEST_CMD = /\b(test|tests|vitest|jest|pytest|phpunit|mocha|cargo test|go test|spec)\b/i;

function makeIntent(spec: ActSpec, now: number, extra: Partial<Intent> = {}): Intent {
  return {
    station: spec.station,
    act: spec.act,
    label: '',
    lines: [],
    output: [],
    text: '',
    target: '',
    count: 1,
    failed: false,
    minHold: spec.hold,
    pending: new Map(),
    arrivedAt: null,
    ...extra,
  };
}

function intentFor(ev: AgentEvent, now: number): Intent | null {
  switch (ev.t) {
    case 'prompt':
      return makeIntent({ station: 'desk', act: 'note', hold: holdToRead(ev.text, 1500, NOTE_CAP_MS) }, now, { text: ev.text });
    case 'thinking': {
      const secs = ev.durationMs ? Math.max(1, Math.round(ev.durationMs / 1000)) : 0;
      return makeIntent({ station: 'here', act: 'think', hold: ev.text ? holdToRead(ev.text, Math.min(6000, 1200 + ev.text.length * 20), SAY_CAP_MS) : 900 }, now, {
        text: ev.text ?? '',
        label: secs ? `thought for ${secs}s` : '',
      });
    }
    case 'say': {
      // Long enough to read at a glance: about 60 ms a character, 2.5 to 9 s (users found 5 s too rushed); longer text is shown in full, so held to read it all.
      const hold = holdToRead(ev.text, Math.min(9000, Math.max(2500, 1500 + ev.text.length * 60)), SAY_CAP_MS);
      return makeIntent({ station: 'here', act: 'speak', hold }, now, { text: ev.text });
    }
    case 'tool_start':
      if (ev.tool === 'SendMessage') {
        return makeIntent({ station: 'peer', act: 'message', hold: 1800 }, now, { text: ev.label, target: ev.target ?? '' });
      }
      if (ev.kind === 'agent') return makeIntent(BY_KIND.agent, now, { label: ev.label });
      return makeIntent(BY_KIND[ev.kind], now, {
        label: ev.label,
        lines: ev.lines,
        pending: new Map([[ev.id, now]]),
      });
    case 'turn_end':
      return makeIntent({ station: 'boss', act: 'report', hold: 1600 }, now);
    case 'compact':
      return makeIntent({ station: 'archive', act: 'archive', hold: 2200 }, now);
    case 'notice':
      if (ev.kind === 'command') return null;
      if (ev.kind === 'peer') {
        return makeIntent({ station: 'here', act: 'mail', hold: holdToRead(ev.text, Math.min(9000, 2000 + ev.text.length * 30), SAY_CAP_MS) }, now, {
          label: '✉ message',
          text: ev.text,
        });
      }
      return makeIntent({ station: 'mail', act: 'mail', hold: 1400 }, now, { label: ev.text });
    default:
      return null;
  }
}

export class Director {
  private queue: Intent[] = [];
  private active: Intent | null = null;
  private flashes: Flash[] = [];
  private confirmedWait = false;
  private generatingSince: number | null = null;
  private fails = 0;
  /** The latest thing said this turn: read out in full at the boss desk when the turn ends. */
  private lastSay = '';

  push(ev: AgentEvent, now: number): void {
    if (ev.t === 'context' || ev.t === 'session_end') return;
    if (ev.t === 'waiting') {
      this.confirmedWait = true;
      return;
    }
    this.confirmedWait = false;
    if (OPENS_GENERATION.has(ev.t)) this.generatingSince = now;
    if (ev.t === 'turn_end' || ev.t === 'interrupt') this.generatingSince = null;
    if (ev.t === 'tool_end') return this.finishTool(ev.id, ev.ok, ev.output, now, ev.denied === true);
    if (ev.t === 'interrupt') return this.interrupt(now);
    if (ev.t === 'api_error') return void this.flashes.push({ kind: 'error', at: now });
    if (ev.t === 'say') this.lastSay = ev.text;
    if (ev.t === 'prompt') this.lastSay = '';
    if (ev.t === 'turn_end') {
      this.fails = 0;
      return this.reportBack(now);
    }
    const next = intentFor(ev, now);
    if (!next) return;
    const walking = this.active && this.active.arrivedAt === null ? this.active : null;
    const target = this.queue.at(-1) ?? walking;
    if (target && target.act === next.act && MERGEABLE.has(next.act)) {
      this.merge(target, next);
    } else {
      this.queue.push(next);
      this.trim();
    }
  }

  /** Called by the simulation when the character reaches the active intent's station. */
  arrive(now: number): void {
    if (this.active && this.active.arrivedAt === null) this.active.arrivedAt = now;
  }

  update(now: number): Intent | null {
    const a = this.active;
    if (!a) {
      this.active = this.queue.shift() ?? this.impliedThinking(now);
      return this.active;
    }
    if (a.arrivedAt === null) return a;
    const pace = READ_IN_FULL.has(a.act) && (a.act === 'report' || a.text !== '') ? 1 : this.speed();
    const held = now - a.arrivedAt >= Math.max(MIN_VISIBLE_MS, a.minHold / pace);
    const toolsDone = [...a.pending.values()].every((since) => now - since > TOOL_TIMEOUT_MS);
    const thinkingOn = now - a.arrivedAt < SUSTAIN_MS || this.isGenerating(now);
    const interrupted = a.act === 'report' && this.queue.some((q) => q.act === 'note') && now - a.arrivedAt >= MIN_VISIBLE_MS;
    const sustaining = a.act === 'think' && this.queue.length === 0 && thinkingOn;
    if ((held || interrupted) && toolsDone && !sustaining) {
      this.active = this.queue.shift() ?? this.impliedThinking(now);
    }
    return this.active;
  }

  /** True while a turn is open and the model is working on its next step. */
  isGenerating(now: number): boolean {
    return this.generatingSince !== null && now - this.generatingSince < GENERATING_TIMEOUT_MS;
  }

  private impliedThinking(now: number): Intent | null {
    return this.isGenerating(now) ? makeIntent({ station: 'here', act: 'think', hold: 900 }, now) : null;
  }

  isWaiting(now: number): boolean {
    if (this.confirmedWait) return true;
    // An open question blocks the session at once, even while earlier work is still being shown.
    if ([this.active, ...this.queue].some((i) => i?.act === 'ask' && i.pending.size > 0)) return true;
    const a = this.active;
    if (!a || a.pending.size === 0) return false;
    const after = PERMISSION_AFTER[a.act];
    if (after === undefined) return false;
    return [...a.pending.values()].some((since) => now - since > after);
  }

  /** Consecutive failed tool calls this turn: the source of a worker's frustration. */
  failStreak(): number {
    return this.fails;
  }

  /** Playback speed multiplier: the bigger the backlog, the faster we catch up. */
  speed(): number {
    const n = this.queue.length;
    if (n <= 1) return 1;
    if (n <= 3) return 1.4;
    if (n <= 6) return 1.8;
    return 2.2;
  }

  backlog(): number {
    return this.queue.length + (this.active ? 1 : 0);
  }

  takeFlashes(): Flash[] {
    const out = this.flashes;
    this.flashes = [];
    return out;
  }

  /** Too far behind: drop the oldest routine actions first, keeping reports, questions and notes. */
  private trim(): void {
    while (this.queue.length > MAX_QUEUE) {
      const i = this.queue.findIndex((q) => !PROTECTED.has(q.act));
      this.queue.splice(i >= 0 ? i : 0, 1);
    }
  }

  /** End of turn: walk to the boss and give the final reply (not said twice at the desk). */
  private reportBack(now: number): void {
    if (this.queue.at(-1)?.act === 'speak') this.queue.pop();
    const text = this.lastSay;
    this.lastSay = '';
    const hold = text ? readingMs(text) : 1600;
    const tail = this.queue.at(-1);
    if (tail?.act === 'report') {
      if (text) tail.text = text;
      return;
    }
    this.queue.push(makeIntent({ station: 'boss', act: 'report', hold }, now, { text }));
  }

  private merge(target: Intent, next: Intent): void {
    target.count += 1;
    next.pending.forEach((since, id) => target.pending.set(id, since));
    if (next.label) target.label = next.label;
    if (next.lines.length > 0) target.lines = next.lines;
    if (next.text) target.text = next.text;
  }

  private finishTool(id: string, ok: boolean, output: readonly string[], now: number, denied: boolean): void {
    const owner = [this.active, ...this.queue].find((i) => i?.pending.has(id));
    if (!owner) return;
    owner.pending.delete(id);
    if (output.length > 0) owner.output = output;
    const streakBefore = this.fails;
    if (!denied && !ok) this.fails += 1;
    else if (ok && owner.act === 'bash' && (TEST_CMD.test(owner.label) || SHIP_CMD.test(owner.label))) this.fails = 0;
    if (denied) {
      this.flashes.push({ kind: 'denied', at: now });
    } else if (!ok) {
      owner.failed = true;
      this.flashes.push({ kind: 'fail', at: now });
    } else if (owner.act === 'bash' && SHIP_CMD.test(owner.label)) {
      this.flashes.push({ kind: 'ship', at: now });
    } else if (owner.act === 'bash' && TEST_CMD.test(owner.label)) {
      this.flashes.push({ kind: streakBefore >= 2 ? 'recover' : 'pass', at: now });
    }
  }

  private interrupt(now: number): void {
    this.queue = [];
    this.active = null;
    this.flashes.push({ kind: 'interrupt', at: now });
  }
}
