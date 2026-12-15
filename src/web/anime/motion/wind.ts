/**
 * The wind outside, the same for everyone: mostly a light breeze, with a gust now and then.
 * `rain` (0 to 1) makes it stronger. About -0.5 to 1.4; positive blows to the right of the screen.
 */
export function windAt(seconds: number, rain = 0): number {
  const breeze = 0.2 + 0.15 * Math.sin(seconds * 0.7);
  const swell = Math.max(0, Math.sin(seconds * 0.31) + 0.6 * Math.sin(seconds * 0.83 + 2)) ** 3 * 0.18;
  const flutter = 0.12 * Math.sin(seconds * 3.1) * (0.4 + swell);
  return (breeze + swell + flutter) * (0.7 + 0.8 * Math.min(1, Math.max(0, rain)));
}
