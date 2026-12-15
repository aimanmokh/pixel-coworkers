/**
 * Third-party character sprite packs (docs/SPRITE-PACKS.md): a folder in ~/.bullpen/characters/<pack>/
 * with pack.json and PNG sheets. The packs stay on the user's machine. Everything here is checked
 * twice, by the server before serving and by the page before drawing: names can never walk a path,
 * numbers are clamped, unknown animations are dropped, and text is plain and capped.
 */

/** Pack folder and sheet base names: lowercase, no dots or slashes, so nothing can climb out of the folder. */
const NAME = /^[a-z0-9][a-z0-9-_]{0,63}$/;
export const PACK_JSON = 'pack.json';
export const MAX_PNG_BYTES = 8 * 1024 * 1024;
export const MAX_JSON_BYTES = 64 * 1024;
export const MAX_PACKS = 64;
const MAX_VARIANTS = 64;
const MAX_TEXT = { name: 60, license: 500 } as const;

/** Every animation id Pixel Coworkers can ask for (people/poses.ts Anim); the tests keep this list in step. */
export const PACK_ANIM_IDS = [
  'idle', 'walk', 'sit', 'sit-type', 'stand-type', 'read', 'write-board', 'point', 'phone', 'drink', 'eat',
  'stretch', 'wave', 'cheer', 'facepalm', 'think', 'carry-box', 'hold-paper', 'raise-hand', 'sit-raise-hand',
  'sit-talk', 'sit-sleep', 'pingpong', 'talk', 'nod', 'bow', 'hand-give', 'hand-receive', 'high-five',
  'sit-read', 'sit-phone', 'sit-drink', 'read-book', 'sit-think', 'sit-facepalm', 'sit-point', 'hang-coat',
] as const;
export type PackAnimId = (typeof PACK_ANIM_IDS)[number];

/** Sheet directions: SE and NE are drawn, SW and NW default to their mirror. */
export type PackDir = 'se' | 'ne' | 'sw' | 'nw';

export interface PackAnim {
  /** Sheet for this animation when the variant does not name its own. */
  readonly sheet: string | null;
  readonly rows: { readonly se: number; readonly ne: number; readonly sw?: number; readonly nw?: number };
  /** First column of the cycle. */
  readonly col: number;
  readonly frames: number;
  readonly fps: number;
}

export interface PackVariant {
  readonly sheet: string | null;
  readonly rowOffset: number;
  readonly colOffset: number;
}

export interface SpritePackDef {
  readonly name: string;
  readonly license: string;
  readonly frameWidth: number;
  readonly frameHeight: number;
  /** The feet point inside a frame. */
  readonly anchor: { readonly x: number; readonly y: number };
  /** World pixels per sheet pixel; null = fit the built-in people's height. */
  readonly scale: number | null;
  readonly variants: readonly PackVariant[];
  readonly anims: Readonly<Partial<Record<PackAnimId, PackAnim>>> & { readonly idle: PackAnim; readonly walk: PackAnim };
}

export interface CharactersConfig {
  readonly version: 1;
  /** Installed pack to draw people with; null = the built-in people. */
  readonly pack: string | null;
  /** Overrides the pack's scale. */
  readonly scale?: number;
  /** Which of the built-in people to draw when no pack is chosen; left out = anime. */
  readonly art?: ArtStyle;
}
export type ArtStyle = 'anime' | 'classic';

/** The built-in people to draw: anime unless Classic was chosen. */
export const artOf = (config: CharactersConfig | null): ArtStyle => config?.art ?? 'anime';

type Rec = Record<string, unknown>;
const isRecord = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const own = (r: Rec, k: string): unknown => (Object.prototype.hasOwnProperty.call(r, k) ? r[k] : undefined);
const ANIM_SET: ReadonlySet<string> = new Set(PACK_ANIM_IDS);

export function isPackName(s: unknown): s is string {
  return typeof s === 'string' && NAME.test(s);
}

export function isSheetFile(s: unknown): s is string {
  return typeof s === 'string' && s.endsWith('.png') && isPackName(s.slice(0, -4));
}

/** A finite number clamped into [min, max] (rounded when `int`); null when not a number. */
function num(v: unknown, min: number, max: number, int = true): number | null {
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  const n = Math.min(max, Math.max(min, v));
  return int ? Math.round(n) : n;
}

/** Plain text: control characters removed, capped; null when not a string or empty after cleaning. */
function text(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const clean = v.replace(/\p{C}/gu, '').trim().slice(0, max);
  return clean.length > 0 ? clean : null;
}

/** Optional sheet name: undefined -> null, a valid name -> itself, anything else -> invalid. */
function optionalSheet(v: unknown): string | null | 'invalid' {
  if (v === undefined || v === null) return null;
  return isSheetFile(v) ? v : 'invalid';
}

function rowsOf(v: unknown): PackAnim['rows'] | null {
  if (!isRecord(v)) return null;
  const se = num(own(v, 'se'), 0, 4095);
  const ne = num(own(v, 'ne'), 0, 4095);
  if (se === null || ne === null) return null;
  const sw = own(v, 'sw') === undefined ? null : num(own(v, 'sw'), 0, 4095);
  const nw = own(v, 'nw') === undefined ? null : num(own(v, 'nw'), 0, 4095);
  return { se, ne, ...(sw !== null ? { sw } : {}), ...(nw !== null ? { nw } : {}) };
}

function animOf(v: unknown): PackAnim | null {
  if (!isRecord(v)) return null;
  const sheet = optionalSheet(own(v, 'sheet'));
  const rows = rowsOf(own(v, 'rows'));
  const frames = num(own(v, 'frames'), 1, 64);
  const fps = own(v, 'fps') === undefined ? 0 : num(own(v, 'fps'), 0, 60, false);
  const col = own(v, 'col') === undefined ? 0 : num(own(v, 'col'), 0, 4095);
  if (sheet === 'invalid' || !rows || frames === null || fps === null || col === null) return null;
  return { sheet, rows, col, frames, fps };
}

function variantOf(v: unknown): PackVariant | null {
  if (!isRecord(v)) return null;
  const sheet = optionalSheet(own(v, 'sheet'));
  const rowOffset = own(v, 'rowOffset') === undefined ? 0 : num(own(v, 'rowOffset'), 0, 4095);
  const colOffset = own(v, 'colOffset') === undefined ? 0 : num(own(v, 'colOffset'), 0, 4095);
  if (sheet === 'invalid' || rowOffset === null || colOffset === null) return null;
  return { sheet, rowOffset, colOffset };
}

function variantsOf(v: unknown): PackVariant[] | null {
  if (v === undefined) return [{ sheet: null, rowOffset: 0, colOffset: 0 }];
  if (!Array.isArray(v) || v.length === 0 || v.length > MAX_VARIANTS) return null;
  const out = v.map(variantOf);
  return out.every((x): x is PackVariant => x !== null) ? out : null;
}

/** Valid anims every variant can find a sheet for; unknown ids and broken entries are dropped. */
function animsOf(v: unknown, variants: readonly PackVariant[]): Partial<Record<PackAnimId, PackAnim>> | null {
  if (!isRecord(v)) return null;
  const entries = Object.keys(v)
    .filter((id): id is PackAnimId => ANIM_SET.has(id))
    .map((id) => [id, animOf(own(v, id))] as const)
    .filter((e): e is readonly [PackAnimId, PackAnim] => e[1] !== null && variants.every((vr) => (vr.sheet ?? e[1]!.sheet) !== null));
  return Object.fromEntries(entries);
}

export function validatePack(doc: unknown): SpritePackDef | null {
  if (!isRecord(doc)) return null;
  const name = text(own(doc, 'name'), MAX_TEXT.name);
  const license = text(own(doc, 'license'), MAX_TEXT.license) ?? 'No licence note given.';
  const frameWidth = num(own(doc, 'frameWidth'), 1, 512);
  const frameHeight = num(own(doc, 'frameHeight'), 1, 512);
  const anchor = own(doc, 'anchor');
  const scale = own(doc, 'scale') === undefined ? null : num(own(doc, 'scale'), 0.1, 8, false);
  const variants = variantsOf(own(doc, 'variants'));
  if (!name || frameWidth === null || frameHeight === null || !isRecord(anchor) || !variants) return null;
  if (own(doc, 'scale') !== undefined && scale === null) return null;
  const ax = num(own(anchor, 'x'), 0, frameWidth - 1);
  const ay = num(own(anchor, 'y'), 0, frameHeight - 1);
  const anims = animsOf(own(doc, 'anims'), variants);
  if (ax === null || ay === null || !anims?.idle || !anims.walk) return null;
  return { name, license, frameWidth, frameHeight, anchor: { x: ax, y: ay }, scale, variants, anims: { ...anims, idle: anims.idle, walk: anims.walk } };
}

/** Every sheet file the pack refers to. */
export function packSheets(def: SpritePackDef): string[] {
  const names = [...def.variants.map((v) => v.sheet), ...Object.values(def.anims).map((a) => a?.sheet ?? null)];
  return [...new Set(names.filter((n): n is string => n !== null))];
}

export function validateCharacters(doc: unknown): CharactersConfig | null {
  if (!isRecord(doc) || own(doc, 'version') !== 1) return null;
  const pack = own(doc, 'pack');
  if (pack !== null && !isPackName(pack)) return null;
  const art = own(doc, 'art');
  if (art !== undefined && art !== 'anime' && art !== 'classic') return null;
  const scale = own(doc, 'scale') === undefined ? undefined : num(own(doc, 'scale'), 0.25, 4, false);
  if (scale === null) return null;
  return { version: 1, pack, ...(scale !== undefined ? { scale } : {}), ...(art !== undefined ? { art } : {}) };
}
