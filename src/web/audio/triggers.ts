import type { AgentEvent, ToolKind } from '../../core/types';
import type { Effect } from '../character-types';
import type { SoundId } from './manifest';

/**
 * The event map (docs/SOUND.md "Trigger"): one table from real session events and world states
 * to the sounds they play. Nothing here is random: every sound has a visible cause.
 */

export type TriggerId =
  // Session events (eventTriggers) and the flashes they cause (effectTriggers).
  | 'prompt' | 'edit' | 'read' | 'publish' | 'publish-failed' | 'tool-failed' | 'turn-end' | 'night-turn-end' | 'compact' | 'api-error'
  | 'tests-pass' | 'tests-fail' | 'todos-done'
  // World states (world-sample.ts).
  | 'waiting' | 'sit-stand' | 'followed-walks' | 'door' | 'kiosk' | 'server-door' | 'coffee' | 'fridge' | 'microwave' | 'snack-run' | 'rally' | 'arcade'
  | 'bus-arrives' | 'bus-stops' | 'bus-doors' | 'taxi-arrives' | 'sweeper' | 'crossing' | 'dog-petted';

export const TRIGGERS: Readonly<Record<TriggerId, readonly SoundId[]>> = {
  prompt: ['desk-bell'],
  edit: ['typing'],
  read: ['mouse-click'],
  publish: ['printer'],
  'publish-failed': ['copier-jam'],
  'tool-failed': ['paper-bin'],
  'turn-end': ['turn-finished'],
  'night-turn-end': ['shooting-star'],
  compact: ['compaction', 'cardboard-box'],
  'api-error': ['api-error'],
  'tests-pass': ['pass'],
  'tests-fail': ['fail'],
  'todos-done': ['celebrate'],
  waiting: ['needs-you', 'phone-ring'],
  'sit-stand': ['chair-roll'],
  'followed-walks': ['footsteps'],
  door: ['glass-door'],
  kiosk: ['kiosk-chirp'],
  'server-door': ['card-reader'],
  coffee: ['espresso'],
  fridge: ['fridge-door'],
  microwave: ['microwave'],
  'snack-run': ['vending'],
  rally: ['ping-pong'],
  arcade: ['arcade-blips'],
  'bus-arrives': ['bus-led-tick'],
  'bus-stops': ['bus-brake'],
  'bus-doors': ['bus-doors'],
  'taxi-arrives': ['car-horn'],
  sweeper: ['sweeper'],
  crossing: ['zebra-beeper'],
  'dog-petted': ['dog-boof'],
};

export interface EventContext {
  /** Night outside (shooting stars). */
  readonly night: boolean;
  /** The kind of the tool call `id` started as, if known. */
  toolKind(id: string): ToolKind | undefined;
}

const TOOL_START: Partial<Record<ToolKind, TriggerId>> = { edit: 'edit', read: 'read', publish: 'publish' };

function toolEnd(ev: Extract<AgentEvent, { t: 'tool_end' }>, ctx: EventContext): TriggerId[] {
  if (ev.ok || ev.denied) return [];
  return ctx.toolKind(ev.id) === 'publish' ? ['tool-failed', 'publish-failed'] : ['tool-failed'];
}

export function eventTriggers(ev: AgentEvent, ctx: EventContext): TriggerId[] {
  switch (ev.t) {
    case 'prompt':
      return ['prompt'];
    case 'tool_start': {
      const t = TOOL_START[ev.kind];
      return t ? [t] : [];
    }
    case 'tool_end':
      return toolEnd(ev, ctx);
    case 'turn_end':
      return ctx.night ? ['turn-end', 'night-turn-end'] : ['turn-end'];
    case 'compact':
      return ['compact'];
    case 'api_error':
      return ['api-error'];
    default:
      return [];
  }
}

const EFFECTS: Partial<Record<Effect['kind'], TriggerId>> = { pass: 'tests-pass', ship: 'tests-pass', fail: 'tests-fail', confetti: 'todos-done' };

/** A flash over someone's head (a test result, a ship) or confetti (a finished todo list). */
export function effectTriggers(kind: Effect['kind']): TriggerId[] {
  const t = EFFECTS[kind];
  return t ? [t] : [];
}
