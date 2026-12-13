import { DOOR } from '../../core/building';
import { ARCHETYPES } from './archetypes';
import type { Civilian } from './civilian';
import { band, inKeepClear, inShelterZone, IN_VIEW } from './pavement';
import { between, pairRoll, type Rng } from './rng';
import type { Icon, StreetInput } from './types';

/**
 * Small social life on the pavement: two people walking toward each other sometimes stop for a
 * short chat (tiny icons, never text) on the building side, leaving the kerb side free; sometimes
 * one just waves. A dog walker passing the door stops so their dog can greet the office dog.
 */

export interface SocialWorld {
  readonly people: Civilian[];
  readonly r: Rng;
}

const CHAT_CHANCE = 0.14;
const WAVE_CHANCE = 0.3;
/** Talking distance when they stop, metres. */
const MEET = { min: 0.85, max: 1.5 } as const;
const CHAT_ICONS: readonly Icon[] = ['dots', 'smile', 'dots', 'note', 'dots', 'heart'];
const ICON_TURN_MS = 1500;

const met = new Set<string>();
const greeted = new Set<string>();

const pairKey = (a: string, b: string): string => (a < b ? `${a}|${b}` : `${b}|${a}`);

function canMeet(a: Civilian, b: Civilian): boolean {
  if (!a.free || !b.free || a.side !== b.side || a.heading === b.heading) return false;
  if (!ARCHETYPES[a.archetype].sociable || !ARCHETYPES[b.archetype].sociable) return false;
  const gap = (b.x - a.x) * a.heading;
  if (gap < MEET.min || gap > MEET.max) return false;
  return ![a.x, b.x].some((x) => inKeepClear(x) || (a.side === 'near' && inShelterZone(x)) || x < IN_VIEW.from || x > IN_VIEW.to + 1);
}

function meet(w: SocialWorld, a: Civilian, b: Civilian, now: number): void {
  const key = pairKey(a.id, b.id);
  if (met.has(key)) return;
  met.add(key);
  if (met.size > 400) met.clear();
  const roll = pairRoll(a.id, b.id);
  if (roll < CHAT_CHANCE) {
    const ms = between(w.r, 4000, 8000);
    const y = band(a.side, a.x).min + 0.08;
    a.interrupt({ kind: 'chat', at: null, ms, y }, { id: b.id, x: b.x });
    b.interrupt({ kind: 'chat', at: null, ms, y }, { id: a.id, x: a.x });
    a.showIcon('smile', now, 900);
  } else if (roll < WAVE_CHANCE) {
    const [waver, other] = a.id < b.id ? [a, b] : [b, a];
    waver.interrupt({ kind: 'wave', at: null, ms: between(w.r, 900, 1200), y: null }, { id: other.id, x: other.x });
    other.showIcon('smile', now, 1000);
  }
}

/** Chatting pairs take turns with a small icon. */
function chatIcons(w: SocialWorld, now: number): void {
  for (const p of w.people) {
    if (p.stop?.kind !== 'chat' || !p.partner) continue;
    const turn = Math.floor(p.t / ICON_TURN_MS);
    const mine = (turn + (p.id < p.partner.id ? 0 : 1)) % 2 === 0;
    if (mine && p.t > 900 && p.t < p.stop.ms - 500) p.showIcon(CHAT_ICONS[(turn + p.id.length) % CHAT_ICONS.length]!, now, 120);
  }
}

/** A dog walker at the door while the office dog is there: a pause, a sniff, a heart. */
function greetDog(w: SocialWorld, now: number, input: StreetInput): void {
  if (!input.officeDogAtDoor) return;
  const door = DOOR.x + 0.5;
  for (const p of w.people) {
    if (p.prop !== 'dog' || !p.free || p.side !== 'near' || greeted.has(p.id) || Math.abs(p.x - door) > 1.2) continue;
    greeted.add(p.id);
    if (greeted.size > 200) greeted.clear();
    p.interrupt({ kind: 'greet-dog', at: null, ms: between(w.r, 3500, 5000), y: band('near', p.x).max });
    p.showIcon('heart', now, 1600);
  }
}

export function socialise(w: SocialWorld, now: number, input: StreetInput): void {
  const people = w.people;
  for (let i = 0; i < people.length; i++)
    for (let j = i + 1; j < people.length; j++) {
      const [a, b] = [people[i]!, people[j]!];
      if (canMeet(a, b)) meet(w, a, b, now);
    }
  chatIcons(w, now);
  greetDog(w, now, input);
}
