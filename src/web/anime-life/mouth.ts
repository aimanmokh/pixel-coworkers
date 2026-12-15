import type { AnimeMouth } from '../anime/types';

/** The mouth moves only while the person's own words are being typed into their bubble. */

const TALK: readonly AnimeMouth[] = ['half', 'open', 'half', 'closed', 'open', 'half', 'closed', 'half'];
const FRAME_MS = 75;

export function mouthAt(since: number, typeMs: number, now: number): AnimeMouth {
  const into = now - since;
  return into < 0 || into >= typeMs ? 'closed' : TALK[Math.floor(into / FRAME_MS) % TALK.length]!;
}
