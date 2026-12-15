import { DOOR } from '../../core/building';
import type { Item } from '../iso-proj';
import type { Vehicle } from '../traffic';
import { sceneWeather, sceneWeekday } from '../scene-clock';
import { isNight } from '../world';
import { Pigeons } from './birds';
import { Civilians } from './civilians';
import { civilianItems } from './draw';
import { seeded } from './rng';
import { atZebra, laneShut, onStripes } from './crossing';
import { TrafficView, type CivilianSignals } from './street-api';
import type { StreetInput, VehicleView, Weather } from './types';

/**
 * Everything alive on the street that is not an office agent or a vehicle: the civilians and the
 * dawn pigeons. One object for main.ts to update and iso.ts to draw; it reads the scene clock
 * (scene-clock.ts) like the rest of the scene.
 */

/** The office dog counts as at the door within this many tiles of it. */
const DOG_AT_DOOR = 3.5;

/** Drivers wait this long for a boss who only stands at the kerb. */
const KERB_PATIENCE_MS = 5000;

export interface StreetWorld {
  readonly hour: number;
  readonly vehicles: readonly Vehicle[];
  /** Office people outside, tile positions. */
  readonly agents: readonly (readonly [number, number])[];
  readonly dog: { readonly x: number; readonly y: number; readonly state: string };
  /** Where the boss is while on foot outside the building (Walk as Boss), tiles. */
  readonly boss?: TilePoint | null;
}

interface TilePoint {
  readonly x: number;
  readonly y: number;
}

export class StreetPopulation implements CivilianSignals {
  private readonly civilians = new Civilians();
  private readonly pigeons = new Pigeons(seeded(Date.now() % 9973));
  private readonly traffic = new TrafficView();
  private last = 0;
  private vehicles: readonly VehicleView[] = [];
  private boss: TilePoint | null = null;
  /** The boss or the dog is on the zebra or stepping onto it. */
  zebraHeld = false;
  /** Since when the boss has stood still. */
  private bossStill = 0;

  update(now: number, world: StreetWorld): void {
    const dt = this.last === 0 ? 16 : Math.min(100, now - this.last);
    this.last = now;
    const weather: Weather = sceneWeather();
    const dogAtDoor = world.dog.state !== 'sleep' && Math.hypot(world.dog.x - (DOOR.x + 0.5), world.dog.y - DOOR.y) < DOG_AT_DOOR;
    const street = this.traffic.read(world.vehicles);
    const boss = world.boss ?? null;
    this.vehicles = street.vehicles;
    if (!boss || !this.boss || Math.hypot(boss.x - this.boss.x, boss.y - this.boss.y) > 1e-3) this.bossStill = now;
    this.zebraHeld = atZebra(world.dog) || (boss !== null && atZebra(boss) && (onStripes(boss) || now - this.bossStill < KERB_PATIENCE_MS));
    const input: StreetInput = {
      hour: world.hour,
      weekday: sceneWeekday(),
      weather,
      night: isNight(world.hour),
      street,
      agents: world.agents,
      boss: boss && { x: boss.x, y: boss.y, vx: dt > 0 && this.boss ? ((boss.x - this.boss.x) * 1000) / dt : 0 },
      officeDogAtDoor: dogAtDoor,
    };
    this.boss = boss;
    this.civilians.update(now, input);
    const walkers = [...this.civilians.people.map((p) => [p.x, p.y] as const), ...world.agents, ...(boss ? [[boss.x, boss.y] as const] : [])];
    this.pigeons.update(now, dt, world.hour, walkers);
  }

  /** The office celebrated (confetti): some passers-by stop and look up. */
  notice(now: number): void {
    this.civilians.notice(now);
  }

  crossingOccupied(): boolean {
    return this.zebraHeld || this.civilians.crossingOccupied();
  }

  /** A vehicle is driving over this zebra tile's lane right now, too late to stop: nobody steps onto it. */
  laneShut(x: number, y: number): boolean {
    return laneShut(this.vehicles, x, y);
  }

  /** The passers-by (tiles), for the boss to go round. */
  passersBy(): readonly TilePoint[] {
    return this.civilians.people;
  }

  boarding(): number {
    return this.civilians.queue.boardingCount;
  }

  items(now: number): Item[] {
    return [...civilianItems(this.civilians.people, now), ...this.pigeons.items(now)];
  }
}
