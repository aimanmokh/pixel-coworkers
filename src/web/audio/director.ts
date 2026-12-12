import type { AgentEvent, ToolKind } from '../../core/types';
import type { Effect } from '../character-types';
import type { Weather } from '../weather';
import { isNight } from '../world';
import { anchorPoint } from './anchors';
import { bedLevels } from './bed-levels';
import type { AudioEngine } from './engine';
import { BED_IDS, SOUNDS, type SoundId } from './manifest';
import type { AudioView, WorldPoint } from './spatial';
import { effectTriggers, eventTriggers, TRIGGERS } from './triggers';
import { bedInput, sampleWorld, type WorldSource } from './world-read';
import { worldFires, type Fire, type WorldSample } from './world-sample';

/**
 * Decides what sounds, from three sources: session events as they arrive, the flashes and
 * confetti over people's heads, and what changed in the world since the last look. Each
 * trigger goes through the event map (triggers.ts) to the engine, which applies the rules.
 */

export interface DirectorHost extends WorldSource {
  readonly effects: readonly Effect[];
  view(): AudioView;
}

export interface Clock {
  hour(): number;
  weather(): Weather;
  /** ?weather=rain: rain is heavy. */
  readonly forcedRain: boolean;
}

/** Effects older than this when first seen are history, not news. */
const FRESH_MS = 1000;

export class SoundDirector {
  private prev: WorldSample | null = null;
  private readonly seen = new WeakSet<Effect>();
  private toolKinds: ReadonlyMap<string, ToolKind> = new Map();

  constructor(
    private readonly engine: AudioEngine,
    private readonly host: DirectorHost,
    private readonly clock: Clock,
  ) {}

  /** Sound was just turned on: start from what is there now, without replaying it. */
  reset(): void {
    this.prev = null;
    for (const e of this.host.effects) this.seen.add(e);
  }

  event(ev: AgentEvent, now: number): void {
    const kinds = this.toolKinds;
    this.toolKinds = rememberTool(kinds, ev);
    if (!this.engine.isEnabled()) return;
    const ch = this.host.chars.get(ev.sid);
    const at = ch && !ch.isHidden(now) ? { x: ch.x, y: ch.y } : null;
    const triggers = eventTriggers(ev, { night: isNight(this.clock.hour()), toolKind: (id) => kinds.get(id) });
    for (const trigger of triggers) this.fire({ trigger, at }, now);
  }

  tick(now: number): void {
    if (!this.engine.isEnabled()) return;
    this.newEffects(now);
    const hour = this.clock.hour();
    const sample = sampleWorld(this.host, now, hour);
    for (const f of worldFires(this.prev, sample)) this.fire(f, now);
    this.prev = sample;
    this.beds(now, hour);
  }

  private newEffects(now: number): void {
    for (const e of this.host.effects) {
      if (this.seen.has(e)) continue;
      this.seen.add(e);
      if (now - e.born > FRESH_MS) continue;
      for (const trigger of effectTriggers(e.kind)) this.fire({ trigger, at: { x: e.x, y: e.y } }, now);
    }
  }

  private beds(now: number, hour: number): void {
    const levels = bedLevels(bedInput(this.host, now, hour, this.clock.weather(), this.clock.forcedRain));
    const view = this.host.view();
    for (const id of BED_IDS) this.engine.bed(id, levels[id], placeOf(id, null), view);
  }

  private fire(f: Fire, now: number): void {
    if (f.delayMs) setTimeout(() => this.playNow(f, performance.now()), f.delayMs);
    else this.playNow(f, now);
  }

  private playNow(f: Fire, now: number): void {
    const view = this.host.view();
    for (const id of TRIGGERS[f.trigger]) this.engine.play(id, placeOf(id, f.at), view, now);
  }
}

/** Where a sound is heard from: the trigger's own place, its anchor, or nowhere in particular. */
function placeOf(id: SoundId, source: WorldPoint | null): WorldPoint | null {
  const at = SOUNDS[id].at;
  if (at === 'source') return source;
  return at === null ? null : anchorPoint(at);
}

/** Tool calls in flight, by id, so a failed publish can jam the copier. */
function rememberTool(kinds: ReadonlyMap<string, ToolKind>, ev: AgentEvent): ReadonlyMap<string, ToolKind> {
  if (ev.t === 'tool_start') return new Map(kinds).set(ev.id, ev.kind);
  if (ev.t !== 'tool_end' || !kinds.has(ev.id)) return kinds;
  const next = new Map(kinds);
  next.delete(ev.id);
  return next;
}
