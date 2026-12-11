import { readFile } from 'node:fs/promises';
import { parseLine } from '../core/parse';
import type { AgentEvent } from '../core/types';
import { listSessionFiles, projectFromText, readProjectName } from './discover';
import { FileTailer } from './tailer';

export type Emit = (ev: AgentEvent) => void;

export interface EventSource {
  readonly mode: 'live' | 'replay';
  start(emit: Emit): void;
  stop(): void;
  /** One `session` event per known session, sent to newly connected clients. */
  sessions(): AgentEvent[];
}

const log = (msg: string): void => void process.stderr.write(`[bullpen] ${msg}\n`);

interface Tracked {
  readonly tailer: FileTailer;
  session: Extract<AgentEvent, { t: 'session' }>;
}

/** Follows every recently active Claude Code session under the projects folder. */
export class LiveSource implements EventSource {
  readonly mode = 'live';
  private tracked = new Map<string, Tracked>();
  private timers: NodeJS.Timeout[] = [];
  private readonly startedAt = Date.now();

  constructor(
    private readonly root: string,
    private readonly activeWindowMs = 30 * 60_000,
  ) {}

  start(emit: Emit): void {
    void this.scan(emit);
    this.timers.push(setInterval(() => void this.scan(emit), 3000));
    this.timers.push(setInterval(() => void this.pollAll(), 400));
  }

  stop(): void {
    this.timers.forEach(clearInterval);
    this.timers = [];
  }

  sessions(): AgentEvent[] {
    return [...this.tracked.values()].map((t) => t.session);
  }

  private async scan(emit: Emit): Promise<void> {
    const files = await listSessionFiles(this.root);
    const cutoff = Math.min(Date.now() - this.activeWindowMs, this.startedAt);
    for (const f of files) {
      if (this.tracked.has(f.path) || f.mtime < cutoff) continue;
      await this.track(f.path, f.sid, f.mtime, emit).catch((e: unknown) => log(`cannot follow ${f.sid}: ${String(e)}`));
    }
  }

  private async track(path: string, sid: string, mtime: number, emit: Emit): Promise<void> {
    const project = await readProjectName(path);
    const session = { t: 'session', sid, ts: mtime, project, lastActive: mtime } as const;
    const tailer = await FileTailer.atEnd(path, (line) => {
      for (const ev of parseLine(line)) {
        const owned = { ...ev, sid };
        const entry = this.tracked.get(path);
        if (entry) entry.session = { ...entry.session, lastActive: Date.now() };
        emit(owned);
      }
    });
    this.tracked.set(path, { tailer, session });
    emit(session);
  }

  private async pollAll(): Promise<void> {
    await Promise.all(
      [...this.tracked.entries()].map(([path, t]) =>
        t.tailer.poll().catch((e: unknown) => {
          log(`stopped following ${path}: ${String(e)}`);
          this.tracked.delete(path);
        }),
      ),
    );
  }
}

/** Plays a transcript back with its original pacing (gaps clamped), looping forever. */
export class ReplaySource implements EventSource {
  readonly mode = 'replay';
  private timer: NodeJS.Timeout | null = null;
  private known: AgentEvent[] = [];
  private stopped = false;

  constructor(
    private readonly file: string,
    private readonly speed = 1,
  ) {}

  start(emit: Emit): void {
    void this.load()
      .then((events) => this.play(events, 0, emit))
      .catch((e: unknown) => log(`replay failed: ${String(e)}`));
  }

  stop(): void {
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
  }

  sessions(): AgentEvent[] {
    return this.known;
  }

  private async load(): Promise<AgentEvent[]> {
    const lines = (await readFile(this.file, 'utf8')).split('\n').filter((l) => l.trim());
    const projects = new Map<string, string>();
    for (const l of lines) {
      const sid = /"sessionId":"([^"]+)"/.exec(l)?.[1];
      if (sid && !projects.has(sid)) projects.set(sid, projectFromText(l) ?? 'session');
    }
    const now = Date.now();
    this.known = [...projects].map(([sid, project]) => ({ t: 'session', sid, ts: now, project, lastActive: now }));
    return lines.flatMap(parseLine);
  }

  private play(events: AgentEvent[], i: number, emit: Emit): void {
    if (this.stopped) return;
    if (i === 0) this.known.forEach(emit);
    const ev = events[i];
    if (!ev) {
      this.timer = setTimeout(() => this.play(events, 0, emit), 6000);
      return;
    }
    emit({ ...ev, ts: Date.now() });
    const next = events[i + 1];
    const gap = next && next.ts && ev.ts ? next.ts - ev.ts : 300;
    const delay = Math.min(2500, Math.max(40, gap)) / this.speed;
    this.timer = setTimeout(() => this.play(events, i + 1, emit), delay);
  }
}
