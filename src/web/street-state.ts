import type { AgentEvent, ToolKind } from '../core/types';
import { launchShootingStar } from './sky-life';
import type { BusSign, Traffic } from './traffic';
import { sceneDate } from './scene-clock';

/**
 * What the street knows about today's work, for its small touches: the tool kinds used today (the
 * shelter's poster advertises them), how many helpers have finished (the shelter's screen), and
 * the street's reactions to events (a cargo bike for MCP calls, a van for web fetches, a sweeper
 * when a context is compacted, hazard lights on an API error, a shooting star when a turn ends).
 */

export interface StreetLife {
  /** Shirt colours of the leads in today: one parked bike each. */
  readonly bikes: readonly string[];
  readonly helpersAtWork: number;
  readonly helpersDone: number;
  /** Tool kinds used today, in first-use order. */
  readonly tools: readonly ToolKind[];
}

export const QUIET_STREET: StreetLife = { bikes: [], helpersAtWork: 0, helpersDone: 0, tools: [] };

/** Kinds worth a poster (everything but the catch-all). */
const POSTER_KINDS: ReadonlySet<ToolKind> = new Set(['read', 'edit', 'bash', 'web', 'plan', 'agent', 'skill', 'mcp', 'browser', 'publish', 'design', 'ask']);

export class StreetDay {
  private day = '';
  private tools: ToolKind[] = [];
  private done = 0;

  private roll(d: Date): void {
    const key = d.toDateString();
    if (key === this.day) return;
    this.day = key;
    this.tools = [];
    this.done = 0;
  }

  noteTool(kind: ToolKind, d = sceneDate()): void {
    this.roll(d);
    if (POSTER_KINDS.has(kind) && !this.tools.includes(kind)) this.tools = [...this.tools, kind];
  }

  helperDone(d = sceneDate()): void {
    this.roll(d);
    this.done += 1;
  }

  snapshot(bikes: readonly string[], helpersAtWork: number, d = sceneDate()): StreetLife {
    this.roll(d);
    return { bikes, helpersAtWork, helpersDone: this.done, tools: this.tools };
  }
}

export const streetDay = new StreetDay();

/** The bus's destination for a lead's helpers: their project, in their team colour. */
export function busSignFor(lead: { readonly project: string; readonly palette: { readonly shirt: string } } | undefined): BusSign | null {
  if (!lead) return null;
  const text = lead.project.toUpperCase().replace(/[^A-Z0-9 .\-]/g, '').trim().slice(0, 12);
  return text ? { text, colour: lead.palette.shirt } : null;
}

/** The street's reaction to an agent event (vehicles, hazards, the sky). */
export function streetEvent(traffic: Traffic, ev: AgentEvent, now: number, day: StreetDay = streetDay): void {
  if (ev.t === 'tool_start') {
    day.noteTool(ev.kind);
    if (ev.kind === 'web') traffic.call('van', null);
    if (ev.kind === 'mcp') traffic.call('bike', null);
  } else if (ev.t === 'compact') traffic.call('sweeper', null);
  else if (ev.t === 'api_error') traffic.hazard(now);
  else if (ev.t === 'turn_end') launchShootingStar(now);
}
