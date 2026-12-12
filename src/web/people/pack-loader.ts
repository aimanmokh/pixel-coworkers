import { isPackName, packSheets, validatePack, type CharactersConfig, type SpritePackDef } from '../../core/sprite-pack';
import { fitAnims, packHeadLift, packScale, type SheetSize } from './pack-frames';

/**
 * Loads the character pack chosen in characters.json (docs/SPRITE-PACKS.md) through /api/packs.
 * Everything the server sends is validated again here. Any failure leaves the built-in people
 * in place and reports a short notice; only the latest choice ever takes effect.
 */

export interface SheetImage {
  readonly width: number;
  readonly height: number;
}

/** How the loader reaches the server (injected so the logic is testable without a browser). */
export interface PackFetcher<I extends SheetImage> {
  json(path: string): Promise<unknown>;
  image(path: string): Promise<I>;
}

export interface PackSummary {
  readonly id: string;
  readonly name: string;
  readonly license: string;
}

export interface LoadedPack<I extends SheetImage> {
  readonly id: string;
  readonly def: SpritePackDef;
  /** World pixels per sheet pixel. */
  readonly scale: number;
  readonly sheets: ReadonlyMap<string, I>;
}

export type NoticeFn = (message: string | null) => void;

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isSummary = (v: unknown): v is PackSummary => isRecord(v) && isPackName(v.id) && typeof v.name === 'string' && typeof v.license === 'string';

/** Installed packs; anything malformed is left out. */
export async function listPacks(f: PackFetcher<SheetImage>): Promise<PackSummary[]> {
  const raw = await f.json('/api/packs');
  if (!Array.isArray(raw)) return [];
  return raw.filter(isSummary).map(({ id, name, license }) => ({ id, name: name.slice(0, 60), license: license.slice(0, 500) }));
}

async function loadSheets<I extends SheetImage>(id: string, def: SpritePackDef, f: PackFetcher<I>): Promise<Map<string, I>> {
  const names = packSheets(def);
  const images = await Promise.all(names.map((n) => f.image(`/api/packs/${id}/${n}`)));
  return new Map(names.map((n, i) => [n, images[i]!]));
}

/** Fetch, validate and fit one pack; throws an Error that says what went wrong. */
export async function loadPack<I extends SheetImage>(id: string, f: PackFetcher<I>, scaleOverride?: number): Promise<LoadedPack<I>> {
  if (!isPackName(id)) throw new Error(`"${id}" is not a valid pack name`);
  const def = validatePack(await f.json(`/api/packs/${id}/pack.json`));
  if (!def) throw new Error(`pack "${id}" has an invalid pack.json`);
  const sheets = await loadSheets(id, def, f);
  const sizes = new Map<string, SheetSize>([...sheets].map(([n, img]) => [n, { w: img.width, h: img.height }]));
  const fitted = fitAnims(def, sizes);
  if (!fitted) throw new Error(`pack "${id}": idle or walk frames do not fit their sheet`);
  return { id, def: fitted, scale: packScale(fitted, scaleOverride), sheets };
}

const reason = (e: unknown): string => (e instanceof Error ? e.message : 'unknown error');

export class PackLoader<I extends SheetImage> {
  private current: LoadedPack<I> | null = null;
  private request = 0;

  constructor(
    private readonly fetcher: PackFetcher<I>,
    private readonly notice: NoticeFn,
  ) {}

  active(): LoadedPack<I> | null {
    return this.current;
  }

  /** Bubble / tag height above the feet: the pack's when one is drawn, else the built-in value. */
  headLift(builtIn: number): number {
    return this.current ? packHeadLift(this.current.def, this.current.scale) : builtIn;
  }

  /** Apply a characters.json document (null = none saved). */
  async apply(config: CharactersConfig | null): Promise<void> {
    const ticket = ++this.request;
    const id = config?.pack ?? null;
    if (id === null || !isPackName(id)) {
      this.current = null;
      if (id !== null) this.notice('That character pack name is not valid. Using the built-in people.');
      return;
    }
    try {
      const pack = await loadPack(id, this.fetcher, config?.scale);
      if (ticket !== this.request) return;
      this.current = pack;
      this.notice(null);
    } catch (e: unknown) {
      if (ticket !== this.request) return;
      this.current = null;
      this.notice(`Character pack "${id}" could not be loaded (${reason(e)}). Using the built-in people.`);
    }
  }
}
