import { applyDoc, applyPlan } from '../../src/core/building';
import { MAIN } from '../../src/core/floors/main';
import { rotateBuilding } from '../../src/core/editor/building-ops';
import { defaultDoc, ROTATIONS, type LayoutDoc, type Rotation } from '../../src/core/layout-doc';
import { TEMPLATES } from '../../src/core/templates';
import { randomDoc } from './random-doc';

/** Offices to try anything outside on: the shipped plan, its four turns, every template and a few random ones. */
export interface Site {
  readonly name: string;
  apply(): void;
}

const of = (name: string, doc: () => LayoutDoc): Site => ({ name, apply: () => applyDoc(doc()) });

/** The shipped office turned as the editor turns it (the street door moves to the new street side). */
export function turned(r: Rotation): LayoutDoc {
  const res = rotateBuilding(defaultDoc(), r);
  if (!res.ok) throw new Error(`cannot turn the shipped office by ${r}`);
  return res.doc;
}

export const SITES: readonly Site[] = [
  { name: 'shipped plan', apply: () => applyPlan(MAIN) },
  ...ROTATIONS.map((r) => of(`shipped office turned ${r}`, () => turned(r))),
  ...TEMPLATES.map((t) => of(`template ${t.id}`, () => t.doc())),
  ...[3, 11, 27, 42, 58, 73].map((seed) => of(`random ${seed}`, () => randomDoc(seed))),
];

export const resetSite = (): void => applyPlan(MAIN);
