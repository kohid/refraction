# What Refraction added: read this before building or changing a widget

Refraction is Elementor 4.4.0 plus a long list of additions. The additions are not in any upstream documentation,
so a new widget that reuses a core widget, or copies how one looks, can quietly miss them. That happened with
Content Text's Icon List (0.192.0 left out the Icon List's Icon View, Shape and Icon Animation, all added in 0.179.0).
This page lists the additions in one place. Read it, `widget-settings-map.md` (every widget's settings) and
`lessons.md` before writing a widget.
Each widget's own entry (settings, parts, Edit Mode, phone behaviour, checks, pitfalls) is in
`widget-handbook/` (start at its README), and each widget's files, parts, handler and checks are in the generated
`widget-catalog.md`.

## Checklist for a new or changed widget

1. **Reusing a core widget's part** (button, heading, text, icon list, box): `Part_Controls::add()` and `Part_Render`
   with the core widget's sections, **all of them**, including the Refraction additions listed below. Leave a setting
   out only when the host widget has its own setting that does the same job, and write that reason in
   `scripts/check-part-coverage.php`.
2. Run the coverage check on a test site with the new build. It fails on anything left out without a reason and
   rewrites `shared-parts-coverage.md`:
   `php -d memory_limit=2G /tmp/rsite-dl/wpcli.phar --path=SITE/wordpress --allow-root eval-file scripts/check-part-coverage.php`
3. A core class that the core widget puts on its own wrapper (`prefix_class`: views, shapes, animations) goes on the
   part's element, and the core stylesheet must accept that element as the host (see Icon List's `$rf-il-host` in
   `assets/dev/scss/frontend/widgets/icon-list.scss`). A core front-end handler that watches the wrapper must also
   watch the part (Icon Animation's "Once in view": `handlers/icon-box.js`, registered for the host widget in
   `elements-handlers-manager.js`).
4. Every setting shows in Edit Mode at once; the phone (390 px) works; animations use animejs and respect reduced
   motion (CLAUDE.md).
5. Regenerate `widget-settings-map.md`, fix its "Possible duplicates", add what you learned to `lessons.md`, and add
   the widget's own additions to this page.

## What every widget and container has (from shared modules)

These come by themselves; a new widget must not add its own copy, and must not break them (its root element is the
widget's element).

| Feature | Where in the panel | Module / doc |
|---|---|---|
| Reveal animation (Reveal effects, classic Entrance Animation, duration, delay) | Style > Reveal animation | `settings-tabs.md`, `motion.md` |
| Grows with the scroll (`rf_grow*`: to the edges, or fills the screen while the page waits), containers only | Style > Reveal animation | `motion.md` |
| Hover animation (lift, pop, tilt...; the classic Quick effect at the top) | Style > Hover animation | `modules/hover-motion`, `hover-motion.md` |
| Hover animation for each button a widget draws (arrows, page numbers, Load more, filters, close, submit, minus and plus...; 0.214.0). A new widget's buttons are added to `Hover_Parts` | Style > Hover animation > Each part | `modules/hover-motion/classes/hover-parts.php`, `hover-motion.md` |
| Floating (Up and down, Side to side, Figure of eight, Small circles, Breathe, Rock) | Style > Floating | `modules/floating-motion`, `floating-motion.md` |
| Highlight Words, and Highlighted Text style (widgets with a title or description) | Content > Highlight Words, Style > Highlighted Text | `modules/highlight-words`, `highlight-words.md` |
| Scrolling Effects, Mouse Effects, Sticky, Interactions | Advanced | `motion.md`, `interactions.md` |
| Conditional visibility (Form Builder answers), Display Conditions | Advanced | `form-builder.md` |
| Background: an image over a gradient | any Background group | `backgrounds.md` |
| Skeleton loading (widgets that fetch, pictures, videos, embeds) | Site Settings > Skeleton Loading | `modules/skeleton`, `skeleton.md` |
| Main containers: Texture; Keep Inside This Container (Edge, Limit On per screen size) | Style > Texture, Style > Floating | `texture.md`, `floating-motion.md` |
| Every container: Glass (what is behind shows through, blurred, under a tint; solid for visitors who ask for less transparency) | Style > Glass | `modules/glass` |
| Every container and the whole page: Live Background (31 moving looks between the background and the content) | Style > Live Background; Page Settings > Style | `modules/live-background`, `live-background.md` |
| Copy / paste of a nested item (Ctrl+C on an item) | editor | `copy-paste.md` |
| Page templates Refraction Canvas and Full Width (0.219.0): the content is a `main` landmark, with a skip link when the theme has none | - | `modules/page-templates` |
| Icon: Link Name for screen readers (0.219.0); left empty, the name comes from the phone number, address or site of the link | Content > Icon | `includes/widgets/icon.php` |
| Copy Button for visitors (`rf_copy`: Advanced > Copy Button), and Ctrl+V of a design from another site | `design-copy`, editor | `copy-paste.md` |
| Nested widgets start with empty containers | - | `nested.md` |

## Additions to the core widgets

When a widget reuses one of these as a part, it carries these too (the coverage check holds it to that).

| Core widget | Refraction additions | Doc |
|---|---|---|
| Heading | Dual Heading (Highlighted Text, Text After, on a new line; Style > Highlighted Text with a mark that can draw itself); Show As A Pill Label (badge, icon, pill colours); Highlight Words | `heading-dual.md`, `highlight-words.md` |
| Text Editor | Long Text: cut to lines, Show More / Show Less toggle (its text, style and icon); Full Text In A Tooltip (trigger text, icon, position, style); Read More (0.203.0): cut by lines or height, faded or colored edge, button words, places and openings; Drop Cap; Columns; Highlight Words | `text-display.md` |
| Icon List | Icon View (Default, Stacked, Framed) and Shape, with stacked and framed colours, space around the icon, frame width and corners (0.179.0); a different Icon Animation on hover and Words On Hover (0.203.0); Icon Animation: Pulse, Float, Bounce, Spin, Swing, Shake, Heartbeat, Fade in, Zoom in; Play all the time, while the item is hovered, or once in view; Duration; Delay Between Icons (0.179.0) | `content-text.md`, `icon-box.md` |
| Icon | Icon Animation (as Icon List's, with its own on hover, 0.203.0); no empty space under the icon (0.179.0) | `icon-box.md` |
| Icon Box | More Icons (each with link, colour, size); Icon Animation, with its own on hover (0.203.0); Title Margin; Content Padding; linked title takes the title's look; Long Text / Show more / Tooltip on the description; a button (the Button widget's) | `icon-box.md`, `box-fixes.md`, `text-display.md` |
| Image Box | Title Margin, Content Padding, linked title, Long Text / Tooltip, a button, Card stack | `icon-box.md`, `box-fixes.md` |
| Button | The Button widget is the button inside Call to Action, Flip Box, Price Table, Slides (two), the Records widgets and record fields: all its settings, icon and hover animation | `shared-parts.md` |
| Image | Card stack moved to the Image Stack widget (old pages keep theirs) | `image-stack.md` |
| Testimonial, Alert, Author Box, Call to Action | Long Text / Show more / Tooltip on their text | `text-display.md` |
| Container | Header On Scroll (only in a header: Show, and its look At The Top and When Scrolled; `theme-builder.md`), Live Background, Texture (main containers), Keep Inside This Container, Floating, Background image over gradient | see above |
| Google Maps | Markers by address (looked up when an address is typed in the editor; the point is saved in the page) | `map-markers.md` |
| Hotspot | Container Instead Of Text per item; drag markers in Edit Mode | `map-markers.md`, `pro-widgets-2.md` |
| Archive Posts, Posts, Blog Posts, Blog Archive | the "nothing found" message also shows when a filter leaves the list empty (0.204.0) | `loop-builder.md` |
| Nested Carousel | back to its first version (0.167.0): no Stack effect | `nested.md` |

## Refraction's own widgets that reuse core parts

`shared-parts-coverage.md` (generated) lists each, the core sections it takes and the reason for anything it does
not carry, plus the **PENDING** gaps still to build. Content Text's pending gaps (0.192.1): the Heading's Size, Dual
Heading and Pill Label per heading; the Text Editor's Drop Cap, Long Text (cut to lines, Show more) and Tooltip on
Paragraph and Text Editor elements, and Columns on the Text Editor element.
