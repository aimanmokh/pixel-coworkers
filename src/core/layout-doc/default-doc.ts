import { defaultLayout } from '../layout-file';
import { migrateV2 } from './migrate';
import type { LayoutDoc } from './types';

/** The office as shipped (floors/main.ts), as a version 3 document. */
export function defaultDoc(): LayoutDoc {
  return migrateV2(defaultLayout());
}
