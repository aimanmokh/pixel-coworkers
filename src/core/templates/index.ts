import { defaultDoc } from '../layout-doc/default-doc';
import type { LayoutDoc } from '../layout-doc/types';
import { BIG_OPEN_OFFICE } from './big-open-office';
import { BLANK } from './blank';
import { SMALL_STUDIO } from './small-studio';

/**
 * The templates "New layout" offers (docs/EDITOR.md): ordinary version 3 documents. Every one but
 * `blank` makes a working office as it stands (test/templates.test.ts); `blank` is the empty
 * building whose issues list doubles as the first-run checklist.
 */

export type TemplateId = 'blank' | 'bullpen' | 'small-studio' | 'big-open-office';

export interface Template {
  readonly id: TemplateId;
  readonly name: string;
  /** One line for the gallery card. */
  readonly blurb: string;
  /** Desks it starts with (shown on the card). */
  readonly desks: number;
  doc(): LayoutDoc;
}

const deskCount = (doc: LayoutDoc): number => doc.furniture.filter((p) => p.kind === 'desk' || p.kind === 'deskBack').length;

function template(id: TemplateId, name: string, blurb: string, make: () => LayoutDoc): Template {
  return { id, name, blurb, desks: deskCount(make()), doc: () => ({ ...make(), template: id }) };
}

export const TEMPLATES: readonly Template[] = [
  template('blank', 'Blank', 'An empty building with a lobby and a street door. Build it your way.', () => BLANK),
  template('bullpen', 'Current Bullpen', 'The office as shipped: ten rooms, a terrace and twelve desks.', () => ({ ...defaultDoc(), name: 'Bullpen' })),
  template('small-studio', 'Small studio', 'Compact: one studio, a boss corner, a kitchen and a lobby.', () => SMALL_STUDIO),
  template('big-open-office', 'Big open office', 'Sixteen desks on one floor, a boardroom and a big kitchen.', () => BIG_OPEN_OFFICE),
];

export function templateById(id: string): Template | null {
  return TEMPLATES.find((t) => t.id === id) ?? null;
}

/** A fresh document from a template, under a new name. */
export function fromTemplate(id: TemplateId, name?: string): LayoutDoc {
  const doc = templateById(id)!.doc();
  return name ? { ...doc, name } : doc;
}
