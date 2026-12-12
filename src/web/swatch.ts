/**
 * Swatches for people in the UI (roster chips, log chips, name plates, card frames). Red means
 * failure and amber means "needs you" (status-tone.ts), so a shirt in the red, coral, pink or
 * orange band is shown in a calm blue-violet instead, keeping its lightness so dark and light
 * shirts stay apart. Pure.
 */

type Rgb = readonly [r: number, g: number, b: number];
type Hsl = readonly [h: number, s: number, l: number];

const rgbOf = (hex: string): Rgb => {
  const n = parseInt(hex.slice(1, 7), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

function hslOf(hex: string): Hsl {
  const [r, g, b] = rgbOf(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}

function hexOf([h, s, l]: Hsl): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const byte = (v: number): string => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${byte(r)}${byte(g)}${byte(b)}`;
}

/** The hue of a #rrggbb colour, 0..360. */
export function hueOf(hex: string): number {
  return hslOf(hex)[0];
}

/** Hues from pink through red and coral to amber: reserved for errors and "needs you". */
const ALARM_FROM = 320;
const ALARM_TO = 50;
const MIN_SAT = 0.3;

/** Whether a colour would read as an error or a "needs you" signal. */
export function isAlarmHue(hex: string): boolean {
  const [h, s, l] = hslOf(hex);
  return s >= MIN_SAT && l > 0.15 && l < 0.92 && (h >= ALARM_FROM || h < ALARM_TO);
}

/** The band alarm hues are folded into: blue to violet, away from green "working" too. */
const SAFE_FROM = 200;
const SAFE_SPAN = 70;
const ALARM_SPAN = 360 - ALARM_FROM + ALARM_TO;

/** The colour to show for someone's shirt next to status words. */
export function displaySwatch(hex: string): string {
  if (!isAlarmHue(hex)) return hex;
  const [h, s, l] = hslOf(hex);
  const along = ((h - ALARM_FROM + 360) % 360) / ALARM_SPAN;
  return hexOf([SAFE_FROM + along * SAFE_SPAN, Math.min(s, 0.6), Math.min(Math.max(l, 0.35), 0.75)]);
}
