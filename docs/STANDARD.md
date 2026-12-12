# The Bullpen standard

Treat Bullpen the way Rockstar treats GTA VI: obsessive attention to detail. Every change to art, layout, lighting, UI or behaviour is held to this list before it is committed.

## The world

1. **Every object has a reason, a state and a reaction.** It has an idle state, an in-use state and an aftermath (a mug left behind, papers piled up, a light still on). Nothing is pure decoration.
2. **Zero tolerance for visual faults.** No clipping into walls or glass, no floating objects, no wrong draw order, no stray pixels, no misaligned rows, no broken lines. Check at 3x zoom, by day and by night, before every commit.
3. **One consistent world.** One scale (a person is 1.75 m), one light direction (top-left), one outline rule, one palette logic.
4. **Continuity.** What agents did leaves traces for a while, and the world resets believably (overnight cleaning, morning arrival).
5. **Time and weather touch everything.** Day and night, lunch hour, rain and snow, the seasons.
6. **Secondary motion keeps it alive.** Blinking LEDs, coffee steam, screen flicker, swaying leaves, small fidgets. Keep it subtle, never noisy.
7. **Detail never hides the point.** People, their status and "needs you" always read first.
8. **No "good enough".** If something looks slightly off, fix it, and say what you checked.

## Agent behaviour

- **Every room and object has a reason to be used.** A use has a lead-in (walking there, reaching), the use itself (a fitting pose and duration) and an aftermath (a book left out, a cup on the table, the TV still on for a while).
- **Bodies are believable.** People never stand inside furniture or walk through it. Pairs face each other: ping-pong players across the table, sofa watchers toward the TV. Queues form naturally.
- **Behaviour carries meaning.** Where someone goes tells the user what their agent is doing.
- **There is a daily rhythm.** Arrival at the coat rack and lockers, morning coffee, a lunch rush at real lunchtime, an afternoon slump in the game lounge, evening departure. Weather changes plans: nobody uses the terrace in the rain.
- **Work comes first while a session is active.** Breaks happen when an agent is idle, so the office never turns into chaos.

## How it is checked

- Tests, typecheck, sprite validation and the production build pass before every commit.
- Visual checks run at fit zoom and close up, at `?hour=13` and `?hour=21`, and with `?weather=rain` where weather matters.
- Expert review (art direction, pixel art, isometric and scale, colour and lighting, interior design, architecture) and zone "attention to detail" audits are rerun after each big round. Their reports live in `docs/review/` and `docs/JUDGE-REVIEW.md`.
