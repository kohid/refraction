# Floating Container (0.175.0)

A canvas of containers that float gently and answer the mouse, like Phone Showcase's floating cards, but each one an
empty Container (all a container's settings) to fill with any widgets. Module `modules/floating-container`, widget
`refraction-floating-container` (nested, like Dynamic Container).

## Placing the items

- A new item (0.183.0) has no Width and no Min Height: it is the size of what it holds (the stylesheet gives items
  `--width: auto`, which the item's own Width setting overrides). In the editor an empty item keeps 240px of room so it
  can be seen and filled; on the site an empty item is only its padding.

- Each item is placed by its **own** Advanced > Position (Absolute, Horizontal / Vertical Orientation and Offset, per
  screen size), in % of the canvas to start. Nothing is duplicated in the widget's panel.
- In the editor's preview each free item has a round **grip** at its top left (a layer next to the canvas, built by the
  front-end handler only in Edit Mode). Drag it, and the item's offsets are written for the screen size shown
  (`_offset_x[_tablet|_mobile]`, or `_offset_x_end...` when the orientation is from the right / bottom), through `$e`, so
  it can be undone. Px stays px; any other unit is written as %. A click on the grip selects the item; arrow keys nudge
  it 1px (Shift: 10px).
- Items can go past the canvas's edges (negative or over 100% offsets). Content > Canvas > Past The Edges: show the whole
  item, or cut it off at the canvas edge.
- Content > Canvas > Items (per screen size): *Where I put them* or *One under another* (default on phones). Stacked
  items are `position: static`, so their free offsets stay saved but do not apply; they keep floating. Space Between,
  Item Width and Align for the stacked look.

## Floating (Content > Floating)

animejs (`refraction-anime`): each item runs an endless loop of one turn, drawn as a path (Up and down, Side to side,
Figure of eight, Small circles, Each its own way) and written to `--rf-fc-x / -y / -r`, which the CSS puts into
`translate` and `rotate`, so the item's own Transform and Motion Effects still apply. Distance, Rock (deg), Time for one
float, Out of step (a fixed spread of start points), Each at its own speed (0.82x to 1.18x), Stop floating under the
mouse. Off screen the loops pause; `prefers-reduced-motion` keeps the items still. Plays in the editor too, and
restarts when the items change there.

## Hover (Style > Hover)

CSS only, under `@media (hover: hover)` (a tap on a phone leaves nothing behind): Lift, Grow, Turn, Comes to the front,
The others fade to, Speed. The values are registered custom properties (`@property`) so they ease. Since 0.183.0 nothing
moves until the person sets it (Lift 0, Grow 100%), and new items have no hover shadow: the hover, the entrance and the
reveal are the person's choice, here or on each item (Advanced > Motion Effects: Entrance animation, Reveal, Hover
animation; Style > Background / Border > Hover for its colours and shadow).

## Check

`node scripts/check-floating-container.mjs --site DIR --port N`: places, floating, hover, past the edges, motions,
reduced motion, tablet and phone (stacked, no overflow, tap), and in Edit Mode the grips, drag (desktop and tablet),
undo, past the edge, arrow keys, Add Item, a Motion change and the phone view. Also in `check-edit-and-site.mjs`
(preset `dynamic`).
