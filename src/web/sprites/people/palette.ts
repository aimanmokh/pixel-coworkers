import type { Palette } from '../format';
import { FURNI_PALETTE } from '../furni-palette';

/**
 * PERSON_PALETTE (style bible decision D2, docs/CHARACTERS.md section 7).
 *
 * People share the furni ink (`O` outline, `o` inner line, `*` ground shadow) and every furni hue
 * that is not taken by a recolour key, so props in a hand (paper `a b c`, cardboard `m n p q`,
 * phone `k l`, glass `U`, paddle `v w`, marker `k`, glint `W` ...) use exactly the furniture colours.
 *
 * The recolour keys below override the furni letters of the same name. Their values here are
 * PLACEHOLDERS (one sample person) used by previews and the contact sheets; the runtime composer
 * replaces them per look (`lookFor(sid)`), from the hand-picked ramps in scripts/character-sheet.ts.
 *
 * | key   | meaning                                                   | default (sample)        |
 * |-------|-----------------------------------------------------------|-------------------------|
 * | S s   | skin light / shade                                        | #f2c39b / #d99a73       |
 * | H h   | hair, or the scarf colour for the tudung                  | #4a2f27 / #2f1d19       |
 * | T t   | top (tee, shirt, hoodie, dress top, shirt under a blazer) | #5ea8f0 / #3a6fc0 (sky) |
 * | P p   | trousers, or tights / bare legs under a skirt or dress    | #3b4566 / #2a3049       |
 * | B     | shoes                                                     | #2a2233                 |
 * | J j   | outer layer (blazer) or skirt                             | #8c5638 / #5e3824       |
 * | A     | accent: lanyard, cap, headphone cups, tie (team colour)   | #e8584f (coral)         |
 * | Y Z   | forearm: skin for short sleeves, sleeve colour otherwise  | = S s (tee)             |
 *
 * Outfit recolour rules (applied by the composer to the BODY layer only):
 *  - tee, dress, skirt: Y Z = S s
 *  - shirt, hoodie:     Y Z = T t
 *  - blazer:            T t Y Z = J j J j (the blazer overlay's own `T` stays the shirt colour)
 *  - skirt / dress:     P p = tights or skin
 */
export const PERSON_PALETTE: Palette = {
  ...FURNI_PALETTE,
  S: '#f2c39b',
  s: '#d99a73',
  H: '#4a2f27',
  h: '#2f1d19',
  T: '#5ea8f0',
  t: '#3a6fc0',
  P: '#3b4566',
  p: '#2a3049',
  B: '#2a2233',
  J: '#8c5638',
  j: '#5e3824',
  A: '#e8584f',
  Y: '#f2c39b',
  Z: '#d99a73',
};

/** The keys a composer recolours per person. Every other key is a fixed furni colour. */
export const PERSON_KEYS = ['S', 's', 'H', 'h', 'T', 't', 'P', 'p', 'B', 'J', 'j', 'A', 'Y', 'Z'] as const;
export type PersonKey = (typeof PERSON_KEYS)[number];
