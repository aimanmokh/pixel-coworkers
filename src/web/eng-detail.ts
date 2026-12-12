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
