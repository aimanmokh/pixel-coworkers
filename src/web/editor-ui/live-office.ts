import { FLOORS, onPlanApplied } from '../../core/building';
import type { FloorPlan } from '../../core/floorplan';
import type { LayoutDoc, WindowDoc } from '../../core/layout-doc/types';
import { docPlan, worldOf } from '../../core/layout-doc/world';
import { rectTiles } from '../../core/plan-derive';
import { withRoomTypes } from '../../core/room-types';
import { requestEditorFrame } from '../editor-frame';
import type { LayoutLive } from '../layout-live';
import { setPreviewPlan } from '../shown-plan';
import type { LiveOffice, ProjectSource } from './host';

/**
 * The editor's hold on builder 5's LayoutLive (layout-live.ts): saved layouts go live through it,
 * test mode (Try it) shows the draft through it, and the projects it heard of (hello.project, each
 * lead session's projectKey) are the editor's project list. While editing, the draft is only ever a
 * preview: the agents keep working in the saved office until Try it or Save (DraftPreview).
 */

type LiveRef = () => LayoutLive | null;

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

export const PLAN_NOTE = 'New shape, shown as a plan: the agents keep the saved office until Try it or Save.';

/** The plan note added to what the status line already says (a building op's own note), never over it (R2). */
export function withNote(current: string, note: string): string {
  if (current.includes(note)) return current;
  return current.trim() ? `${current.trim()} ${note}` : note;
}

const tileSet = (plan: FloorPlan): string =>
  plan.outline.flatMap(rectTiles).map((t) => `${t.x},${t.y}`).sort().join(' ');

/**
 * Shows the draft while editing without putting it live. A draft with the saved building's
 * outline is drawn in place of the office (the picture follows it, the agents do not). A draft
 * whose building has another shape (resized, turned, a template) cannot be drawn in the saved
 * building's frame, so it is shown as a plan over the dimmed office (`plan()`). Whenever the live
 * office changes (Try it, Back to edit, Save) the same draft is weighed again. When the draft's
 * own outline changes (a template, a turn, a resize) the editor's camera frames it again.
 */
export class DraftPreview {
  private doc: LayoutDoc | null = null;
  private shape: FloorPlan | null = null;
  private shapeWindows: readonly WindowDoc[] = [];
  /** The outline of the last draft shown, to tell a new shape from any other edit. */
  private outline = '';
  private readonly unsubscribe: () => void;

  constructor(
    private readonly say: (text: string) => void = () => undefined,
    /** What the status line says now: the plan note is added to it, not said over it. */
    private readonly saying: () => string = () => '',
  ) {
    this.unsubscribe = onPlanApplied(() => this.show(false));
  }

  preview(doc: LayoutDoc | null): void {
    this.doc = doc;
    this.show(true);
  }

  /** The draft as a plan when its building differs from the saved one, else null. */
  plan(): FloorPlan | null {
    return this.shape;
  }

  /** The reshaped draft's outer windows, in the world frame. */
  windows(): readonly WindowDoc[] {
    return this.shapeWindows;
  }

  dispose(): void {
    this.unsubscribe();
  }

  private show(speak: boolean): void {
    const was = this.shape;
    const doc = this.doc;
    const plan = doc ? withRoomTypes(docPlan(doc), doc.rooms.map((r) => r.type)) : null;
    const reshaped = plan !== null && tileSet(plan) !== tileSet(FLOORS[0]!);
    const windows = doc ? worldOf(doc).windows : [];
    this.shape = reshaped ? plan : null;
    this.shapeWindows = reshaped ? windows : [];
    setPreviewPlan(reshaped ? null : plan, windows);
    if (speak && reshaped && !was) this.say(withNote(this.saying(), PLAN_NOTE));
    if (speak && plan) this.reframeOnNewShape(plan);
  }

  private reframeOnNewShape(plan: FloorPlan): void {
    const outline = tileSet(plan);
    if (outline === this.outline) return;
    const first = this.outline === '';
    this.outline = outline;
    if (!first) requestEditorFrame();
  }
}
