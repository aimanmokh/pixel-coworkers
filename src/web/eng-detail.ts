import type { FurnitureKind, Slot } from '../core/office';

/**
 * Engineering's small rules, kept pure so they can be tested: which way a desk chair turns, which
 * desks take the team finish, what the lead's terminal shows.
 */

/** A desk chair seen from behind (frame 0) when its sitter faces away from the camera, from the front otherwise. */
export function deskChairBack(seat: Slot): boolean {
  return seat.face !== 'down';
}

/** Both halves of a back-to-back pod take the same honey or white finish. */
export function hasDeskFinish(kind: FurnitureKind): boolean {
  return kind === 'desk' || kind === 'deskBack';
}

/** iso-terminal frames: 0 off, 1 prompt, 2 scrolling. Nobody leaves a prompt glowing overnight. */
export function terminalFrame(busy: boolean, night: boolean): number {
  if (busy) return 2;
  return night ? 0 : 1;
}

export interface RackLoad {
  /** Dev servers running in the background: one rack's activity strip each. */
  readonly servers: number;
  /** A command is running at the terminal: the LEDs chatter. */
  readonly load: boolean;
  /** An API error just happened: every rack flashes red. */
  readonly alarm: boolean;
}

const RACK_IDLE_MS = 700;
const RACK_LOAD_MS = 180;
const RACK_ALARM_MS = 300;

/** iso-server-rack-y frame for the i-th rack: 0-3 idle blink, 4-7 serving, 8-9 alarm. */
export function rackFrame(i: number, s: RackLoad, t: number): number {
  if (s.alarm) return 8 + (Math.floor(t / RACK_ALARM_MS) % 2);
  const phase = (Math.floor(t / (s.load ? RACK_LOAD_MS : RACK_IDLE_MS)) + i) % 4;
  return (i < s.servers ? 4 : 0) + phase;
}

/** How near (in tiles, from the doorway's middle) someone must be for the door to swing open. */
const DOOR_REACH = 1.3;

/** The server-room door opens while someone is passing through it. */
export function doorOpen(door: { readonly x: number; readonly y: number }, people: readonly (readonly [number, number])[]): boolean {
  return people.some(([x, y]) => Math.hypot(x - (door.x + 0.5), y - (door.y + 0.5)) <= DOOR_REACH);
}
