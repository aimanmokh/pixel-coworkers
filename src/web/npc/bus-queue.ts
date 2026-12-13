import { onPlanApplied } from '../../core/building';
import { BUS_STOP_WAIT, PAVEMENT, SHELTER } from '../street-layout';

/**
 * The queue at the bus shelter: the first two to arrive sit on the bench (a seat that frees stays
 * free while anyone stands in front of it), the rest stand at the street plan's waiting spots
 * (under the roof, then beside the shelter on its pad), and past those in a short line along the
 * building edge of the pavement (leaving the kerb side free for walkers). Each keeps the place they
 * took until they leave (nobody shuffles past the others to step up); a freed place goes to the
 * next to arrive. When the bus opens its doors, passengers board one by one in arrival order, a
 * short gap apart; once released a passenger is committed and steps aboard (the bus should hold its
 * doors while anyone is `boarding`); when the doors close nobody new is released and the rest keep
 * their place.
 */

export type BusSpot =
  | { readonly kind: 'seat'; readonly x: number; readonly y: number }
  | { readonly kind: 'line'; readonly x: number; readonly y: number };

/** Everything here measured from the street or the building, worked out again whenever the office is (onPlanApplied). */
function derive() {
  const BENCH: readonly (readonly [number, number])[] = [
    [SHELTER.x + 0.85, SHELTER.y + 0.55],
    [SHELTER.x + 1.75, SHELTER.y + 0.55],
  ];
  /** The plan's two waiting spots right in front of the bench: kept clear so the seated can get out (rain huddles use them). */
  const FRONT_OF_BENCH: readonly (readonly [number, number])[] = BUS_STOP_WAIT.slice(0, 2);
  /** Standing places in order: the plan's other waiting spots, then two along the pavement's building edge. */
  const STANDS: readonly (readonly [number, number])[] = [
    ...BUS_STOP_WAIT.slice(2),
    [SHELTER.x + SHELTER.w + 1.3, PAVEMENT.from + 0.35],
    [SHELTER.x + SHELTER.w + 2.0, PAVEMENT.from + 0.35],
  ];
  const MAX_LINE = STANDS.length;
  return { BENCH, FRONT_OF_BENCH, MAX_LINE, STANDS };
}

export let { BENCH, FRONT_OF_BENCH, MAX_LINE } = derive();
let { STANDS } = derive();
onPlanApplied(() => ({ BENCH, FRONT_OF_BENCH, MAX_LINE, STANDS } = derive()));
/** Time between two passengers stepping onto the bus. */
export const BOARD_GAP_MS = 650;

export class BusQueue {
  private readonly seats: (string | null)[] = BENCH.map(() => null);
  /** Who stands at each standing place (null: free). */
  private readonly line: (string | null)[] = [];
  /** Everyone waiting, in the order they arrived (the boarding order). */
  private readonly order: string[] = [];
  private readonly boarding = new Set<string>();
  private nextBoardAt = 0;

  get size(): number {
    return this.order.length;
  }

  /** Nobody waiting any more (the street was moved). */
  clear(): void {
    this.seats.fill(null);
    this.line.length = 0;
    this.order.length = 0;
    this.boarding.clear();
    this.nextBoardAt = 0;
  }

  hasRoom(): boolean {
    return this.standing() < MAX_LINE;
  }

  /** Join the wait; null if the stop is full. */
  join(id: string): BusSpot | null {
    if (this.order.includes(id)) return this.spotOf(id);
    // The bench is behind the standing places: once anyone stands, nobody squeezes past them to sit.
    const seat = this.standing() === 0 ? this.seats.indexOf(null) : -1;
    if (seat >= 0) this.seats[seat] = id;
    else if (this.standing() < MAX_LINE) this.line[this.freePlace()] = id;
    else return null;
    this.order.push(id);
    return this.spotOf(id);
  }

  /** Where someone waits: the place they took on arrival. */
  spotOf(id: string): BusSpot | null {
    const seat = this.seats.indexOf(id);
    if (seat >= 0) return { kind: 'seat', x: BENCH[seat]![0], y: BENCH[seat]![1] };
    const i = this.line.indexOf(id);
    return i < 0 ? null : { kind: 'line', x: STANDS[i]![0], y: STANDS[i]![1] };
  }

  /** Leave the stop (boarded, or tired of waiting). */
  leave(id: string): void {
    const seat = this.seats.indexOf(id);
    if (seat >= 0) this.seats[seat] = null;
    const i = this.line.indexOf(id);
    if (i >= 0) this.line[i] = null;
    const k = this.order.indexOf(id);
    if (k >= 0) this.order.splice(k, 1);
    this.boarding.delete(id);
  }

  private standing(): number {
    return this.line.filter((id) => id !== null).length;
  }

  private freePlace(): number {
    const i = this.line.indexOf(null);
    return i >= 0 ? i : this.line.length;
  }

  /** Passengers released and on their way through the doors. */
  get boardingCount(): number {
    return this.boarding.size;
  }

  isBoarding(id: string): boolean {
    return this.boarding.has(id);
  }

  /**
   * One tick of the stop: with the doors open, release the next passenger once the gap has passed.
   * Returns the id released this tick, if any.
   */
  update(doorsOpen: boolean, now: number): string | null {
    if (!doorsOpen || now < this.nextBoardAt) return null;
    const next = this.order.find((id) => !this.boarding.has(id));
    if (!next) return null;
    this.boarding.add(next);
    this.nextBoardAt = now + BOARD_GAP_MS;
    return next;
  }
}
