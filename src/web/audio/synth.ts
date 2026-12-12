import { BED_IDS, type BedId, type SoundId } from './manifest';
import { BED_SYNTHS, type Loop } from './synth-beds';
import { PIXEL_SYNTHS, STATUS_SYNTHS, type Play } from './synth-cues';
import { FOLEY_SYNTHS } from './synth-foley';

/** The synthesised version of every sound, by id: what plays while (or when) there is no recording. */
export const ONE_SHOT_SYNTHS: Readonly<Record<Exclude<SoundId, BedId>, Play>> = { ...STATUS_SYNTHS, ...PIXEL_SYNTHS, ...FOLEY_SYNTHS };
export { BED_SYNTHS };

export type Synth = { readonly play: Play } | { readonly loop: Loop };

export function synthFor(id: SoundId): Synth {
  return (BED_IDS as readonly string[]).includes(id) ? { loop: BED_SYNTHS[id as BedId] } : { play: ONE_SHOT_SYNTHS[id as Exclude<SoundId, BedId>] };
}
