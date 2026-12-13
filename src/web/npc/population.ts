import { DOOR } from '../../core/building';
import type { Item } from '../iso-proj';
import type { Vehicle } from '../traffic';
import { sceneWeather, sceneWeekday } from '../scene-clock';
import { isNight } from '../world';
import { Pigeons } from './birds';
import { Civilians } from './civilians';
import { civilianItems } from './draw';
import { seeded } from './rng';
import { TrafficView, type CivilianSignals } from './street-api';
import type { StreetInput, Weather } from './types';

/**
 * Everything alive on the street that is not an office agent or a vehicle: the civilians and the
 * dawn pigeons. One object for main.ts to update and iso.ts to draw; it reads the scene clock
 * (scene-clock.ts) like the rest of the scene.
 */

/** The office dog counts as at the door within this many tiles of it. */
const DOG_AT_DOOR = 3.5;

export interface StreetWorld {
  readonly hour: number;
  readonly vehicles: readonly Vehicle[];
  /** Office people outside, tile positions. */
  readonly agents: readonly (readonly [number, number])[];
  readonly dog: { readonly x: number; readonly y: number; readonly state: string };
}

export class StreetPopulation implements CivilianSignals {
  private readonly civilians = new Civilians();
  private readonly pigeons = new Pigeons(seeded(Date.now() % 9973));
  private readonly traffic = new TrafficView();
  private last = 0;

  update(now: number, world: StreetWorld): void {
    const dt = this.last === 0 ? 16 : Math.min(100, now - this.last);
    this.last = now;
    const weather: Weather = sceneWeather();
    const dogAtDoor = world.dog.state !== 'sleep' && Math.hypot(world.dog.x - (DOOR.x + 0.5), world.dog.y - DOOR.y) < DOG_AT_DOOR;
    const input: StreetInput = {
      hour: world.hour,
      weekday: sceneWeekday(),
      weather,
      night: isNight(world.hour),
      street: this.traffic.read(world.vehicles),
      agents: world.agents,
      officeDogAtDoor: dogAtDoor,
    };
    this.civilians.update(now, input);
    const walkers = [...this.civilians.people.map((p) => [p.x, p.y] as const), ...world.agents];
    this.pigeons.update(now, dt, world.hour, walkers);
  }

  /** The office celebrated (confetti): some passers-by stop and look up. */
  notice(now: number): void {
    this.civilians.notice(now);
  }

  crossingOccupied(): boolean {
    return this.civilians.crossingOccupied();
  }

  boarding(): number {
    return this.civilians.queue.boardingCount;
  }

  items(now: number): Item[] {
    return [...civilianItems(this.civilians.people, now), ...this.pigeons.items(now)];
  }
}
