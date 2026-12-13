import { DOOR, FLOORS } from '../../core/building';
import type { RoomType } from '../../core/layout-doc/types';
import { roomTypeAt } from '../../core/room-types';
import { TILE } from '../../core/office';
import { microwaveOn } from '../canteen-life';
import type { Character } from '../character';
import { doorsOpen, isStopped, rushHour, type Traffic } from '../traffic';
import type { Weather } from '../weather';
import { isSceneWorkday } from '../scene-clock';
import type { BedInput } from './bed-levels';
import { streetPoint } from './anchors';
import type { PersonSample, VehicleSample, WorldSample } from './world-sample';

/**
 * Reads the live office into the plain samples world-sample.ts and bed-levels.ts work on. The
 * only place the sound code touches characters and traffic.
 */

export interface WorldSource {
  readonly chars: ReadonlyMap<string, Character>;
  readonly traffic: Traffic;
  followed(): string | null;
  /** The office dog: times petted, and where its feet are (world pixels). */
  readonly dog?: { readonly pets: number; feet(): { x: number; y: number } };
}

function samplePerson(c: Character, now: number): PersonSample {
  const pose = c.pose(now);
  const tile = c.currentTile();
  const arrived = c.intent?.arrivedAt !== null && c.intent?.arrivedAt !== undefined;
  return {
    sid: c.sid,
    x: c.x,
    y: c.y,
    seated: pose.seated === true,
    walking: pose.moving === true,
    atCoffee: c.isAtCoffee(),
    activity: c.activity(now),
    waiting: c.isWaiting(now),
    inServerRoom: roomTypeAt(FLOORS[0]!, tile.x, tile.y) === 'server',
    atDoor: tile.x === DOOR.x && tile.y === DOOR.y,
    atKiosk: c.act() === 'surf' && arrived,
  };
}

function visible(src: WorldSource, now: number): Character[] {
  return [...src.chars.values()].filter((c) => !c.isHidden(now));
}

export function sampleWorld(src: WorldSource, now: number, hour: number): WorldSample {
  const people = visible(src, now);
  const vehicles = src.traffic.vehicles.map((v): VehicleSample => ({ id: v.id, kind: v.kind, ...streetPoint(v.x, v.y), stopped: isStopped(v), doorsOpen: doorsOpen(v) }));
  const snacking = people.filter((c) => c.isUsing('snack')).length;
  return {
    people: people.map((c) => samplePerson(c, now)),
    vehicles,
    crossing: src.traffic.crossingOccupied,
    microwave: microwaveOn(hour, snacking, people.some((c) => c.isAtCoffee()), now),
    followed: src.followed(),
    ...(src.dog ? { pet: { count: src.dog.pets, at: src.dog.feet() } } : {}),
  };
}

export function bedInput(src: WorldSource, now: number, hour: number, weather: Weather, forcedRain: boolean): BedInput {
  const people = visible(src, now);
  const inRoom = (type: RoomType): number => people.filter((c) => roomTypeAt(FLOORS[0]!, Math.floor(c.x / TILE), Math.floor((c.y - 6) / TILE)) === type).length;
  return {
    hour,
    weather,
    heavyRain: forcedRain,
    atDesks: people.filter((c) => c.desk !== null && c.act() !== null && c.seated).length,
    inCanteen: inRoom('canteen'),
    serverLoad: people.filter((c) => c.act() === 'bash').length / 3,
    rush: rushHour(hour, isSceneWorkday()),
  };
}
