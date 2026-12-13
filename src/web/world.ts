import type { BuildState, FileCard } from '../core/codeboard';
import type { TeamMember } from '../core/progress';
import type { DiffLine, TodoItem } from '../core/types';
import type { BackroomsState } from './backrooms-state';
import type { LobbyState, Occupancy } from './lobby-life';
import type { Weather } from './weather';
import type { EngView } from './eng-world';
import type { CanteenState } from './canteen-life';
import type { BossView } from './boss-session';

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
  /** The board lead's helpers: written on the board when there are no todos. */
  readonly boardTeam: readonly TeamMember[];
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
  /** Library, Archive and Boss touches that follow the agents (quiet when left out). */
  readonly backrooms?: BackroomsState;
  /** Rooms with someone in them right now (a room's TV is on only then). */
  readonly occupied: ReadonlySet<string>;
  /** The lobby, mail room and lounge's memory of the work (lobby-life), with each lead's shirt colour. */
  readonly lobby: LobbyView;
  /** Engineering's props: the terminal's last command, the bin, desk clutter (eng-world.ts). */
  readonly eng: EngView;
  /** The weather outside, as the scene shows it (the lobby's mat, umbrellas and coats react). */
  readonly weather: Weather;
  /** The newest colours added to a stylesheet (for the studio's swatches), newest first. */
  readonly swatches: readonly string[];
  /** The boss on foot (Walk as Boss); absent or null while seated at the desk. */
  readonly bossWalk?: BossView | null;
}

export interface LobbyView extends LobbyState {
  readonly shirts: ReadonlyMap<string, string>;
  /** Lobby places in use right now (the pod, the ping-pong ends, the waiting sofa, a kiosk). */
  readonly inUse: Occupancy;
  /** Tile positions of people, and whether each is waiting on the user (tall pieces fade over them). */
  readonly people: readonly { readonly x: number; readonly y: number; readonly waiting: boolean }[];
}

export function isNight(hour: number): boolean {
  return hour < 6.5 || hour >= 19.25;
}
