# Ring Diagram

Module `modules/ring-diagram` (0.152.0-foundation.4). A round hub in the middle and points around a ring; the hub and every point are containers (drop any widgets in them). References: a green "top five" figure (cards around a ring cut into arcs, a grass globe and a big figure in the middle) and a blue "five problems" figure (icon markers on a thin open ring, the text outside).

## Settings

Content

- **Hub and points**: one row per part. The first row of a new widget is the hub (its role, kept in a hidden field); the others are points: name (panel and Structure), color (its arc, its marker, its side line in the list; empty: greens in turn) and marker icon (Markers layout). **Add point** adds a point that starts like the first ones (`get_new_item_elements()`: never a copy of the hub). Hub picture and its description.
- **Layout**: **Cards** (cards around a ring cut into one arc per point) or **Markers** (an icon marker on a thin ring for each point, the text outside, right-aligned on the left, left-aligned on the right, centred at the top and bottom). **Arrangement**, per screen size: around the ring, or a list under the hub (the default on phones). **First point at** (degrees: 0 right, 90 bottom, -90 top) and **Spread over** (360 all around; less: an open ring with the first and last points at its ends; empty: all around for cards, 250 for markers).

Style

- **Ring**: size and height (per screen size), width (9 px cards, 2 px markers), gap between arcs, color, a thin line inside.
- **Hub**: size (per screen size), color and a second color (a gradient), text color (headings and text that keep the site's colors take it), halo and its color.
- **Points**: width (per screen size); cards: how far they stand out of the ring, background, frosted glass, border, corners, padding, shadow; markers: size, background, icon color, space to the text; pointing at a point lights its arc.
- **Reveal animation**: at the top, its own entrance: the ring draws itself and the points come in one by one, or everything grows out of the hub; the first time or every time; duration. In a list the hub and the points rise in.

## Phones and tablets

The **Arrangement** values are sets of CSS variables (`--rf-rd-*` in `assets/scss/frontend.scss`) written per screen size by the panel, so the list on phones and the ring on larger screens need no media queries of their own and show in Edit Mode as soon as they are chosen. `ring` sets the variables back to `initial`, so a list set on a larger screen does not stay on a smaller one that is set around. In a list: the hub on top, then the points the whole width, cards with their color at the side, markers beside their text down a line. Defaults: around on computers and tablets (smaller ring, hub and points), a list on phones. A tap lights a point as pointing does.

## How it works

Every point's place is CSS: `left: calc(50% + cos(var(--a)) * radius)`, the same for `top` with `sin()`; the body stands out by `--rf-rd-out` of its own size (`translate`). PHP (`geometry()`, `arc()`, `side()`) and `content_template()` give each point its angle, side and color, and draw the ring's arcs (SVG, radius 50, strokes not scaled). The script (`assets/js/frontend/handlers/ring-diagram.js`, the shared animejs) only plays the entrance and lights the arcs: without it the diagram is complete. In the editor the entrance plays when it is chosen, not every time the widget is drawn again.

Check: `node scripts/check-ring-diagram.mjs --site DIR --port N` (desktop, tablet and phone; Edit Mode).
