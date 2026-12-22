# Dynamic Tabs

Module `modules/dynamic-tabs` (0.160.0), widget `refraction-dynamic-tabs`. Tabs with hand-made content (any widgets in a container per tab) or with content from the site (a tab per post, or a tab per category with its posts), many ways to change from one tab to the next, a moving indicator, autoplay, and a layout per screen size: tabs, a strip that scrolls sideways, an accordion or a dropdown. Every motion is played with the shared animejs (`refraction-anime`) and respects reduced motion.

## Settings

Content

- **Tabs**: **Content from**: Your tabs, Posts or Categories.
  - Your tabs: one row per tab: title (dynamic tags work), subtitle, icon, badge, and a link name (`#pricing` opens that tab). Each row has its own container under the widget: drop any widgets in it. A new widget's tabs and a new row start as empty containers (0.177.3).
  - Tab open at first (1 = the first; 0 = none, for the accordion).
- **Posts** (Content from Posts): the shared Query settings (the Loop Grid's), the tab's title (post title, first category or date), its second line (none, date, category or excerpt) and the featured picture as the tab's icon.
- **Categories** (Content from Categories): taxonomy, which ones (slugs or IDs in your order; empty: all), their order, how many, hide empty ones, the number of posts on each tab, the posts' order, and the grid's columns (3 / 2 / 1 by default) and gap.
- **Template** (Posts and Categories): the Loop Item template each post is drawn with, with Edit and New buttons (the Loop Grid's), and a text for no posts.
- **Layout**: **Tabs show as** (per screen size): Tabs (desktop and tablet), Strip (phones), Accordion or Dropdown. **Tabs on the** top, bottom, left or right (per screen size; left and right make a column beside the content; phones are on top); **Tabs line up** start, center, end or fill the width; the column's width; the icon before, above or after the title; **Open a tab on** click or mouse over; swipe on the content (touch screens); in the accordion, tapping the open title closes it; open the tab named in the link (`#name`); the name the screen reader reads for the tabs.
- **Changing tabs**: **Transition**:
  - Slide and fade: Fade, Slide (in the tab's direction), Slide up, Push.
  - Zoom and blur: Zoom in, Zoom out, Blur, Soft zoom.
  - 3D: Flip, Cube, Stack.
  - Reveal: Wipe (from the tab's side), Circle (from the tab that was picked).
  - None.

  Duration and easing (the shared Motion easings), for every transition and for the widgets inside, which can come in one after another (and the time between); smooth height (the content box grows or shrinks to the new tab; it always glides, so a bouncing easing never moves the page below; hidden with None). **Autoplay**: time per tab, a timer (a line along the bottom of the open tab, a fill across it, or none), and whether it goes on after a visitor picks a tab. Autoplay waits while the pointer or keyboard is on the tabs, off screen and in a hidden browser tab. In Edit Mode the timer shows still on the open tab.

Style

- **Tabs bar**: space between tabs, space to the content, background, border, corners, padding, and the line under the tabs.
- **Tabs**: font, padding, corners, text align; Normal / Hover / Open colors (text, background, border, icon); **hover effect**: fill up, fill from the side, fill from the middle, lift, glow or none (fills grow the hover background over the tab; hover effects only on screens with a mouse); in the open tab, an **icon motion** (pop, bounce, spin, wiggle) and a size; border width; open tab shadow; icon size and space; subtitle font and color; badge font and colors.
- **Indicator**: Line (under), Line on top, Pill, Box, Dot or none; how it moves: Stretch (the front edge runs ahead, the back catches up), Slide, Spring, Fade or Jump; its speed, color (or a gradient), thickness, width (% of the tab or px), corners, shadow (with a pill or box, tabs without their own Corners take the indicator's, so the pill, the hover fill and the timer fill are one shape). **Autoplay timer**: color (empty: the indicator's), line thickness, fill strength.
- **Content**: background, border, corners, padding, smallest height, shadow.
- **Dropdown and accordion**: the dropdown's font, colors, corners and height; the accordion's gap between rows, the line between rows and the arrow's color.
- **Reveal animation**: at the top, the tabs' own entrance: rise, slide, pop, drop or flip, one after another when they come into view (time between, duration, every time or once). Then the shared Reveal effects (`settings-tabs.md`).

## How it works

Markup (`widgets/dynamic-tabs.php`; the same in `content_template()` for the editor): `.rf-dt` > `.rf-dt__nav` (`.rf-dt__track[role=tablist]` > `button.rf-dt__tab` …, `.rf-dt__indicator`; `select.rf-dt__select`) and `.rf-dt__panels` (the tab containers, or `.rf-dt__panel` divs for posts and categories). Each tab: `.rf-dt__fill` (hover fill), `.rf-dt__inner` (icon, title, subtitle, badge), `.rf-dt__arrow` (accordion) and `.rf-dt__timer` (autoplay).

In the editor the template's title, subtitle, badge and dropdown option carry data bindings (0.197.1): typing changes them in place, the widget is not drawn again, and the open tab stays open in every layout.

One markup serves every layout. The panel writes `--rf-dt-mode` per screen size; the script reads it (again when the widget's size changes) and sets `.rf-dt--tabs`, `--strip`, `--accordion` or `--dropdown`. The accordion puts `display: contents` on the nav, track and panels and gives tabs and panels an `order` (tab 2i, panel 2i+1), so each panel sits under its title without moving any element: the editor keeps its containers where they are. Hover looks and the indicator / hover-fill variants are wrapper classes (`rf-dt-ind-*`, `rf-dt-hover-*`); sizes and colors are CSS variables on `.rf-dt`.

The script (`assets/js/frontend/handlers/dynamic-tabs.js`): the leaving panel is laid over the coming one (absolute, at its place) while both move; the box's height goes from one to the other; every inline style is removed when it ends. The widget is laid out again only when its width or its tabs' size changes (a ResizeObserver; the content's height changing during a transition must not stop the indicator). The indicator moves from where it is drawn now; its box is measured from the open tab (`offsetLeft/Top`, inside the track, so it scrolls with the strip). The strip scrolls the open tab to the middle and fades its ends while more tabs are past them. Keyboard: arrows (up and down in a column or the accordion), Home and End, roving tabindex. Swipe: touch and pen pointer events on the content (the panel follows the finger a little, then the next or previous tab opens). With reduced motion: a short fade, no autoplay, no indicator motion, no entrance. The autoplay timer grows by `clip-path`, so a fill keeps its round corners. Without the script the first panel shows.

Posts and Categories are drawn on the server (`Query_Runner` and `Loop_Renderer::render_item`, as the Loop Grid). In the editor their `content_template()` is an empty frame (`data-remote`); the editor script asks `render_widget` for the widget's HTML (debounced, the last answer wins) and runs the handler on it, so a changed query, template or source shows at once.

Editor: the tab picked in the panel opens; a changed transition plays into the open tab, a changed indicator moves in from the next tab, a changed icon motion or entrance plays once; containers added, moved or removed are picked up. Checks: `scripts/check-dynamic-tabs.mjs`.
