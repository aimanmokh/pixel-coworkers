# Changelog

## 0.8.0 (unreleased)

- One irregular, isometric office floor with real rooms, low walls, a terrace and the street outside.
- New furniture, floors and walls in one palette; a round glass meeting pod; an office dog.
- People: raised hand and worried face when they need you, team colours and badges, the boss as a
  full person, idle breaks (ping-pong, arcade, snacks, terrace).
- Keyboard camera (`+` `-` `0` `1` `N`), fit-to-screen zoom, status kept in short editor panels.
- Walk as Boss (`B`): walk the office yourself with clicks or WASD / arrows, the camera following;
  `E` next to an agent opens their record (or answers one waiting on you), sits you at your desk,
  or uses the coffee, the whiteboard or a sofa. Local only.
- Scene settings (gear button by Radio): time of day (Auto, Dawn, Day, Dusk, Night or any hour),
  time speed (a day in 24, 12, 6 or 2 minutes), weather and season, with Reset to Auto. Remembered
  per machine; URL previews still win. One scene clock now drives lighting, the street, the office
  day and the sound.
- Roster portraits: each person in the side panel (leads and helpers) shows their own pixel head and
  shoulders, from the active character pack when one is on, with the status as a pip on the corner;
  the follow drawer and its minimised bar show it too.
- Chat bubbles (in the Scene settings): Always (the default) shows everyone's bubble in full at
  every zoom without hovering, laid out clear of each other, the controls and the screen edges;
  Auto is the zoom-based behaviour; Important only keeps full bubbles for leads, people waiting on
  you and whoever you point at. The followed person always gets a full bubble. Long messages are
  never cut or paged: the bubble grows taller and stays up long enough to read, and only a bubble
  with no room left scrolls its own text slowly.
- Privacy: secrets split across redaction chunks no longer leak; more secret shapes are caught.
- Reliability: quiet sessions resume where they stopped instead of replaying; a restarted server is
  reported clearly; slow clients no longer pile up messages; hook settings are written atomically.

## 0.7.0

- First editor extension build (bottom panel view) and the top-down office.
