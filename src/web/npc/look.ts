import { BOTTOMS, hash, HAIRS, lookFor, OUTERS, SHOES, TOPS, type Extra, type Look, type Outfit, type Pair } from '../people/look';
import type { Archetype } from './types';

/**
 * A civilian's look: the generated look for their id (no role, so no lanyard), dressed for their
 * archetype and the weather, then muted a little so passers-by never compete with the office
 * agents for attention.
 */

/** Things only office people wear. */
const OFFICE_ONLY: ReadonlySet<Extra> = new Set<Extra>(['lanyard', 'tie', 'pen', 'pencil']);
const NEUTRAL: readonly [number, number, number] = [138, 136, 146];
/** How far colours move toward the neutral grey. */
const MUTE = 0.24;

function mute(hex: string, amount = MUTE): string {
  const n = parseInt(hex.slice(1, 7), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c, i) => Math.round(c + (NEUTRAL[i]! - c) * amount) * 0.97);
  return `#${ch.map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('')}`;
}

const mutePair = (p: Pair, amount = MUTE): Pair => [mute(p[0], amount), mute(p[1], amount)];

const capOk = (l: Look): boolean => l.hair !== 'tudung' && l.hair !== 'bun';
const pick = <T>(sid: string, salt: string, list: readonly T[]): T => list[hash(`${sid}:${salt}`) % list.length]!;

type Dress = Partial<Pick<Look, 'outfit' | 'top' | 'bottom' | 'outer' | 'shoe' | 'hairColour' | 'extras'>>;

function dressFor(a: Archetype, sid: string, base: Look): Dress {
  const withCap = (): Extra[] => (capOk(base) ? [...base.extras.filter((e) => e !== 'headphones'), 'cap'] : [...base.extras]);
  switch (a) {
    case 'jogger':
      return { outfit: 'tee', bottom: pick(sid, 'jog', [BOTTOMS.black!, BOTTOMS.charcoal!, BOTTOMS.navy!]), shoe: SHOES[2]!, extras: base.extras.filter((e) => e !== 'glasses' && e !== 'cap') };
    case 'commuter':
      return { outfit: pick<Outfit>(sid, 'suit', ['blazer', 'shirt', 'blazer', base.outfit === 'dress' ? 'dress' : 'skirt']), bottom: pick(sid, 'trousers', [BOTTOMS.navy!, BOTTOMS.charcoal!, BOTTOMS.black!]) };
    case 'elderly':
      return { outfit: pick<Outfit>(sid, 'old', ['shirt', 'blazer', base.outfit === 'skirt' ? 'skirt' : 'shirt']), hairColour: base.hair === 'tudung' || base.hair === 'bald' ? base.hairColour : HAIRS[5]!, bottom: BOTTOMS.khaki! };
    case 'courier':
      return { outfit: 'tee', top: OUTERS.camel!, bottom: BOTTOMS.brown!, extras: withCap() };
    case 'nightshift':
      return { outfit: 'hoodie', top: pick(sid, 'night', [TOPS.grey!, OUTERS.navy!, OUTERS.olive!]), bottom: BOTTOMS.black! };
    case 'student':
      return { outfit: pick<Outfit>(sid, 'uni', ['hoodie', 'tee', 'hoodie']) };
    case 'tourist':
      return { outfit: 'tee', extras: hash(`${sid}:sun`) % 2 ? withCap() : [...base.extras] };
    default:
      return {};
  }
}

/** Snow: a coat or a hoodie, and a hat when the hair allows one. */
function bundleUp(l: Look): Dress {
  const coat: Outfit = l.outfit === 'blazer' || l.outfit === 'hoodie' ? l.outfit : 'hoodie';
  return { outfit: coat, extras: capOk(l) && !l.extras.includes('headphones') ? [...new Set<Extra>([...l.extras, 'cap'])] : [...l.extras] };
}

const cache = new Map<string, Look>();
const dressedCache = new Map<string, Look>();

function remember(map: Map<string, Look>, id: string, make: () => Look): Look {
  const hit = map.get(id);
  if (hit) return hit;
  if (map.size > 300) map.clear();
  const look = make();
  map.set(id, look);
  return look;
}

/** Their clothes for the street, in full colour. */
export function dressForStreet(sid: string, archetype: Archetype, bundled: boolean): Look {
  const id = `${sid}|${archetype}|${bundled ? 1 : 0}`;
  return remember(dressedCache, id, () => {
    const base = lookFor(sid);
    const dressed: Look = { ...base, ...dressFor(archetype, sid, base) };
    const worn: Look = bundled ? { ...dressed, ...bundleUp(dressed) } : dressed;
    return { ...worn, extras: worn.extras.filter((e) => !OFFICE_ONLY.has(e)), key: `street|${id}` };
  });
}

/** The muted look, from their own street clothes or from `worn` (the same clothes with other hair). */
export function civilianLook(sid: string, archetype: Archetype, bundled: boolean, worn?: Look): Look {
  const id = `${sid}|${archetype}|${bundled ? 1 : 0}${worn ? `|${worn.key}` : ''}`;
  return remember(cache, id, () => muted(worn ?? dressForStreet(sid, archetype, bundled), id));
}

function muted(worn: Look, id: string): Look {
  return {
    ...worn,
    top: mutePair(worn.top),
    bottom: mutePair(worn.bottom),
    outer: mutePair(worn.outer),
    hairColour: mutePair(worn.hairColour, 0.1),
    shoe: mute(worn.shoe, 0.15),
    accent: mute(worn.accent),
    team: null,
    key: `civ|${id}`,
  };
}
