/**
 * Debug view (key D): what the page is connected to, how fast it draws, and for each agent
 * when it last did something. No titles, prompts or project names, so it is safe on stream.
 */

import { probeReport, setProbing } from './frame-probe';

export interface DebugAgent {
  readonly sid: string;
  readonly name: string;
  readonly kind: 'lead' | 'hire';
  readonly state: string;
  readonly quietMs: number;
  /** Context window used, 0..1, or null when unknown. */
  readonly context: number | null;
}

export interface DebugInput {
  readonly conn: string;
  readonly mode: string;
  readonly fps: number;
  readonly events: number;
  readonly lastEventAgoMs: number | null;
  readonly agents: readonly DebugAgent[];
}

function ago(ms: number): string {
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  const m = Math.floor(ms / 60_000);
  return `${m}m${Math.floor((ms % 60_000) / 1000)}s`;
}

const pad = (s: string, n: number): string => (s.length >= n ? s.slice(0, n) : s + ' '.repeat(n - s.length));

function agentRow(a: DebugAgent): string {
  const ctx = a.context === null ? '—' : `${Math.round(a.context * 100)}%`;
  return `${pad(a.sid.slice(0, 8), 8)}  ${pad(a.kind, 4)}  ${pad(a.name, 8)}  ${pad(a.state, 18)}  ${pad(ago(a.quietMs), 7)}  ${ctx}`;
}

export function debugReport(d: DebugInput): string {
  const last = d.lastEventAgoMs === null ? 'none yet' : `last ${ago(d.lastEventAgoMs)} ago`;
  const head = [
    `conn    ${d.conn} (${d.mode})`,
    `fps     ${Math.round(d.fps)}`,
    `events  ${d.events}, ${last}`,
    `agents  ${d.agents.length}`,
    '',
    'sid       kind  name      state               quiet    ctx',
  ];
  const rows = d.agents.length > 0 ? d.agents.map(agentRow) : ['(no agents)'];
  return [...head, ...rows].join('\n');
}

/** Frames per second over the last second of frames. */
export class FrameRate {
  private times: number[] = [];

  tick(now: number): void {
    this.times.push(now);
    while (this.times.length > 2 && now - this.times[0]! > 1000) this.times.shift();
  }

  fps(): number {
    const n = this.times.length;
    if (n < 2) return 0;
    const span = this.times[n - 1]! - this.times[0]!;
    return span > 0 ? ((n - 1) * 1000) / span : 0;
  }
}

/** The panel itself: hidden until toggled, refreshed a few times a second. */
export class DebugView {
  private events = 0;
  private lastEventAt: number | null = null;
  private shownAt = 0;
  private sections: readonly ((now: number) => string)[] = [probeReport];
  readonly rate = new FrameRate();

  constructor(private readonly el: HTMLElement) {}

  toggle(): void {
    this.el.hidden = !this.el.hidden;
    setProbing(!this.el.hidden);
  }

  /** More lines under the report (the sound engine's trace), only computed while the panel is open. */
  addSection(lines: (now: number) => string): void {
    this.sections = [...this.sections, lines];
  }

  event(now: number): void {
    this.events += 1;
    this.lastEventAt = now;
  }

  /** Call every frame; `collect` is only run while the panel is open, at most 4 times a second. */
  frame(now: number, collect: () => Omit<DebugInput, 'fps' | 'events' | 'lastEventAgoMs'>): void {
    this.rate.tick(now);
    if (this.el.hidden || now - this.shownAt < 250) return;
    this.shownAt = now;
    const lastEventAgoMs = this.lastEventAt === null ? null : now - this.lastEventAt;
    const report = debugReport({ ...collect(), fps: this.rate.fps(), events: this.events, lastEventAgoMs });
    this.el.textContent = [report, ...this.sections.map((s) => s(now))].filter((t) => t !== '').join('\n\n');
  }
}
