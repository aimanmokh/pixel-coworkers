/**
 * Draws the extension icon (an original pixel-art desk lamp lighting a desk, on a dark tile) on a
 * 32x32 grid and writes it scaled up with nearest-neighbour, so it stays crisp at 256, 128 and 32 px.
 *   tsx scripts/make-icon.ts [out=extension/icon.png] [scale=8]
 */
import { writeFileSync } from 'node:fs';
import { Img, png, type RGBA } from './sheet-lib';

const N = 32;
const C = {
  tile: '#1d1a2a',
  tileTop: '#262236',
  rim: '#3b3452',
  desk: '#3a2d47',
  deskTop: '#5a4668',
  ray: '#b8843c',
  pool: '#ffd47a',
  poolEdge: '#e9a948',
  lamp: '#f59e2c',
  lampLight: '#ffc95c',
  lampDark: '#b65a17',
  lampDeep: '#7d3b12',
  bulb: '#fff4c4',
} as const;

type Pt = readonly [number, number];

function inPoly(x: number, y: number, poly: readonly Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!;
    const [xj, yj] = poly[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function fillPoly(img: Img, poly: readonly Pt[], c: string): void {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (inPoly(x + 0.5, y + 0.5, poly)) img.put(x, y, c);
}

/** A line of square pixels `size` wide (Bresenham), for the lamp's arms. */
function line(img: Img, [x0, y0]: Pt, [x1, y1]: Pt, c: string, size = 2): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let [x, y] = [x0, y0];
  for (;;) {
    img.rect(x, y, size, size, c);
    if (x === x1 && y === y1) return;
    const e2 = 2 * err;
    if (e2 >= dy) [err, x] = [err + dy, x + sx];
    if (e2 <= dx) [err, y] = [err + dx, y + sy];
  }
}

function tile(img: Img): void {
  const corner = (x: number, y: number): boolean => {
    const cx = Math.min(x, N - 1 - x);
    const cy = Math.min(y, N - 1 - y);
    return cx + cy < 2;
  };
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      if (corner(x, y)) continue;
      const edge = x === 0 || y === 0 || x === N - 1 || y === N - 1 || corner(x - 1, y) || corner(x + 1, y) || corner(x, y - 1) || corner(x, y + 1);
      img.put(x, y, edge ? C.rim : y < 14 ? C.tileTop : C.tile);
    }
}

function desk(img: Img): void {
  img.rect(2, 25, 28, 1, C.deskTop);
  img.rect(2, 26, 28, 3, C.desk);
  // the pool of light on the desk, and a few rays falling into it
  img.rect(16, 25, 14, 1, C.pool);
  img.rect(18, 26, 10, 1, C.poolEdge);
  line(img, [21, 20], [19, 23], C.ray, 1);
  line(img, [25, 19], [25, 23], C.ray, 1);
  line(img, [28, 17], [30, 21], C.ray, 1);
}

function lamp(img: Img): void {
  // base
  img.rect(4, 22, 10, 3, C.lamp);
  img.rect(5, 21, 8, 1, C.lampLight);
  img.rect(4, 24, 10, 1, C.lampDark);
  // lower arm up to the elbow, upper arm across to the shade
  line(img, [8, 20], [11, 8], C.lampDark);
  line(img, [8, 20], [11, 8], C.lamp, 1);
  line(img, [12, 7], [17, 8], C.lampDark);
  line(img, [12, 7], [17, 7], C.lamp, 1);
  img.rect(10, 6, 3, 3, C.lampDeep);
  img.put(11, 7, C.lampLight);
  // shade: a cone tilted down and to the right, at the desk
  fillPoly(img, [[16, 8], [19, 5], [30, 12], [22, 19]], C.lamp);
  fillPoly(img, [[16, 8], [19, 5], [26, 9], [24, 11]], C.lampLight);
  fillPoly(img, [[18, 12], [19, 11], [24, 17], [22, 19]], C.lampDark);
  line(img, [22, 18], [29, 12], C.lampDeep, 1);
  line(img, [23, 18], [29, 13], C.bulb, 1);
  img.rect(16, 7, 2, 2, C.lampDeep);
}

function main(): void {
  const [out = 'extension/icon.png', scaleArg = '8'] = process.argv.slice(2);
  const art = new Img(N, N);
  tile(art);
  desk(art);
  lamp(art);
  const scale = Number(scaleArg);
  const big = new Img(N * scale, N * scale);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const o = (y * N + x) * 4;
      const c: RGBA = [art.px[o]!, art.px[o + 1]!, art.px[o + 2]!, art.px[o + 3]!];
      if (c[3] > 0) big.rect(x * scale, y * scale, scale, scale, `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`);
    }
  writeFileSync(out, png(big));
}

main();
