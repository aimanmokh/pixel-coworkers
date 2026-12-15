/**
 * The one door to the drawing engine of the anime people (src/web/anime). Everything in
 * anime-life draws through here, so the engine can be swapped in by changing this file alone.
 */
export { AnimeFigure, animeLookFor, animePortrait, drawAnime, NO_MOTION, PersonMotion, windAt } from '../anime';

/** World pixels from the feet to just above the hair, standing or seated: where bubbles, hands and markers start. */
export const ANIME_HEAD_LIFT = 32;

/** Where a seated figure's feet point goes from the middle of the seat, in world pixels (x, y). */
export const ANIME_SEAT: readonly [x: number, y: number] = [0, 0];
