import { measureSprite } from '../src/web/scale-measure';
import { SCALE_SPEC } from '../src/web/scale-spec';

/**
 * Prints every sprite in the scale spec (docs/POLISH.md, "Scale") next to what its pixels
 * actually measure: footprint fit, anchor and height above the floor.
 * Usage: npx tsx scripts/scale-audit.ts
 */

const pad = (s: string | number, n: number): string => String(s).padEnd(n);
const rows = SCALE_SPEC.map((spec) => {
  const m = measureSprite(spec.sprite, spec.w, spec.h, spec.shape);
  if (!m) return `${pad(spec.sprite, 26)} MISSING`;
  const off = Math.abs(m.height - spec.px) > spec.tolerance ? '  <-- height' : '';
  const wide = m.overhang > 2 ? '  <-- overhangs footprint' : '';
  return `${pad(spec.sprite, 26)} ${pad(`${spec.w}x${spec.h}`, 6)} spec ${pad(spec.px, 4)} got ${pad(m.height, 4)} anchor ${pad(spec.h === 0 ? 'n/a' : m.anchorOk ? 'ok' : 'off', 4)}${off}${wide}`;
});
process.stdout.write(`${rows.join('\n')}\n`);
