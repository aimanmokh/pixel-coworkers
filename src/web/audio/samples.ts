import AVAILABLE from 'virtual:bullpen-audio';

/**
 * Recordings, when there are any: a file named after a sound's id (`typing.ogg`, `room-tone.opus`)
 * in `src/web/public/audio/` replaces that sound's synthesised version. The build lists the folder
 * (vite.config.ts), so nothing is fetched that isn't there: no 404s, and no code change to add one.
 */

/** Preferred first when a sound has more than one file. */
const EXTENSIONS = ['opus', 'ogg', 'webm', 'm4a', 'mp3', 'wav'] as const;

/** The served path of `id`'s recording among `files`, or null to use the synth. */
export function sampleFor(id: string, files: readonly string[]): string | null {
  for (const ext of EXTENSIONS) {
    const name = files.find((f) => f.toLowerCase() === `${id}.${ext}`);
    if (name) return `audio/${name}`;
  }
  return null;
}

export const sampleUrl = (id: string): string | null => sampleFor(id, AVAILABLE);

/** Loads and decodes recordings on first use; a sound whose file fails to load keeps its synth. */
export class SampleBank {
  private readonly buffers = new Map<string, AudioBuffer | 'loading' | 'failed'>();
  /** Recordings that exist but would not load or decode (shown in the debug view). */
  failures = 0;

  constructor(private readonly urlOf: (id: string) => string | null = sampleUrl) {}

  /** The decoded recording, or null (still loading, failed, or none): play the synth meanwhile. */
  get(id: string, ctx: BaseAudioContext): AudioBuffer | null {
    const have = this.buffers.get(id);
    if (typeof have === 'object') return have;
    if (have === undefined) this.load(id, ctx);
    return null;
  }

  /** Start loading every recording that exists, so even the first play of each uses it. */
  preload(ids: readonly string[], ctx: BaseAudioContext): void {
    for (const id of ids) if (!this.buffers.has(id) && this.urlOf(id)) this.load(id, ctx);
  }

  /** How many recordings are decoded and ready. */
  loaded(): number {
    return [...this.buffers.values()].filter((b) => typeof b === 'object').length;
  }

  private load(id: string, ctx: BaseAudioContext): void {
    const url = this.urlOf(id);
    if (!url) return void this.buffers.set(id, 'failed');
    this.buffers.set(id, 'loading');
    fetch(url)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${url}: ${r.status}`))))
      .then((bytes) => ctx.decodeAudioData(bytes))
      .then((buf) => this.buffers.set(id, buf))
      .catch(() => {
        this.failures += 1;
        this.buffers.set(id, 'failed');
      });
  }
}
