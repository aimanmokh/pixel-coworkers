import { fitPicture, ISO_H, ISO_W } from './iso-proj';
import type { SceneGrade } from './scene-grade';

/**
 * Applies the scene grade (scene-grade.ts) to everything but the sky. The scene is drawn onto its
 * own layer over the sky; its silhouette, filled with the outdoor grade and the lighter indoor grade
 * over the building, is then multiplied onto the picture. The sky keeps the colours it was painted
 * in, and with no grade (a clear day, any night) the scene is drawn straight on, as before.
 */

function isoCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = ISO_W;
  c.height = ISO_H;
  return c;
}

/** Multiply `colour` into a canvas's own pixels, keeping its transparency. */
export function tintSilhouette(c: HTMLCanvasElement, colour: string): void {
  const copy = document.createElement('canvas');
  copy.width = c.width;
  copy.height = c.height;
  copy.getContext('2d')!.drawImage(c, 0, 0);
  const g = c.getContext('2d')!;
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = colour;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(copy, 0, 0);
  g.restore();
}

const layers = { scene: null as HTMLCanvasElement | null, overlay: null as HTMLCanvasElement | null, field: null as HTMLCanvasElement | null, fieldKey: '' };

/** Where this frame's scene is drawn: the canvas itself with no grade, else a cleared layer graded by finishGrade. */
export function gradeTarget(ctx: CanvasRenderingContext2D, grade: SceneGrade): CanvasRenderingContext2D {
  if (!grade.outdoor) return ctx;
  layers.scene ??= isoCanvas();
  fitPicture(layers.scene);
  const g = layers.scene.getContext('2d')!;
  g.clearRect(0, 0, ISO_W, ISO_H);
  return g;
}

export type IndoorMask = (g: CanvasRenderingContext2D, fill: string) => void;

/**
 * The colour each pixel is multiplied by, wherever the scene has something: the outdoor grade, with the
 * lighter indoor grade over the building. It depends on the grade and the building, not on the frame,
 * so it is painted once and kept (it used to be rebuilt from a fill and a mask drawn every frame).
 */
function gradeField(outdoor: string, indoor: string | null, key: string, mask: IndoorMask): HTMLCanvasElement {
  const k = `${key}|${outdoor}|${indoor ?? ''}`;
  const resized = layers.field !== null && fitPicture(layers.field);
  if (!layers.field || layers.fieldKey !== k || resized) {
    layers.field ??= isoCanvas();
    const g = layers.field.getContext('2d')!;
    g.clearRect(0, 0, ISO_W, ISO_H);
    g.fillStyle = outdoor;
    g.fillRect(0, 0, ISO_W, ISO_H);
    if (indoor) mask(g, indoor);
    layers.fieldKey = k;
  }
  return layers.field;
}

/** Lay the graded scene layer over the sky: the outdoor grade everywhere, the indoor grade over the building. */
export function finishGrade(ctx: CanvasRenderingContext2D, grade: SceneGrade, indoorKey: string, mask: IndoorMask): void {
  if (!grade.outdoor || !layers.scene) return;
  ctx.drawImage(layers.scene, 0, 0);
  layers.overlay ??= isoCanvas();
  fitPicture(layers.overlay);
  const o = layers.overlay.getContext('2d')!;
  o.save();
  o.clearRect(0, 0, ISO_W, ISO_H);
  o.drawImage(layers.scene, 0, 0);
  o.globalCompositeOperation = 'source-in';
  o.drawImage(gradeField(grade.outdoor, grade.indoor, indoorKey, mask), 0, 0);
  o.restore();
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.drawImage(layers.overlay, 0, 0);
  ctx.restore();
}

const sky = { canvas: null as HTMLCanvasElement | null, key: '' };

/** The sky, cached until the minute or the weather changes. */
export function drawCachedSky(ctx: CanvasRenderingContext2D, key: string, paint: (g: CanvasRenderingContext2D) => void): void {
  const resized = sky.canvas !== null && fitPicture(sky.canvas);
  if (!sky.canvas || sky.key !== key || resized) {
    sky.canvas ??= isoCanvas();
    const g = sky.canvas.getContext('2d')!;
    g.clearRect(0, 0, ISO_W, ISO_H);
    paint(g);
    sky.key = key;
  }
  ctx.drawImage(sky.canvas, 0, 0);
}
