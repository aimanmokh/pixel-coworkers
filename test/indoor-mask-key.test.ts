import { afterEach, describe, expect, it } from 'vitest';
import { applyDoc, PLAN_VERSION } from '../src/core/building';
import { defaultDoc } from '../src/core/layout-doc';
import { docPlan } from '../src/core/layout-doc/world';
import { indoorMaskKey } from '../src/web/iso-light';
import { setPreviewPlan } from '../src/web/shown-plan';

describe('the night mask is not redrawn for a furniture edit (QA-07)', () => {
  afterEach(() => setPreviewPlan(null));

  it('keeps its key when only furniture moves, and changes with the live office', () => {
    applyDoc(defaultDoc());
    const doc = defaultDoc();
    const before = indoorMaskKey();
    const piece = doc.furniture.findIndex((p) => p.kind === 'desk');
    setPreviewPlan(docPlan({ ...doc, furniture: doc.furniture.filter((_, i) => i !== piece) }));
    expect(indoorMaskKey()).toBe(before);
    setPreviewPlan(null);
    applyDoc(defaultDoc());
    expect(indoorMaskKey()).not.toBe(before);
    expect(indoorMaskKey()).toContain(String(PLAN_VERSION));
  });
});
