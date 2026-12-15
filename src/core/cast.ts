/**
 * The cast file (~/.bullpen/cast.json): a chosen look per project, so every session in, say,
 * "shop-api" shows up as the same person. Each look is partial: anything left out keeps the
 * generated trait. Validated field by field against the character art's own options, so the
 * file can never inject anything into the page or the renderer.
 */

export const CAST_OPTIONS = {
  /** Drawn as a man or a woman; left out, it follows their name. */
  body: ['m', 'f'],
  build: ['slim', 'average', 'broad'],
  outfit: ['tee', 'shirt', 'hoodie', 'blazer', 'dress', 'skirt'],
  hair: ['short', 'long', 'bun', 'curly', 'bob', 'buzz', 'tudung', 'bald', 'ponytail', 'swept'],
  /** Accessories you can choose; lanyard, tie and pens belong to roles and stay automatic. */
  extras: ['glasses', 'beard', 'headphones', 'cap'],
  /** The lead's shirt colour, which their hires' lanyards and tops follow. */
  team: ['coral', 'mustard', 'teal', 'sky', 'lavender', 'pink', 'leaf'],
  bottom: ['denim', 'navy', 'charcoal', 'khaki', 'brown', 'black'],
  outer: ['walnut', 'navy', 'grey', 'olive', 'camel', 'plum'],
  /** The anime people's hairstyles (anime/hair/registry.ts); `hair` stays the nearest classic one. */
  style: [
    'messy', 'curly', 'spiky', 'neat', 'curtains', 'crew', 'man-bun', 'wavy', 'side-fringe', 'locs', 'shaved',
    'ponytail', 'tudung', 'long', 'bob', 'low-tails', 'braid', 'messy-bun', 'pixie', 'waves', 'puff', 'shawl', 'sporty-tudung',
  ],
  /** Their tops and full outfits (anime/outfits/tops.ts); `outfit` stays the nearest classic one. */
  wear: [
    'classic-blazer', 'classic-hoodie', 'classic-tee', 'classic-long', 'classic-polo', 'rolled-shirt', 'shirt-tie', 'open-jacket', 'knit-vest',
    'striped-tee', 'cardigan', 'denim-jacket', 'bomber', 'hoodie', 'puffer-vest', 'dungarees', 'bow-blouse', 'raglan', 'apron', 'batik',
    'baju-kurung', 'baju-melayu', 'dress', 'maxi-dress', 'suit',
  ],
  skins: 6,
  /** Hair colours; with a tudung the colour picks from the scarves instead. */
  hairColours: 8,
  scarves: 7,
  shoes: 4,
} as const;

type Of<K extends keyof typeof CAST_OPTIONS> = (typeof CAST_OPTIONS)[K] extends readonly (infer T)[] ? T : never;

export interface LookChoice {
  readonly body?: Of<'body'>;
  readonly build?: Of<'build'>;
  readonly outfit?: Of<'outfit'>;
  readonly hair?: Of<'hair'>;
  readonly extras?: readonly Of<'extras'>[];
  readonly team?: Of<'team'>;
  readonly bottom?: Of<'bottom'>;
  readonly outer?: Of<'outer'>;
  readonly style?: Of<'style'>;
  readonly wear?: Of<'wear'>;
  readonly skin?: number;
  readonly hairColour?: number;
  readonly shoe?: number;
}

export interface CastFile {
  readonly version: 1;
  readonly looks: Readonly<Record<string, LookChoice>>;
  /** You, the boss. */
  readonly boss?: LookChoice;
}

export const MAX_PROJECTS = 200;
const PROJECT_NAME = /^[^\p{C}]{1,60}$/u;
const RESERVED = new Set(['__proto__', 'constructor', 'prototype']);

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOf = (list: readonly string[], v: unknown): boolean => typeof v === 'string' && list.includes(v);
const index = (count: number, v: unknown): boolean => Number.isInteger(v) && (v as number) >= 0 && (v as number) < count;

const FIELDS: Readonly<Record<keyof LookChoice, (v: unknown, look: Record<string, unknown>) => boolean>> = {
  body: (v) => oneOf(CAST_OPTIONS.body, v),
  build: (v) => oneOf(CAST_OPTIONS.build, v),
  outfit: (v) => oneOf(CAST_OPTIONS.outfit, v),
  hair: (v) => oneOf(CAST_OPTIONS.hair, v),
  style: (v) => oneOf(CAST_OPTIONS.style, v),
  wear: (v) => oneOf(CAST_OPTIONS.wear, v),
  team: (v) => oneOf(CAST_OPTIONS.team, v),
  bottom: (v) => oneOf(CAST_OPTIONS.bottom, v),
  outer: (v) => oneOf(CAST_OPTIONS.outer, v),
  extras: (v) => Array.isArray(v) && new Set(v).size === v.length && v.every((e) => oneOf(CAST_OPTIONS.extras, e)),
  skin: (v) => index(CAST_OPTIONS.skins, v),
  hairColour: (v, look) => index(look.hair === 'tudung' ? CAST_OPTIONS.scarves : CAST_OPTIONS.hairColours, v),
  shoe: (v) => index(CAST_OPTIONS.shoes, v),
};

function validLook(v: unknown): v is LookChoice {
  if (!isRecord(v)) return false;
  return Object.entries(v).every(([k, value]) => k in FIELDS && FIELDS[k as keyof LookChoice](value, v));
}

/** The cast file if every part of it is valid, else null (it is then ignored, never half-used). */
export function validateCast(doc: unknown): CastFile | null {
  if (!isRecord(doc) || doc.version !== 1 || !isRecord(doc.looks)) return null;
  if (Object.keys(doc).some((k) => k !== 'version' && k !== 'looks' && k !== 'boss')) return null;
  if (doc.boss !== undefined && !validLook(doc.boss)) return null;
  const entries = Object.entries(doc.looks);
  if (entries.length > MAX_PROJECTS) return null;
  const ok = entries.every(([name, look]) => PROJECT_NAME.test(name) && !RESERVED.has(name) && validLook(look));
  if (!ok) return null;
  return { version: 1, looks: Object.fromEntries(entries) as Record<string, LookChoice>, ...(doc.boss !== undefined ? { boss: doc.boss } : {}) };
}

/** The chosen look for a project, if any (own keys only, so "constructor" and friends are never matched). */
export function castLookFor(cast: CastFile | null, project: string): LookChoice | undefined {
  return cast && Object.hasOwn(cast.looks, project) ? cast.looks[project] : undefined;
}

/** A new cast with one project's look set, or removed when `look` is null. */
export function withProjectLook(cast: CastFile | null, project: string, look: LookChoice | null): CastFile {
  const looks = Object.fromEntries(Object.entries(cast?.looks ?? {}).filter(([name]) => name !== project));
  return { ...cast, version: 1, looks: look ? { ...looks, [project]: look } : looks };
}

/** A new cast with the boss's look set, or removed when `look` is null. */
export function withBossLook(cast: CastFile | null, look: LookChoice | null): CastFile {
  return { version: 1, looks: cast?.looks ?? {}, ...(look ? { boss: look } : {}) };
}
