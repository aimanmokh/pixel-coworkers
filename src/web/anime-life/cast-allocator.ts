import { CAST_OPTIONS, type LookChoice } from '../../core/cast';
import type { AnimeLook, AnimeSex } from '../anime/types';
import { HAIRS, hash, SCARVES, SKINS, type Extra, type Hair, type Look, type Pair } from '../people/look';
import { HAIR_SEX } from './names';

/**
 * No clones in the office: hands every person present their anime look. A person's own id decides
 * first; only when somebody already wears that head (hairstyle and colour) does it move on to a
 * free one. Once given, a look stays, also over a reload (the picks are remembered). Looks picked
 * by hand never move. Passers-by come second: they go round the people inside, never the other
 * way. Two heads count as the same when the drawing engine makes them the same, so new hairstyles
 * or colours count as soon as they are in the lists.
 */

export interface CastMember {
  readonly id: string;
  /** Dressed for their role and team; only hair, skin and free accessories may change here. */
  readonly look: Look;
  readonly sex: AnimeSex;
  /** What the user picked by hand. */
  readonly choice?: LookChoice;
  /** A passer-by. */
  readonly outside?: boolean;
}

/** What the allocator decided for one person. */
export interface CastPick {
  readonly hair: Hair;
  /** Index into the hair colours, or the scarves for a tudung. */
  readonly colour: number;
  readonly skin: number;
  readonly extras: readonly Extra[];
  /** Another roll of the engine's own variety (rare bold hair colours follow from the key). */
  readonly roll?: number;
}
export type SavedPicks = Readonly<Record<string, CastPick>>;

export interface CastMemory {
  load(): SavedPicks;
  save(picks: SavedPicks): void;
}

export type Resolve = (look: Look, sex: AnimeSex, who?: string) => AnimeLook;

interface Entry {
  readonly member: CastMember;
  readonly pick: CastPick;
  /** The member's look with the pick applied. */
  readonly look: Look;
  readonly anime: AnimeLook;
  readonly head: string;
  readonly signature: string;
  /** Came back with a remembered pick. */
  readonly restored: boolean;
}

/** Natural hair colours come before the dyed ones at the end of the list. */
const NATURAL = 6;
const FREE_EXTRAS: readonly Extra[] = ['glasses', 'headphones', 'beard'];
const MAX_SAVED = 200;
/** Rolls to try before two people may share a head. */
const ROLLS = 24;

export const headKey = (l: AnimeLook): string => `${l.hair}|${l.hairColours.join()}`;

/** Told apart by nobody at a glance: names for the drawing, and the small variation in the locks. */
const NOT_A_DIFFERENCE: ReadonlySet<string> = new Set(['key', 'seed', 'wears']);

/** Equal only for people drawn alike, whatever the engine puts in a look. */
export function signature(l: AnimeLook): string {
  const fields = Object.entries(l).filter(([k]) => !NOT_A_DIFFERENCE.has(k));
  return JSON.stringify(fields.map(([k, v]) => [k, Array.isArray(v) && k === 'extras' ? [...v].sort() : v]).sort((a, b) => (String(a[0]) < String(b[0]) ? -1 : 1)));
}

const coloursOf = (hair: Hair): readonly Pair[] => (hair === 'tudung' ? SCARVES : HAIRS);
const hairsOf = (sex: AnimeSex, styles: readonly Hair[]): Hair[] => styles.filter((h) => HAIR_SEX[h] === sex || HAIR_SEX[h] === 'any');
const indexOf = (list: readonly Pair[], p: Pair): number => list.findIndex((q) => q[0] === p[0]);

/** What settles the engine's own variety for a person: their id, so it outlasts a change of clothes. */
const seedOf = (id: string, pick?: CastPick): string => (pick?.roll ? `${id}#${pick.roll}` : id);

function wearing(look: Look, pick: CastPick): Look {
  const extras = [...look.extras.filter((e) => !FREE_EXTRAS.includes(e)), ...pick.extras];
  const key = `${look.key}|${pick.hair}${pick.colour}s${pick.skin}${pick.extras.join('+')}${pick.roll ? `r${pick.roll}` : ''}`;
  return { ...look, hair: pick.hair, hairColour: coloursOf(pick.hair)[pick.colour] ?? look.hairColour, skin: SKINS[pick.skin] ?? look.skin, extras, key };
}

/** Men do not wear the generated skirts and dresses; an outfit picked by hand stays. */
function dressed(m: CastMember): Look {
  const skirt = m.look.outfit === 'skirt' || m.look.outfit === 'dress';
  return m.sex === 'm' && skirt && !m.choice?.outfit ? { ...m.look, outfit: 'shirt', key: `${m.look.key}|shirt` } : m.look;
}

/** The pick a person's own id and look ask for. */
function ownPick(m: CastMember, styles: readonly Hair[]): CastPick {
  const { look, choice, sex } = m;
  const allowed = hairsOf(sex, styles);
  const hair = choice?.hair || allowed.includes(look.hair) ? look.hair : allowed[hash(`${m.id}:anime-hair`) % allowed.length]!;
  const list = coloursOf(hair);
  const at = indexOf(list, look.hairColour);
  const other = choice?.hairColour ?? hash(`${m.id}:anime-colour`) % NATURAL;
  const kept = look.extras.filter((e) => FREE_EXTRAS.includes(e) && (e !== 'beard' || sex === 'm' || choice?.extras !== undefined));
  return { hair, colour: at >= 0 ? at : Math.min(other, list.length - 1), skin: Math.max(0, indexOf(SKINS, look.skin)), extras: kept };
}

/** A hand-picked look exactly as picked; what was left open stays as the person already had it. */
function manualPick(m: CastMember, own: CastPick, was: CastPick | undefined): CastPick {
  const c = m.choice;
  if (!was) return own;
  const hair = c?.hair ?? was.hair;
  const sameList = (hair === 'tudung') === (was.hair === 'tudung');
  const colour = c?.hairColour !== undefined || !sameList ? own.colour : was.colour;
  const roll = was.roll ? { roll: was.roll } : {};
  return { hair, colour, skin: c?.skin !== undefined ? own.skin : was.skin, extras: c?.extras !== undefined ? own.extras : was.extras, ...roll };
}

/** Every head open to a person: their own first, then the rest in an order of their own, dyed hair last. */
function headOptions(m: CastMember, own: CastPick, styles: readonly Hair[]): CastPick[] {
  const rest = hairsOf(m.sex, styles)
    .flatMap((hair) => coloursOf(hair).map((_, colour): CastPick => ({ ...own, hair, colour })))
    .filter((p) => p.hair !== own.hair || p.colour !== own.colour)
    .map((p) => ({ p, dyed: p.hair !== 'tudung' && p.colour >= NATURAL ? 1 : 0, order: hash(`${m.id}:${p.hair}:${p.colour}`) }));
  return [own, ...rest.sort((a, b) => a.dyed - b.dyed || a.order - b.order).map((r) => r.p)];
}

/** The same head told apart by accessories or skin, the smallest change first. */
function variations(m: CastMember, pick: CastPick): CastPick[] {
  const fixed = m.choice?.extras !== undefined;
  // A reviewer's glasses (worn with the red pen) are a role cue, and a cap leaves no room for headphones.
  const free = FREE_EXTRAS.filter((e) => !fixed && (e !== 'beard' || m.sex === 'm') && (e !== 'glasses' || !m.look.extras.includes('pen')) && (e !== 'headphones' || !m.look.extras.includes('cap')));
  const toggled = free.map((e) => (pick.extras.includes(e) ? pick.extras.filter((x) => x !== e) : [...pick.extras, e]));
  const extras = [pick.extras, ...toggled];
  const skins = m.choice?.skin !== undefined ? [pick.skin] : SKINS.map((_, i) => (pick.skin + i) % SKINS.length);
  return skins.flatMap((skin) => extras.map((e): CastPick => ({ ...pick, skin, extras: e })));
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function validPick(v: unknown): v is CastPick {
  if (!isRecord(v) || !CAST_OPTIONS.hair.some((h) => h === v.hair) || !Array.isArray(v.extras)) return false;
  const colours = coloursOf(v.hair as Hair).length;
  const within = (n: unknown, max: number): boolean => Number.isInteger(n) && (n as number) >= 0 && (n as number) < max;
  if (v.roll !== undefined && !within(v.roll, ROLLS)) return false;
  return within(v.colour, colours) && within(v.skin, SKINS.length) && v.extras.every((e) => FREE_EXTRAS.includes(e as Extra));
}

const isManual = (m: CastMember): boolean => m.choice?.hair !== undefined || m.choice?.hairColour !== undefined;

export class CastAllocator {
  private readonly entries = new Map<string, Entry>();
  private saved: Map<string, CastPick>;

  constructor(
    private readonly resolve: Resolve,
    private readonly memory: CastMemory = { load: () => ({}), save: () => undefined },
    private readonly styles: readonly Hair[] = CAST_OPTIONS.hair,
  ) {
    const doc: unknown = memory.load();
    this.saved = new Map(isRecord(doc) ? Object.entries(doc).filter((e): e is [string, CastPick] => validPick(e[1])) : []);
  }

  /** Give a look to everyone here who has none yet (or whose own look changed). Cheap when nothing did. */
  admit(people: readonly CastMember[]): void {
    const fresh = people.filter((m) => !this.settled(m));
    if (fresh.length === 0) return;
    const rank = (m: CastMember): number => (m.outside ? 3 : isManual(m) ? 0 : this.saved.has(m.id) ? 1 : 2);
    for (const m of [...fresh].sort((a, b) => rank(a) - rank(b) || (a.id < b.id ? -1 : 1))) this.place(m);
    if (fresh.some((m) => !m.outside)) this.remember();
  }

  lookOf(id: string): AnimeLook | undefined {
    return this.entries.get(id)?.anime;
  }

  /** The person's own look with what the allocator gave them, for the Look panel to start from. */
  wornBy(id: string): Look | null {
    return this.entries.get(id)?.look ?? null;
  }

  /** The `who` this person is drawn with, so a preview matches them. */
  seedOf(id: string): string {
    return seedOf(id, this.entries.get(id)?.pick);
  }

  release(id: string): void {
    this.entries.delete(id);
  }

  private settled(m: CastMember): boolean {
    const was = this.entries.get(m.id)?.member;
    return was !== undefined && was.look.key === m.look.key && was.sex === m.sex && (was.choice === m.choice || JSON.stringify(was.choice) === JSON.stringify(m.choice));
  }

  private place(m: CastMember): void {
    const present = this.entries.get(m.id);
    const reset = present !== undefined && isManual(present.member) && !isManual(m);
    const was = reset ? undefined : (present?.pick ?? this.saved.get(m.id));
    const own = ownPick(m, this.styles);
    const entry = isManual(m) ? this.entry(m, manualPick(m, own, was), true) : (this.keep(m, was, present !== undefined) ?? this.choose(m));
    this.entries.set(m.id, entry);
    // Somebody picked by hand into an exact copy of another: the other one changes, never the pick.
    const clone = isManual(m) ? this.rivals(m).find((e) => e.signature === entry.signature && !isManual(e.member)) : undefined;
    if (clone) this.entries.set(clone.member.id, this.choose(clone.member));
  }

  /** The same pick as before, while it still suits them and nobody else wears it. */
  private keep(m: CastMember, pick: CastPick | undefined, present: boolean): Entry | null {
    if (!pick || !this.suits(m, pick)) return null;
    const e = this.entry(m, pick, true);
    const rivals = this.rivals(m);
    if (rivals.some((r) => r.signature === e.signature)) return null;
    return present || rivals.every((r) => r.head !== e.head || r.restored) ? e : null;
  }

  private suits(m: CastMember, pick: CastPick): boolean {
    const own = ownPick(m, this.styles);
    const c = m.choice;
    if (!hairsOf(m.sex, this.styles).includes(pick.hair)) return false;
    return (c?.skin === undefined || pick.skin === own.skin) && (c?.extras === undefined || pick.extras.join() === own.extras.join());
  }

  /** Whoever a person has to differ from: insiders look past the street. */
  private rivals(m: CastMember): Entry[] {
    return [...this.entries.values()].filter((e) => e.member.id !== m.id && (m.outside || !e.member.outside));
  }

  private choose(m: CastMember): Entry {
    const rivals = this.rivals(m);
    const worn = new Map<string, number>();
    for (const r of rivals) worn.set(r.head, (worn.get(r.head) ?? 0) + 1);
    const own = ownPick(m, this.styles);
    const options = headOptions(m, own, this.styles);
    for (let roll = 0; roll < ROLLS; roll++) {
      for (const pick of options) {
        const e = this.entry(m, roll ? { ...pick, roll } : pick, false);
        if (!worn.has(e.head)) return e;
      }
    }
    return this.tellApart(m, options, worn, new Set(rivals.map((r) => r.signature))) ?? this.entry(m, own, false);
  }

  /** Every head is taken: share the least worn one, with something else different. */
  private tellApart(m: CastMember, options: readonly CastPick[], worn: ReadonlyMap<string, number>, taken: ReadonlySet<string>): Entry | null {
    const uses = (p: CastPick): number => worn.get(this.entry(m, p, false).head) ?? 0;
    const byUse = options.map((p) => ({ p, n: uses(p) })).sort((a, b) => a.n - b.n);
    for (const { p } of byUse) {
      for (const v of variations(m, p)) {
        const e = this.entry(m, v, false);
        if (!taken.has(e.signature)) return e;
      }
    }
    return null;
  }

  private entry(member: CastMember, pick: CastPick, restored: boolean): Entry {
    const look = wearing(dressed(member), pick);
    const anime = this.resolve(look, member.sex, seedOf(member.id, pick));
    return { member, pick, look, anime, head: headKey(anime), signature: signature(anime), restored };
  }

  /** Newest last, so the oldest are forgotten first. */
  private remember(): void {
    for (const [id, e] of this.entries) {
      if (e.member.outside) continue;
      this.saved.delete(id);
      this.saved.set(id, e.pick);
    }
    this.saved = new Map([...this.saved].slice(-MAX_SAVED));
    this.memory.save(Object.fromEntries(this.saved));
  }
}

/** Keys to try when counting: enough to meet every bold colour the engine gives to a few. */
const COUNT_KEYS = 400;

/** How many different heads there are for men or women, with the engine as it is. */
export function distinctHeads(sex: AnimeSex, resolve: Resolve, styles: readonly Hair[] = CAST_OPTIONS.hair): number {
  const heads = new Set<string>();
  for (const hair of hairsOf(sex, styles)) {
    coloursOf(hair).forEach((hairColour, i) => {
      for (let k = 0; k < COUNT_KEYS; k++) heads.add(headKey(resolve({ ...PLAIN, hair, hairColour, key: `head|${hair}|${i}|${k}` }, sex)));
    });
  }
  return heads.size;
}

const PLAIN: Look = {
  key: 'plain', build: 'average', outfit: 'shirt', hair: 'short', extras: [], skin: SKINS[0]!, hairColour: HAIRS[0]!, top: ['#ffffff', '#cccccc'], bottom: ['#444444', '#222222'],
  outer: ['#444444', '#222222'], shoe: '#222222', accent: '#222222', strap: '#222222', legs: 'tights', team: null,
};
