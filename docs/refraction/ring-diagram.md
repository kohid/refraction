# Ring Carousel

Module `modules/ring-diagram`, widget `refraction-ring-diagram`. Added in 0.152.0-foundation.4 as Ring Diagram; renamed Ring Carousel in foundation.10, when it became a carousel. The widget name stays the same, so saved pages keep working.

Points sit around a ring. The round hub in the middle shows the current point's container: drop any widgets in it. A new widget starts with Point 1 in the hub. Each point on the ring is a button. It shows its number, an icon or a picture, and its name. Choosing a point puts its container in the hub, and its arc is drawn thicker.

References: a green "top five" figure (cards around a ring cut into arcs) and a blue "five problems" figure (markers on a thin open ring, the names outside).

## Settings

Content

- **Points**: one row per point; each has its own container in the Structure, under the widget.
  - Name: by the point, and in the panel and Structure.
  - **On the ring**: its number, an icon or a picture.
  - **Picture in the hub** (0.152.2): while the point is current, the hub shows a picture under its content: its own **Hub picture**, or, when that is empty, its picture on the ring. Any mark on the ring goes with it (number, icon or picture). A point without one shows the hub's own background.
  - Color: its arc and its marker. Empty: greens in turn.
  - **Add point** adds a point that starts like the first ones (`get_new_item_elements()`).
  - Hub picture and its description: these fill the hub under the content.
- **Carousel**, read by the script (nothing is drawn again when these change):
  - **Start at point**.
  - **Play by itself**, with time per point and pause while pointed at. It also waits while focused, off screen or in a hidden tab. It never plays in the editor or for visitors who ask for less motion.
  - **Content changes with**: Fade, Slide up, Zoom or At once, plus the change duration.
  - **Turn the ring to the current point**: to the top, right, bottom or left, the shorter way. This works around the ring only, not in a list.
  - **Names by the points**.
  - **Previous and next arrows**: under the ring.
- **Layout**:
  - **Cards**: cards around a ring cut into one arc per point.
  - **Markers**: a round marker on a thin ring for each point, with the name outside it, facing away from the hub.
  - **Arrangement**, per screen size: around the ring; a list (the default on phones: the hub a card, the points chips under it); or **the circle, the points under it** (0.152.3: the ring and the round hub kept, the points a row of chips under the ring that work the carousel).
  - **First point at** (degrees: 0 right, 90 bottom, -90 top).
  - **Spread over**: 360 means all around. Less gives an open ring.

Style

- **Ring**:
  - size and height, per screen size;
  - **Arc thickness**, per screen size (empty: 9 px for cards, 2 px for markers);
  - **Current point's arc thickness** (Cards; 16 px);
  - gap between arcs, color, and a thin line inside.
- **Hub**:
  - size, per screen size;
  - **Space around the content**, as a % of the hub;
  - **The point's container fills the hub** (0.152.4; inside the space around the content), so its own settings (Justify Content, Align Items, padding) place what is in it: at the top, the middle or the bottom. This replaced the Content position setting of 0.152.3;
  - **Background** (0.152.2): the Container's own background settings, Color or Gradient (two colors with their locations, Linear or Radial, angle or position); a green gradient by default. Hub colors saved before 0.152.2 are carried over (`migrate_settings()`).
  - **Background Overlay**: color or gradient, opacity, blend mode; over the background and the points' hub pictures, under the content;
  - **Hub picture changes with**: Fade, Zoom, Slide (the way the points go), Blur or At once, and its duration (how the content changes stays in Content > Carousel);
  - text color: headings and text that keep the site's colors take it;
  - halo and its color.
- **Points**:
  - width;
  - cards: how far they stand out of the ring, and the Container's box settings (0.152.2): Background (Color or Gradient), Frosted glass, Border, Border Radius, Box Shadow and Padding. The current card has an outline in its point's color over them. Card settings saved before 0.152.2 are carried over;
  - markers: size, background, icon color, space to the name;
  - pointing at a point dims the other arcs.
- **Reveal animation**: at the top, its own entrance (None by default since 0.178.0). Either the ring draws itself and the points come in one by one, or everything grows out of the hub.

## Using it

- **Click or tap** a point, or use the **arrows**.
- **Keys** work on a focused point: ←/→/↑/↓ move to the previous or next point, and Home/End go to the first or last. The focus moves too.
- **Swipe** sideways on the hub (touch).
- Points are buttons with `aria-pressed`. The widget is a region with `aria-roledescription="carousel"`. Hidden containers are `visibility: hidden` and `aria-hidden`.
- In the editor, the row chosen in the panel shows in the hub (`activeItemIndex`). Start at point, the change effect and the ring's turn show as soon as they are set.

## Phones and tablets

The **Arrangement** values are sets of CSS variables (`--rf-rd-*` in `assets/scss/frontend.scss`). The panel writes them per screen size, so neither the ring nor the list needs a media query, and Edit Mode shows them at once. `ring` sets every variable back to `initial`.

With **the circle, the points under it**, the orbit gets room for the ring at its top (`--rf-rd-orbit-pt`), the ring and hub are centred in that room (`--rf-rd-cy`, `--rf-rd-hub-y`), and the points are the same chips as in a list, under it.

In a list, the hub becomes a rounded card the whole width, on top. The points sit under it as a row of chips (picture, icon or number, and name), wrapped and centred, at least 40 px high. The arrows sit under them. Tablets (820, 1024) stay around the ring with a smaller ring, hub and points.

## How it works

- **Placement is CSS.** Every point is placed with `left: calc(50% + cos(var(--b)) * radius)`, and the same for `top` with `sin()`. Here `--b` is the point's angle `--a` plus the ring's turn `--rf-rd-turn`, which the script animates. The SVG ring is rotated by the same turn.
- **PHP and the editor template draw the same thing.** PHP (`geometry()`, `arc()`, `side()`) and `content_template()` give each point its angle, side and color, and draw the arcs.
- **The hub holds every container.** `.rf-rd__panels` holds one `.rf-rd__panel.rf-rd__slot` per row, in row order, stacked in one grid cell. Only the current one is visible. The editor view puts each child into its slot (`attachBuffer`).
- **Widgets from foundation.4 to .9** have a first row with the hidden role `hub`. That row gets a hidden slot (`.rf-rd__panel--retired`, `data-index="-1"`), so its container is kept but not shown. Every other row is a point.
- **The script** is `assets/js/frontend/handlers/ring-diagram.js`, using the shared animejs. It handles:
  - the current point;
  - the content change;
  - the arc growing to its thickness (the inline width is removed afterwards, so the stylesheet decides);
  - the turn;
  - playing by itself;
  - the arrows, keys and swipe;
  - the entrance and the hover light.

  Without the script, Point 1 (or the start point) still shows in the hub, and every point is in place.

Check: `node scripts/check-ring-diagram.mjs --site DIR --port N`. It covers desktop, tablet (1024, 820), phone (390) and Edit Mode, and saves screenshots.
