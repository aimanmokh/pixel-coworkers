import type { LookChoice } from '../../core/cast';
import type { AnimeSex } from '../anime/types';
import { hash, type Hair, type Look } from '../people/look';

/**
 * Whether a person is drawn as a man or a woman: what the user picked by hand comes first, then
 * their first name, and for someone without a name, the look they were given.
 */

/** Every name the app gives (crew.ts FIRST_NAMES; the tests keep the two in step). */
export const NAME_SEX: Readonly<Record<string, AnimeSex>> = {
  Aisyah: 'f', Danial: 'm', 'Mei Ling': 'f', Arjun: 'm', Farah: 'f', Hakim: 'm', Siti: 'f', Kumar: 'm', Nadia: 'f', 'Wei Jie': 'm',
  Amir: 'm', Priya: 'f', Zara: 'f', Haris: 'm', Lina: 'f', Rizal: 'm', Sofia: 'f', Iqbal: 'm', Hana: 'f', Jason: 'm',
  Alya: 'f', Faiz: 'm', Kavitha: 'f', Irfan: 'm', Yuki: 'f', Omar: 'm', Dina: 'f', Ravi: 'm', Sara: 'f', Adam: 'm',
};

/** Who wears which hairstyle; a new style has to be put on this list before it compiles. */
export const HAIR_SEX: Readonly<Record<Hair, AnimeSex | 'any'>> = {
  short: 'm', buzz: 'm', swept: 'm', bald: 'm', curly: 'any', long: 'f', bun: 'f', bob: 'f', ponytail: 'f', tudung: 'f',
};

const byHash = (s: string): AnimeSex => (hash(`${s}:sex`) % 2 === 0 ? 'm' : 'f');

/** "Adam 2" is an Adam; a name nobody listed always gets the same answer. */
export function sexOfName(name: string): AnimeSex {
  const plain = name.replace(/\s+\d+$/, '');
  return Object.hasOwn(NAME_SEX, plain) ? NAME_SEX[plain]! : byHash(plain.toLowerCase());
}

/** What a hand-picked look says, if anything: long hair or a colour alone leaves it to the name. */
function sexOfChoice(c: LookChoice): AnimeSex | null {
  if (c.body) return c.body;
  if (c.extras?.includes('beard') || c.hair === 'buzz' || c.hair === 'bald') return 'm';
  if (c.hair === 'tudung' || c.hair === 'bun' || c.outfit === 'dress' || c.outfit === 'skirt') return 'f';
  return null;
}

function sexOfLook(id: string, look: Look): AnimeSex {
  const hair = HAIR_SEX[look.hair];
  if (hair !== 'any') return hair;
  if (look.extras.includes('beard')) return 'm';
  return look.outfit === 'dress' || look.outfit === 'skirt' ? 'f' : byHash(id);
}

export interface Named {
  readonly id: string;
  readonly name: string | null;
  readonly look: Look;
  readonly choice?: LookChoice;
}

export function sexOf(p: Named): AnimeSex {
  return (p.choice && sexOfChoice(p.choice)) ?? (p.name === null ? sexOfLook(p.id, p.look) : sexOfName(p.name));
}
