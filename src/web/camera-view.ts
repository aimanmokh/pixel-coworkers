/**
 * Draw the 1x scene onto the stage at any scale with crisp pixels. Whole scales are drawn
 * nearest-neighbour. Fractional ones use the "sharp bilinear" method: scale the visible part up by
 * the next whole number without smoothing, then down to the exact size with smoothing, so every
 * scene pixel is the same size on screen and only its edges are blended.
 */

let temp: HTMLCanvasElement | null = null;

export function blitScene(ctx: CanvasRenderingContext2D, src: HTMLCanvasElement, scale: number, ox: number, oy: number, stageW: number, stageH: number): void {
  const whole = Math.abs(scale - Math.round(scale)) < 0.01 && scale >= 1;
  const sx0 = Math.max(0, Math.floor(-ox / scale));
  const sy0 = Math.max(0, Math.floor(-oy / scale));
  const sx1 = Math.min(src.width, Math.ceil((stageW - ox) / scale));
  const sy1 = Math.min(src.height, Math.ceil((stageH - oy) / scale));
  const sw = sx1 - sx0;
  const sh = sy1 - sy0;
  if (sw <= 0 || sh <= 0) return;
  const dx = ox + sx0 * scale;
  const dy = oy + sy0 * scale;
  if (whole || scale < 1) {
    ctx.imageSmoothingEnabled = scale < 1;
    ctx.drawImage(src, sx0, sy0, sw, sh, Math.round(dx), Math.round(dy), Math.round(sw * scale), Math.round(sh * scale));
    return;
  }
  const k = Math.ceil(scale);
  temp ??= document.createElement('canvas');
  if (temp.width < sw * k || temp.height < sh * k) {
    temp.width = Math.max(temp.width, sw * k);
    temp.height = Math.max(temp.height, sh * k);
  }
  const t = temp.getContext('2d')!;
  t.imageSmoothingEnabled = false;
  t.clearRect(0, 0, sw * k, sh * k);
  t.drawImage(src, sx0, sy0, sw, sh, 0, 0, sw * k, sh * k);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(temp, 0, 0, sw * k, sh * k, dx, dy, sw * scale, sh * scale);
}
