/**
 * The canteen remembers what people did in it: a coffee break opens the fridge for the milk and
 * leaves a mug on the counter, every break adds to the bins, and the overnight cleaners clear the
 * mugs and empty the bins before the morning. Pure bookkeeping over who is where; the drawing
 * reads `CanteenState`.
 */

/** One person as the canteen sees them this frame. */
export interface CanteenVisitor {
  readonly id: string;
  /** At the coffee counter, making a drink. */
  readonly atCoffee: boolean;
  /** Sitting at a canteen table on a break. */
  readonly atSnack: boolean;
}

export interface CanteenState {
  /** The fridge door is open (someone getting the milk). */
  readonly fridgeOpen: boolean;
  /** Dirty mugs left on the counter, 0..MAX_MUGS. */
  readonly mugs: number;
  /** The bins are full: lids ajar, a bag showing. */
  readonly binsFull: boolean;
}

export const MAX_MUGS = 4;
/** Breaks it takes to fill the bins. */
export const BIN_CAPACITY = 8;
/** The milk comes out a moment after someone reaches the machine, and goes back a little later. */
export const FRIDGE_OPEN_AFTER_MS = 700;
export const FRIDGE_OPEN_FOR_MS = 1600;
/** The cleaners come through in the small hours: the canteen is reset from this hour until the morning. */
export const CLEAN_FROM = 4;
export const CLEAN_TO = 6;

const cleaning = (hour: number): boolean => hour >= CLEAN_FROM && hour < CLEAN_TO;

export class CanteenLife {
  private readonly atCoffee = new Set<string>();
  private readonly atSnack = new Set<string>();
  private fridgeFrom = -Infinity;
  private mugs = 0;
  private breaks = 0;

  /** Note who is where now; call once a frame (or less often) with everyone in the office. */
  update(visitors: readonly CanteenVisitor[], now: number, hour: number): void {
    if (cleaning(hour)) {
      this.mugs = 0;
      this.breaks = 0;
    }
    const coffee = new Set(visitors.filter((v) => v.atCoffee).map((v) => v.id));
    const snack = new Set(visitors.filter((v) => v.atSnack).map((v) => v.id));
    for (const id of coffee) if (!this.atCoffee.has(id)) this.fridgeFrom = now + FRIDGE_OPEN_AFTER_MS;
    for (const id of this.atCoffee) {
      if (coffee.has(id)) continue;
      this.mugs = Math.min(MAX_MUGS, this.mugs + 1);
      this.breaks += 1;
    }
    for (const id of this.atSnack) if (!snack.has(id)) this.breaks += 1;
    replace(this.atCoffee, coffee);
    replace(this.atSnack, snack);
  }

  state(now: number): CanteenState {
    return {
      fridgeOpen: now >= this.fridgeFrom && now < this.fridgeFrom + FRIDGE_OPEN_FOR_MS,
      mugs: this.mugs,
      binsFull: this.breaks >= BIN_CAPACITY,
    };
  }
}

function replace(target: Set<string>, from: ReadonlySet<string>): void {
  target.clear();
  for (const v of from) target.add(v);
}

/** Lunch hour: the menu board turns to lunch and occupied tables get trays of food. */
export function isLunch(hour: number): boolean {
  return hour >= 11.5 && hour < 14;
}

/** Parasols open in the day and in rain (they keep the table dry), furled at night and in snow. */
export function parasolOpen(hour: number, weather: string): boolean {
  return hour >= 8 && hour < 20 && weather !== 'snow';
}

/* ------------------------------------------------------------------ frames by state */

/** Coffee counter: 0 idle; 1/2 brewing (the steam alternates). */
export function coffeeFrame(brewing: boolean, t: number): number {
  return brewing ? 1 + (Math.floor(t / 450) % 2) : 0;
}

/** The microwave runs at lunch while people are eating or getting a drink: a heat-up now and then, not all hour. */
export function microwaveOn(hour: number, seated: number, coffeeBusy: boolean, t: number): boolean {
  return isLunch(hour) && (seated > 0 || coffeeBusy) && t % 40_000 < 14_000;
}

/** The snack machine's light dips for a blink every few seconds, never a strobe. */
export function vendingFrame(t: number): number {
  return t % 7_000 < 120 ? 1 : 0;
}

/** Canteen table: a tray of food for whoever sits at it over lunch, otherwise one of two laid settings. */
export function tableFrame(x: number, y: number, lunch: boolean, occupied: boolean): number {
  if (lunch && occupied) return 0;
  return 1 + ((x + y) % 2);
}

/** Recycling bins: the office pair, or the canteen pair (food waste) that fills up through the day. */
export function binsFrame(inCanteen: boolean, full: boolean): number {
  if (!inCanteen) return 0;
  return full ? 2 : 1;
}

/** Planter: one of three bloom colours per tile, with snow on the crown when it snows. */
export function planterFrame(x: number, y: number, snow: boolean): number {
  return ((x * 7 + y) % 3) + (snow ? 3 : 0);
}

/** Flowers from March to September (month 0..11); leaf only the rest of the year. */
export function inBloom(month: number): boolean {
  return month >= 2 && month <= 8;
}

/** Leaf greens of the furniture palette (J light, K mid). */
const LEAF_LIGHT = '#b9e88a';
const LEAF = '#6fc25a';
/** Bloom keys recoloured to leaf out of season (a recolour maps palette keys to colours). */
export const OUT_OF_BLOOM: Readonly<Record<string, string>> = { u: LEAF_LIGHT, v: LEAF, M: LEAF_LIGHT, N: LEAF, G: LEAF_LIGHT, H: LEAF };
