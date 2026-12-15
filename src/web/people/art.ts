import type { ArtStyle } from '../../core/sprite-pack';
import { ANIME_HEAD_LIFT } from '../anime-life/engine';

/** Which built-in people are drawn: the anime people, or the classic ones exactly as they were. A chosen pack wins over both. */

let art: ArtStyle = 'anime';

export function setArt(next: ArtStyle): void {
  art = next;
}

export const animeOn = (packActive: boolean): boolean => art === 'anime' && !packActive;

/** Where the built-in people's bubbles and tags start above the feet; `classic` is the classic height. */
export const figureLift = (classic: number): number => (art === 'anime' ? ANIME_HEAD_LIFT : classic);
