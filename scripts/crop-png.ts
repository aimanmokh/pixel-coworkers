/** Crop a PNG: tsx scripts/crop-png.ts in.png out.png x y w h */
import { writeFileSync } from 'node:fs';
import { Img, png } from './sheet-lib';
import { readPng } from './png-read';

const [src, out, ...box] = process.argv.slice(2);
const [x, y, w, h] = box.map(Number) as [number, number, number, number];
const im = readPng(src!);
const res = new Img(w, h);
for (let j = 0; j < h; j++) res.px.set(im.px.subarray(((y + j) * im.w + x) * 4, ((y + j) * im.w + x + w) * 4), j * w * 4);
writeFileSync(out!, png(res));
