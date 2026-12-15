import { blinking } from '../../core/mood';
import type { LookChoice } from '../../core/cast';
import { ANIME_STILL, type AnimeLook } from '../anime/types';
import { forgetRecolor } from '../atlas';
import { civilianLook, dressForStreet } from '../npc/look';
import type { Archetype } from '../npc/types';
import { drawLayered } from '../people/draw';
import type { Look } from '../people/look';
import { drawsAnime } from '../people/pack-draw';
import type { Activity } from '../people/poses';
import type { Pose } from '../person';
import type { AnimeSex } from '../anime/types';
import type { CastMemory, SavedPicks } from './cast-allocator';
import { animeLookFor, ANIME_SEAT, drawAnime } from './engine';
import { sexOf } from './names';
import { AnimeLife } from './office-life';
import type { AnimePerson, Point } from './person-life';

/** The anime people on the page: the one office life, remembered looks, and drawing a person from it. */

const MEMORY_KEY = 'bullpen.animeCast';

/** Looks survive a reload in this browser; without storage (a locked-down webview) they follow from the ids alone. */
const browserMemory: CastMemory = {
  load() {
    try {
      return JSON.parse(localStorage.getItem(MEMORY_KEY) ?? '{}') as SavedPicks;
    } catch {
      return {};
    }
  },
  save(picks) {
    try {
      localStorage.setItem(MEMORY_KEY, JSON.stringify(picks));
    } catch {
      // Storage is full or not allowed: looks still hold for this visit.
    }
  },
};

const motion = typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)');
const reducedMotion = (): boolean => motion?.matches ?? false;

export const LIFE = new AnimeLife(animeLookFor, browserMemory, reducedMotion);

/** Draw someone with their feet at screen (x, y). */
export function drawAnimePerson(ctx: CanvasRenderingContext2D, c: AnimePerson, p: Pose, now: number, x: number, y: number): void {
  paint(ctx, LIFE.lookOf(c), c, p, now, x, y);
}

function paint(ctx: CanvasRenderingContext2D, look: AnimeLook, c: AnimePerson, p: Pose, now: number, x: number, y: number): void {
  const state = LIFE.stateOf(c, p, now);
  const hop = p.lift >= 2 && !reducedMotion() ? p.lift : 0;
  const [sx, sy] = p.seated ? ANIME_SEAT : [0, 0];
  drawAnime(ctx, look, state, Math.round(x) + sx, Math.round(y) + sy - hop);
}

export interface PasserBy extends Point {
  readonly id: string;
  readonly archetype: Archetype;
  readonly bundled: boolean;
  readonly activity: Activity | null;
  readonly glance: AnimePerson['glance'];
}

const streetLooks = new Map<string, AnimeLook>();

/** A passer-by keeps the colours the street mutes, over hair nobody inside wears. */
function streetLook(c: AnimePerson, b: PasserBy): AnimeLook {
  LIFE.lookOf(c, true);
  const worn = LIFE.wornBy(b.id) ?? c.look;
  const look = civilianLook(b.id, b.archetype, b.bundled, worn);
  const hit = streetLooks.get(look.key);
  if (hit) return hit;
  if (streetLooks.size > 300) streetLooks.clear();
  const made = animeLookFor(look, sexOf({ id: b.id, name: null, look: worn }), LIFE.seedOf(b.id));
  streetLooks.set(look.key, made);
  return made;
}

/** A passer-by, or a classic one when the classic people are on. */
export function drawPasserBy(ctx: CanvasRenderingContext2D, b: PasserBy, p: Pose, now: number, x: number, y: number): void {
  const activity = (): Activity | null => b.activity;
  if (!drawsAnime()) return void drawLayered(ctx, { sid: b.id, look: civilianLook(b.id, b.archetype, b.bundled), activity }, p, now, x, y);
  const c: AnimePerson = { sid: b.id, look: dressForStreet(b.id, b.archetype, b.bundled), x: b.x, y: b.y, glance: b.glance, activity };
  paint(ctx, streetLook(c, b), c, p, now, x, y);
}

/** A coworker left for good: nothing of theirs is kept. */
export function forgetPerson(sid: string): void {
  forgetRecolor(sid);
  LIFE.forget(sid);
}

/** What the Look panel starts from: what the person wears now, so it marks the options you see. */
export function panelLook(c: { readonly sid: string; generatedLook(): Look }): Look {
  return (drawsAnime() ? LIFE.wornBy(c.sid) : null) ?? c.generatedLook();
}

const PREVIEW_BODY = 20;

/** Someone in the Look panel, dressed in what is picked so far. */
export interface Dressed {
  readonly sid: string;
  readonly name: string | null;
  readonly look: Look;
  readonly choice: LookChoice;
}

/** Man or woman, or null with the classic people, who are neither. */
export const bodyOf = (who: Dressed): AnimeSex | null => (drawsAnime() ? sexOf({ id: who.sid, name: who.name, look: who.look, choice: who.choice }) : null);

/** The Look panel's preview of a look not saved yet. */
export function drawLookPreview(ctx: CanvasRenderingContext2D, who: Dressed, classic: Pose, now: number, x: number, y: number): void {
  if (!drawsAnime()) return void drawLayered(ctx, { sid: who.sid, look: who.look }, classic, now, x, y);
  const look = animeLookFor(who.look, sexOf({ id: who.sid, name: who.name, look: who.look, choice: who.choice }), LIFE.seedOf(who.sid));
  drawAnime(ctx, look, { ...ANIME_STILL, body: PREVIEW_BODY, blink: blinking(who.sid, now) }, x, y);
}
