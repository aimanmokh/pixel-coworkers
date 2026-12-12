# The living office

Every room and every meaningful piece of furniture gets used, and where someone goes says what
their agent is doing. This page is the audit (before and after) and the plan the code follows.

Code: `src/core/affordances.ts` (what furniture offers), `src/core/routes.ts` (which events and
which hours send people where), `src/web/character-use.ts` (poses, errands, lunch),
`src/web/commute.ts` + `src/web/bus-stop.ts` (hires by bus). Tests: `test/affordances.test.ts`,
`test/routes.test.ts`, `test/errand.test.ts`, `test/commute.test.ts`.

## 1. Audit of the default floor

"Dead" = drawn, but nobody ever used it. Before = `feat/m1-trust-readability` at 0e7333d.

| Room | Furniture | Before | After |
|---|---|---|---|
| Engineering | desks | edit/write, notes, idle, sleep | same |
| | file cabinet | every Read | Read (takes turns with the library bookcases) |
| | terminal | every Bash | Bash that is not a test or a build |
| | whiteboard spot | plans/todos | plans/todos **and test runs** (the build light hangs there) |
| | lockers | **dead** | arrival: drop the bag after hanging the coat |
| | water cooler | **dead** | thinking 12 s or longer; morning sips; a break option |
| Server room | 4 racks, cooling cabinet | **dead, room never entered** | builds, dev servers, docker, deploys, migrations |
| Library | wall shelf | Web, Skill | Skill (holding a book); Web now goes to the kiosk first |
| | 2 bookcases | **dead** | Read (every other read), Skill, browsing break: reach, then leaf through a book |
| | reading nook (3 armchairs) | **dead** | thinking 30 s or longer; second half of the browsing break (sat reading) |
| | study desks | hire overflow seats | same |
| Archive | check-out desk | compaction | fallback when there are no filing rows |
| | 2 filing rows | **dead** | compaction: carry the box to the rows, file it |
| Boss | boss desk | turn-end report, questions | same, and the dog greets whoever reports |
| | dog bed | the dog | same |
| Canteen | coffee counter | coffee | coffee, sooner in the morning (7 to 11) |
| | 3 canteen tables | snack break, hire overflow | lunch at real lunchtime (12:00 to 13:30), afternoon snack; the dog begs |
| | fridge | **dead** | lunch: fetch lunch, carry it to a table |
| | snack machine | **dead** | after a compaction the next break is a snack run; also now and then |
| | recycling bins | **dead** | the wrapper goes in the bin after lunch or a snack |
| Terrace | 2 bistro tables | break in any weather, day or night | dry daylight only (8 to 20); rain empties it mid-break |
| Lobby | revolving door | in and out | same; hires now come from and go to the bus stop |
| | reception | **dead** | arrival: sign in |
| | kiosk | Browser | Browser and Web |
| | coat racks | arrival | arrival (hang) and leaving (take the coat down) |
| | waiting sofa | **dead** | break: a magazine on the sofa |
| Huddle pod | huddle table | hire seats | hire seats; the lead briefs inside (every other delegation) |
| Mail & print | pigeonholes | MCP, notices | MCP (takes turns with the sorting counter), notices |
| | sorting counter, parcels | **dead** | MCP tools |
| | printer | publish | same |
| | bins | **dead** | after a snack, when nearer |
| Game lounge | ping-pong | solo break | **pairs only**: the second idle lead is asked along; players face across the table |
| | 2 arcades | break | break, more in the afternoon and evening |
| | TV + sofa | **dead** | watch TV from the sofa, facing the screen (afternoon and evening favourite) |
| | 2 beanbags | **dead** | lie back with the phone; a nap when the context is 90% full |
| Boardroom | long table | hire seats | hire seats; the lead briefs from the head of the room (every other delegation) |
| Studio | easel | design | design (takes turns with the drawing desk and the swatch shelf) |
| | drawing desk | **dead** | design |
| | material shelf | **dead** | design: pick swatches |
| | studio table | hire seats | same |
| Street | bus stop | the bus pulls up, nobody gets off | hires step off and walk in; finished hires wait under the shelter and board |

Dressing on purpose (no use): plants, planters, floor lamps, rugs, the logo wall, credenzas, book
stacks, coffee tables, TV stands. A test fails if a furniture kind on the default floor is neither
used nor on that list, and if any room has nothing to do in it.

## 2. The affordance table

`AFFORDANCES` in `src/core/affordances.ts`, keyed by use station. Each entry has:

- `kinds`: the furniture kinds that offer it (by kind, so it follows layout changes and new pieces);
- `sides`: where people stand, in order (front, right, left, back, inside a pod, two tiles off a
  long table's end); spots are worked out from the piece's footprint;
- `perPiece`: how many at once per piece;
- `look`: what hands and body do there (`browse-book`, `watch-tv`, `file-box`, `lie-back`...);
- `perch`: sat on the furniture itself (sofas, beanbags, armchairs): they stand beside it, then
  settle onto it, turned to face away from it (TV watchers face the TV).

Spots are filtered at plan time (`building.ts`): reachable from the door, never on a chair, a desk
seat, a tool station's slot, standing room or a doorway, and never shared between two stations.
People claim spots through the existing `Reservations`; when a spot is full, the next person
queues nearby, but never in a doorway (new `noLine` rule). Breaks only pick stations with a free
spot (`Reservations.hasFree`), so nobody queues for a beanbag.

## 3. What sends people where

Work (`WORK_ROUTES`, first match wins; candidates take turns; falls back to the director's station):

| Event | Goes to |
|---|---|
| Bash running tests | whiteboard and build light |
| Bash build / serve / dev / docker / deploy / make / migrate / ssh | server room racks |
| other Bash | terminal |
| Read, Grep, Glob | file cabinet, library bookcases |
| WebFetch, WebSearch | kiosk, library shelf |
| Skill | library shelf, bookcases |
| MCP | mail pigeonholes, sorting counter |
| design tools | studio easel, drawing desk, swatch shelf |
| compaction | filing rows (carrying the box) |
| Agent (delegation) | boardroom head, huddle pod |
| thinking 12 s or more | water cooler; 30 s or more: reading-nook armchair |
| turn end | report at the boss desk (unchanged); the dog comes to greet |
| waiting on you | hand up where they are (unchanged); the dog keeps them company |
| teammate message | walk to the peer (unchanged) |

Idle (`BREAKS`, weighted pick, leads only, after 40 s idle and at most every 4 min):
ping-pong (pairs only), arcade, TV, beanbag, lunch (12:00 to 13:30, weight 30), canteen snack,
snack run (weight 40 right after a compaction), terrace (dry daylight only), browsing the books
then reading in the nook, a magazine in the lobby, the water cooler. The afternoon slump
(14:00 to 17:30) favours the game lounge; evenings favour the TV and arcade; a worn-out agent
(context 90%+) favours the beanbags. Each person also has a favourite break (from their session
id), chosen 2.5 times as often, so the same session keeps the same habits.

Daily rhythm: arrival is reception, coat rack, lockers, desk. Coffee comes round twice as often in
the morning. Lunch: seven in ten leads fetch lunch from the fridge, eat at a canteen table and bin
the wrapper; the rest go out for 45 minutes. Leaving: coat off the rack, out through the lobby.
Work always comes first: any real event cancels the errand on the spot.
A long idle spell is not one long nap: a dozing lead gets up for a break half as often as one
awake at the desk, then dozes off again; a ping-pong invitation wakes them. Small talk needs at
least one sociable person (a per-session trait), so quiet pairs just get on with it.

## 7. How it was checked

Live mode against a private `--root` with four idle sessions (one at 92% context), page time
sped up 10x, screenshots at 3x zoom: `?hour=15` (TV watcher sat on the sofa facing the screen,
seen from behind; a lead sat on a beanbag with the phone; canteen snack; library browsing),
`?hour=12.5` (canteen at lunch), `?hour=21&weather=rain` (terrace empty, library and nook in
use), and the demo at `?hour=10` for the bus (hires stepping off and walking up the forecourt,
finished hires queueing under the shelter).

## 4. Hires by bus

`Commute` (`src/web/commute.ts`) behind a small interface:

```ts
interface BusStop {
  doorsOpen(now: number): boolean; // a bus stands at the stop with its doors open
  call(): void;                    // ask for a bus (no-op while one is coming)
  readonly door: Point;            // where people step on and off
  readonly queue: readonly Point[];// waiting spots, under the shelter first
  readonly route: readonly Point[];// bus door to office door, bus end first
}
```

`src/web/bus-stop.ts` builds it from today's `traffic.ts` (doors open 0.3 to 2.4 s into the bus's
2.6 s stop). New hires ride in hidden, step off a few at a time (all within 2.4 s), walk the
pavement and the forecourt and come in through the revolving door. A finished hire walks out to
the shelter, waits in their own spot (spilling along the pavement), and boards the next bus; if
no bus has come for 20 s, the stop calls one. To switch to the street's own bus API, only
`bus-stop.ts` changes.

## 5. Poses added

`sit-read`, `sit-phone` and `sit-drink` (previously "wished for" and falling back to `sit`) and
`read-book` (standing, leafing through a book), plus a `book` prop. All four are data in
`src/web/sprites/people/specs.ts`, reusing existing arms and legs.

## 6. Known gaps

- The boss never leaves the desk (rounds, whiteboard, phone calls need the boss as a walking
  person, which the renderer draws as a fixed figure).
- The bus only stands 2.6 s; with a big batch the last hires step off just as it leaves. The
  street's "hold doors" API would fix it.
- Waiting on you keeps the hand up at the desk rather than walking to the water cooler or the
  lobby sofa: the raised hand at the desk is the clearest signal and the dog already comes over.
- The server-room door card swipe waits on the door sprite from the Engineering zone.
