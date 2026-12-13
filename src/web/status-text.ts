import type { Act, StationId } from '../core/director';
import type { SlotStation } from '../core/office';

/**
 * The roster's words for what someone is doing, kept true to the picture (docs/LIVING-OFFICE.md):
 * the work is named once they are there doing it; on the way, the place they are heading to; in a
 * line, what they are waiting for.
 */

const ACT_WORDS: Readonly<Record<Act, string>> = {
  read: 'reading files',
  type: 'writing code',
  bash: 'running a command',
  browse: 'researching',
  surf: 'at the browser kiosk',
  publish: 'printing a page',
  design: 'designing',
  skill: 'reading a manual',
  plan: 'planning',
  delegate: 'briefing helpers',
  message: 'talking to a teammate',
  mail: 'calling another team',
  ask: 'asking you',
  think: 'thinking',
  note: 'reading your note',
  speak: 'talking',
  report: 'reporting back',
  archive: 'archiving context',
  other: 'working',
};

const PLACE_WORDS: Readonly<Partial<Record<StationId | SlotStation, string>>> = {
  desk: 'the desk',
  cabinet: 'the files',
  books: 'the bookcases',
  terminal: 'the terminal',
  racks: 'the server room',
  board: 'the whiteboard',
  shelf: 'the library',
  kiosk: 'the kiosk',
  mail: 'the mail room',
  sorting: 'the mail room',
  print: 'the printer',
  studio: 'the studio',
  drawing: 'the studio',
  swatches: 'the studio',
  archive: 'the archive',
  filing: 'the archive',
  brief: 'the boardroom',
  huddle: 'the pod',
  nook: 'the reading nook',
  cooler: 'the water cooler',
  boss: 'the boss',
  peer: 'a teammate',
};

/** Where someone is going for their work: a place word, or a lead's own desk by default. */
export function placeWord(station: StationId | SlotStation): string {
  return PLACE_WORDS[station] ?? 'work';
}

/** What the status needs to know about a person (Character implements it). */
export interface StatusSource {
  act(): Act | null;
  isAway(): boolean;
  isSubagent(): boolean;
  isAsleep(): boolean;
  isAtCoffee(): boolean;
  /** The place their current work takes them to while they are not there yet, else null. */
  headingTo(): StationId | SlotStation | null;
  /** The place they are queueing for, once standing in the line. */
  inLineFor(): SlotStation | null;
  /** Moving on foot right now. */
  isWalking(): boolean;
}

function workWords(ch: StatusSource, act: Act): string {
  const line = ch.inLineFor();
  if (line) return `waiting for ${placeWord(line)}`;
  const verb = act === 'note' && ch.isSubagent() ? 'reading the brief' : ACT_WORDS[act];
  const to = ch.headingTo();
  if (to) return act === 'report' ? 'off to report' : `→ ${placeWord(to).replace(/^the /, '')} (${verb})`;
  // The work is named only once they are there: still on foot, it is on its way (PPL-08).
  return ch.isWalking() ? `on the way (${verb})` : verb;
}

/** The status line: needing you first, then lunch, then the work (or the way to it), then idle states. */
export function statusText(ch: StatusSource, waiting: boolean): string {
  if (waiting) return 'needs you';
  if (ch.isAway()) return 'out for lunch';
  const act = ch.act();
  if (act) return workWords(ch, act);
  if (ch.isAsleep()) return 'asleep';
  if (ch.isAtCoffee()) return 'coffee break';
  return 'idle';
}
