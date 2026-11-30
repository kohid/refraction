# Before and After (0.150.0)

Widget `refraction-before-after` (module `modules/before-after`): the After picture underneath, the Before picture over it cut at the divider (`clip-path`), and a handle on the divider.

## How it is built

- **Direction per screen size.** Content > Split and handle > Direction (responsive) writes custom properties on `.rf-ba`: `--rf-ba-h` / `--rf-ba-v` (1 or 0), `--rf-ba-flow` (row / column, for the labels), `--rf-ba-cursor`, `--rf-ba-touch` (the scroll direction left to the page on touch screens) and `--rf-ba-turn` (the handle icon turns 90deg when vertical). The stylesheet places the cut, the divider, the handle, the labels and the hint from those flags with `calc()`, so the layout can change between screen sizes with no script and the editor shows each screen size as it is set.
- **Position.** `--rf-ba-pos` (0% to 100%) is where the divider is. The server prints the desktop starting position; the script (`assets/js/frontend/handlers/before-after.js`) reads `--rf-ba-start` (the responsive Starting position) on load, on resize (until the visitor moves it) and in the editor when a setting changes.
- **Moving it.** Pointer events with pointer capture: drag anywhere (default), drag the handle only, follow the mouse ("pointing"), or click to jump. Touch always drags. The handle is a `role="slider"` with `aria-valuenow` and `aria-orientation`; arrows move 2, Page Up / Down 10, Home / End to the ends.
- **Entrance.** Sweep (to 92, 8 and back), nudge (14 either side) or reveal (from all Before to the starting position), played when 45% of the widget is in view, every time it comes back into view (0.151.0: it returns to its first frame once fully out of view; Play: Only the first time keeps it to one), with animejs `animate()`; skipped with `prefers-reduced-motion`, stopped when the visitor moves it.
- **Labels** fade (`is-covered`) when the divider covers their side (under 12% / over 88%). Labels: always, on hover (and keyboard focus), or hidden (`rf-ba-labels-*` on the widget). Handle shapes: `rf-ba-handle-*`.

## Check

`node scripts/check-before-after.mjs --site DIR --port N`
