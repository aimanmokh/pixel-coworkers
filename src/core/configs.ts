import { validateCast } from './cast';
import { validateCharacters } from './sprite-pack';

/**
 * Documents the page may save through the server (~/.bullpen/<name>.json). Each has a strict
 * validator, used on every write and every read: anything that fails is refused or ignored.
 */

export type ConfigName = 'cast' | 'layout' | 'characters';
export const CONFIG_NAMES: readonly ConfigName[] = ['cast', 'layout', 'characters'];

/** Filled in by the layout editor; until then no layout document is accepted. */
let layoutValidator: (doc: unknown) => unknown = () => null;
/** How a saved layout is read back: like the validator, but an outdated one comes back as a marker. */
let layoutReader: (doc: unknown) => unknown = (doc) => layoutValidator(doc);

export function setLayoutValidator(validate: (doc: unknown) => unknown, read?: (doc: unknown) => unknown): void {
  layoutValidator = validate;
  layoutReader = read ?? validate;
}

export function isConfigName(s: string): s is ConfigName {
  return (CONFIG_NAMES as readonly string[]).includes(s);
}

export function validateConfig(name: ConfigName, doc: unknown): unknown {
  if (name === 'cast') return validateCast(doc);
  if (name === 'characters') return validateCharacters(doc);
  return layoutValidator(doc);
}

/** A saved document as loaded from disk: validated, except that a layout for an older building is kept as a marker. */
export function readConfig(name: ConfigName, doc: unknown): unknown {
  return name === 'layout' ? layoutReader(doc) : validateConfig(name, doc);
}
