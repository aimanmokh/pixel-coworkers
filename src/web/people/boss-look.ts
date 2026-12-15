import type { LookChoice } from '../../core/cast';
import { BOSS_LOOK, HAIRS, SCARVES, SKINS, withChoice, type Look } from './look';

/** How the boss (you) looks: the standard boss, or what was picked in the Look panel (cast.json, `boss`). */

export interface BossDress {
  readonly look: Look;
  /** The whole look as a choice, so nothing about the boss is ever left to the cast allocator. */
  readonly choice: LookChoice;
}

const CHOOSABLE = ['glasses', 'beard', 'headphones', 'cap'] as const;

function dress(choice: LookChoice | null): BossDress {
  const look = withChoice(BOSS_LOOK, choice ?? undefined);
  const colours = look.hair === 'tudung' ? SCARVES : HAIRS;
  const whole: LookChoice = {
    ...choice,
    hair: look.hair,
    hairColour: colours.findIndex((c) => c[0] === look.hairColour[0]),
    skin: SKINS.findIndex((s) => s[0] === look.skin[0]),
    extras: CHOOSABLE.filter((e) => look.extras.includes(e)),
  };
  return { look, choice: whole };
}

let worn = dress(null);

export const bossDress = (): BossDress => worn;

/** null goes back to the standard boss. */
export function setBossChoice(choice: LookChoice | null): void {
  worn = dress(choice);
}
