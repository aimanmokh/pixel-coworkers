import { BOSS_SEAT, FLOOR_WALLS, FLOORS, GRID, insideFloor, noWaiting, SLOTS } from '../core/building';
import type { Crowd } from '../core/crowd';
import type { Tile } from '../core/path';
import { seeWorkOf, type BossAction } from './boss-interact';
import { quietWhileTalking } from './boss-prompt';
import { heartsRising } from './dog-hearts';
import { BossSession, type BossView, type Coworker } from './boss-session';
import type { BossFloor } from './boss-walk';
import { passedThreshold } from './camera';
import type { Character } from './character';
import { projectWorld, tileAt } from './iso-proj';

/**
 * Walk as Boss on the page (docs: README "Walk as Boss"): the B key and the top-bar button toggle
 * the mode; in it, a click on the floor walks the boss there (straight where nothing is in the way),
 * WASD and the arrows walk them smoothly in eight directions (instead of panning), E acts on what is next to them
 * (next to an agent: talk, Q: see their work), and the camera follows them. Only the talk box reaches a session,
 * through the editor and only into the VS Code terminal running that session (boss-talk.ts).
 */

export interface BossHost {
  readonly stage: HTMLCanvasElement;
  readonly button: HTMLButtonElement;
  readonly camera: { track(name?: string): void; untrack(): void; isTracking(): boolean; consumeClick(): boolean };
  readonly drawer: { open(ch: Character): void; refresh(safe: boolean, force?: boolean): void; isOpen(): boolean };
  readonly chars: ReadonlyMap<string, Character>;
  readonly crowd: Crowd;
  safe(): boolean;
  /** The person under the pointer. */
  hovered(): Character | null;
  /** The iso canvas pixel under a point on the page. */
  toIso(clientX: number, clientY: number): [number, number];
  /** The layout editor is open (the mode steps aside). */
  editing(): boolean;
  /** The office dog (tiles, fractional), which the boss can pet. */
  readonly dog: { readonly x: number; readonly y: number; readonly petAt: number; pet(now: number, boss: { x: number; y: number }): void };
  /** The talk box (boss-talk.ts): E opens it next to an agent; while open the boss's keys stand down. */
  readonly talk: { open(who: Character): void; isOpen(): boolean };
}

/** What main.ts calls each frame. */
export interface BossMode {
  /** Move the boss; the scene point the camera follows while in the mode, else null. */
  step(dt: number, now: number): [number, number] | null;
  view(now: number): BossView | null;
  holds(tile: Tile): boolean;
  /** The boss's tile while walking the office in the mode (agents come there to report), else null. */
  away(): Tile | null;
  /** Where the boss stands while on foot (for the boss's speech bubble), else null. */
  at(): { x: number; y: number; seated: boolean } | null;
  /** Where the boss stands in tiles while on foot in the mode (the petted dog follows), else null. */
  onFoot(): { x: number; y: number } | null;
}

/** The camera centres on the middle of a figure, this far above the feet (main.ts FIGURE_MID). */
const FIGURE_MID = 16;

/** The office as the boss walks it: no walls or furniture, no chairs, no loitering in doorways. */
export function officeFloor(): BossFloor {
  const chair = (t: Tile): boolean => [...FLOORS[0]!.seats, ...FLOORS[0]!.desks.map((d) => d.seat)].some((s) => s.x === t.x && s.y === t.y);
  const passable = (t: Tile): boolean => !GRID.blocked(t.x, t.y) && !chair(t);
  return { grid: GRID, passable, standable: (t) => passable(t) && !noWaiting(t.x, t.y), seat: () => BOSS_SEAT, wall: wallAt };
}

let wallCache: { walls: unknown; keys: ReadonlySet<string> } = { walls: null, keys: new Set() };

/** A solid wall (not a doorway) on this tile, or the outside of the office. */
function wallAt(x: number, y: number): boolean {
  const walls = FLOOR_WALLS[0] ?? [];
  if (wallCache.walls !== walls) wallCache = { walls, keys: new Set(walls.filter((w) => !w.door).map((w) => `${w.x},${w.y}`)) };
  return !insideFloor(x, y) || wallCache.keys.has(`${x},${y}`);
}

export function wireBossMode(host: BossHost): BossMode {
  const session = new BossSession(officeFloor(), host.crowd, () => SLOTS, () => ({ x: host.dog.x, y: host.dog.y }));
  const people = (): Coworker[] => [...host.chars.values()];
  const setActive = (on: boolean): void => {
    session.setActive(on);
    host.button.setAttribute('aria-pressed', String(session.active));
    if (on) host.camera.track('You');
    else host.camera.untrack();
  };
  host.button.addEventListener('click', () => setActive(!session.active));
  listenKeys(host, session, setActive);
  listenClicks(host, session);
  return {
    step(dt, now) {
      if (session.active && host.editing()) setActive(false);
      session.tick(dt, now, people());
      const p = session.followPoint();
      if (!p) return null;
      if (!host.camera.isTracking()) host.camera.track('You');
      const [fx, fy] = projectWorld(p.x, p.y);
      return [fx, fy - FIGURE_MID];
    },
    view: (now) => quietWhileTalking(session.view(now, people()), host.talk.isOpen() || heartsRising(host.dog.petAt, now)),
    holds: (t) => session.holds(t),
    away: () => session.away(),
    at: () => (session.walker.seated ? null : { x: session.walker.x, y: session.walker.y, seated: false }),
    onFoot: () => session.onFoot(),
  };
}

const typing = (e: Event): boolean => !!(e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable="true"]');

/** Swallow a key so the camera's panning and the editor's E never see it. */
const swallow = (e: Event): void => {
  e.preventDefault();
  e.stopImmediatePropagation();
};

/** B toggles; in the mode WASD / arrows walk, E acts, Q sees work, Esc (with no record open) leaves. Runs before the page's own keys. */
function listenKeys(host: BossHost, session: BossSession, setActive: (on: boolean) => void): void {
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e) || host.editing() || host.talk.isOpen()) return;
      const key = e.key.toLowerCase();
      const leave = e.key === 'Escape' && session.active && !host.drawer.isOpen();
      const used = key === 'b' || leave || (session.active && (key === 'e' || key === 'q' || session.press(e.key)));
      if (!used) return;
      swallow(e);
      if (e.repeat) return;
      if (key === 'b' || leave) setActive(!session.active);
      else if (key === 'e') act(host, session);
      else if (key === 'q') seeWork(host, session);
    },
    { capture: true },
  );
  window.addEventListener('keyup', (e) => session.release(e.key));
  window.addEventListener('blur', () => session.releaseAll());
}

/** E: the boss does their part; talking or answering opens the talk box, petting reaches the dog. */
function act(host: BossHost, session: BossSession): void {
  const now = performance.now();
  const a: BossAction | null = session.act(now, [...host.chars.values()]);
  if (a?.kind === 'pet') return host.dog.pet(now, session.walker.pos());
  const who = host.chars.get(seeWorkOf(a) ?? '');
  if (!who) return;
  session.releaseAll();
  host.talk.open(who);
}

/** Q: open the record of the agent E would talk to. */
function seeWork(host: BossHost, session: BossSession): void {
  const who = host.chars.get(seeWorkOf(session.action(performance.now(), [...host.chars.values()])) ?? '');
  if (who) openRecord(host, who);
}

function openRecord(host: BossHost, who: Character): void {
  host.drawer.open(who);
  host.drawer.refresh(host.safe(), true);
}

/** In the mode a click on someone opens their record (the camera stays on the boss), a click on the floor walks there. */
function listenClicks(host: BossHost, session: BossSession): void {
  let down: readonly [number, number] = [0, 0];
  host.stage.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]), { capture: true });
  host.stage.addEventListener(
    'click',
    (e) => {
      if (!session.active || host.editing() || passedThreshold(e.clientX - down[0], e.clientY - down[1])) return;
      swallow(e);
      host.camera.consumeClick();
      const who = host.hovered();
      if (who) return openRecord(host, who);
      const [tx, ty] = tileAt(...host.toIso(e.clientX, e.clientY));
      session.click({ x: Math.floor(tx), y: Math.floor(ty) });
    },
    { capture: true },
  );
}
