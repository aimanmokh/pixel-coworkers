import type { Act } from '../core/director';
import type { Dir } from '../core/office';
import { hashString, type Arms } from './person';

/** What hands do: at work, by act; and idle fidgets on each person's own rhythm. */

const BY_ACT: Readonly<Record<Act, Arms>> = {
  read: 'folder',
  type: 'type',
  bash: 'type',
  browse: 'reach',
  surf: 'type',
  publish: 'hold',
  design: 'write',
  skill: 'hold',
  plan: 'write',
  delegate: 'hold',
  message: 'down',
  mail: 'phone',
  ask: 'raise',
  think: 'chin',
  note: 'hold',
  speak: 'down',
  report: 'hold',
  archive: 'box',
  other: 'down',
};

export function actArms(act: Act, seated: boolean): Arms {
  return act === 'think' && seated ? 'down' : BY_ACT[act];
}

/** What a person's arms do now, from what they are doing and carrying. */
export interface ArmsState {
  readonly walking: boolean;
  readonly act: Act | null;
  /** Something carried from an idle errand (lunch, a box). */
  readonly carry: Arms | null;
  /** Back at the desk with a fresh coffee. */
  readonly sipping: boolean;
  readonly waiting: boolean;
  /** The arms of the furniture use under way, if any. */
  readonly use: Arms | null;
  readonly atCoffee: boolean;
  readonly seated: boolean;
}

export function bodyArms(s: ArmsState): Arms {
  if (s.walking) {
    if (s.act === 'archive') return 'box';
    if (!s.act && s.carry) return s.carry;
    if (s.act === 'report') return 'hold';
    return !s.act && s.sipping ? 'cup' : 'swing';
  }
  if (s.waiting) return 'raise';
  if (s.use) return s.use;
  if (!s.act) return s.atCoffee ? 'cup' : 'down';
  return actArms(s.act, s.seated);
}

/**
 * What an idle person does with their hands and eyes, on their own rhythm: glance around, sip
 * from the mug, check the phone, lean on a hand. Empty most of the time, so nobody twitches.
 */
export function fidgetFor(sid: string, now: number, seated: boolean): { arms?: Arms; dir?: Dir } {
  const h = hashString(`${sid}:fidget`);
  const period = 7000 + (h % 6000);
  const slot = Math.floor((now + (h % period)) / period);
  const into = (now + (h % period)) % period;
  if (into > 1800) return {};
  const pick = hashString(`${sid}:${slot}`) % 6;
  const glance: Dir[] = ['left', 'right'];
  switch (pick) {
    case 0:
      return { dir: glance[slot % 2] };
    case 1:
      return { arms: 'cup' };
    case 2:
      return seated ? { arms: 'phone' } : {};
    case 3:
      return { arms: 'chin' };
    default:
      return {};
  }
}
