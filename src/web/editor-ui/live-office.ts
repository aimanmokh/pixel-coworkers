import { ACTIVE_DOC } from '../../core/building';
import type { LayoutDoc } from '../../core/layout-doc/types';
import type { LayoutLive } from '../layout-live';
import type { LiveOffice, ProjectSource } from './host';

/**
 * The editor's hold on builder 5's LayoutLive (layout-live.ts): saved layouts go live through it,
 * test mode shows the draft through it, and the projects it heard of (hello.project, each lead
 * session's projectKey) are the editor's project list. While editing, the picture follows the
 * draft (shown-plan's preview); when the draft's building itself changes (turned, resized, new
 * entrance or windows) the draft is put live too, throttled, so the shell, street and garden
 * follow. Closing the editor puts the saved office back.
 */

const SHAPE_MS = 200;

type LiveRef = () => LayoutLive | null;

/** What of a document the live frame (FRAME, shell, street, garden) is built from. */
export function shapeOf(doc: LayoutDoc | null): string {
  return doc ? JSON.stringify([doc.orientation, doc.footprint, doc.entrance, doc.windows]) : '';
}

export function liveOffice(live: LiveRef): LiveOffice {
  return {
    apply: () => void live()?.refresh(),
    tryDraft: (doc) => live()?.show(doc, 'draft', live()?.activeKey() ?? null),
    restore: () => void live()?.refresh(),
  };
}

export function liveProjects(live: LiveRef): ProjectSource {
  return {
    workspace: () => live()?.workspaceProject() ?? null,
    recent: () => live()?.recentProjects() ?? [],
    shown: () => live()?.activeKey() ?? null,
  };
}

/** Keeps the live building in step with the draft's shape while editing; `stop` puts the saved office back. */
export class DraftShape {
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pending: LayoutDoc | null = null;
  private shown = false;

  constructor(private readonly office: LiveOffice) {}

  follow(doc: LayoutDoc): void {
    this.pending = doc;
    if (this.timer === null) this.timer = setTimeout(() => this.flush(), SHAPE_MS);
  }

  stop(): void {
    this.cancel();
    if (!this.shown) return;
    this.shown = false;
    this.office.restore();
  }

  /** Test mode takes over the live office: forget the pending shape. */
  cancel(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.pending = null;
  }

  private flush(): void {
    this.timer = null;
    const doc = this.pending;
    this.pending = null;
    if (!doc || shapeOf(doc) === shapeOf(ACTIVE_DOC)) return;
    this.shown = true;
    this.office.tryDraft(doc);
  }
}
