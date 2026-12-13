# The office editor

"Edit office" grows from a furniture arranger into a full office editor: new layouts from scratch or
from templates, the building's size, shape and **orientation on its site**, rooms, walls, doors,
windows and floors, furniture with 4-way rotation, live validation, undo/redo, a test mode, JSON
export/import, and one saved office **per project**.

This document is the contract the builders work to. The foundation it describes is in code and
tested (`src/core/layout-doc/`, `src/server/layouts-api.ts`, `src/web/editor/api.ts`). Read
`docs/BUILDING.md` first for how the office is built today: shell, pieces, `planFromPieces`, the
`applyPlan` live bindings.

## 1. Two frames

Everything turns on one idea: **the document is drawn in its own PLAN frame; the simulation and the
renderer only ever see the WORLD frame.**

- **World frame** (unchanged from today): x right-down and y left-down on screen, the street always
  on **+y** (the front), the tall walls on **-y** (back, rows 0..1) and **-x** (left, column 0), the
  footprint's top-left tile at **(1, 2)** (`WORLD_ORIGIN`). The frame is the footprint's bounds plus
  one wall column left, two wall rows behind, one column right and four forecourt rows in front
  (`frameFor`): exactly `COLS 30 x ROWS 48` for the shipped office.
- **Plan frame**: whatever the user drew, x right, y down, any coordinates 0..99. `orientation`
  (0/90/180/270, clockwise) says how the plan is turned when it is put on the site.

`planTransform(footprint, orientation)` maps plan to world: turn inside the footprint's bounding box,
then move the box to `WORLD_ORIGIN`. It maps tiles, rects, slots (faces turn too), edge sides and,
through `worldPiece`, pieces (their `rot` adds the orientation). `toPlan` is the inverse, which is how
the editor turns a pointer on the canvas into a plan tile and how issues come back to the plan.

**Rotating the building is a one-field change** (`setOrientation`): the plan stays as drawn; the
world frame is recomputed; and because the street, pavement, bus stop, garden and camera are all
derived from the world plan (builder 5 makes them so), they follow. Nothing ever renders a turned
camera, so every sprite, wall and light keeps working.

`streetSide(orientation)` names the plan side that faces the street (`0 -> south`, `90 -> east`,
`180 -> north`, `270 -> west`); `orientationFor(side)` is its inverse, for a "street side" picker.
`turnPlan(doc, by, keepWorld)` turns the drawing itself (with `keepWorld` the orientation turns back,
so the screen does not change: "rotate my plan view").

What every consumer of the plan may assume (builder 5 enforces):

1. Street on world +y; tall walls on world -y and -x; footprint top-left at (1, 2).
2. The frame size comes from the plan (`planTransform(...).frame`, or `frameFor(boundsOf(outline))`),
   never from `COLS`/`ROWS`. (`plan-grid` and `layout-check` already do this.)
3. Room behaviour comes from `RoomDoc.type`, never from a room's name.
4. Only back (world north) and left (world west) outer walls are drawn tall; windows elsewhere are
   allowed but invisible (a validation warning).
5. The entrance is on the world front edge (`streetEdge(doc)` lists the candidate plan tiles).

## 2. The layout document, version 3

Types: `src/core/layout-doc/types.ts`. Strict parser: `parse.ts` (`parseDoc`). Limits: `DOC_LIMITS`
(128 KB serialised, 64-tile span, 400 pieces, 48 rooms...).

```ts
interface LayoutDoc {
  version: 3;
  name: string;                // "Shop office"; 1..64 chars, no < > or control chars
  template?: string;           // id of the template it started from (informational)
  orientation: 0 | 90 | 180 | 270;   // plan turned clockwise onto the site
  footprint: Rect[];           // union = the building (orthogonal polygon); 4-connected, no holes (yet)
  rooms: RoomDoc[];            // { id, name, type, rects[], outdoor?, floor, colour? }; first match wins
  walls: WallDoc[];            // interior runs { x, y, len, axis: 'x'|'y', kind: 'wall'|'glass'|'frosted' }
  doorways: Tile[];            // tiles cut out of interior walls
  windows: WindowDoc[];        // outer walls only: { x, y, len, side: 'north'|'east'|'south'|'west' }
  entrance: Tile;              // street door: a footprint tile on the street edge
  gates?: Slot[];              // open-air room exits onto the grounds
  standing?: Slot[];           // overflow standing spots
  walkways?: Rect[];           // lines furniture keeps clear (validation)
  furniture: PieceDoc[];       // { id, kind, x, y, w?, h?, rot?, chairs? }
}
```

- **Footprint** is a union of rects rather than a vertex list: the whole engine already speaks
  "outline = rect union", validation is tile-exact, and any orthogonal polygon on the grid splits
  into rects. The footprint tool may let users draw polygons; it stores rects (`polygonToRects` is
  builder 2's helper). A rectangle is a footprint of one rect.
- **Rooms** have stable `id`s (`/^[a-z0-9][a-z0-9-]{0,23}$/`), a unique name, a `type`
  (`work boss meeting library archive canteen studio lobby mail lounge server corridor terrace other`)
  and a floor finish (`FLOOR_FINISHES`); `colour` is left out unless it differs from the finish.
- **Pieces** have stable `id`s too (selection, clipboard and commands use ids, not indices; desk
  numbering and seat ranking still follow list order). `w`/`h` choose one of the kind's `sizes`
  **unturned**; `rot` turns it; `(x, y)` is the **turned** footprint's top-left. `rot: 0` is left out.
- **Windows** are edges of footprint tiles, so they survive any building turn.
- **Templates** are ordinary documents shipped in `src/core/templates/` (builder 4), each with an
  `id`; "New from template" copies one and sets `template`. "New from scratch" is the `blank`
  template: a rectangle, a lobby with the entrance, nothing else (it starts with issues: that is the
  onboarding checklist).

`docPlan(doc)` turns a document into the `FloorPlan` `applyPlan` takes; `worldOf(doc)` gives the world
`FloorShell`, pieces (same order as `doc.furniture`), every window in world terms and the transform.

## 3. Piece orientation

`PlacedPiece.rot` (`pieces.ts`): a piece is expanded **unturned at the origin**, then every rect and
slot it owns (its footprint, the boss chair, staff chairs, pod glass, hire seats, station slots, the
desk seat) is turned inside the piece's box with `rotateRectIn` / `rotateSlotIn` and moved to
`(x, y)`. Faces turn with it (`up -> right -> down -> left` per quarter turn). Unturned pieces expand
exactly as before (tested for every kind and size). Furniture records carry `rot` (90/180/270) so the
renderer picks a facing.

**Facing and sprites** (`facing.ts`, `spriteFor`). At world `rot` 0 a piece's front (where its slots
and seat are) faces +y, toward the lower left of the screen; 270 faces +x (lower right); 90 and 180
face away. A horizontal mirror in 2:1 iso swaps x and y, so:

| world rot | 4 facings | front + back | front only | `symmetric` | `noMirror` |
|---|---|---|---|---|---|
| 0   | front | front | front | front | front |
| 270 | right | front, mirrored | front, mirrored | front | front (fallback) |
| 180 | back  | back | front (fallback) | front | back or front (fallback) |
| 90  | left  | back, mirrored | front, mirrored (fallback) | front | back or front (fallback) |

Mirrored sprites need the light fix `turnedLook` already applies (lit and shaded faces swap).
`fallback: true` marks a stand-in, which is shown but listed as wanted art. Existing size variants
that are really facings (`desk`/`deskBack`, `sofa`/`sofaBack`, `-y` sprites) stay valid kinds; the
catalog may hide redundant ones and offer rotation instead.

Known rotation gaps for builder 3: `clearance-lines.frontZone` and the wall-mount rules in
`clearance.ts` infer a piece's front from its rect's shape, not from `rot`; and the planning wall
(`whiteboard`) is only valid against a tall (back or left) wall, so a building turn can invalidate it
(that is correct and reported).

## 4. Validation API

`validate.ts`:

```ts
checkDoc(raw: unknown): { doc: LayoutDoc | null; issues: DocIssue[]; ok: boolean }
docIssues(doc: LayoutDoc): DocIssue[]
validateDoc(raw: unknown): LayoutDoc | null      // the server's validator: parses, no errors
interface DocIssue { code; severity: 'error' | 'warning'; message; tiles: Tile[] /* plan frame */; piece?: DocId; room?: DocId }
```

Order: size cap, shape (`parseDoc`), footprint (span, one piece, no holes), structure (unique ids,
rooms and walls inside, doorways in walls, windows on outer edges, entrance on the street edge), then
the office checks of `layout-check` (placement, overlaps, clearances, walkways, reachability, desks,
required stations) on the world plan, mapped back to plan tiles and piece ids. Errors block saving
and test mode; warnings (a window the camera looks through) do not.

**Live** (`src/core/editor/live-check.ts`, done): `LiveCheck` runs the full check 120 ms after the
last command; while a drag runs (a command whose `mergeKey` starts with `drag:`) it keeps the last
full result for everything else and checks only the dragged pieces with `quickIssues` (inside, off
walls, doorways and the entrance, not on another piece; plan frame, no derivation), and the full set
after `seal()`. `liveIssues(doc)` is `docIssues` in plain language: pieces are named by
`pieceNames(doc)` ("Desk 3 in Engineering": label, a number when there are several of the kind, the
room) instead of world coordinates ("Desk at 25,26"), and other coordinates ("chair at 4,5") are
dropped. Use `pieceName(doc, id)` (or `EditorControls.pieceName`) wherever a piece is named.

## 5. Commands and undo

`history.ts`:

```ts
interface Command<D> { label; apply(doc: D): D; invert(before: D): Command<D>; mergeKey?: string }
newHistory, execute, undo, redo, canUndo, canRedo, seal, editCommand, batch
```

- Laws: `cmd.invert(before).apply(cmd.apply(before))` equals `before`; `apply` never mutates.
- `editCommand(label, edit)` is always correct (its inverse restores the whole prior document,
  shared structurally, so it is cheap). Use it unless a command has a reason to be smarter.
- `batch(label, cmds)` is one undo step ("Duplicate 5 pieces", "Rotate building and move entrance").
- A drag is many commands with one `mergeKey` (`drag:<ids>`); `seal()` on pointer up ends the step.
- A command that returns the same document is a no-op (no undo step).
- 200 steps. History is per editing session; it is not saved.

Builder 1 writes the document operations as pure functions in `src/core/editor/ops.ts`
(`addPiece, movePieces, rotatePieces, duplicatePieces, deletePieces, setPieceProps, ...`) and wraps
them as commands; builders 2 and 3 add theirs the same way in their own files.

What `src/core/editor/` exports (done, all pure, plan frame, by id):

- `ops.ts`: `newPieceId(doc)` / `newPieceIds(doc, n)` (`p<n>`), `addPiece(s)`, `deletePieces`,
  `movePieces(doc, ids, dx, dy)` (pod, rug and pergola riders move along; clamped to the plan's
  0..99), `rotatePieces(doc, ids, by)` (about the group's box, keeping its centre; there and back is a
  no-op), `duplicatePieces(doc, ids, dx, dy)` -> `{ doc, ids }`, `setPieceProps(doc, id, { kind, w, h,
  rot, chairs })`, `setRoomFloor(doc, roomId, floor)`, hit tests `pieceAt(doc, tile)` (a piece in a pod
  wins over the pod), `piecesIn(doc, rect)`, `roomAt(doc, tile)`, `ridersOf`, `boxOf`.
- `commands.ts`: `moveCommand(doc, ids, dx, dy, mergeKey?)`, `rotateCommand`, `deleteCommand`,
  `addCommand(piece)`, `propsCommand`, `floorCommand`, `loadCommand(doc, label)`,
  `duplicateCommand(doc, ids)` and `pasteCommand(doc, clip, at)` (both return the new ids before
  running), `dragKey(ids)`, `piecesLabel(doc, ids, verb)` ("Move desk", "Move 3 pieces").
- `selection.ts`: `selectIds(sel, ids, mode)`, `pruneSelection`, `selectAllPieces`, `selectedPieces`.
- `clipboard.ts`: `copyPieces(doc, ids)` -> `Clip`, `pasteClip(doc, clip, at?)` (fresh ids; without a
  target each paste lands one tile further on).
- `snap.ts`: `planPoint(transform, wx, wy)` (fractional world -> fractional plan, any orientation),
  `snapTile`, `centredOrigin(at, w, h)`, `blockedTiles(doc)`, `wallSnap(doc, rect)`.
- `live-check.ts`: above.

## 6. Per-project layouts

**Project key** (`project-key.ts`): a project is the working folder its sessions run in.
`projectKey({ cwd, name }, ignoreCase)` = `<last folder name, slugged>-<11-char hash of the
normalised path>` (`shop-0k3j...`); with no folder known, `<name>-n<hash of the name>`. Stable,
file-name safe (`/^[a-z0-9][a-z0-9-]{0,63}$/`), tells two `app` folders apart, and never writes the
full path anywhere (the folder name is already shown in the office). `ignoreCase` is true on Windows
and macOS. The key is computed on the server, which knows the cwd (`LiveSource` already reads it),
using the real path. `default` is the global default's key; project keys always end in `-<hash>`,
so they never equal it.

**Files**:

```
~/.bullpen/
  layout.json            version 2, the old global layout; read-only now, seeds the default
  layouts/
    default.json         the global default office (v3)
    <project-key>.json   one per project (v3)
```

**API** (`src/server/layouts-api.ts`, wired in `server.ts`), same rules as `/api/config`: the
session token in `X-Bullpen-Token`, an allowed `Origin` when sent (any other origin, including
`null`, is 403), bodies over 256 KB 413, bad JSON 400, invalid or unusable document 422 (`validateDoc`
on every write), and every read validated again (a tampered or invalid file is 204 and left out of
the list). Keys must match the pattern (404 otherwise) and the resolved path must stay inside
`layouts/` (the store throws). Writes go to a temp file and are renamed into place. At most 200
saved layouts (409 for a new one past that).

| Method | Path | Result |
|---|---|---|
| GET | `/api/layouts` | 200 `[{ key, name, updated }]` |
| GET | `/api/layouts/<key>` | 200 doc, 204 none. `default` falls back to a usable migrated `layout.json` |
| PUT | `/api/layouts/<key>` | 204, or 400 / 404 / 409 / 413 / 422 |
| DELETE | `/api/layouts/<key>` | 204 (also when absent) |

Every save and delete is broadcast to open pages: `{ type: 'layout', key, doc | null }`
(`ServerMessage`). The page ignores it until builder 4 wires the layout manager. The old
`/api/config/layout` stays for now; builder 4 stops using it, builder 5 removes it once nothing reads it.

**Which layout the page shows** (builders 4 and 5):

1. The server tells the page its **workspace project** when it has one: the extension passes its
   first workspace folder (real path) to `startServer({ project })`; the CLI gets `--project <dir>`
   (default: none). `hello` gains `project?: { key, name }`; session events gain `projectKey`.
2. The **active project** = the one the user pinned in the layout manager (remembered in
   `localStorage`) > the workspace project > the project of the most recently started lead session
   > none.
3. The page loads `/api/layouts/<active key>`; on 204, `/api/layouts/default`; on 204, the shipped
   office (`defaultDoc()`). A `layout` broadcast for the active key (or `default` while it is the one
   in use) re-applies it through `office-reset` (everyone re-seated, as today).
4. Saving from the editor writes to the active project's key; "Save as default for all projects"
   writes `default`; "Use the default" deletes the project's file.

## 7. Migration from version 2

`migrate.ts`: `migrateV2(layout, shell = MAIN_SHELL)` builds a version 3 document from the shell in
code and the file's furniture and room floors: plan frame = today's world frame, orientation 0, room
types from today's names, back-wall windows as north edges of the top row, piece ids `p1..pN`, room
ids from names. `migrateSavedV2(doc)` reads a saved file: usable v2 to v3, a v1 or other-building file
to the existing `OutdatedLayout` marker (the page shows the default office and says why), junk to null.
`defaultDoc()` is the shipped office as a document.

**The shipped office renders through the new model tile for tile**: `docPlan(defaultDoc())` deep-equals
`MAIN` (bar the `building` label), and the same holds for a repainted v2 layout and the tiny test office
(`test/layout-doc-world.test.ts`).

## 8. Shared interfaces for the UI

`src/web/editor/api.ts` (types only): `EditorApi` (doc, run, seal, selection, select, issues,
transform, snap, say, redraw), `ToolPointer` (plan tile, fractional position, picked piece id,
modifiers), `Tool` (id, label, shortcut, activate/deactivate, down/move/up/keydown, draw). Builder 1
implements `EditorApi` and the pointer pipeline (canvas pixel -> world tile via `LayoutProjection` ->
plan tile via `transform().toPlan`); builders 2 and 3 implement `Tool`s; builder 4 builds the toolbar,
inspector and panels on `EditorApi` alone.

**Added by builder 1 (additive):** `EditorControls extends EditorApi` in `api.ts`, implemented by
`EditorController` (`src/web/editor/editor.ts`): `status`, `undo`/`redo`/`canUndo`/`canRedo`/
`undoLabel`/`redoLabel`, `copy`/`cut`/`paste(at?)`/`duplicate`/`remove`/`rotate(90|180|270)`/
`nudge(dx, dy)` (plan frame)/`selectAll`/`deselect`, `register(tool)`/`setTool(id)`/`tool()`,
`pieceName(id)`, `issuesOf(id)`, `load(doc, label)` (one undo step), `reset(doc)` (new session),
`markSaved`/`dirty`, `onChange(fn)`, `pointerDown/Move/Up(p)` and `keydown(e)` (the active tool
first, then the editing keys of `edit-keys.ts`: Ctrl+Z, Ctrl+Shift+Z, Ctrl+Y, Ctrl+C/X/V/D/A, Delete,
Backspace, arrows (Shift: 5; they move the way it looks on screen, whatever the building's turn),
`Q` and `.`, Esc deselects and returns false when nothing was selected). The select tool is built in
(`select-tool.ts`). `toolPointer(projection, doc, transform, px, py, keys)` (`pointer.ts`) is the
pointer pipeline; `drawEditorOverlay` and `planPolygon` (`overlay.ts`) draw issues, the selection, a
placement ghost and give tools their `poly`. `snap.pieces` (pull flush to a wall on drop) is off by
default because clearance rules often want the one-tile gap; `snap.walls` is on.

**Interim store** (`src/web/editor/doc-store.ts`, builder 4 replaces it): `DocStore { load(); save(doc) }`;
`LEGACY_STORE` loads the migrated v2 layout (or `defaultDoc()`), saves v3 to `/api/layouts/default` and,
when `asV2(doc)` can express it (the shipped building, nothing turned), the v2 layout too so the live
office follows. `importDocText` (v3, or v2 migrated), `docJson`, `exportDoc`. `LayoutEditor` takes a
`DocStore` as its second constructor argument.

**Test mode** ("Try it"): `applyPlan(docPlan(draft))` through `office-reset` while the editor stays
open, so agents walk the draft at once; leaving test mode re-applies the saved layout. Only a draft
with no errors can be tried (builder 4 UI, builder 5 `applyDoc`).

**Keyboard** (builder 4 owns the map, tools declare their key): V select, B footprint, R room, W wall,
D door, N window, F floor paint, P place furniture, E entrance, Space+drag pan; Ctrl+Z / Ctrl+Shift+Z
(Ctrl+Y) undo/redo, Ctrl+C / Ctrl+V / Ctrl+D copy, paste, duplicate, Delete, arrows nudge (Shift: 5),
`Q` / `.` rotate selection left/right, Ctrl+A select all, Esc cancel then deselect, `?` help, T test
mode, Ctrl+S save.

## 9. Builders: ownership and order

Each builder works on its own branch from `editor/foundation` and only edits the files it owns.
Shared files are edited by their owner only; anyone else asks the owner (or adds a one-line hook
the owner reviewed). `src/core/layout-doc/*` and `src/web/editor/api.ts` are frozen: changes are
additive exports only, made by builder 1, announced to the others.

| # | Builder | Owns (new or edited) | Delivers |
|---|---|---|---|
| 1 | Editor core | `src/core/editor/` (ops, selection, clipboard, snap, live-check), `src/web/editor/editor.ts` (EditorApi, pointer pipeline, select tool), `src/web/layout-editor.ts` (rewritten onto LayoutDoc), retires `src/core/layout-draft.ts`; additive changes to `src/core/layout-doc/` | Document ops as commands, multi-select (click, shift, rubber band), clipboard and duplicate with fresh ids, snap, debounced live validation, issue messages without world coordinates |
| 2 | Building tools | `src/core/editor/building-ops.ts`, `src/core/editor/polygon.ts`, `src/web/editor/tools/{footprint,room,wall,door,window,floor,entrance}.ts` | Footprint draw and resize (rect and polygon), building orientation picker with the entrance moved onto the new street side (`streetEdge`) in one batch, rooms (create, name, type, resize, delete), wall runs (draw, erase, kind), doorways, windows, floor paint |
| 3 | Furniture | `src/core/pieces.ts`, `src/core/catalog.ts` (labels, tags, search, `FacingSprites` per kind), `src/core/clearance*.ts` (rotation-aware fronts), `src/web/iso-furniture.ts` (sprite choice via `spriteFor`), `scripts/gen-*-sprites.ts` and their sprite outputs, `src/web/editor/tools/furniture.ts` | Searchable catalog, placement ghost, 4-way rotate, new back and side sprites (art list from `fallback: true`), clearance checks that respect `rot` |
| 4 | UI/UX | `src/web/editor-ui/` (toolbar, inspector, shortcuts, onboarding, templates picker, layout manager, help), `src/web/layout-io.ts` (v3 export and import), `src/web/layout-panel.ts` (retired or folded in), `src/web/layout-editor.css`, `src/web/index.html`, `src/core/templates/`, `src/web/layouts-client.ts` (/api/layouts), the editor's lines in `src/web/main.ts` (at most a few) | Toolbar, inspector (piece, room, building), keyboard map, first-run onboarding, templates (blank, the shipped office, two or three more), per-project layout manager (pin, save as default, reset), test mode, JSON export/import of v3 (v2 files migrated on import) |
| 5 | Integration | `src/core/building.ts` (live frame, `applyDoc`), `src/core/plan-grid.ts`, `src/web/iso-proj.ts` and every `COLS`/`ROWS` user (21 files), `src/web/street-layout.ts`, `src/web/site-garden.ts`, `src/web/camera-frame.ts`, room-name lookups (about 35, to `type`), `src/web/office-reset.ts`, `src/web/audio/anchors.ts`, x-ray, room signs, west-wall windows in `iso-shell`; server side of the active project (`sources.ts`, `server.ts` hello, `cli.ts --project`, `extension/src/extension.ts`); `test/helpers/random-doc.ts` and fuzz tests | Everything derived from the plan works on any valid document and orientation; random-layout fuzz (valid generated documents: every seat and slot reachable, no crash in derivation, sign placement, street and garden in bounds, camera frames the building) |

`src/web/main.ts` must not grow: builder 4 adds at most a few wiring lines; everything else goes into
modules. Other branches are changing `src/core/floors/main.ts` (lockers and archive rows) and the boss
and character code: nobody here edits them beyond what a merge needs.

**Merge order** (each rebases on the one before and keeps all gates green):

1. `editor/foundation` (this).
2. Builder 1, editor core: everyone else's tools sit on it.
3. Builder 5, integration: the live frame and derived-from-plan work is independent of the tools, and
   must land before anything can turn or resize the building on screen. Can be developed from day one.
4. Builder 3, furniture.
5. Builder 2, building tools (needs 5 to show turned and resized buildings).
6. Builder 4, UI/UX, last: it wires everything and owns the few `main.ts` lines.

Gates before every commit: `npx tsc --noEmit`, `npx vitest run --maxWorkers=4`,
`npx tsx scripts/render-sprites.ts`, `npx vite build`.

## 10. Decisions for the client

1. **Active project switching**: pinned > workspace > most recent session (above). Should the office
   follow the most recently active project automatically when sessions from several projects run at
   once, or stay on the first until the user switches? Recommended: stay (no re-seating churn).
2. **Courtyards**: footprints with holes are refused for now (renderer and walls assume none).
3. **Hidden windows**: windows on walls the camera looks through are allowed with a warning, not drawn.
4. **Building size limit**: 64 tiles a side. Larger needs a performance pass on the renderer.
5. **Old global layout**: the v2 `layout.json` seeds the global default and is never written again;
   it can be deleted after a release or two.
6. **Mirrored art**: pieces with a front-only sprite are shown front-on when turned away (a stand-in)
   until back and side sprites are drawn; which kinds get new art first is a priority call.
