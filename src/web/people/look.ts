import type { LookChoice } from '../../core/cast';
import type { Palette as PersonPalette } from '../person';

/**
 * Who a person looks like (docs/CHARACTERS.md sections 4-9): build, height, outfit, hair,
 * accessories and colours, picked deterministically per session id with one salted hash per
 * trait (adding an option to one table reshuffles only that trait), plus the role looks for the
 * boss, leads and hires. Pure data: no canvas, safe to use in tests and scripts.
 */

export type Pair = readonly [light: string, dark: string];
export type Build = 'slim' | 'average' | 'broad';
export type Outfit = 'tee' | 'shirt' | 'hoodie' | 'blazer' | 'dress' | 'skirt';
export type Hair = 'short' | 'long' | 'bun' | 'curly' | 'bob' | 'buzz' | 'ponytail' | 'swept' | 'tudung' | 'bald';
export type Extra = 'glasses' | 'beard' | 'headphones' | 'cap' | 'lanyard' | 'tie' | 'pen' | 'pencil';
export type TeamHue = 'coral' | 'mustard' | 'teal' | 'sky' | 'lavender' | 'pink' | 'leaf';

export type Role =
  | { readonly kind: 'none' }
  | { readonly kind: 'boss' }
  | { readonly kind: 'lead' }
  /** A subagent: `type` is the agent type (Explore, Plan, code-reviewer, ...), `team` the lead's shirt colour. */
  | { readonly kind: 'hire'; readonly type: string; readonly team: string };

/** What was picked by hand for the anime people, beyond the classic traits. */
export type Picked = Pick<LookChoice, 'style' | 'wear' | 'bottom' | 'shoe'>;

export interface Look {
  /** Stable cache key: equal keys mean identical pixels. */
  readonly key: string;
  readonly build: Build;
  readonly outfit: Outfit;
  readonly hair: Hair;
  readonly extras: readonly Extra[];
  readonly picked?: Picked;
  readonly skin: Pair;
  /** Hair colour, or the scarf colour for a tudung. */
  readonly hairColour: Pair;
  readonly top: Pair;
  /** Trousers, or the skirt colour for a skirt. */
  readonly bottom: Pair;
  /** Blazer colour. */
  readonly outer: Pair;
  readonly shoe: string;
  /** Cap, headphone cups, boss tie. */
  readonly accent: string;
  /** Lanyard strap: a step of the team hue that shows on the team-coloured top. */
  readonly strap: string;
  /** Under a skirt or dress. */
  readonly legs: 'skin' | 'tights';
  /** The team hue for leads and hires. */
  readonly team: TeamHue | null;
}

/* ------------------------------------------------------------------ ramps (hand-picked pairs; preview in docs/art/people.png) */

export const SKINS: readonly Pair[] = [
  ['#ffdcc2', '#eab08e'],
  ['#f2c39b', '#d99a73'],
  ['#e0a374', '#bf7f52'],
  ['#c48557', '#9c6239'],
  ['#9a6440', '#744528'],
  ['#6e4630', '#4e2f20'],
];
/** Six natural colours, then two dyed (rare). */
export const HAIRS: readonly Pair[] = [
  ['#3a2f3a', '#1f1823'],
  ['#4a2f27', '#2f1d19'],
  ['#7a4a2c', '#55321d'],
  ['#b0532f', '#7f3820'],
  ['#e8c36a', '#c0953f'],
  ['#d8d2ca', '#a39b92'],
  ['#3fb8a5', '#24806f'],
  ['#f28bb0', '#c45a86'],
];
export const SCARVES: readonly Pair[] = [
  ['#f28bb0', '#c45a86'],
  ['#8fe3d2', '#3fb8a5'],
  ['#d9c6ff', '#a98bea'],
  ['#ddd0bb', '#bfb09a'],
  ['#5ea8f0', '#3a6fc0'],
  ['#ff9b8a', '#e8584f'],
  ['#5d6775', '#3b434f'],
];
export const TOPS: Readonly<Record<string, Pair>> = {
  coral: ['#ff9b8a', '#e8584f'],
  mustard: ['#ffd86b', '#e0a83a'],
  teal: ['#3fb8a5', '#24806f'],
  sky: ['#5ea8f0', '#3a6fc0'],
  lavender: ['#a98bea', '#7458b8'],
  pink: ['#f28bb0', '#c45a86'],
  leaf: ['#6fc25a', '#3e8a43'],
  cream: ['#fbf6ee', '#d6c8b0'],
  grey: ['#8b96a3', '#5f6a78'],
  white: ['#f4f6f8', '#b5bfca'],
};
export const BOTTOMS: Readonly<Record<string, Pair>> = {
  denim: ['#4a6fa5', '#34507c'],
  navy: ['#3b4566', '#2a3049'],
  charcoal: ['#4a535f', '#30363f'],
  khaki: ['#c2b292', '#958568'],
  brown: ['#8a5a2e', '#5f3c1e'],
  black: ['#2e3440', '#1d2129'],
};
export const OUTERS: Readonly<Record<string, Pair>> = {
  walnut: ['#8c5638', '#5e3824'],
  navy: ['#3b4566', '#2a3049'],
  grey: ['#6f7b89', '#444d59'],
  olive: ['#7d8a4a', '#56602f'],
  camel: ['#c79a5e', '#9a7140'],
  plum: ['#7458b8', '#4f3a85'],
};
export const SHOES: readonly string[] = ['#2a2233', '#5f5448', '#e9edf1', '#8a5a2e'];
export const TIGHTS: Pair = ['#3b3442', '#29232f'];

/** Team hues: the lead's top, the lighter step hires wear, the accent (cap) and the lanyard strap. */
export const TEAM_HUES: Readonly<Record<TeamHue, { readonly top: Pair; readonly light: Pair; readonly accent: string; readonly strap: string }>> = {
  coral: { top: TOPS.coral!, light: ['#ffcfc4', '#ff9b8a'], accent: '#e8584f', strap: '#b23a3a' },
  mustard: { top: TOPS.mustard!, light: ['#ffe9a8', '#ffd86b'], accent: '#f0b43c', strap: '#c2862a' },
  teal: { top: TOPS.teal!, light: ['#8fe3d2', '#3fb8a5'], accent: '#3fb8a5', strap: '#24806f' },
  sky: { top: TOPS.sky!, light: ['#a9d8ff', '#5ea8f0'], accent: '#5ea8f0', strap: '#3a6fc0' },
  lavender: { top: TOPS.lavender!, light: ['#d9c6ff', '#a98bea'], accent: '#a98bea', strap: '#7458b8' },
  pink: { top: TOPS.pink!, light: ['#ffc4d6', '#f28bb0'], accent: '#f28bb0', strap: '#c45a86' },
  leaf: { top: TOPS.leaf!, light: ['#b9e88a', '#6fc25a'], accent: '#6fc25a', strap: '#3e8a43' },
};
const HUE_NAMES = Object.keys(TEAM_HUES) as TeamHue[];
/**
 * Hues a lead gets by default: mustard, lavender and leaf sit next to the reserved status colours
 * (needs you amber, thinking violet, working green), so they are only used when chosen in the cast.
 */
export const LEAD_HUES: readonly TeamHue[] = ['coral', 'teal', 'sky', 'pink'];

/**
 * One colour per agent, worn as the top and used for its chip, tag and card in the UI. Hires get
 * their own (the team shows on the lanyard), so a team is not a row of identical shirts. None of
 * these is close to a reserved status colour.
 */
export const AGENT_TOPS: readonly Pair[] = [
  ['#5ea8f0', '#3a6fc0'],
  ['#3fb8a5', '#24806f'],
  ['#f28bb0', '#c45a86'],
  ['#ff9b8a', '#e8584f'],
  ['#4a6fd8', '#34509e'],
  ['#8fe3d2', '#4fb8a5'],
  ['#b06a9e', '#844a76'],
  ['#a3a85a', '#787c3a'],
  ['#c9703a', '#97502a'],
  ['#7d8fa8', '#5a6a80'],
  ['#e0c08a', '#b8975e'],
  ['#6a8cc0', '#4a6a98'],
];

/**
 * A lead's hue when it has no chosen look: its own pick if no other lead wears it, else the first
 * free lead hue, else any free hue, so leads in the room never share a colour while hues last.
 */
export function freeLeadHue(sid: string, taken: readonly TeamHue[]): TeamHue {
  const own = LEAD_HUES[hash(`${sid}:top`) % LEAD_HUES.length]!;
  if (!taken.includes(own)) return own;
  return LEAD_HUES.find((h) => !taken.includes(h)) ?? HUE_NAMES.find((h) => !taken.includes(h)) ?? own;
}

/** A hire's own colour: picked by id, never the same as its team's colour. */
export function agentTop(sid: string, team: TeamHue): Pair {
  const avoid = TEAM_HUES[team].top[0];
  const start = hash(`${sid}:agent`) % AGENT_TOPS.length;
  for (let i = 0; i < AGENT_TOPS.length; i++) {
    const pick = AGENT_TOPS[(start + i) % AGENT_TOPS.length]!;
    if (pick[0] !== avoid) return pick;
  }
  return AGENT_TOPS[start]!;
}

/* ------------------------------------------------------------------ deterministic picks */

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function weighted<T extends string>(h: number, table: ReadonlyArray<readonly [T, number]>): T {
  const total = table.reduce((n, [, w]) => n + w, 0);
  let r = h % total;
  for (const [v, w] of table) {
    if (r < w) return v;
    r -= w;
  }
  return table[0]![0];
}

export const BUILD_WEIGHTS: ReadonlyArray<readonly [Build, number]> = [['slim', 35], ['average', 45], ['broad', 20]];
export const OUTFIT_WEIGHTS: ReadonlyArray<readonly [Outfit, number]> = [['tee', 26], ['shirt', 22], ['hoodie', 20], ['blazer', 8], ['dress', 10], ['skirt', 14]];
/** Sums to 100 so tudung is exactly 12 %; ponytail and swept are the M3 additions (section 5). */
export const HAIR_WEIGHTS: ReadonlyArray<readonly [Hair, number]> = [
  ['short', 18], ['long', 12], ['bun', 9], ['curly', 11], ['bob', 11], ['buzz', 9], ['tudung', 12], ['bald', 4], ['ponytail', 8], ['swept', 6],
];
const PERCENT = { glasses: 28, beard: 18, headphones: 10, cap: 8, dyed: 8 } as const;

interface Traits {
  readonly build: Build;
  readonly outfit: Outfit;
  readonly hair: Hair;
  readonly extras: readonly Extra[];
}

function traits(pick: (salt: string) => number): Traits {
  const hair = weighted(pick('hair'), HAIR_WEIGHTS);
  const extras: Extra[] = [];
  if (pick('glasses') % 100 < PERCENT.glasses) extras.push('glasses');
  if (hair !== 'tudung' && pick('beard') % 100 < PERCENT.beard) extras.push('beard');
  if (pick('phones') % 100 < PERCENT.headphones) extras.push('headphones');
  else if (hair !== 'tudung' && hair !== 'bun' && pick('cap') % 100 < PERCENT.cap) extras.push('cap');
  return {
    build: weighted(pick('build'), BUILD_WEIGHTS),
    outfit: weighted(pick('outfit'), OUTFIT_WEIGHTS),
    hair,
    extras,
  };
}

const keyOf = (l: Omit<Look, 'key'>): string =>
  [l.build, l.outfit, l.hair, [...l.extras].sort().join('+'), l.skin[0], l.hairColour[0], l.top.join(''), l.bottom[0], l.outer[0], l.shoe, l.accent, l.strap, l.legs, ...(l.picked ? [`${l.picked.style ?? ''}/${l.picked.wear ?? ''}/${l.picked.bottom ?? ''}/${l.picked.shoe ?? ''}`] : [])].join('|');

const withKey = (l: Omit<Look, 'key'>): Look => ({ ...l, key: keyOf(l) });

/** The look a session has with no role: the trait tables of section 8. */
function baseLook(sid: string): Omit<Look, 'key'> {
  const pick = (salt: string): number => hash(`${sid}:${salt}`);
  const of = <T>(arr: readonly T[], salt: string): T => arr[pick(salt) % arr.length]!;
  const t = traits(pick);
  const accent = TEAM_HUES[of(HUE_NAMES, 'accent')];
  return {
    ...t,
    skin: of(SKINS, 'skin'),
    hairColour: t.hair === 'tudung' ? of(SCARVES, 'scarf') : pick('dyed') % 100 < PERCENT.dyed ? of(HAIRS.slice(6), 'dye') : of(HAIRS.slice(0, 6), 'hair-c'),
    top: of(Object.values(TOPS), 'top'),
    bottom: of(Object.values(BOTTOMS), 'bottom'),
    outer: of(Object.values(OUTERS), 'outer'),
    shoe: of(SHOES, 'shoe'),
    accent: accent.accent,
    strap: accent.strap,
    legs: pick('legs') % 2 ? 'skin' : 'tights',
    team: null,
  };
}

/** The team hue nearest to a colour (the lead's shirt), so hires match their lead. */
export function teamHueOf(colour: string): TeamHue {
  const rgb = (c: string): [number, number, number] => {
    const n = parseInt(c.replace('#', '').slice(0, 6), 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  };
  const [r, g, b] = rgb(colour);
  let best: TeamHue = 'teal';
  let bestD = Infinity;
  for (const name of HUE_NAMES) {
    const [r2, g2, b2] = rgb(TEAM_HUES[name].top[0]);
    const d = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2;
    if (d < bestD) [best, bestD] = [name, d];
  }
  return best;
}

/** Hire type cues (section 9): Explore cap, Plan pencil, *-reviewer glasses + red pen. */
export function cuesFor(type: string): readonly Extra[] {
  const t = type.trim().toLowerCase();
  if (t === 'explore') return ['cap'];
  if (t === 'plan') return ['pencil'];
  if (/reviewer$/.test(t)) return ['glasses', 'pen'];
  return [];
}

function hireLook(sid: string, base: Omit<Look, 'key'>, type: string, team: TeamHue): Omit<Look, 'key'> {
  const hue = TEAM_HUES[team];
  const cues = cuesFor(type);
  // A random cap would read as the Explore cue, so hires only wear one as that cue; the cap also
  // replaces headphones. Tudung and bun never get a cap (section 6).
  const capOk = base.hair !== 'tudung' && base.hair !== 'bun';
  const random = base.extras.filter((e) => e !== 'cap' && !(e === 'headphones' && cues.includes('cap') && capOk));
  const wanted = cues.filter((c) => c !== 'cap' || capOk);
  return {
    ...base,
    extras: [...new Set<Extra>([...random, ...wanted, 'lanyard'])],
    top: agentTop(sid, team),
    outer: agentTop(sid, team),
    accent: hue.accent,
    strap: hue.strap,
    team,
  };
}

function leadLook(sid: string, base: Omit<Look, 'key'>): Omit<Look, 'key'> {
  const team = LEAD_HUES[hash(`${sid}:top`) % LEAD_HUES.length]!;
  const hue = TEAM_HUES[team];
  // A blazer is worn in the agent colour too, so the colour the UI uses is always the one you see.
  return { ...base, extras: [...base.extras, 'lanyard'], top: hue.top, outer: hue.top, accent: hue.accent, strap: hue.strap, team };
}

/** Section 9: the only blazer-and-tie person in the room. */
export const BOSS_LOOK: Look = withKey({
  build: 'average',
  outfit: 'blazer',
  hair: 'short',
  extras: ['tie'],
  skin: SKINS[2]!,
  hairColour: HAIRS[5]!,
  top: TOPS.white!,
  bottom: BOTTOMS.black!,
  outer: OUTERS.walnut!,
  shoe: SHOES[3]!,
  accent: '#f0b43c',
  strap: '#c2862a',
  legs: 'tights',
  team: null,
});

/** Deterministic look for a session and its role. */
export function lookFor(sid: string, role: Role = { kind: 'none' }): Look {
  if (role.kind === 'boss') return BOSS_LOOK;
  const base = baseLook(sid);
  if (role.kind === 'lead') return withKey(leadLook(sid, base));
  if (role.kind === 'hire') return withKey(hireLook(sid, base, role.type, teamHueOf(role.team)));
  return withKey(base);
}

const CHOOSABLE: ReadonlySet<Extra> = new Set(['glasses', 'beard', 'headphones', 'cap']);
const pick = <T>(list: readonly T[], i: number): T => list[Math.min(Math.max(0, i), list.length - 1)]!;

/** Accessories after a choice: role items (lanyard, tie, pens) stay; the hair rules of section 6 still apply. */
function chosenExtras(base: Look, choice: LookChoice, hair: Hair): Extra[] {
  const own = choice.extras ?? base.extras.filter((e) => CHOOSABLE.has(e));
  const kept = base.extras.filter((e) => !CHOOSABLE.has(e));
  const allowed = own.filter((e) => {
    if (e === 'beard') return hair !== 'tudung';
    if (e === 'cap') return hair !== 'tudung' && hair !== 'bun' && !own.includes('headphones');
    return true;
  });
  return [...new Set<Extra>([...allowed, ...kept])];
}

function chosenHairColour(base: Look, choice: LookChoice, hair: Hair): Pair {
  const scarf = hair === 'tudung';
  if (choice.hairColour !== undefined) return pick(scarf ? SCARVES : HAIRS, choice.hairColour);
  if (scarf !== (base.hair === 'tudung')) return (scarf ? SCARVES : HAIRS)[0]!;
  return base.hairColour;
}

function pickedOf({ style, wear, bottom, shoe }: LookChoice): Picked | null {
  const picked = { ...(style ? { style } : {}), ...(wear ? { wear } : {}), ...(bottom ? { bottom } : {}), ...(shoe !== undefined ? { shoe } : {}) };
  return Object.keys(picked).length > 0 ? picked : null;
}

/** A project's chosen look (the cast file) over the generated one; whatever is not chosen stays. */
export function withChoice(base: Look, choice: LookChoice | undefined): Look {
  if (!choice) return base;
  const hair = choice.hair ?? base.hair;
  const hue = choice.team ? TEAM_HUES[choice.team] : null;
  const picked = pickedOf(choice);
  return withKey({
    ...base,
    ...(picked ? { picked } : {}),
    build: choice.build ?? base.build,
    outfit: choice.outfit ?? base.outfit,
    hair,
    extras: chosenExtras(base, choice, hair),
    skin: choice.skin !== undefined ? pick(SKINS, choice.skin) : base.skin,
    hairColour: chosenHairColour(base, choice, hair),
    bottom: choice.bottom ? BOTTOMS[choice.bottom] ?? base.bottom : base.bottom,
    outer: choice.outer ? OUTERS[choice.outer] ?? base.outer : base.outer,
    shoe: choice.shoe !== undefined ? pick(SHOES, choice.shoe) : base.shoe,
    ...(hue && choice.team ? { top: hue.top, accent: hue.accent, strap: hue.strap, team: choice.team } : {}),
  });
}

/**
 * The flat palette the rest of the UI uses (chips, tags, cards, the top-down fallback). `shirt` is
 * the agent's own colour, the same one it wears in the scene; the team is on the lanyard.
 */
export function paletteOf(look: Look, _teamShirt: string | null = null): PersonPalette {
  return { skin: look.skin[0], hair: look.hairColour[0], shirt: look.top[0], shirtDark: look.top[1], pants: look.bottom[0], shoe: look.shoe };
}
