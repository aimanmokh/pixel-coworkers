/** A small seeded random source (mulberry32), so a street can be replayed exactly in tests. */
export type Rng = () => number;

export function seeded(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A value between lo and hi. */
export const between = (r: Rng, lo: number, hi: number): number => lo + r() * (hi - lo);

/** True with probability p. */
export const chance = (r: Rng, p: number): boolean => r() < p;

/** One entry of a weighted table (weights need not sum to anything in particular). */
export function pickWeighted<T>(r: Rng, table: ReadonlyArray<readonly [T, number]>): T {
  const total = table.reduce((n, [, w]) => n + Math.max(0, w), 0);
  let roll = r() * total;
  for (const [v, w] of table) {
    roll -= Math.max(0, w);
    if (roll < 0) return v;
  }
  return table[table.length - 1]![0];
}

/** A stable 0..1 value for a pair of ids, whichever order they come in. */
export function pairRoll(a: string, b: string): number {
  const key = a < b ? `${a}|${b}` : `${b}|${a}`;
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967296;
}
