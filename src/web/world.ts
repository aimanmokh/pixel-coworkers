import type { BuildState, FileCard } from '../core/codeboard';
import type { DiffLine, TodoItem } from '../core/types';
import type { CanteenState } from './canteen-life';

/** What the office shows besides the people: screens, stations in use, the boss, the board. */

export type ScreenMode = 'off' | 'boot' | 'idle' | 'code' | 'term';

export interface Screen {
  readonly mode: ScreenMode;
  readonly lines: readonly DiffLine[];
  /** 0..1 while the monitor is booting. */
  readonly boot?: number;
}

export interface WorldState {
  readonly t: number;
  readonly hour: number;
  readonly screens: ReadonlyMap<number, Screen>;
  readonly notes: ReadonlySet<number>;
  readonly terminalBusy: boolean;
  readonly cabinetBusy: boolean;
  readonly boardTodos: readonly TodoItem[];
  readonly archived: number;
  readonly coffeeBusy: boolean;
  /** The canteen's fridge, mugs and bins (what breaks leave behind). */
  readonly canteen: CanteenState;
  /** Tiles where someone sits on a break at a canteen table right now. */
  readonly snackSeated: ReadonlySet<string>;
  readonly mailBusy: boolean;
  /** Which way the boss is looking: toward whoever is at the boss desk. */
  readonly bossLook: 'down' | 'left' | 'right';
  /** Reports handed in today: they pile up on the boss desk. */
  readonly bossPapers: number;
  /** Shirt colours of the leads in today: their coats hang on the rack by the door. */
  readonly coats: readonly string[];
  /** Desks whose owner is at work right now (for desk lamps at night). */
  readonly busyDesks: ReadonlySet<number>;
  /** Crumpled paper on a desk: one ball per consecutive real failure. */
  readonly deskPapers: ReadonlyMap<number, number>;
  /** Lab wing stations in use right now. */
  readonly kioskBusy: boolean;
  readonly printBusy: boolean;
  readonly studioBusy: boolean;
  readonly build: BuildState;
  readonly files: readonly FileCard[];
  readonly serversUp: number;
}

export function isNight(hour: number): boolean {
  return hour < 6.5 || hour >= 19.25;
}
