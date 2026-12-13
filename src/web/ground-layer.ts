import { PLAN_VERSION } from '../core/building';
import { fitPicture, ISO_H, ISO_W } from './iso-proj';

/**
 * Cached layers of the picture. The ground (lawn, street, their regrade, lamp pools and the facade's
 * spill) follows the live office only, never the editor's draft, so an edit repaints the floor
 * above it but not the ground: its regrade reads every pixel back (getImageData), the slowest part
 * of a repaint. That layer's context is made for readback (willReadFrequently).
 */

/** The ground's key: what the caller's scene parts are (hour, weather, season, spill) and the live office. */
export function groundKey(scene: string): string {
  return `${PLAN_VERSION}|${scene}`;
}

/** An offscreen ISO_W x ISO_H canvas repainted only when its key changes. */
export class CachedLayer {
  private canvas: HTMLCanvasElement | null = null;
  private g: CanvasRenderingContext2D | null = null;
  private key = '';

  constructor(
    private readonly make: () => HTMLCanvasElement = () => document.createElement('canvas'),
    private readonly options: CanvasRenderingContext2DSettings = {},
  ) {}

  draw(ctx: CanvasRenderingContext2D, key: string, paint: (g: CanvasRenderingContext2D) => void): void {
    if (!this.canvas) {
      this.canvas = this.make();
      fitPicture(this.canvas);
      this.g = this.canvas.getContext('2d', this.options) as CanvasRenderingContext2D;
    }
    if (fitPicture(this.canvas)) this.key = '';
    if (this.key !== key) {
      this.g!.clearRect(0, 0, ISO_W, ISO_H);
      paint(this.g!);
      this.key = key;
    }
    ctx.drawImage(this.canvas, 0, 0);
  }
}
