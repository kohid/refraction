# Dynamic Container

Widget **Dynamic Container** (`refraction-dynamic-container`, module `modules/dynamic-container`, 0.120.0), in the Pro
widgets category. A list of containers laid out as a grid or as a row scrolling sideways. Check:
`scripts/check-dynamic-container.mjs`.

## Items

- Every item is a container under the widget, the same as a Container, with all its settings (layout, background,
  border, and any widgets inside). A new widget starts with three (Item #1 to #3, plain: no padding, outline or corners since 0.192.3);
  **Add Item** gives a new one like them (`new_items_like_defaults()`).
- The list in the panel (`items`, a nested repeater) names them for the panel and the Navigator.

## Layout (per screen size)

- **Layout**: *Grid* or *Row scrolling sideways*. Defaults: grid on desktop and tablets, the row on phones.
- **Columns** (grid): 3 / 2 / 1 by default.
- **Items in view** (row): 3.2 / 2.2 / 1.15 by default; a fraction lets the next item peek in. Each item is
  `(100% - (n - 1) × gap) / n` wide.
- **Space between columns** and **rows** (16px), **Item height** (all as tall as the tallest in their row, or their own
  height at the top, middle or bottom), **Stop at each item** (scroll snap, on), **Padding** (0.121.0, per screen size,
  in either layout; in the row the left and right padding are also the scroll padding). 0.120.0's "Room at the row's
  ends" (`edge`, now hidden) still counts where it was set and Padding is not.

## Entrance (0.121.0)

- **Animation**: fade in up / down / from the right / from the left, fade, zoom in / out, come into focus (blur), flip up,
  rise and turn. **What appears**: each item then the widgets inside it, each item as a whole, or only the widgets inside
  item by item. **Time between items**, **between the widgets in an item**, **Duration**, **Distance**, **Easing** (the
  shared easings), **Play every time it comes into view**.
- `assets/js/frontend/handlers/dynamic-container.js`: when the list comes into view (IntersectionObserver) the parts get
  `rf-dc-a` and a delay (`--rf-dc-d`: item i × item gap, + widget k × inner gap); `.rf-dc.is-armed` hides them at their
  start (`--rf-dc-from`, `--rf-dc-blur`), `.is-in` brings them in. When all have appeared the classes go, so the
  containers' hover animations and the widgets' own effects work as before. Widgets with their own Reveal or entrance
  animation are left alone. Reduced motion: nothing moves.

## Items: Link and Hover Animation (0.121.0)

Every Container (so every item) has a **Hover Animation** (`hover_animation`, `prefix_class` `refraction-animation-`,
its CSS loaded with the page's assets) and its **Link** shows with the Default tag too: a container with a link and the
Default tag is drawn as `<a>` (`Container::print_html_tag()`).

## How it works

- Markup: `.rf-dc` > the item containers; CSS only (`assets/scss/frontend.scss`), no script on the site.
- The Layout setting's `selectors_dictionary` writes the grid declarations (`grid-template-columns: repeat(var(--rf-dc-cols))`)
  or the row's (`grid-auto-flow: column`, `grid-auto-columns` from `--rf-dc-show`, `overflow-x: auto`, scroll snap) in
  each screen size's media query; the other settings write custom properties. The scrollbar is hidden
  (`scrollbar-width: none`, `::-webkit-scrollbar`); the row still scrolls with a swipe, the trackpad or the keyboard.
- Edit Mode: the containers are placed straight into `.rf-dc` (`get_default_children_placeholder_selector()`), so the
  preview is the same grid or row, and the device switcher shows each screen size's layout.

## Linked containers (0.128.0)

A Link with the Default tag no longer turns the container into an `<a>` (0.121.0 did): a link may not hold another
link, so a card with its own Read more button was split by the browser into several boxes. The container keeps its
tag, gets `refraction-has-link`, and prints `<a class="refraction-container-link">` laid over it (`_global.scss`); the
links, buttons and fields inside sit above it and keep their own links. Link text for screen readers names the link
(empty: "Open"). Choosing the "a" tag still makes the container itself the link. Check:
`scripts/check-dynamic-container.mjs` (linked cards).

## Dragging with the mouse, and out to the screen's edges (0.173.0)

- **Drag with the mouse** (`drag`, on by default, Content > Layout): where the row scrolls (its overflow is `auto` and
  there is more to see), a mouse press and drag scrolls it (`pointerdown` on `.rf-dc`, `pointermove`/`pointerup` on the
  document, a 6 px start). A finger or a pen scroll natively and are left alone. While dragged `.is-dragging` turns the
  snap off and stops text selection; on release the row glides (animejs on a plain `{ x }` object writing `scrollLeft`,
  `refraction-anime` is a script dependency) by the throw's speed and, with Stop at each item, to the nearest item
  lined up at the start (after `scroll-padding-left`). A drag swallows the next click (a card's link is not followed);
  on the site `dragstart` is cancelled so pictures and links are not dragged out. In Edit Mode the editor's own
  dragging of widgets wins on a widget; the item's padding drags the row. `.is-draggable` shows the grab hand.
  Reduced motion: no glide, it stops where it is let go.
- **Row width** (`bleed`, responsive, `box` / `edges`): writes `--rf-dc-bleed: 0|1`; the Layout writes `--rf-dc-row:
  0|1` (grid / row). The script measures the widget's distance from the window's edges (`--rf-dc-bl`, `--rf-dc-br`,
  from `getBoundingClientRect()` and `documentElement.clientWidth`, so no scrollbar overflow, on resize and a
  ResizeObserver). The CSS multiplies them (`--rf-dc-xl/xr`): negative side margins take the row to the edges and the
  padding and `scroll-padding-inline` grow by as much, so the first item starts where the box starts and the item
  widths (`grid-auto-columns` from the content box) stay those of the box. A container around it with Overflow: Hidden
  cuts the row at that container.

## Copying an item (0.173.0)

- An item's own **Copy** (context menu) and **Ctrl+C** copy the item (`document/ui` `Component.copyTarget()` returns a
  nested item itself, `refraction.helpers.getNestedItem()`); the copy has no `isLocked` (`document/elements/copy`
  `elementData()`), so pasted elsewhere it is a free container. "Copy <widget>" still copies the widget.
- **Paste** on an item with containers in the clipboard (`document/ui/paste` `pasteAsItems()`): each becomes a new item
  after it via `document/repeater/insert` with `element` (the copied data): the nested-repeater insert hook builds the
  container from it (`pastedContent()`, new ids), so the widget's list and its containers stay in step. A default name
  ("Item #2") takes the new place's number; a name given by hand stays. Widgets in the clipboard paste into the item.
- **Paste style** works on items as on any container.

## Slide controls (0.174.0)

Content > Slide controls (`sc_show`, off by default): Previous, Play / Pause and Next buttons (`sc_arrows`, `sc_play`)
and a count (`sc_counter`, "02/10", `sc_pad` for two digits; `sc_counter_at` under / above / before / after the
buttons). Markup `.rf-dc-frame` > `.rf-dc` + `.rf-dc-sc` (PHP `render_slide_controls()` and the same in
`content_template`, so the editor preview draws them at once); the script adds `.is-on` only where the row scrolls
and there is more to see (hidden in the grid).

- **Place** (`sc_place`, responsive; phones default to below): Inside (absolute over the row, in the widget's box,
  at one of nine places, `sc_inside`, which writes `--rf-sc-t/r/b/l/tx/ty`; `sc_offset_x/y`), or Outside top / bottom
  (`order` in the flex column frame, `sc_align` left / center / right, `sc_space`).
- **Behaviour** (`assets/js/frontend/handlers/dynamic-container.js`): Next / Previous go to the next distinct stop
  (each item lined up at the start, as the snap does), gliding with animejs; at the ends they go round with
  `sc_loop` (default) or fade (`aria-disabled`). The count shows the item at the start, the last at the end of the
  row. Play (`aria-pressed`, label Play / Pause) steps every `sc_interval` ms (1000-20000), waiting while the mouse is
  over it (`sc_pause_hover`), while dragged, a moment after a visitor's own move, and while the tab is hidden.
  `sc_autoplay` plays whenever the row scrolls (`updateControls()` starts it, so also when it only scrolls later:
  items drawn after the widget in Edit Mode, pictures or fonts arriving, a narrower window), in Edit Mode too, never
  for reduced motion; a visitor's Pause holds (`userPaused`); turned off in the panel it stops. Edit Mode follows the
  settings model as well as `onElementChange` (undo, redo, scripts). Before 0.192.2 it was decided once at start-up.
- **Icons**: `sc_icon_prev/play/pause/next` (ICONS); empty: the built-in line SVGs (`SC_ICONS`).
- **Style > Slide controls**: button size, icon size, Play / Pause size, gap, corners, border width, Normal / Hover
  icon, background and border colors (globals work: CSS selectors), Play / Pause's own colors, ends opacity, count
  typography and color, current number color and weight, a box (background, padding, border, corners, shadow).
  The default hover look is only for devices that hover (a tapped button keeps `:hover` on touch screens).

## Items are plain containers (0.180.0)

A new item (`item_container()`) is an empty, plain container (0.192.3: no padding, outline or corners; until then
padding 20, a 1px #D5D8DC outline and 12px corners), with no minimum height: it is as tall as what is put in it. 0.174.0 to 0.179.0 put a Header, a Body and a Footer
container in each item (CSS classes `rf-dc-head`, `rf-dc-body`, `rf-dc-foot`) with switches `use_header`,
`use_footer` and `footer_bottom`. 0.180.0 removed those from new items and the switches from the panel (and
`assets/js/editor/parts.js`); the three settings stay as HIDDEN controls with their selectors, and `frontend.scss`
still hides Header / Footer by default, so a page saved with them looks the same.

## Overflow (0.181.0)

Content > Layout > Overflow (`list_overflow`): the scrolling row scrolls sideways, so it also cuts what sticks out
of the items above and below (a badge placed above an item, a shadow). Visible writes `--rf-dc-ot` (Room Above And
Below, `list_overflow_room`, default 40px, per screen size): the row gets that much padding above and below, taken back
by an equal negative margin, so the items do not move and what sticks out shows. Hidden: `clip-path: inset(0)` cuts at
the box in either layout. Check: `scripts/check-overflow.mjs`.

## Slide In From (0.191.0)

Content > Layout > Slide In From (`slide_from`, Right or Left, for the scrolling row). Right (the default) is the row
as before: the first item at the left, the next ones come in from the right. Left puts the first item at the right
and brings the next ones in from the left.

How it works: Left writes `--rf-dc-dir: rtl; --rf-dc-idir: ltr` on `.rf-dc`. The row layout uses
`direction: var(--rf-dc-dir)`, so the browser lays the row out from the right and scrolls it to the left, and each
item gets `direction: var(--rf-dc-idir)` back, so text inside it still reads left to right. The grid layout uses
`direction: inherit`, so the setting does not change a grid. The row's scroll padding is written as
`scroll-padding-left` / `scroll-padding-right` (physical sides), so the edge bleed and Padding keep their sides in
either direction.

In the script, a right-to-left row's `scrollLeft` is 0 at the start and negative toward the end (Chrome, Firefox and
Safari all do this now). `pos()` / `setPos()` count from the row's start in both directions, and the item stops are
measured from the right edge when the row is right to left. Next, Previous, Play, the count, looping and the
end-of-row disabled states use them. Mouse dragging writes the raw `scrollLeft` (correct in both directions); only
the sign of the release speed flips. Finger swipes and snapping are the browser's own and follow the direction.

Check: `scripts/check-dynamic-container.mjs`, "from left" (desktop, phone, a finger swipe, out to the edges, the grid,
and the editor preview).
