import { Tells } from './tells';

/**
 * Shared state for the small tells (UI-F02..F06), so the panel and the screen layer read the same
 * numbers without threading them through main.ts: the event tells, how long each person has been
 * waiting on you, and which person the activity-log row under the pointer belongs to.
 */

export const tells = new Tells();

const waitingSince = new Map<string, number>();

/** How long `sid` has been waiting on you (ms), or null when they are not; call every frame. */
export function waited(sid: string, waiting: boolean, now: number): number | null {
  if (!waiting) {
    waitingSince.delete(sid);
    return null;
  }
  const since = waitingSince.get(sid) ?? now;
  waitingSince.set(sid, since);
  return now - since;
}

let linkedSid: string | null = null;

/** The session whose activity-log row is under the pointer (UI-F02), or null. */
export const linked = (): string | null => linkedSid;

/** Point at a log row to light up its person in the office. */
export function bindLogLink(list: HTMLElement): void {
  list.addEventListener('mouseover', (e) => {
    linkedSid = (e.target as HTMLElement).closest<HTMLElement>('li[data-sid]')?.dataset.sid ?? null;
  });
  list.addEventListener('mouseleave', () => {
    linkedSid = null;
  });
}
