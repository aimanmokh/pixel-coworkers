/** Contact sheet of screenshots for picking frames: tsx scripts/contact-sheet.ts out.png scale cols file... */
import { writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { Img, png, text } from './sheet-lib';
import { readPng } from './png-read';

const [out, scaleArg, colsArg, ...files] = process.argv.slice(2);
const k = Number(scaleArg);
const cols = Number(colsArg);
const imgs = files.map((f) => readPng(f));
const tw = Math.floor(imgs[0]!.w / k);
const th = Math.floor(imgs[0]!.h / k);
const rows = Math.ceil(imgs.length / cols);
const sheet = new Img(cols * (tw + 4), rows * (th + 16));
sheet.rect(0, 0, sheet.w, sheet.h, '#000000');
imgs.forEach((im, n) => {
  const ox = (n % cols) * (tw + 4);
  const oy = Math.floor(n / cols) * (th + 16);
  for (let y = 0; y < th; y++)
    for (let x = 0; x < tw; x++) {
      const s = [0, 0, 0];
      for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) for (let c = 0; c < 3; c++) s[c]! += im.px[((y * k + j) * im.w + x * k + i) * 4 + c]!;
      const o = ((oy + 12 + y) * sheet.w + ox + x) * 4;
      sheet.px.set([s[0]! / k / k, s[1]! / k / k, s[2]! / k / k, 255], o);
    }
  text(sheet, basename(files[n]!).replace('.png', ''), ox + 2, oy + 2, 2, '#ffffff');
});
writeFileSync(out!, png(sheet));
