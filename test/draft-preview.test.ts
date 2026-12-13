import { afterEach, describe, expect, it } from 'vitest';
import { ACTIVE_DOC, applyDoc, FLOORS } from '../src/core/building';
import { defaultDoc, setOrientation } from '../src/core/layout-doc';
import { docPlan } from '../src/core/layout-doc/world';
import { BLANK } from '../src/core/templates/blank';
import { DraftPreview } from '../src/web/editor-ui/live-office';
import { setPreviewPlan, shownPlan } from '../src/web/shown-plan';

const outline = (d: Parameters<typeof docPlan>[0]): string => JSON.stringify(docPlan(d).outline);

describe('the draft is a preview while editing; the agents keep the saved office (QA-02, QA-03)', () => {
  afterEach(() => {
    setPreviewPlan(null);
    applyDoc(defaultDoc());
  });

  it('draws a furniture-only draft in place of the office', () => {
    applyDoc(defaultDoc());
    const p = new DraftPreview();
    const draft = { ...defaultDoc(), furniture: defaultDoc().furniture.slice(1) };
    p.preview(draft);
    expect(shownPlan().furniture.length).toBe(docPlan(draft).furniture.length);
    expect(p.plan()).toBeNull();
    p.dispose();
  });

  it('never puts a reshaped draft live: the building the agents use stays the saved one', () => {
    const saved = defaultDoc();
    applyDoc(saved);
    const p = new DraftPreview();
    p.preview(BLANK);
    expect(ACTIVE_DOC).toBe(saved);
    expect(JSON.stringify(FLOORS[0]!.outline)).toBe(outline(saved));
    expect(p.plan()?.outline).toEqual(docPlan(BLANK).outline);
    expect(shownPlan()).toBe(FLOORS[0]);
    p.dispose();
  });

  it('shows a turned building as a plan too', () => {
    applyDoc(defaultDoc());
    const p = new DraftPreview();
    p.preview(setOrientation(defaultDoc(), 90));
    expect(p.plan()).not.toBeNull();
    p.dispose();
  });

  it('follows the live office: back to edit after Try it shows the plan again once the saved office is back', () => {
    const draft = BLANK;
    applyDoc(draft);
    const p = new DraftPreview();
    p.preview(draft);
    expect(p.plan()).toBeNull();
    applyDoc(defaultDoc());
    expect(p.plan()?.outline).toEqual(docPlan(draft).outline);
    expect(shownPlan()).toBe(FLOORS[0]);
    p.dispose();
  });

  it('draws the draft in place once it is saved (the live office takes its shape)', () => {
    applyDoc(defaultDoc());
    const p = new DraftPreview();
    p.preview(BLANK);
    applyDoc(BLANK);
    expect(p.plan()).toBeNull();
    expect(shownPlan().outline).toEqual(docPlan(BLANK).outline);
    p.preview(null);
    expect(shownPlan()).toBe(FLOORS[0]);
    p.dispose();
  });

  it('says once when a draft starts showing as a plan', () => {
    applyDoc(defaultDoc());
    const said: string[] = [];
    const p = new DraftPreview((text) => said.push(text));
    p.preview(BLANK);
    p.preview({ ...BLANK, name: 'Other' });
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/Try it/);
    p.preview(defaultDoc());
    p.preview(BLANK);
    expect(said).toHaveLength(2);
    p.dispose();
  });
});
