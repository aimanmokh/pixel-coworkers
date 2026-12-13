import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { parseLine } from '../core/parse';
import type { AgentEvent } from '../core/types';
import { listSessionFiles, listSubagentFiles, projectFromText, readSessionInfo, readSlice, type SubagentFile } from './discover';
import { cwdFromText } from './launch';
import { sessionProjectKey } from './project-of';
import { busiestAt, catchUp, CATCH_UP } from './replay-seed';
import { FileTailer } from './tailer';

export type Emit = (ev: AgentEvent) => void;

export interface EventSource {
  readonly mode: 'live' | 'replay';
  start(emit: Emit): void;
  stop(): void;
  /** Who is in the office right now, sent to newly connected clients. */
  sessions(): AgentEvent[];
}

const log = (msg: string): void => void process.stderr.write(`[pixel-coworkers] ${msg}\n`);

interface Tracked {
  readonly tailer: FileTailer;
  intro: AgentEvent;
  readonly sessionDir: string | null;
  lastSeen: number;
  finished?: boolean;
}

const SUBAGENT_RECENT_MS = 2 * 60_000;
const SESSION_FORGET_MS = 45 * 60_000;
const SUBAGENT_FORGET_MS = 3 * 60_000;

/**
 * Where to start following a session file: from the start if it was born while we were running,
 * at its end if it is older, and at the exact place we stopped if we followed it before (so a
 * session that went quiet and was let go is never replayed from the start).
 */
export function startFrom(resumeAt: number | undefined, bornAfterStart: boolean): 'start' | 'end' | number {
  if (resumeAt !== undefined) return resumeAt;
  return bornAfterStart ? 'start' : 'end';
}

/** Follows every recently active Claude Code session, and the subagents they spawn. */
export class LiveSource implements EventSource {
  readonly mode = 'live';
  private tracked = new Map<string, Tracked>();
  private timers: NodeJS.Timeout[] = [];
  private readonly startedAt = Date.now();
  private firstScan = true;
  private scanning = false;
  /** Paths being set up right now, so overlapping scans never follow a file twice. */
  private claimed = new Set<string>();
  /** Finished subagents, never re-followed (and never replayed from the start). */
  private retired = new Set<string>();
  /** Where we stopped in session files we let go of, so picking them up again never replays them. */
  private resumeAt = new Map<string, number>();

  constructor(
    private readonly root: string,
    private readonly activeWindowMs = 30 * 60_000,
    /** Which session transcripts to follow (say, only those of the open workspace), given the recorded working folder. */
    private readonly include: ((path: string, cwd: string | null) => boolean) | null = null,
  ) {}

  start(emit: Emit): void {
    void this.scan(emit);
    this.timers.push(setInterval(() => void this.scan(emit), 2000));
    this.timers.push(setInterval(() => void this.pollAll(), 400));
  }

  stop(): void {
    this.timers.forEach(clearInterval);
    this.timers = [];
  }

  sessions(): AgentEvent[] {
    return [...this.tracked.values()].filter((t) => !t.finished).map((t) => t.intro);
  }

  private async scan(emit: Emit): Promise<void> {
    if (this.scanning) return;
    this.scanning = true;
    try {
      const files = await listSessionFiles(this.root);
      const cutoff = Math.min(Date.now() - this.activeWindowMs, this.startedAt);
      for (const f of files) {
        if (this.tracked.has(f.path) || this.claimed.has(f.path) || f.mtime < cutoff || !(await this.allowed(f.path))) continue;
        this.claimed.add(f.path);
        await this.trackSession(f.path, f.sid, f.mtime, emit).finally(() => this.claimed.delete(f.path));
      }
      this.forgetQuietSubagents();
      await this.scanSubagents(emit);
    } catch (e: unknown) {
      log(`scan failed: ${String(e)}`);
    } finally {
      this.firstScan = false;
      this.scanning = false;
    }
  }

  /** Filter decisions per file, made once: a session's working folder never changes. */
  private decided = new Map<string, boolean>();

  private async allowed(path: string): Promise<boolean> {
    if (!this.include) return true;
    const known = this.decided.get(path);
    if (known !== undefined) return known;
    const cwd = cwdFromText(await readSlice(path, 'head', 64 * 1024).catch(() => ''));
    const ok = this.include(path, cwd);
    this.decided.set(path, ok);
    return ok;
  }

  private async trackSession(path: string, sid: string, mtime: number, emit: Emit): Promise<void> {
    const { project, title } = await readSessionInfo(path);
    const cwd = cwdFromText(await readSlice(path, 'head', 64 * 1024).catch(() => ''));
    const intro: AgentEvent = { t: 'session', sid, ts: mtime, project, lastActive: mtime, projectKey: sessionProjectKey(cwd, project), ...(title ? { title } : {}) };
    const secretIds = new Set<string>();
    const onLine = (line: string): void => this.relay(path, sid, parseLine(line, { secretIds }), emit);
    const from = startFrom(this.resumeAt.get(path), !this.firstScan && mtime >= this.startedAt);
    this.resumeAt.delete(path);
    const tailer =
      from === 'start' ? FileTailer.atStart(path, onLine) : from === 'end' ? await FileTailer.atEnd(path, onLine) : FileTailer.at(path, from, onLine);
    this.tracked.set(path, { tailer, intro, sessionDir: join(dirname(path), sid), lastSeen: Date.now() });
    emit(intro);
  }

  private async scanSubagents(emit: Emit): Promise<void> {
    const sessions = [...this.tracked.values()].filter((t) => t.sessionDir !== null);
    for (const s of sessions) {
      const subs = await listSubagentFiles(s.sessionDir!);
      for (const f of subs) {
        const known = this.tracked.has(f.path) || this.claimed.has(f.path) || this.retired.has(f.path);
        if (known || f.mtime < Date.now() - SUBAGENT_RECENT_MS) continue;
        this.claimed.add(f.path);
        this.trackSubagent(f, s.intro.sid, emit);
      }
    }
  }

  private forgetQuietSubagents(): void {
    for (const [path, t] of this.tracked) {
      const quiet = Date.now() - t.lastSeen;
      const isSub = t.intro.t === 'subagent_start';
      if (isSub && quiet > SUBAGENT_FORGET_MS) {
        this.tracked.delete(path);
        this.retired.add(path);
      } else if (!isSub && quiet > SESSION_FORGET_MS) {
        this.letGo(path, t, 'quiet');
      }
    }
  }

  /**
   * Stop following a file for now, remembering where we were. A quiet subagent is done and retired;
   * anything dropped because of a read error (antivirus and indexers lock files on Windows) is picked
   * up again at the same place on the next scan.
   */
  private letGo(path: string, t: Tracked, why: 'quiet' | 'error'): void {
    this.tracked.delete(path);
    if (why === 'quiet' && t.intro.t === 'subagent_start') this.retired.add(path);
    else this.resumeAt.set(path, t.tailer.position());
  }

  private trackSubagent(f: SubagentFile, parent: string, emit: Emit): void {
    const intro: AgentEvent = { t: 'subagent_start', sid: f.agentId, ts: Date.now(), parent, label: f.label, role: f.role };
    const secretIds = new Set<string>();
    const onLine = (line: string): void =>
      this.relay(f.path, f.agentId, parseLine(line, { sidechain: true, secretIds }), emit);
    const resume = this.resumeAt.get(f.path);
    this.resumeAt.delete(f.path);
    const fresh = !this.firstScan;
    const tailer = resume !== undefined ? FileTailer.at(f.path, resume, onLine) : fresh ? FileTailer.atStart(f.path, onLine) : null;
    const register = (t: FileTailer): void => {
      this.claimed.delete(f.path);
      this.tracked.set(f.path, { tailer: t, intro, sessionDir: null, lastSeen: Date.now() });
      emit(intro);
    };
    if (tailer) return register(tailer);
    void FileTailer.atEnd(f.path, onLine).then(register, (e: unknown) => {
      this.claimed.delete(f.path);
      log(`cannot follow subagent: ${String(e)}`);
    });
  }

  private relay(path: string, sid: string, events: AgentEvent[], emit: Emit): void {
    const entry = this.tracked.get(path);
    if (entry && events.length > 0) entry.lastSeen = Date.now();
    if (entry && events.some((e) => e.t === 'turn_end')) entry.finished = entry.intro.t === 'subagent_start';
    for (const ev of events) {
      if (entry && entry.intro.t === 'session') {
        const title = ev.t === 'title' ? ev.title : entry.intro.title;
        entry.intro = { ...entry.intro, lastActive: Date.now(), ...(title ? { title } : {}) };
      }
      emit({ ...ev, sid });
    }
  }

  private async pollAll(): Promise<void> {
    await Promise.all(
      [...this.tracked.entries()].map(([path, t]) =>
        t.tailer.poll().catch((e: unknown) => {
          log(`stopped following ${path}: ${String(e)}`);
          this.letGo(path, t, 'error');
        }),
      ),
    );
  }
}

/** Plays a transcript back with its original pacing (gaps clamped), looping forever; starts at its busiest moment (PPL-14). */
export class ReplaySource implements EventSource {
  readonly mode = 'replay';
  private timer: NodeJS.Timeout | null = null;
  private known: AgentEvent[] = [];
  /** Subagents currently "in the office", so late-joining clients meet them too. */
  private present = new Map<string, AgentEvent>();
  /** What has played since the loop began, so a late joiner is caught up on what everyone is doing. */
  private played: AgentEvent[] = [];
  private stopped = false;

  constructor(
    private readonly file: string,
    private readonly speed = 1,
  ) {}

  start(emit: Emit): void {
    void this.load()
      .then((events) => this.seed(events, emit))
      .catch((e: unknown) => log(`replay failed: ${String(e)}`));
  }

  stop(): void {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
  }

  sessions(): AgentEvent[] {
    return [...this.known, ...this.present.values(), ...catchUp(this.played)];
  }

  /** Each loop fast-forwards to the busiest moment, so the office is full from the first look, then plays on. */
  private seed(events: AgentEvent[], emit: Emit): void {
    if (this.stopped) return;
    const from = busiestAt(events);
    this.present.clear();
    this.played = [];
    this.known.forEach(emit);
    events.slice(0, from).forEach((ev) => this.record(ev, emit));
    this.play(events, from, emit);
  }

  /** Emit one event now, noting who is in the office and what has played. */
  private record(ev: AgentEvent, emit: Emit): void {
    const stamped = { ...ev, ts: Date.now() };
    if (stamped.t === 'subagent_start') this.present.set(stamped.sid, stamped);
    if (stamped.t === 'turn_end') this.present.delete(stamped.sid);
    this.played = [...this.played.slice(-2 * CATCH_UP), stamped];
    emit(stamped);
  }

  private async load(): Promise<AgentEvent[]> {
    const lines = (await readFile(this.file, 'utf8')).split('\n').filter((l) => l.trim());
    const now = Date.now();
    const projects = new Map<string, string>();
    const hired = new Set<string>();
    const secretIds = new Set<string>();
    const events: AgentEvent[] = [];
    for (const l of lines) {
      const sid = /"sessionId":"([^"]+)"/.exec(l)?.[1] ?? '';
      if (sid && !projects.has(sid)) projects.set(sid, projectFromText(l, 'first') ?? 'session');
      const parsed = parseLine(l, { sidechain: true, secretIds });
      const agentId = /"isSidechain":true/.test(l) ? /"agentId":"([^"]+)"/.exec(l)?.[1] : undefined;
      if (agentId && !hired.has(agentId) && parsed[0]) {
        hired.add(agentId);
        events.push(subagentIntro(l, agentId, sid, parsed[0].ts));
      }
      events.push(...parsed);
    }
    // Keyed by name only: a replayed transcript's folders are not on this machine.
    this.known = [...projects].map(([sid, project]) => ({ t: 'session', sid, ts: now, project, lastActive: now, projectKey: sessionProjectKey(null, project) }));
    return events;
  }

  private play(events: AgentEvent[], i: number, emit: Emit): void {
    if (this.stopped) return;
    const ev = events[i];
    if (!ev) {
      this.timer = setTimeout(() => this.seed(events, emit), 6000);
      return;
    }
    this.record(ev, emit);
    const next = events[i + 1];
    const gap = next && next.ts && ev.ts ? next.ts - ev.ts : 300;
    const delay = Math.min(2500, Math.max(40, gap)) / this.speed;
    this.timer = setTimeout(() => this.play(events, i + 1, emit), delay);
  }
}

/** Replay files may carry `demoLabel` / `demoRole` hints, since real labels live in meta files. */
function subagentIntro(line: string, agentId: string, parent: string, ts: number): AgentEvent {
  const label = /"demoLabel":"([^"]+)"/.exec(line)?.[1] ?? 'helper';
  const role = /"demoRole":"([^"]+)"/.exec(line)?.[1] ?? 'agent';
  return { t: 'subagent_start', sid: agentId, ts, parent, label, role };
}
