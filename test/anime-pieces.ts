import { ANIME_W } from '../src/web/anime/types';

/** How many separate groups of touching pixels there are, corners included. */
export function pieces(data: Uint32Array): number {
  const seen = new Set<number>();
  let count = 0;
  for (let start = 0; start < data.length; start++) {
    if (data[start] === 0 || seen.has(start)) continue;
    count++;
    const queue = [start];
    seen.add(start);
    while (queue.length > 0) {
      const i = queue.pop()!;
      for (const step of [-1, 1, -ANIME_W, ANIME_W, -ANIME_W - 1, -ANIME_W + 1, ANIME_W - 1, ANIME_W + 1]) {
        const next = i + step;
        if (!data[next] || seen.has(next) || Math.abs((next % ANIME_W) - (i % ANIME_W)) > 1) continue;
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return count;
}
