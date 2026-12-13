import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { finishGrade, gradeTarget } from '../src/web/grade-layer';
import type { SceneGrade } from '../src/web/scene-grade';

type Call = string;
let log: Call[] = [];

function fakeCanvas(name: string): unknown {
  const g = {
    globalCompositeOperation: 'source-over',
    fillStyle: '',
    save: () => log.push(`${name}.save`),
    restore: () => {
      g.globalCompositeOperation = 'source-over';
      log.push(`${name}.restore`);
    },
    clearRect: () => log.push(`${name}.clear`),
    fillRect: () => log.push(`${name}.fill:${String(g.fillStyle)}`),
    drawImage: (src: { name: string }) => log.push(`${name}.draw(${src.name})@${g.globalCompositeOperation}`),
  };
  return { name, width: 0, height: 0, getContext: () => g };
}

beforeEach(() => {
  log = [];
  let n = 0;
  (globalThis as { document?: unknown }).document = { createElement: () => fakeCanvas(`c${n++}`) };
});
afterEach(() => delete (globalThis as { document?: unknown }).document);

const grade = (over: Partial<SceneGrade> = {}): SceneGrade => ({ outdoor: '#a9b2c2', indoor: '#f1e4d2', ...over }) as SceneGrade;
const stage = fakeCanvas('stage') as { getContext(): CanvasRenderingContext2D };

describe('the scene grade layer', () => {
  it('draws straight on the stage when there is no grade', () => {
    const ctx = stage.getContext();
    expect(gradeTarget(ctx, grade({ outdoor: null }))).toBe(ctx);
  });

  it('keeps the grade colours it multiplies by, painting them again only when they change', () => {
    const ctx = stage.getContext();
    const mask = (): void => void log.push('mask');
    gradeTarget(ctx, grade());
    finishGrade(ctx, grade(), 'v1', mask);
    const first = log.filter((l) => l === 'mask').length;
    log = [];
    gradeTarget(ctx, grade());
    finishGrade(ctx, grade(), 'v1', mask);
    expect(log).not.toContain('mask');
    expect(first).toBe(1);
    finishGrade(ctx, grade({ outdoor: '#d9dfe9' }), 'v1', mask);
    expect(log.filter((l) => l === 'mask')).toHaveLength(1);
  });

  it('cuts the colour field to the scene with one source-in draw, then multiplies it on', () => {
    const ctx = stage.getContext();
    gradeTarget(ctx, grade());
    log = [];
    finishGrade(ctx, grade(), 'v2', () => undefined);
    expect(log.filter((l) => l.includes('@source-in'))).toHaveLength(1);
    expect(log.filter((l) => l.includes('@multiply'))).toHaveLength(1);
  });
});
