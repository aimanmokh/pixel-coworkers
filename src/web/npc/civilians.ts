import { onPlanApplied } from '../../core/building';
import { CENTRE_LINE_Y } from '../street-layout';
import { ARCHETYPES } from './archetypes';
import { BusQueue } from './bus-queue';
import { Civilian, type Tick } from './civilian';
import { crossingOccupied } from './crossing';
import { entryX, IN_VIEW, SCENE_FROM, SCENE_TO } from './pavement';
import { planErrand, planStops } from './plan';
import { between, chance, pickWeighted, seeded, type Rng } from './rng';
import { crowdFor, isRush, mixFor } from './schedule';
import { socialise, type SocialWorld } from './social';
import type { Body } from './steer';
import type { Archetype, Heading, Side, StreetInput, VehicleView } from './types';

/**
 * The street's civilian population: keeps the right number of people out for the hour, day and
 * weather, brings each one in from beyond the frame, runs them, and reports whether anyone holds
 * the zebra crossing. Cheap: never more than MAX_CIVILIANS, a few comparisons each per tick.
 */

/** Umbrella canopy colourways (keys into the umbrella recolours, see npc/draw). */
export const UMBRELLAS = ['navy', 'wine', 'olive', 'teal', 'mustard', 'plum'] as const;

const SPAWN_GAP_MS: readonly [number, number] = [1400, 4200];
const MAX_DT = 100;
/** Office agents outside count as people to make way for. */
const agentBody = ([x, y]: readonly [number, number], i: number): Body => ({ id: `agent-${i}`, x, y, vx: 0 });

export class Civilians implements SocialWorld {
  readonly people: Civilian[] = [];
  readonly queue = new BusQueue();
  private readonly rng: Rng;
  private nextSpawn = 0;
  private lastNow: number | null = null;
  private count = 0;
  private warm = false;
  private last: StreetInput | null = null;

  constructor(seed = Date.now() % 1_000_000) {
    this.rng = seeded(seed);
    // A moved building moves the pavement: passers-by on the old one would walk through the office
    onPlanApplied(() => {
      this.people.splice(0);
      this.queue.clear();
    });
  }

  get r(): Rng {
    return this.rng;
  }

  /** Someone at the kerb or on the stripes: traffic should stop for them. */
  crossingOccupied(): boolean {
    return crossingOccupied(this.people.map((p) => p.mode));
  }

  /** Something to see in the office (confetti, a success): some passers-by stop and look up. */
  notice(now: number): void {
    for (const p of this.people) {
      if (!p.free || p.x < IN_VIEW.from + 1 || p.x > IN_VIEW.to || !chance(this.rng, 0.6)) continue;
      p.interrupt({ kind: 'look-up', at: null, ms: between(this.rng, 2500, 4000), y: null });
      p.showIcon('bang', now, 1100);
    }
  }

  update(now: number, input: StreetInput): void {
    const dt = this.lastNow === null ? 16 : Math.min(MAX_DT, Math.max(0, now - this.lastNow));
    this.lastNow = now;
    this.last = input;
    if (!this.warm) this.warmStart(now, input);
    this.spawn(now, input);
    const tick = this.tick(now, dt, input);
    this.queue.update(input.street.bus?.doorsOpen ?? false, now);
    for (const p of this.people) p.update(tick);
    socialise(this, now, input);
    for (let i = this.people.length - 1; i >= 0; i--) if (this.people[i]!.mode === 'gone') this.people.splice(i, 1);
  }

  private tick(now: number, dt: number, input: StreetInput): Tick {
    const boss: Body | null = input.boss ? { id: 'boss', ...input.boss } : null;
    const bodies: Body[] = [...this.people.map((p) => p.asWalker()), ...input.agents.map(agentBody), ...(boss ? [boss] : [])];
    const kerbTaken = this.people.map((p) => p.kerbPlace()).filter((p): p is readonly [number, number] => p !== null);
    return { dt, now, street: input.street, bodies, boss, queue: this.queue, kerbBlocked: kerbBlocked(input.street.vehicles), kerbTaken };
  }

  private spawn(now: number, input: StreetInput): void {
    if (now < this.nextSpawn || this.people.length >= crowdFor(input.hour, input.weekday, input.weather)) return;
    const side: Side = chance(this.rng, 0.7) ? 'near' : 'far';
    const heading: Heading = chance(this.rng, 0.5) ? 1 : -1;
    const x = entryX(heading);
    if (this.people.some((p) => p.side === side && Math.abs(p.x - x) < 1.5)) return;
    this.people.push(this.make(now, input, side, heading, x));
    this.nextSpawn = now + between(this.rng, ...SPAWN_GAP_MS);
  }

  /** The street is already alive when it comes into view: people mid-walk and a few at the stop. */
  private warmStart(now: number, input: StreetInput): void {
    this.warm = true;
    const n = crowdFor(input.hour, input.weekday, input.weather);
    const waiting = isRush(input.hour, input.weekday) ? 2 + Math.floor(this.rng() * 3) : chance(this.rng, 0.4) ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const side: Side = i < waiting || chance(this.rng, 0.7) ? 'near' : 'far';
      const heading: Heading = chance(this.rng, 0.5) ? 1 : -1;
      const x = between(this.rng, SCENE_FROM + 12, SCENE_TO - 12);
      const p = this.make(now - 10_000, input, side, heading, x, i >= waiting);
      const spot = i < waiting && ARCHETYPES[p.archetype].bus > 0 ? this.queue.join(p.id) : null;
      if (spot) p.waitAt(spot);
      if (this.people.some((o) => o.side === p.side && Math.abs(o.x - p.x) < 1 && Math.abs(o.y - p.y) < 0.6)) {
        this.queue.leave(p.id);
        continue;
      }
      this.people.push(p);
    }
  }

  private make(now: number, input: StreetInput, side: Side, heading: Heading, x: number, plan = true): Civilian {
    const r = this.rng;
    const archetype: Archetype = pickWeighted(r, mixFor(input.hour, input.weekday, input.weather));
    const spec = ARCHETYPES[archetype];
    const prop = spec.props[Math.floor(r() * spec.props.length)] ?? null;
    const rain = input.weather === 'rain';
    const umbrellaChance = archetype === 'jogger' ? 0 : rain ? 0.75 : input.weather === 'snow' ? 0.2 : 0;
    const umbrella = chance(r, umbrellaChance) ? UMBRELLAS[Math.floor(r() * UMBRELLAS.length)]! : null;
    const pace = rain ? (umbrella ? 1.05 : 1.3) : input.weather === 'snow' ? 0.8 : 1;
    this.count += 1;
    return new Civilian({
      id: `civ-${this.count}-${Math.floor(r() * 1e6)}`,
      archetype,
      side,
      heading,
      x,
      want: spec.speed * between(r, 0.9, 1.1) * pace,
      prop,
      umbrella,
      bundled: input.weather === 'snow',
      errand: plan ? planErrand(r, archetype, side, { ...input, umbrella: umbrella !== null }) : { kind: 'pass' },
      stops: planStops(r, archetype, side, heading, prop, input.night).filter((s) => s.at === null || (s.at - x) * heading > 1),
      jitter: between(r, -0.12, 0.12),
      patienceMs: between(r, 40_000, 120_000),
      born: now,
    });
  }

  /** The last input seen (for drawing reactions to weather and night). */
  get input(): StreetInput | null {
    return this.last;
  }
}

/** Near-kerb stretches with a vehicle stopped at them, where doors may open. */
function kerbBlocked(vehicles: readonly VehicleView[]): (readonly [number, number])[] {
  return vehicles.filter((v) => v.speed <= 0.05 && v.y < CENTRE_LINE_Y).map((v) => [v.x - v.len / 2, v.x + v.len / 2] as const);
}
