# Widget handbook 04: Refraction's own widgets

Source note: I had no shell, so I ran no builds or checks. Everything below comes from reading the docs, the generated `widget-settings-map.md`, `readme.txt`, `lessons.md`, the check scripts' header comments, and the module/widget PHP and registration files. Names are as the panel shows them; "(rN)" means responsive (per screen size).

Facts that apply to all widgets:
- Widgets in the Pro widgets category (`ProWidgets::CATEGORY`) are Dynamic Container, Dynamic Tabs, Floating Container, Device Showcase, Animated Button, Connector Steps, Timeline, Timed Slides, Showcase Wheel, Ring Carousel, Pin Board, Image Stack, Focus Stack, Marquee and Phone Showcase.
- Before and After and Connector extend `Pro_Widget`, which puts them in the Advanced category (`refraction-advanced`; see handbook 02, "Pro widgets").
- Content Text is in `basic`. Build Scene and Scroll Sequence are in `refraction-advanced`.
- Every widget below also gets the shared tabs. I do not repeat them per widget:
  - Style > Reveal animation, Hover animation and Floating.
  - Advanced > Layout, Scrolling Effects, Mouse Effects, Sticky, Interactions, Transform, Background, Border, Mask, Responsive, Custom CSS, Display Conditions and Attributes.
  - Content > Highlight Words and Style > Highlighted Text, on widgets with titles or descriptions.
- The generated map lists `Highlight Words` / `Highlighted Text` on all of them (Connector, Before and After, Marquee and Device Showcase included). I left it out of the per-widget lists.
- Defaults across the family follow the sample-text rule: new nested widgets start with empty containers (0.177.3).

---

### Content Text `content-text` — content-text
- **What it is:** a text widget that keeps the page's DOM small. Heading and Description first, then "Add Content" for more elements, all rows of one repeater, so they can be dragged into any order.
- **Introduced:** 0.186.0 (ui.3).
- **Owner requests answered:**
  - 0.186.0: fewer elements (`has_widget_inner_wrapper()` is false; each element is printed straight into the widget as `<h2>`, `<h4>`, `<p>`, `<div>` or `<ul>`).
  - 0.190.0: a separate "Content" widget (`content-blocks`). It was removed in 0.192.0 at the owner's word, and its ideas moved into Content Text.
  - 0.192.0: each Icon List row is one item with its own Link, every element gets its core widget's settings (Normal and Hover), and Add Content sits under the list.
  - 0.192.1: the core Icon List's Icon View, Shape and Icon Animation were put back after being left out wrongly.
- **Content tab:**
  - **Content:** Elements (repeater). Row fields: Element (type), Text, HTML Tag (Auto: Heading H2, Sub Heading H4), Link (headings and Icon List items), Icon (Icon List), Space Above (r). An Icon List row also has Layout, Apply Link On, Icon View and Shape (0.232.0, `ROW_LIST`; classes on its `<li>`, one `<ul>` for each run of the same Layout).
  - **Read More** and **Read More Button** (0.203.0): cut by lines, height or elements; faded or colored edge; button words, look, place, opening, icon turn. The button is the core Button (part `rm`).
  - **Image Or Icon** (0.223.0): None, Image or Icon; what starts its hover settings (the box or itself); then the core Image's (part `im`) or Icon's (part `ic`) content settings.
  - **Paragraph:** Columns and Columns Gap (Text Editor part `ds`, 0.192.0).
  - Image Or Icon comes before Content since 0.232.0 (the owner). The Icon List section of 0.192.0 is now on each row.
- **Style tab:** Box first (0.223.0, as on the Icon Box): Position, Vertical Alignment, Alignment, Image Or Icon Spacing, Content Spacing (14/12/10 px), Text width, and the box of the whole widget (`Box_Style`, `ctx_box`, on the widget's own element, with Hover Animation). `align`, `gap` and `max_width` were in Content > Layout before; same ids. With an image: Image (Width is a share of the widget), Shape Mask, Deco Blob, Image Caption, Image Animation. With an icon: Icon, with Width and Height (`media_icon_*`: the frame when stacked or framed, else the symbol). Heading and Sub Heading (core Heading style, parts `hd` and `sh`); Paragraph and Text Editor (parts `ds` and `tx`); Icon List (Space Between, Divider); Icon List Icon (colors Normal and Hover, stacked and framed colors, Size, Space Around The Icon, Frame Width, Border Radius, Gap, alignment, Icon Animation with Play, Duration and Delay Between Icons, duotone second color); Icon List Text (Typography, Shadow, Color Normal and Hover).
- **Children:** none, no nested containers. A new widget starts with a Heading and a Description row. Add Content is an editor menu (Heading, Sub Heading, Paragraph, Text Editor, Icon List; Image and Icon set `media` and open its settings, they are not rows). It inserts the chosen row with starting words in one undo step through `document/repeater/insert`.
- **Drawing:**
  - PHP `render()` only, no `content_template`, so Edit Mode shows the exact site markup.
  - Adjacent Icon List rows are gathered by `render()` into one `<ul class="refraction-icon-list-items rf-part-li">`. They use the core Icon List markup and the `widget-icon-list` stylesheet.
  - Old multi-line `lines` still render one item per line.
  - Cut text: `cut_html()` keeps the first headings outside and puts the rest in `.rf-ctx-more`; `read-more.js` (global) opens it with animejs.
  - With an image or icon (0.223.0): the part's wrapper (`.rf-ctx-media`), then the text in `.rf-ctx-body`; the widget is a flex box driven by `--rf-ctx-*` variables that Position writes per screen size. None: no wrapper, the markup of before.
  - No front-end script of its own. The core `icon-box` handler is registered for `content-text.default` so Icon Animation "once in view" works.
  - The editor script `modules/content-text/assets/js/editor.js` (entry `content-text`) builds the Add Content menu. It listens for `.refraction-repeater-add` in the capture phase.
  - Shared parts come from `Part_Controls::add( ..., 'root' )` and `Part_Render`.
  - `migrate_settings()` renames the old `list_*` keys to `li_*` (`Content_Text::RENAMES`).
  - Icon Animation is the core CSS system; on hover it can be another one (0.203.0).
- **Phone/tablet:** every element is a wrapping block, the gap shrinks on tablet and phone, and list lines wrap beside their icon. Checked at 390 px for no horizontal overflow.
- **Checks:** `scripts/check-content-text-rows.mjs` (0.232.0: each Icon List row's look and Space Above), `scripts/check-content-text-media.mjs` (0.223.0: image or icon), `scripts/check-read-more.mjs` (0.203.0), `scripts/check-content-text.mjs` and `scripts/check-content-text-parts.mjs`. Together they verify:
  - the Add Content menu and rows;
  - an Icon List row's Text, Icon and Link, and that rows make one list;
  - a `tel:` link on the site and in the preview;
  - Icon and Text colors and hover, Heading hover, old settings and spacing;
  - Paragraph columns;
  - that the core settings are present, with Normal and Hover tabs.

  The `text` preset of `scripts/check-edit-and-site.mjs` seeds a saved page next to core Heading, Text Editor and Icon List. `scripts/check-part-coverage.php` verifies that no core part setting is left out.
- **Pitfalls:**
  - Never `exclude` a core setting because it is awkward. It must work on the part (lessons, "Reused core parts carry everything").
  - Set `root` to every core class the part's element carries (`refraction-icon-list-items`), or Space Between silently does nothing.
  - Classes the core widget puts on its wrapper (`prefix_class`) must be put on the part's element by hand with `Part_Controls::classes`. The core stylesheet's host selector must accept that element (`$rf-il-host`).
  - No repeater inside a repeater: each item is its own row.
  - A widget whose `render()` prints nothing is left out of the page completely (0.190.0); print an editor-only hint.
  - Two controls side by side in the panel need `classes`, `show_label => false` and inline-block CSS.
  - The Add Content button's words come from the control's `button_text`.

### Dynamic Container `refraction-dynamic-container` — dynamic-container
- **What it is:** a nested widget that lays a list of containers out as a grid or as a row scrolling sideways. Every item is a full Container.
- **Introduced:** 0.120.0.
- **Owner requests answered:**
  - 0.121.0: entrance animation, Padding, and a Container Link or Hover Animation on items.
  - 0.128.0: linked cards (overlay `<a class="refraction-container-link">`, because a link may not hold a link).
  - 0.173.0: mouse drag, row out to the screen's edges, and copy and paste of an item.
  - 0.174.0: slide controls.
  - 0.180.0: plain empty items.
  - 0.181.0: Overflow.
  - 0.191.0: Slide In From.
- **Content tab:**
  - **Items:** a nested repeater naming the containers.
  - **Layout (r):**
    - Layout: Grid or Row scrolling sideways. Defaults: grid on desktop and tablet, row on phones.
    - Columns: 3/2/1 by default.
    - Items in view: 3.2/2.2/1.15.
    - Space between columns and between rows (16 px).
    - Item height.
    - Stop at each item (scroll snap).
    - Drag with the mouse (0.173.0).
    - Slide In From, Right or Left (0.191.0).
    - Padding (0.121.0).
    - Row width, `box` or `edges` (0.173.0).
    - Overflow with Room Above And Below (40 px, 0.181.0).
  - **Slide controls (0.174.0, off by default):** Previous/Next, Play/Pause, Count 02/10 (under, above, before or after), Place (r: Inside at 9 places, or Outside top or bottom with alignment), offsets, Play when the page opens, Time on each item, Wait while the mouse is over it, loop, and four icon pickers.
- **Style tab:**
  - **Slide controls:** button, icon and play sizes, gap, corners, border width, Normal and Hover colors (globals work), Play/Pause's own colors, ends opacity, count typography, current number color and weight, and a box (background, padding, border, corners, shadow).
  - **Reveal animation (own entrance, 0.121.0):** Animation (fade up, down, left, right; fade, zoom in, zoom out, blur, flip up, rise and turn), What appears (item then widgets inside, items as a whole, or only the widgets), Time between items, Time between the widgets in an item, Duration, Distance, Easing, Play every time.
- **Children:**
  - Nested containers, 3 to start, "Item #n". New items are empty, plain containers (no padding, outline or corners since 0.192.3; no min height) via `item_container()` and `new_items_like_defaults()`.
  - Placeholder is the `.rf-dc` itself (`get_default_children_placeholder_selector`).
  - Old header/body/footer switches (0.174.0 to 0.179.0) are hidden controls kept so saved pages render the same.
  - Copying an item pastes it as a new item, not a widget.
- **Drawing:**
  - PHP `render()` plus `content_template()` (draws slide controls too).
  - Grid/row is CSS only (`selectors_dictionary` writes the declarations, scrollbar hidden). The handler `assets/js/frontend/handlers/dynamic-container.js` handles entrance, drag, glide, edge bleed and slide controls.
  - Uses animejs (script dependency `refraction-anime`): the release glide and Next/Previous scroll use animejs on a plain `{x}` object.
  - Reduced motion: no entrance, no glide and no autoplay.
  - Editor: containers are placed straight into `.rf-dc`. Play when the page opens (`sc_autoplay`) plays in Edit Mode too, and starts whenever the row scrolls, also later (0.192.2).
  - Editor script entry `dynamic-container`.
- **Phone/tablet:**
  - Phones default to the scrolling row, 1.15 items in view, scrollbar hidden, native finger swipe with snap.
  - Slide controls default to below the row on phones. The default hover look is only under `(hover: hover)`.
- **Checks:**
  - `scripts/check-dynamic-container.mjs` covers:
    - grid and scrolling row, desktop, tablet and phone, finger-swipe via CDP touch, entrance;
    - drag, edges, linked cards, copy and paste;
    - slide controls, "from left", and Edit Mode previews.
  - `scripts/check-overflow.mjs` covers the Overflow setting.
  - The `dynamic` preset of `check-edit-and-site.mjs` seeds a saved Dynamic Container.
- **Pitfalls:**
  - A scroll container clips the other axis, so pad and counter with a negative margin (lesson 223).
  - rtl scrollers: `scrollLeft` is 0 at the start and negative toward the end (lesson 266).
  - A handler's method names share one class: Dynamic Container's `play()` already existed, so the slide controls use `playSlides`.
  - Drag in Edit Mode: the editor's own HTML5 drag wins on a widget.
  - A tapped button keeps `:hover` on touch.
  - Pasting containers on an item must go through `document/repeater/insert`.
- 0.219.0: a scrolling row without links or buttons takes keyboard focus, so arrow keys can scroll it.

### Dynamic Tabs `refraction-dynamic-tabs` — dynamic-tabs
- **What it is:** tabs with hand-made container content, or content from the site (a tab per post, or a tab per category with its posts). It has many transitions, a moving indicator, autoplay, and a layout per screen size.
- **Introduced:** 0.160.0; 0.160.1 fixed the indicator moves and timer.
- **Owner requests answered:** many ways to change tabs, tab header motion, autoplay and the phone strip.
- **Content tab:**
  - **Tabs:** Source (Your tabs, Posts or Categories), Tabs (row: title with dynamic tags, subtitle, icon, badge, link name for `#name`), Open at first (0 for none).
  - **Posts:** the Loop Grid's Query group, Tab title, Line under the title, Featured image in the tab.
  - **Categories:** Taxonomy, Only these, Order, Most tabs, Leave out empty ones, Show how many posts, Posts in each tab, Posts order, Columns (3/2/1) and gap.
  - **Template:** Loop Item template (Edit and New buttons) and a "nothing found" text.
  - **Layout:**
    - Tabs show as (r): Tabs, Strip (phone default), Accordion or Dropdown.
    - Tabs on the top, bottom, left or right.
    - Tabs line up, column width, icon placement.
    - A tab opens on click or hover.
    - Swipe, accordion close, `#hash` open, screen-reader name.
  - **Changing tabs:**
    - Transition (Fade, Slide, Slide up, Push, Zoom in, Zoom out, Blur, Soft zoom, Flip, Cube, Stack, Wipe, Circle, None), Duration, Easing.
    - The widgets inside coming one after another, Height changes smoothly.
    - Autoplay (time, Timer line or fill, keep going).
- **Style tab:**
  - **Tabs bar.**
  - **Tabs:**
    - typography, padding, corners;
    - Normal, Hover and Open colors;
    - hover effect (fill up, fill from the side, fill from the middle, lift, glow, none);
    - icon motion, open-tab size and shadow;
    - subtitle and badge.
  - **Indicator:**
    - Line, Line on top, Pill, Box, Dot or none;
    - moves: Stretch, Slide, Spring, Fade or Jump;
    - duration, color or gradient, size, width, corners, shadow;
    - Autoplay timer: color, thickness, Fill strength (30%).
  - **Content** box.
  - **Dropdown and accordion.**
  - **Reveal animation (own entrance):** Tabs come in, Time between tabs, Duration, Every time.
- **Children:**
  - Nested containers, 3 empty ones to start ("Tab #n"). Each Your-tabs row has its own container.
  - Posts and Categories are drawn on the server (`Query_Runner` and `Loop_Renderer::render_item`).
  - Placeholder is the `.rf-dt__panels`.
- **Drawing:**
  - PHP `render()` and `content_template()`. For Posts and Categories the template is an empty `data-remote` frame, and the editor script asks `render_widget` (debounced, last answer wins) and runs the handler on the HTML.
  - Typing a tab's Title, Subtitle or Badge changes only that text in the editor (template data bindings, `bind()` in `content_template()`; the title also feeds the dropdown's `<option>`), so the tab bar is not drawn again and the open tab, in every layout including the accordion, stays open. Before 0.197.1 every letter drew the whole widget again and the script started over. An emptied text, an icon or any other setting still draws it again. The script also watches each tab's width, so the indicator follows a title that grew. A tab opened by a click in the preview is kept as the editor's `activeItemIndex` (`remember()`, quietly, only after start-up), so a change that does draw it again keeps that tab open instead of going back to the first.
  - Handler `assets/js/frontend/handlers/dynamic-tabs.js` with animejs.
  - Reduced motion: short fade, no autoplay, no indicator motion, no entrance. Without the script the first panel shows.
  - Editor script entry `dynamic-tabs`: the tab picked in the panel opens, and changed transitions and indicator replay.
  - Before the script (0.221.2) the stylesheet already draws the chosen layout: `--rf-dt-mode` and `--rf-dt-side` are on the widget, and `@container style()` uses the same mixins for `.rf-dt:not(.is-ready)`. Change a layout in its mixin, never in one of the two places.
  - Panel `--rf-dt-mode` is written per size and the script sets `.rf-dt--tabs|--strip|--accordion|--dropdown`.
  - The accordion uses one markup with `display: contents` and `order` (tab 2i, panel 2i+1) so the editor's containers do not move.
- **Phone/tablet:**
  - Strip on phones, scrolled to the open tab with faded ends.
  - Tablet keeps tabs. Touch and pen swipe on the content.
  - Keyboard: arrows, Home, End, roving tabindex.
- **Check:** `scripts/check-dynamic-tabs.mjs` covers:
  - loading: nothing jumps at 390, 820 and 1280; `scripts/check-phone-fit.mjs`: room for a grid of pictures in every layout, on the site and in Edit Mode;
  - desktop: first tab, change playing with both panels on screen, indicator, keys, hash, autoplay, posts and categories, left column, accordion, dropdown, one shared animejs file;
  - phone 390: strip, swipe, accordion, dropdown, no overflow, screenshots;
  - tablet;
  - Edit Mode: every transition ends clean, indicator look, per-device layout, new tab container, posts, 3 default tabs, panel sections.
  - The `dynamic` preset of `check-edit-and-site.mjs` includes a saved Dynamic Tabs.
- **Pitfalls (lessons 131, 134 to 139, 197, 242):**
  - `classList.toggle( name, force )` needs a real boolean.
  - The leaving panel must be measured before the classes switch.
  - A ResizeObserver on a height-animating widget must only react to width or tab-size changes, or the indicator snaps.
  - After a stopped motion, reset opacity, and start from the current drawn transform.
  - Never use an overshooting easing for height.
  - The timer grows with `clip-path`, not `scaleX`.
  - `activeItemIndex` fires when a widget inside the open item is picked, and it must not close the tab.
- The tab that holds what the page's address names (`#rfb-form-...` after a form is sent, or a link to something inside) opens by itself (0.217.2, `scripts/check-dynamic-tabs.mjs`).
- 0.219.0: the line under a tab's title and the "nothing found" text are less faint (opacity 0.88). Guard: `check-readable-widgets.mjs`.

### Floating Container `refraction-floating-container` — floating-container
- **What it is:** a canvas of empty Containers that float gently and answer the mouse. It is a nested widget like Dynamic Container.
- **Introduced:** 0.175.0; 0.183.0 changed the defaults.
- **Owner requests answered:**
  - Items placed anywhere, including past the edges.
  - 0.183.0: new items have no Width or Min Height, and nothing moves on hover until set.
- **Content tab:**
  - **Floating Containers:** Items. Each row has its own Floating since 0.236.0 (`item_float`: as the others, none, or a motion, with Distance, Rock, Time, Stop Under The Mouse, per screen size), in Device Showcase too. Same helpers as the widget's section (`float_sizes()`, `float_pause()`). On the site `data-own-floats` carries only the rows that have one; in Edit Mode the handler reads the `items` collection and listens to it. Check: `check-item-float.mjs`.
  - **Canvas:** Items (r): "Where I put them" or "One under another" (phone default), Canvas Height, Past The Edges (show or cut), stack Space Between, Item Width and Align.
  - **Floating:**
    - Motion: Up and down, Side to side, Figure of eight, Small circles, Each its own way.
    - Distance, Rock (deg), Time For One Float, Out Of Step, Each At Its Own Speed (0.82x to 1.18x), Stop Floating Under The Mouse.
    - All of them per screen size since 0.215.0 (`Per_Device`; the handler's `deviceSettings()` reads the size shown and restarts when it changes).
- **Style tab:** Hover: Lift, Grow, Turn, Comes To The Front, The Others Fade To, Speed (CSS only, under `@media (hover: hover)`, registered `@property` values).
- **Children:**
  - Nested containers, 3 to start ("Floating #n"). Each is placed by its own Advanced > Position (Absolute, offsets in % of the canvas).
  - Not duplicated in the widget's panel.
- **Drawing:**
  - PHP `render()` and `content_template()`.
  - Handler `floating-container.js` with animejs: an endless loop per item writes `--rf-fc-x/-y/-r`, which the CSS puts into `translate` and `rotate`. The item's own Transform and Scrolling Effects still apply.
  - Pauses off screen. Reduced motion keeps items still.
  - Editor: floats play. A round grip at each free item's top left, in a layer next to the children placeholder (not inside it), drags the item. It writes `_offset_x[_tablet|_mobile]` (or the `_end` variants) through `$e`, so it can be undone. Arrow keys nudge 1 px, or 10 px with Shift. Px stays px, any other unit is written as %.
  - The editor script is `floating-container` (`index.js`, `floating-container.js`, `views/view.js`).
- **Phone/tablet:** stacked on phones as `position: static`, so free offsets stay saved but do not apply. Items keep floating.
- **Checks:** `scripts/check-floating-container.mjs` covers places, floating, hover, past the edges, motions, reduced motion, tablet and phone (stacked, no overflow, tap), and in Edit Mode the grips, drag at desktop and tablet, undo, arrow keys, Add Item and phone view. `scripts/check-floating-motion.mjs` is for the shared Style > Floating. The `dynamic` preset of `check-edit-and-site.mjs` has two saved Floating Containers.
- **Pitfalls:**
  - Handles go beside the children placeholder, never inside it (lesson 179).
  - An absolute container with no Width is full width (`--width: 100%`), so the widget's own rule sets `--width: auto` (lesson 231). The editor gives empty items 240px so they can be filled.
  - Write motion to CSS variables and individual transform properties so it adds to Scrolling Effects (lessons 178, 205).
  - Playwright `click()` and `hover()` time out on floating elements, so use `force: true` (lesson 203).
  - The Edge setting (container Style > Floating) is a separate, container-level feature (0.180.0 and 0.184.0).
- Grow (`hover_grow`) is a size in percent: 100 the same, 106 a little bigger; the stylesheet keeps it from 90% to 200%, and a hovered item keeps the strip it leaves (`::after`), so it never comes and goes under the mouse (0.228.3).

### Device Showcase `refraction-device-showcase` — floating-container
- **What it is:** a laptop, tablet or phone showing a screenshot with floating cards around it. It is Phone Showcase without the steps, text and buttons, and `Device_Showcase extends Floating_Container` (same module).
- **Introduced:** 0.187.0; 0.188.0 added the slideshow; 0.189.0 added Card Motion.
- **Owner requests answered:** device choice, per-card placement and drag, a slideshow with Shown On Slide, Main Container Height, and cards moving together.
- **Content tab:**
  - **Device:** Device (Laptop, Tablet or Phone) then the model: Laptop (notch, camera, classic), Tablet (upright, slim, mini, sideways, slim sideways), Phone (every Phone Showcase phone). Frame Color, Status Bar and Time Shown.
  - **Slides (0.188.0, up to 20):** per slide Title, Screen picture and Screen Background (a hidden single `screen` stays for old pages).
  - **Screen:** Screenshot (fill from the top, full width scrolling, whole), Image Resolution, Position, Attachment, Repeat, Display Size, Screen Background.
  - **Slideshow:** Screen Change (slide in, fade, zoom, at once), Play By Itself (default on, 4 s), Time Per Slide, Tap The Screen, Dots, Arrows; all per screen size since 0.215.0. Dots and Arrows are printed when on for any size and shown by `--rf-ds-dots-show`, `--rf-ds-dots-on` (their room) and `--rf-ds-arrows-show`; the rest the handler reads.
  - **Floating Cards:** Items, plus Shown On Slide (0 means every slide) per card.
  - **Layout:** Main Container Height, Device Up Or Down, Device On The (Left, Center or Right, r), Device Width (r; defaults by device: phone 300, tablet 420, sideways 600, laptop 680 px), Floating Cards (placed freely or one under another), and the stack gap, width and align.
  - **Floating:** as Floating Container.
  - **Card Motion (0.189.0):**
    - Movement: Circle around the device, Orbit with depth, Follow the mouse, Wave, Breathe, Fly out from the device.
    - Ring: Places On The Ring, Ring Size (125%), Shape, Ring Height, Size At The Front (0.215.0) and Size At The Back (each 10 to 200%), Time For One Turn, Direction, Stop While Pointed At.
    - Others: Distance, Rise, Grow, Time For One Wave, Time To Fly Out.
    - Every one per screen size since 0.215.0: a smaller ring, or no movement, on phones only.
- **Style tab:** Device (Glow Behind The Device, Glow Size, Box shadow, Tilt, Device Floats Gently, per screen size since 0.215.0); Dots And Arrows; Hover (as Floating Container).
- **Children:** nested containers, 3 empty ones to start, "Floating Card #n". The device sits beside `.rf-fc`, never inside the children placeholder.
- **Drawing:**
  - `content_template()` draws the same markup from `template_data()`.
  - Markup is `.rf-ds` > `.rf-ds__stage` > `.rf-ds__device` + `.rf-fc`. The laptop is CSS in this module with container query units. Phone and tablet frames reuse Phone Showcase's `.rf-phone` CSS (stylesheet `refraction-interactions`).
  - Handler `device-showcase.js`, a subclass of the Floating Container handler. `card-motion.js` runs one animejs loop as the clock and writes `--rf-ds-mx/-my/-ms`.
  - Motion runs only while `--rf-fc-pos` is not static, pauses off screen, restarts on width change, and never starts with reduced motion.
  - The Card Motion settings are `frontend_available` with `render_type: none`.
  - Editor: Play By Itself plays in the preview; opening a slide row or selecting a card shows its slide and holds it while that row is open or the card is chosen (0.192.2). Play waits only for keyboard focus, not for a clicked dot or arrow.
  - Editor scripts `device-showcase.js` and `floating-container.js`.
- **Phone/tablet:** the device fits, cards stack under it (the phone default), and the widget box holds them.
- **Check:** `scripts/check-per-device-settings.mjs` covers what is set per screen size, on the site and in Edit Mode. `scripts/check-device-showcase.mjs --shots` covers each device on the site, the phone view, Edit Mode (3 empty cards, every device, model, color and side setting, card drag writing a % offset, mobile view), and the whole Card Motion part (ring spacing, travel, hover stop, orbit depth via `elementFromPoint`, mouse follow, wave, breathe, fly out, phones, reduced motion). The `dynamic` preset of `check-edit-and-site.mjs` has a saved laptop Device Showcase.
- **Pitfalls:**
  - Never size a box with `width: min(<size>, 100%)` around an aspect-ratio frame inside a Container (lesson 258).
  - Several repeaters write the same `activeItemIndex`, so look for `.refraction-control-<name> .editable` in the panel (lesson 259).
  - Measure with `offsetLeft/Top`, never `getBoundingClientRect()`, in the motion loop (lesson 261).
  - Cards pass behind the device only if the canvas is not a stacking context (lesson 262).
  - Hide an item with `transform` only, so the individual translate/rotate/scale properties are untouched (lesson 260).

### Animated Button `refraction-animated-button` — animated-button
- **What it is:** one button with 22 designs after Uiverse.io and CodePen references (MIT). Each design has its own markup and hover effect.
- **Introduced:** 0.162.0; 0.163.0 and 0.164.0 added the settings for all designs; 0.199.0 reviewed it (theme colors, phones, forms, in-place typing) and added the design pictures, Click effect, Follows the pointer, Icon cycle's own icons and the wait before a link opens.
- **Owner requests answered:**
  - 22 reference designs.
  - Per-design settings and global settings.
  - Phones: a tap plays the hover look.
  - Acting as Steps Back, Next or Submit.
  - A "Controls" picker.
  - Icons for every design.
  - A gradient border.
- **Content tab:** Design; Text (dynamic tags); Text after a click and Back to the text after (Paper plane); Acts as (link or button, Steps: Back, Steps: Next, Form: Submit); Controls (which Steps widget, picked from a list or "Pick it on the page"); Link; Icon (design's own, chosen or none) and Choose an icon; Alignment (r, includes full width); Button ID; Show the hover look in Edit Mode.
- **Style tab (every color and size left empty keeps the design's own):**
  - **Button:** typography (its size scales the whole button), Normal and Hover button and text color, hover Box shadow, Padding, Smallest width, Box shadow.
  - **Border and corners.**
  - **Icon:** size, space, position, colors, motion on hover, distance.
  - **Effect and motion:** speed, easing, hover move, press, attention with Every (seconds).
  - **Gradient border (0.164.0):** on/off, width, angle, 3 colors Normal and Hover, how it moves and when, time.
  - **Design: <name> section** shown only for the chosen design, for example:
    - Soft fill: fill colors, side, raised.
    - Angled frame: slanted and outer colors, corner marks, gap.
    - Nebula glow: 3 colors, edge, turn times, stars.
    - Arrow reveal: mark (», →, ›, ➜, +, ✓) and room.
    - Paper plane: letter wave color, face color, running light.
    - Gold shimmer: dark and light gold, edge, time.
    - Others: Icon cycle, Color bloom, Invert sweep, Slide fill, Growing pill, Glow orb, Running border, Rainbow text, Gradient glow, Shine, Gradient ring, Stacked shadow, Space, Outline wipe, Underline wipe. Circle arrow has no design section.
  - The 22 designs are: Soft fill, Angled frame, Icon cycle, Color bloom, Invert sweep, Nebula glow, Arrow reveal, Slide fill, Growing pill, Glow orb, Running border, Circle arrow, Rainbow text, Gradient glow, Paper plane, Shine, Gradient ring, Stacked shadow, Space, Gold shimmer, Outline wipe, Underline wipe.
  - The old `c1`-`c3` effect colors are hidden controls kept for old pages.
- **Children:** none.
- **Drawing:**
  - PHP `render()` only, no `content_template`. A new design shows at once in Edit Mode; colors and sizes are CSS variables.
  - Markup is `div.rf-ab.rf-ab-design-<key>` > `span.rf-ab__wrap` > `a|button.rf-ab__btn.rf-ab--<key>` > parts, plus a real `span.rf-ab__frame` for the gradient border.
  - Hover looks are CSS written once per design with the `on()` mixin: `:hover` only under `(hover: hover)`, plus `.is-on` set on touch, `:focus-visible`, and the Edit Mode switch.
  - Handler `animated-button.js` adds `.is-on` on touch. Paper plane and Icon cycle clicks use animejs.
  - Reduced motion: no animation or transition.
  - Editor script `animated-button-editor` (`assets/js/editor.js`) fills the Controls list.
  - Step integration lives in form-builder `frontend.js` (`syncStepRoles`, `bindStepRoles`, `previewSteps`). The widget announces itself with the `refraction:step-role` event.
  - Hover colors are swapped as variables (`--ab-bg: var(--ab-bg-h, var(--ab-bg-n))`).
- **Phone/tablet:** every size is in em, and a tap plays the hover look through `.is-on`.
- **Checks:**
  - `scripts/check-animated-button.mjs`: all 22 designs draw and change on hover, the clicks, a link, colors, reduced motion, phone tap, panel and Edit Mode, and each design's own settings.
  - `scripts/check-animated-button-steps.mjs`: Edit Mode, the panel note, and on desktop and phone which buttons show per step, a required field stopping Next, Back, and Submit sending the form.
- **Pitfalls (lessons 85 to 93, 134):**
  - Put the hover look in `@media (hover: hover)` plus `.is-on` and `:focus-visible`.
  - An em icon size must be set as `font-size` plus `1em` box.
  - Use `transition-timing-function` on a wrapper class to change every transition's easing.
  - Use separate `translate/scale/rotate` on the wrapper so the design's `transform` is untouched.
  - A gradient border over any design is a real child element with a mask.
  - Conic gradients turn via a registered `@property` angle.
  - Never write into shared control definitions. Call `refraction.forgetMergedControl` after changing a control definition.
  - A drawn-again widget loses classes another script gave it, so it announces itself with an event.
- 0.219.0: words no longer break inside a word on a phone (`overflow-wrap: break-word`); the designs with a plane and with space keep their own minimum width.

### Dual Button `refraction-dual-button` — dual-button
- **What it is:** two whole core Buttons as one pair, 26 looks (two buttons, in one piece, moving). Introduced 0.233.0 at the owner's request. Full description: [dual-button.md](../dual-button.md).
- **Parts:** Button twice (`btn`, `btn2`), without Alignment. A new setting of the core Button reaches both by itself.
- **Order of strength:** look, Both Buttons, the button's own Style. Keep look colors at (0,4,0) with hovers in `:where()`.
- **Handler:** only for the looks `slide` and `light`.
- **Check:** `scripts/check-dual-button.mjs`; `buttons` preset of `check-edit-and-site.mjs`. After a look changes: `scripts/make-dual-button-pictures.mjs`.

### Arrow Link `refraction-connector` (the Connector module) — connector
- **What it is:** draws an arrow from one element to another, as an SVG inside a zero-size widget.
- **Introduced:** 0.140.0; 0.141.0 made it work like a diagram tool. Connector Steps (below) took the panel name "Connector", and this one became "Arrow Link".
- **Owner requests answered:** pick on the page, visual side handles, swap, opacity.
- **Content tab:**
  - **Connect:** From and To (holding container, next, previous, CSS ID, or an element picked on the page), Side (r), Place Along The Side %, Swap start and end.
  - **Path:** straight, elbow or curved (r), Rounded Corners, Curve %, Gap At The Ends, Layer.
  - **Arrow Ends:** at the end and at the start (arrow, open arrow, thin arrow, dot, diamond, square, none), shown as pictures.
- **Style tab:**
  - **Line motion (own entrance):** flowing dashes, drawn when it comes into view, a travelling dot, Duration. None of them for reduced motion.
  - **Line:** color, Opacity, Width (r), Style, Ends Size (r), Travelling Dot Color.
- **Children:** none. The widget sits at its container's top left with no size, and the arrow overflows it. In Edit Mode a "Connector" chip selects it.
- **Drawing:**
  - PHP `render()` and `content_template()`.
  - Handler `assets/js/frontend/handlers/connector.js` finds both elements, reads the per-device `--rf-cn-*` custom properties and draws an SVG with `orient="auto-start-reverse"` markers. It redraws on ResizeObserver, window resize, load, and in Edit Mode on any setting change.
  - "Facing the other one" picks left/right or top/bottom, so arrows turn down when containers stack on phones.
  - Editor script `connector-editor` (Pick on the page: capturing mousedown/click, Esc cancels; Swap is one undo step).
  - With a Connector selected, its start is outlined dashed and its end solid.
- **Phone/tablet:** the path, sides and gap are per screen size. Stacked containers turn the arrow down.
- **Check:** `scripts/check-connector.mjs` covers six containers in a grid joined by Connectors, elbow, curved, both ends, dashed and dotted, the 3 animations, phones (430, 393, 375) turning arrows down with no sideways scrolling, and Edit Mode (chip, a Side change, the phone view).
- **Pitfalls:**
  - `max-width: 100%` on an absolutely placed child of a zero-size box makes it zero wide (lesson).
  - A widget that is not on the page gets controls a moment later in the editor (lesson 199).
- `draw()` measures first and leaves the drawing alone while the path, settings and motion are the same (`this.shown`): the observer on `body` fires in every frame while anything on the page opens (0.228.3).

### Connector `refraction-connector-steps` — connector-steps
- **What it is:** a nested widget of steps in order, each a container, with an arrow from each step to the next.
- **Introduced:** 0.142.0.
- **Content tab:**
  - **Steps:** Steps.
  - **Layout (r):** Steps in a row or one under another (phone default), Space For The Arrows, Arrow Along The Step %, Step Height.
  - **Arrows:** Line (dotted, dashed, solid, none), Head (chevron, triangle, double chevron, arrow in a circle, dot, icon, none), Icon, Arrow motion (flowing line, head nudging; not for reduced motion), Duration.
- **Style tab:** Arrows: color, Line Thickness, Head Size, Space From The Steps (r), Circle Color, Arrow In The Circle.
- **Children:** nested containers, 4 to start (`step_container( n )`: a plain container with a number, title and text, "Step #n"). Placeholder is the container slot (`get_default_children_container_placeholder_selector`). Editor scripts live in `assets/js/editor/` (module, view, `connector-steps.js`), entry `connector-steps`.
- **Drawing:**
  - PHP `render()` and `content_template()`.
  - No front-end handler: the arrow is absolutely placed in the middle of the gap, with `--rf-cs-cx/-cy/-rot` written per screen size. So no script is needed and Edit Mode shows it at once.
  - The line is a dots-or-dashes gradient background that the flow animation moves.
- **Phone/tablet:** one under another with arrows pointing down is the phone default.
- **Check:** `scripts/check-connector-steps.mjs` covers four steps with 3 centred arrows and none after the last, other looks and the flowing line, phones 430, 393 and 375 (down arrows, no sideways scroll), Edit Mode (four numbered steps, Add Step and moving keep an arrow between each pair).
- **Pitfalls:** `Part_Controls` and `settings-tabs` conventions apply. This widget is named "Connector" in the panel and `refraction-connector` is "Arrow Link", so do not mix them up. The older sample numbered steps check is outdated since 0.177.3 (new items are empty containers).

### Timeline `refraction-timeline` — timeline
- **What it is:** a nested widget. Each entry is a container to design freely; the widget draws the line, a marker per entry, a pointer from the entry to the line, and a text across the line.
- **Introduced:** 0.139.0; 0.183.0 added a per-entry Pointer Color.
- **Content tab:**
  - **Entries:** Entries (row: Title, Marker Text, Marker Icon, Side, Text On The Other Side, Pointer Color).
  - **Line And Markers:** Layout (r: line left, middle with alternate sides, or right; default middle, phones left), Zigzag: Next Entry Starts At %, Markers (dot, icon, number, text), Numbers (1 or 01), Marker Beside The Entry (r), Distance From The Top, Line Fills As The Page Scrolls, Pointer To The Line.
- **Style tab:**
  - **Spacing:** Room For The Line, Space Between Line And Entries, Space Between Entries, Padding (all r).
  - **Line:** color, Filled Color, Width (r), Style, Line Reaches.
  - **Markers:** Dot Size, Size, Icon Size, typography, Normal and Reached colors (background, icon or text, ring), Ring Width, Roundness.
  - **Pointer:** color and size.
  - **Text On The Other Side:** color and typography.
- **Children:** nested containers, 3 to start ("Entry #n"). Each goes into its own slot (`.rf-tl__item`). Moving and adding keep each container with its row (0.138.0).
- **Drawing:**
  - PHP `render()` and `content_template()`.
  - Each entry is a CSS grid row. The Layout's `selectors_dictionary` writes the columns and line place per screen size.
  - Handler `timeline.js` trims the line to the first and last markers and, with the scroll fill, sets `--rf-tl-progress` and `.is-reached`. It measures again when the size changes. Zigzag is computed by the script from the entries' heights only.
  - Editor script `timeline` (`index.js`, `timeline.js`, `views/view.js`).
- **Phone/tablet:** the line is on the left on phones, every entry sits right of it, and the other-side text is hidden.
- **Check:** `scripts/check-timeline.mjs` covers the middle layout, scroll fill, right line with icon markers, numbered markers, Zigzag, phones 430, 393 and 375 and tablet, and Edit Mode (Layout change, Add Entry, phone view). The `dynamic` preset of `check-edit-and-site.mjs` has a saved Timeline with a pink pointer.
- **Pitfalls:**
  - A per-entry style on a nested widget uses a repeater control with `{{WRAPPER}} {{CURRENT_ITEM}}` writing a CSS variable, named apart from the widget-wide control (`item_pointer_color` beside `pointer_color`).
  - Slides and rows must stay in step with their containers (`slide-order.md`).

### Timed Slides `refraction-timed-slides` — timed-slides
- **What it is:** looks and moves like the Slides widget's "Timed cards" layout (the current slide fills the widget, the next slides wait as cards that grow into the slide, a timer line, a progress line, a slide number). Every slide's content is a container.
- **Introduced:** 0.31.0 (Timed cards engine, in the Slides widget, since 0.28.0).
- **Content tab:**
  - **Slides:** Slides (row: card title and small text above it, background image with description, background color, YouTube video, next slide when the video ends, sound button) and Accessible name.
  - **Slider:** Height (r; 100vh, 640 px on phones), Layout (r: text and cards over the picture, or stacked, 0.133.0), Autoplay, Time per slide, Pause on hover, Timer line at the top, Transition, Transition speed, Shade over the background.
  - **Content Position (r):** Horizontal, Vertical, Text Alignment, Width, Content comes in.
  - **Cards:**
    - Cards of the next slides, Cards and arrows (r Show/Hide, 0.133.0).
    - Horizontal, Vertical, Width, Space from the edges.
    - Card width, shape (3/4, 4/5, 1/1, 2/3, 4/3, 16/9), gap, corners.
    - Titles on the cards, Arrows, Progress line.
    - Progress number (0.79.0: percent, fraction, spaced fraction, "2 of 5", padded "02 / 05"; before or after the line).
    - Slide number.
  - **Transitions (0.61.0):** Card grows into the slide (default), Fade, Slide in from the side, Slide up, Zoom in, Zoom out, Blur, Circle opens from the card, Wipe from the side, Wipe up, Curtain, Diagonal wipe, Flip (12 of them, plus grow). Going back runs the directional ones the other way.
- **Style tab:**
  - **Slider:** background and text color, Shade color, Timer and progress color, Timer thickness. Box (0.89.0, Normal and Hover): border, Rounded Corners, shadow, change duration. Padding and Text padding (moved here in 0.135.0).
  - **Cards:** title and label typography, text color, shade, Border, shadow, lift on hover.
  - **Arrows, line and number:** spacing, arrow size and colors, line fill and track color, thickness, corners, progress number and slide number typography and color.
- **Children:** nested containers, 3 empty ones to start. Each slide's container is marked `.rf-tco__text` and only the current one shows. Per-slide Card title and Background are in the row.
- **Drawing:**
  - PHP `render()` and `content_template()`.
  - Markup is `.rf-tco.rf-ts`: a stage, a content layer `.rf-ts__layer--content`, and a cards layer `.rf-ts__layer--cards`. Both layers are flex boxes.
  - Handler `timed-slides.js` runs the engine shared with Slides (`modules/card-motion/assets/js/timed-cards.js`, `cfg.effect`). Styles are in `widget-timed-slides` and card-motion's shared timed-cards CSS.
  - For effects other than `grow`, a copy of the new picture (with shade) is laid over the slider as `.rf-tco__grow--full` and animated by `transitionFrames`. Reduced motion changes slides at once.
  - The progress number is printed by `Timed_Slides::progress_text()` and kept in step by `progressText()`.
  - Editor: the slider follows the slide picked, does not autoplay, and rebuilds when slides change. Editor script `timed-slides` (index, view, module).
- **Phone/tablet:** defaults are content at the top and cards at the bottom, full width. 0.133.0 added Layout "Stacked: text, then cards" with the slider growing to fit, Padding, and per-size Cards and arrows. Text padding no longer has a phone default (0.135.0). The 2-layer phone overlap fix is the Stacked layout.
- **Checks:** `scripts/check-timed-slides.mjs` runs all twelve transitions (underway at the half-way point, then the second slide shows, no copy left, nothing moving), the previous arrow sliding from the left, and the per-view part. `scripts/check-box-style.mjs` covers the box. `scripts/check-card-motion.mjs` and `php scripts/test-card-motion.php` cover the shared card-motion engine.
- **Pitfalls:**
  - Text padding needs the container padding variable (`--padding-right`), not the property, or the slide container's own Padding is overridden (lesson 194; 0.177.2 fix).
  - Highlight Words inside a slide must keep their own mark: `Heading_Dual_Style` gives each setting the section's condition (0.79.0).
  - Keep the engine shared: Slides' "Timed cards" layout uses the same file.
- The number, the line and the counter change when the move starts (`heading` in `card-motion/assets/js/timed-cards.js`, 0.228.2); a press during the move waits and runs after it, and the last press wins. The timer's own move is skipped while a move runs.

### Showcase Wheel `refraction-showcase-wheel` — showcase-wheel
- **What it is:** a product slider after the owner's reference (Pinterest pin 847802698619661911) and sketch. A frosted card over a blurred picture, thumbnails below, and pictures that swing along a large wheel.
- **Introduced:** 0.113.0, in many later steps.
- **Content tab:**
  - **Slides:** Slides (row: Label, Badge, Picture and description, Thumbnail, Content on the left or right, Behind the picture: nothing, arc in a corner, shape, or ring) and Accessible name.
  - **Behind the picture, per slide:** Content/Style tabs (0.119.0):
    - Content: corner or shape pickers (built-in `Pure_Organic` or uploaded with "Upload or manage"), Animation (float, breathe, turn, wobble), Show behind or in front, Morph On Hover (0.136.0).
    - Style: Color, opacity, size, move, turn, Deco Blob Style (Solid, Outline, Solid with an offset outline).
  - **Floating images (0.119.0):** up to five per slide, with "Edit floating image" 1 to 5 (0.121.0).
  - **Picture move:** `pic_x` and `pic_y` (r).
  - **Thumbnails:** Show thumbnails, Position, Shape behind the current one (none, circle, rounded rectangle, rectangle), Labels (current, all or none), Arrows (next, previous and next, none).
  - **Arrangement (0.128.0):** Parts (r), Picture width, Space between the parts, Space above and below the text.
  - **Motion:**
    - Transition: Wheel, Slide or Fade.
    - The new picture comes from above or below.
    - Slide change duration and easing.
    - Turn the picture slowly.
    - Play by itself, Each slide stays, Wait while the pointer is on it.
    - The content coming in (0.116.0): None, Rise, Drop in, Slide in, Grow in, Come into focus, Wipe up, Swing in, with One after another, Time between them, Starts after, duration, distance and easing.
- **Style tab:**
  - **Box:** corners, Padding (0.135.0), border, shadow.
  - **Grain (0.136.0):** on slides' fill, only shapes, or both.
  - **Picture:** width, height, offset, shadow, Height on phones, shape or arc size and thickness.
  - **Arc in a corner.**
  - **Thumbnails:** size, spacing, offsets, label gap, shape color, corners, width, height and position, rise, label and badge colors and typography, arrow colors.
- **Children:** nested containers, 3 empty ones to start. Each is a slide's main container (its own background, overlay, border) holding a Content container. Each goes into its `.rf-sw__slot`.
- **Drawing:**
  - PHP `render()` and `content_template()`.
  - Markup is `.rf-sw` > `.rf-sw__slots` > `.rf-sw__slot` plus `.rf-sw__nav`. Slots share one grid cell and cross-fade.
  - Handler `showcase-wheel.js` animates `.rf-sw__picture` with the Web Animations API (wheel: rotates about a far-off point, 62 degrees; reduced motion changes at once). Thumbnails, arrows, left/right keys and swipe move it. The picture and floating images are draggable in the editor.
  - Settings the script reads are `frontend_available` with `render_type: none`.
  - Layering from the back: slide background, arc or blob (z 1), slide children (2), picture with floats (3) (0.135.0).
  - Editor script `showcase-wheel`. `refractionWidgetFx` paints the grain after each render.
- **Phone/tablet:** on phones (767 px and under) the picture sits above the content, thumbnails scroll with no scroll bar, and Arrangement chooses the order per screen size through `--rf-sw-*` custom properties.
- **Check:** `scripts/check-showcase-wheel.mjs` covers the site (slide backgrounds, sides, arc, ring or blob, thumbnails, halfway wheel motion, transitions, keys, autoplay, reduced motion, phone) and Edit Mode (same showcase, slide picked, per-slide side, Add Slide). `scripts/check-blob-morph-grain.mjs` covers the blob and grain.
- **Pitfalls:**
  - Slide order and moves must keep each container in its own slot (`slide-order.md`; `check-slide-order.mjs`).
  - A condition on a hidden control would also drop its CSS, so the floating image tabs hide others with a `:has()` panel rule (0.121.0).
  - Shared easings are labeled in `modules/pro-widgets/classes/motion-easings.php` and curved in `assets/dev/js/frontend/utils/motion-easings.js`.

### Ring Carousel `refraction-ring-diagram` — ring-diagram
- **What it is:** a carousel of points around a ring. The round hub shows the current point's container. It was "Ring Diagram" in foundation.4, renamed Ring Carousel in foundation.10. The widget name stays `refraction-ring-diagram`.
- **Owner requests answered:** two reference figures (a green "top five" ring of cards cut into arcs, a blue "five problems" figure of markers on a thin open ring).
- **Content tab:**
  - **Points:** Points (row: name, "On the ring" number, icon or picture, Picture in the hub (0.152.2), Color), Hub picture and description.
  - **Carousel:** Start at point, Play by itself (time, pause while pointed at), Content changes with (Fade, Slide up, Zoom, At once) and duration, Turn the ring to the current point, Names by the points, Previous and next arrows. The script reads these.
  - **Layout:**
    - Layout: Cards or Markers.
    - Arrangement (r): around the ring, a list (phone default), or "the circle, the points under it" (0.152.3).
    - First point at, Spread over.
- **Style tab:**
  - **Ring:** size, Height, Arc thickness (r), Current point's arc thickness (16 px), gap, color, thin line inside.
  - **Hub:**
    - Size (r), Space around the content %.
    - Background (Container Color or Gradient, 0.152.2) with Overlay (color or gradient, opacity, blend).
    - Hub picture changes with (Fade, Zoom, Slide, Blur, At once).
    - Text color, Halo.
    - The point's container fills the hub (0.152.4, replacing 0.152.3's Content position).
  - **Points:** width, cards (stand out, Container Background, Frosted glass, Border, Radius, Shadow, Padding), markers (size, background, icon color, gap), pointing dims other arcs.
  - **Reveal animation (own entrance):** None by default since 0.178.0; the ring draws and points come in, or everything grows from the hub.
- **Children:** nested containers, 5 empty ones to start ("Point n"). Old foundation.4 to .9 widgets with a hidden `hub` first row get a retired hidden slot. `get_new_item_elements()` makes new points start like the first ones. Placeholder is the `.rf-rd__slot` per row.
- **Drawing:**
  - PHP `render()` plus `content_template()`; `geometry()`, `arc()` and `side()` draw the same markup as the template.
  - Placement is pure CSS: `left: calc(50% + cos(var(--b)) * radius)`, with `--b` the angle plus the turn `--rf-rd-turn`, which the script animates.
  - Handler `ring-diagram.js` with animejs handles the current point, change, arc growing, turn, autoplay, arrows, keys, swipe, entrance and hover light. Without the script Point 1 still shows. Reduced motion and autoplay: it never plays in the editor or for reduced motion.
  - Editor: the row chosen in the panel shows in the hub (`activeItemIndex`). Editor script `ring-diagram`.
  - Points are buttons with `aria-pressed`; the widget is a region with `aria-roledescription="carousel"`.
- **Phone/tablet:**
  - Arrangement variables `--rf-rd-*` are written per screen size, so no media queries are needed.
  - List: the hub is a rounded card the full width, points are chips under it (at least 40 px high). Tablets (820, 1024) stay around a smaller ring.
  - Swipe sideways on the hub.
- **Check:** `scripts/check-ring-diagram.mjs` covers desktop, tablet (1024, 820), phone (390) and Edit Mode, with screenshots. It covers the hub content, click and keys, current arc, number/icon/picture and names, carousel options, old hub row, Markers, the entrance, the phone chips with swipe, and Edit Mode (a new point is a point, a dropped widget shows in the hub, a new widget has five points).
- **Pitfalls:**
  - Percent padding is a share of the containing block's width, so compute from the element's own size (lesson 56).
  - A check that only measures positions can pass with a broken layout; look at screenshots (cards were 40 px wide with checks green).
  - A hover-state fix is in lesson 50 (ignore `pointerout` for touch).
  - `.rf-rd__inner` collided with Record Details' CSS (lesson 164), so run `check-css-collisions.mjs`.
  - Default row names must follow the `get_default_children_title()` pattern.
  - Entrances are the author's choice since 0.178.0.

### Pin Board `refraction-pin-board` — pin-board
- **What it is:** a nested widget of notes pinned to a board, joined by lines.
- **Introduced:** 0.143.0; 0.144.0 added the board, heading and footer, free layout, reveal and more line shapes; 0.145.0 made the lines meet the notes.
- **Content tab:**
  - **Heading And Footer (0.144.0):** switches that add rows with a role.
  - **Notes:** Notes (row: Title, Pin Color, Tilt, Side, plus per-device position and width in the free layout).
  - **Layout (r):**
    - Layout: Zigzag, Grid or Free.
    - Note Width %, Overlap, Free: Starting Step Down, Columns, Space Between Notes (Column and Row, linked or not, since 0.215.0; a board saved with one number gets it both ways in `migrate_settings()`).
    - Tilt % (phones 60%).
    - On Hover (lift, straighten and lift).
    - Board Padding.
  - **Pins And Lines:** Pin (pushpin, flat pin, tape, none), Pin Place, Lines Between The Notes, Line Shape (curve, s-curve, loose, straight, elbow), Curve Strength, Line (dashed, dotted, solid, long dash, dash-dot), Line Ends At, Line Ends (arrow, dots, dot-arrow), Flowing Line.
- **Style tab:**
  - **Reveal animation (own entrance):** Notes Appear (drop, fade-up, zoom, swing), Lines Draw Themselves, Heading And Footer Too, Duration, Between Notes, Every Time.
  - **Board:** Paper (lined, grid, dots, plain), a container background group, Lines Color and Spacing, border, shadow, Min Height, corners.
  - **Notes:** Card Color, Padding, Corners, shadow, Pin Size.
  - **Lines (0.145.0):** color, thickness (r), opacity, dash length and gap (r), line ends, marker size, space from the notes, Leaves The Note At, Reaches The Next At, Layer.
- **Children:**
  - Nested containers, 5 numbered empty notes to start ("Note #n"). Each is a plain container (since 0.192.3) in a white card slot with a pin.
  - A Heading and a Footer are optional rows with a role. `get_default_role_elements()` fills them. A toggle in Edit Mode adds or removes the row and puts the container where the row went.
  - Placeholder is the container slot.
- **Drawing:**
  - PHP `render()` and `content_template()`.
  - The layout writes per-size custom properties (`--rf-pb-display`, `--rf-pb-note-w`, `--rf-pb-odd`, `--rf-pb-even`, `--rf-pb-mt`, `--rf-pb-zigzag`...).
  - Handler `pin-board.js` draws a cubic curve in `svg.rf-pb__links` from each note's laid-out box (`offsetLeft/Top/Width/Height`), turned with the note's tilt. It redraws when the board or a note changes size, and in Edit Mode on any setting change.
  - Reveal: an IntersectionObserver reveals `.is-pending` rows, and the line draws through a mask (`stroke-dashoffset`). It is not played for reduced motion, and Edit Mode replays it when a Reveal setting changes.
  - Editor `pin-board.js`: `toggleRole()`, dragging a note by its frame or pin, and a right-edge width handle. The place is saved per screen size in one history step. Dragging from the zigzag or grid turns that screen size to Free.
- **Phone/tablet:** phone notes are wider (82%) with a gentler tilt (60%), and curves are still drawn.
- **Check:** `scripts/check-per-device-settings.mjs` covers Space Between Notes. `scripts/check-pin-board.mjs` covers desktop zigzag (tilt, pins, curves, lined paper), grid, phones 430, 393 and 375, Edit Mode (5 notes, Add Note, Grid), and 0.144.0 (reveal, line shapes, board gradient, Heading and Footer, drag, resize, undo, saved places).
- **Pitfalls:**
  - Lines were first measured from the moving, tilted bounding box, so they ended in the air. They now use laid-out offsets (0.145.0).
  - A drag started inside a widget must `preventDefault()` its `pointerdown`, or the editor's HTML5 drag cancels it (lesson 228).
  - In Playwright, an `evaluate` that returns `$e.run( 'document/elements/create' )` breaks, so wrap it in braces (lesson 208).
  - Use `.rf-pb` prefixes. A repeater's per-row controls use `{{CURRENT_ITEM}}`.

### Accordion Panels `refraction-accordion-panels` — accordion-panels

- **What it is:** an accordion in five designs (`look`): Pictures, Cards (`features`), Chapters, Quotes, Rows. Nested: every panel has a container (plain, empty at first).
- **Introduced:** 0.225.0, from a video the owner sent ("5 accordions"); written from scratch.
- **Content tab:** Panels (title, second line, text, picture, video, icon, logo, colors, CSS ID; picture size, title tag, FAQ Schema), Design (design, one below the other, picture, closed titles, numbers, mark), Opening (first open, press or pointer, closing, several, duration, how the text comes in, pointed at, by itself).
- **Style tab:** Panels, Title (with the second line), Text And Content, Number Icon And Mark, Picture. Panels, titles and marks have Normal, Hover and Open, like the core Accordion.
- **Drawn:** server render and the same markup in `content_template()`; `handlers/accordion-panels.js` opens and closes (animejs). What a design brings is in the PHP const `DESIGNS`; a setting left at "As the design has it" follows it.
- **Checks:** `check-accordion-panels.mjs`, `check-edit-and-site.mjs --preset boxes`. Details: `accordion-panels.md`.

### Scroll Gallery `refraction-scroll-gallery` — scroll-gallery

- **What it is:** pictures or videos that move as the page scrolls, round one container for the text. Five movements (`move`): Gather around, Exploding grid, Photo orbit, Diagonal, Trio.
- **Introduced:** 0.228.0, from a reel the owner sent ("7 image sections"); its other two sections are the container's "Grows with the scroll".
- **Content tab:** Pictures (picture, description, video, link, size next to the others, part to keep in view; resolution, Open Large When Pressed), Movement (movement, Play, Show It Here At, direction, how far, ring, at the end, tilt, scroll length, pause at the end, follow softly), Text (place, shows, width, space to the edges), Screens (as wide as the screen, pictures shown, simple grid on).
- **Style tab:** Pictures (width, shape, space between, corners; Normal and Hover: opacity, filters, border, shadow, growing under the pointer; shade on the big picture). The text is styled on its own container and widgets.
- **Nested, with a plain list:** the pictures are `Controls_Manager::REPEATER` and the one container is the text's, so `has_fixed_children()` is true: without it, removing the first picture removed the text.
- **Drawn:** server render and the same markup in `content_template()`; `poses.js` holds the sums, `handlers/scroll-gallery.js` the page. `widen()` and `letStick()` come from `motion-effects/assets/js/full-width.js`, shared with Grows with the scroll.
- **Checks:** `test-scroll-gallery.mjs` (sums), `check-scroll-gallery.mjs`, `check-edit-and-site.mjs --preset boxes`. Details: `scroll-gallery.md`.

### Scroll Container `refraction-scroll-container` — scroll-gallery

- **What it is:** Scroll Gallery with an empty container in place of each picture, for any widgets.
- **Introduced:** 0.234.0, asked by the owner. Extends the Scroll Gallery class; same script, sums and stylesheet.
- **Content tab:** Containers (name, what it does: moves or stays in the middle, size next to the others), Movement, Words In The Middle, Screens (as Scroll Gallery).
- **Style tab:** Containers (width, shape or as tall as its content, space between, corners, space inside; Normal and Hover: background, opacity, filters, border, shadow, growing; shade on the big one).
- **Nested:** one container per row, in `.rf-sg__slot`; new ones are empty and plain.
- **Overflow** (0.235.0, Scroll Gallery too): Screens > Overflow, Default, Hidden or Visible per screen size.
- **The movement chosen always plays** (0.236.1, the owner's say): containers that fit are made readable (80% at least), bigger ones move as they are. No swap for another movement, no note in Edit Mode.
- **Checks:** `test-scroll-gallery.mjs`, `check-scroll-container.mjs`, `check-edit-and-site.mjs --preset boxes`. Details: `scroll-gallery.md`.

### Text Effects `refraction-text-effects` — text-effects
- **What it is:** the core Heading (part `hd`) whose title goes on with moving words: Text Before + Moving Text + Text After. 36 effects in five groups.
- **Introduced:** 0.224.0, from a video the owner sent ("36 text effects for the web"); written from scratch.
- **Content tab:** Effect (Effect, Moving Text, More Words, Part To Select, Text To Copy, After Copying, Text After), Heading (all of the core Heading's), Playing (again and again, once in view, pointed at; rest, speed, strength, Moves By Itself Too, Show A Small Pointer).
- **Style tab:** Moving Text (text color, effect color, text on it, typography, line, corners, faded text), then the Heading's own sections.
- **Drawn:** server render (plain words), then `handlers/text-effects.js` cuts and moves them; the drawings are in `assets/js/frontend/effects.js`, the sums in `sums.js`. No `content_template()`: Edit Mode asks the server.
- **Checks:** `check-text-effects.mjs`, `test-text-effects.mjs`. Details: `text-effects.md`.

### Image Stack `refraction-image-stack` — image-stack
- **What it is:** pictures stacked as cards, moved with animejs, with a content area showing the container of the picture in front.
- **Introduced:** 0.152.0-foundation.2.
- **Owner request answered:** it replaces the Image widget's Card stack. New Image widgets no longer offer it, and an Image that already shows a stack keeps it. Image Box keeps its own Card stack (see `card-motion.md`).
- **Content tab:**
  - **Pictures:** Pictures (row: name, picture, description, card color), Image size, Accessible name.
  - **Layout:** Classic (content beside the pictures: right, left, below or above per screen size; below on phones) or Cover (content over the front picture), Content placed (top, middle, bottom).
  - **Stack:**
    - Fan, Carousel, Deck or Shuffle.
    - Cards shown at each side (Fan and Carousel) or behind (Deck and Shuffle).
    - Pressing the front picture (next, or nothing; a picture behind always comes forward).
    - Ripple where it is pressed.
    - Play by itself, Time per picture, Move duration, Dots.
- **Style tab:**
  - **Cards:** width (r), shape (3/4 to 16/9), spacing, tilt, 3D turn, smaller behind, corners, shadow, front card outline, dim the cards behind, ripple color.
  - **Content:** width, space, cover padding, shade, text color.
  - **Dots.**
  - **Reveal animation (own entrance):** spread out from a pile or dealt one by one, None by default since 0.178.0, first time or every time.
- **Children:** nested containers, 4 empty ones to start ("Picture #n"). The front picture's container is `is-active`.
- **Drawing:**
  - PHP `render()` and `content_template()`.
  - The layout is a class on the widget (`rf-is-layout-classic|cover`), so changing it does not redraw.
  - Handler `image-stack.js` places every card with `pose()` using animejs. Playing by itself stops while the pointer or keyboard is on it, off screen and in a hidden tab. Nothing moves for reduced motion. Without the script the first picture shows with its container.
  - Editor `image-stack` script: the picture picked comes to the front, stack settings are redrawn by the script as soon as they change, and a new entrance plays once.
- **Phone/tablet:** the content goes below the pictures on phones. The card width is per screen size, and spacing is narrowed by the script where there is no room. Pressing a picture works with a tap and the arrow keys.
- **Check:** `scripts/check-image-stack.mjs` covers fan, Cover, Deck, the entrance, phone (no overflow), Image keeping or dropping its Card stack, and Edit Mode.
- **Pitfalls:**
  - `transform-style: preserve-3d` ignores `z-index`, so use `perspective` on the parent and leave children flat (lesson 57).
  - Entrances are off until chosen (0.178.0).
  - Every JS entry must be registered in `entries.mjs`.

### Focus Stack `refraction-focus-stack` — focus-stack
- **What it is:** a stack of slides where the slide in focus is a whole card and the others wait around it as slim cards showing only their header or footer. The motion follows a reference the owner chose (Pinterest pin 901564419162885729).
- **Introduced:** 0.110.0; later steps in 0.111.0, 0.112.0, 0.114.0, 0.116.0.
- **Content tab:**
  - **Slides:** Slides (row: slide_next, slide_prev, slide_focus, slide_focus_edit; the old `waiting_part` still counts) and Accessible name.
  - **Layout:**
    - Stack (up and down or side by side, r).
    - Moves (Down or Up; Left or Right).
    - The next slides show and The previous slides show (header or footer).
    - The slide in focus shows (everything, content only, header and content, content and footer).
    - Waiting slides on each side (none, one, two).
    - Go round, Height, Current slide at least, Turn the waiting slides' text.
  - **Motion:** Duration, Easing (12 shared easings), Fade the content in, Play by itself, Each slide stays, Wait while the pointer is on it, Clicking a waiting slide opens it.
- **Style tab:**
  - **Current slide.**
  - **Waiting slides layout (0.112.0):** Next and Previous tabs with padding, direction, justify, align and gap, written as the container's own layout variables.
  - **Waiting slides:** space between cards, widths and heights near and two away, opacity near and two away, background, border, radius, shadow.
- **Children:**
  - Nested containers, 3 empty slides ("Slide #n").
  - Inside a slide the first container is its header, the last its footer, the ones between its content. A slide with one container shows it always.
  - `new_items_like_defaults()` (0.111.0).
- **Drawing:**
  - PHP `render()` and `content_template()`.
  - Markup is `.rf-fs` (region, carousel, focusable, config in `data-rf-fs`) > `.rf-fs__slides` > the slide containers.
  - Handler `focus-stack.js`: marks `is-active`, `is-waiting`, `is-near/far`, `is-before/after`, `is-hidden`, sets CSS `order`, and animates each changed card's width and height with the Web Animations API. It fires `rf-focus-stack:change`. Reduced motion moves at once.
  - Editor: `render_type: none` on the script-read settings, so a change applies in about 0.1 s. The handler also listens to the settings model for undo and redo (`isStackSetting()`). A click on a waiting card selects what is in it rather than opening it.
  - Editor script `focus-stack` (model and view, including `keepsItemInPlace( index )`).
  - Reveal inside a waiting card: `reveal.js` also watches the element's parent (0.114.0) so a widget moved out of a clipped card still plays.
- **Phone/tablet:** a swipe always moves it, and the arrow keys work. The doc does not state phone-specific defaults beyond the shared responsive Stack setting.
- **Check:** `scripts/check-focus-stack.mjs` covers the stacks and parts, moving on (sampled half way), Moves up, side by side, autoplay, reduced motion, per-slide choices (0.114.0), and Edit Mode (same stack, settings at once, slide picked, new stack has 3 slides).
- **Pitfalls:**
  - A handler's `onElementChange` hears only panel changes. Also listen to the settings model for scripts, undo and redo (lessons 182, 202). The old check had passed only because jQuery UI resize handles were triggering a rebuild by accident.
  - `activeItemIndex` and selection in a waiting card: `keepsItemInPlace( index )`.
  - Reveal in a waiting card is clipped (see above).
- 0.219.0: waiting slides open with the keyboard (`role="button"`, unless the part shown has links). Turned words stay on one line and end in an ellipsis instead of being cut.

### Before and After `refraction-before-after` — before-after
- **What it is:** the After picture underneath, the Before picture over it cut at the divider (`clip-path`), and a handle on the divider.
- **Introduced:** 0.150.0; 0.151.0 changed the entrance.
- **Content tab:**
  - **Pictures:** Before, Before label, After, After label, Image size.
  - **Split and handle:** Direction (r, horizontal or vertical), Starting position (r), The visitor moves it (drag anywhere, drag the handle, follow the mouse "pointing", click to jump; touch always drags), Handle icon and custom Icon, Labels (always, on hover, hidden), Hint.
- **Style tab:**
  - **Pictures:** Shape (ratio), Height, Focus point, Corner radius, Border, shadow, Css filters for Before and After.
  - **Divider:** color, thickness, shadow, Color over the pictures.
  - **Handle:** Shape, Size, Icon size, Place along the line, Normal, Hover and Dragging colors and scale, Border, shadow, filter.
  - **Labels and hint.**
  - **Reveal animation (own entrance):** When it comes into view (sweep, nudge, reveal), Play, Duration.
- **Children:** none. There are no nested containers.
- **Drawing:**
  - PHP `render()`. I found no `content_template` for it, so Edit Mode uses server drawing.
  - Direction per screen size writes custom properties on `.rf-ba` (`--rf-ba-h/-v`, `--rf-ba-flow`, `--rf-ba-cursor`, `--rf-ba-touch`, `--rf-ba-turn`), so layout changes between screen sizes with no script. The server prints the desktop starting position in `--rf-ba-pos`.
  - Handler `before-after.js` uses pointer events with pointer capture. The handle is a `role="slider"` (arrows move 2, PageUp/PageDown 10, Home and End to the ends).
  - Entrance uses animejs `animate()`: sweep, nudge or reveal, started when 45% of the widget is in view and played every time it comes back into view (it returns to its first frame once fully out of view; Play "Only the first time" keeps it to one). It is skipped for `prefers-reduced-motion` and stopped when the visitor moves the divider.
  - The editor shows Starting position, Direction and handle shape at once.
- **Phone/tablet:** side by side on a computer and top and bottom on a phone from one widget (Direction is responsive). `--rf-ba-touch` leaves the scroll direction to the page on touch screens.
- **Check:** `scripts/check-before-after.mjs` covers horizontal and vertical splits (red and blue pictures), dragging, keyboard, pointing, covered labels fading, the hint, per-size direction, the entrance and reduced motion, and Edit Mode previews of Starting position, Direction and handle shape.
- **Pitfalls:** none written in the docs beyond the general rules (a Pro_Widget; no wrapper-class dependence).
- **0.217.0:** the pictures fill the frame whatever its shape (`height: 100% !important`: the page's `img { height: auto }` and some themes' inline height won before, and a tall frame stayed empty below).

### 3D Product Viewer `product-viewer` — build-scene
- **What it is:** one product in 3D that visitors turn, zoom and explore through points on it. Details: `docs/refraction/product-viewer.md`.
- **Introduced:** 0.204.0-foundation.5.
- **Content tab:** Model (sample chair or `.glb`, picture, load near / on a button, Height (r)), Points (Place A Point button, rows: title, text, link, button text, turn to it, come closer, hidden `place`), Card Button (core Button), View And Light (Use The View I See Now, start angle / tilt / size, turning, light, brightness, shadow), What Visitors Can Do (look from above, zoom, buttons, hint).
- **Style tab:** Stage, Points (sign, size, pulse, colors), Card (box, title, text), Card Button and its icon (core Button), Buttons.
- **Drawing:** PHP `render()`; `product/loader.js` (small, animejs) fetches the 3D bundle `build-scene-frontend` only near the screen and starts `product/viewer.js`. Pure sums in `product/view.js`.
- **Edit Mode:** the running viewer is handed to the redrawn markup (`adopt()`), view settings are `render_type` none and read live (`LIVE`), titles and texts are data bindings.
- **Shared parts:** the card's button is the core Button (`pb`). The card's title and text are small row texts with color and typography only, like Blog Posts' titles.
- **Phone/tablet:** a sideways swipe turns, up and down scrolls the page, two fingers zoom; the card is a sheet along the bottom under 560 px.
- **Check:** `scripts/check-product-viewer.mjs` (`--only library,site,files,phone,still,editor`), `scripts/test-product-viewer.mjs`.

### 3D Build Scene `build-scene` — build-scene
- **What it is:** a 3D model whose parts fly in stage by stage while the visitor scrolls through a pinned section. Works on any site (a house being built, a product assembled).
- **Introduced:** 0.17.0; later versions are listed below.
- **Content tab:**
  - **Model:** Model (built-in sample house or an uploaded `.glb`), 3D model, Description for screen readers, Still image.
  - **Animation (0.29.0 and 0.30.0):** Model motion (Build in stages, Turntable, Drive in, Play the model's own animation, Float), Turns over the scroll, Wheel parts, Comes from, Animation name, Plays (loop or with the scroll), Speed, Show the stages on the site, Detect wheels and animations.
  - **Build:**
    - Stages (row: title, text, parts patterns). "Fill stages from the model" (0.23.0) reads the `.glb` outline.
    - Order inside a stage (bottom to top, by name, as in the file), Parts come (above, sides, all around), Distance, Overlap, Movement.
  - **Parts (0.85.0, up to 100):** a row names a part (patterns) with four tabs:
    - Content: Hide, Label on the part, Link.
    - Look: Color, Opacity, Metal, Roughness, Glow.
    - Place: Move, Tilt, Turn, Size.
    - Build: Comes from, Later by.
    - "Add every part of the model" button.
  - **Scroll:** Scroll length (r), Pause on the finished model, Preview in the editor.
  - **Camera and light:** Angle at the start and end, Height of the view, Zoom, Drag to turn, Light (daylight, studio, dusk), Shadows, Show the still image on phones instead.
  - **Visitor controls (0.21.0):** Build, Parts (exploded view), Aerial buttons, Auto-rotate, Day and Dusk, per-animation Animation buttons, button position, Grab to rotate, Follow the cursor, Rotate on its own, Parts view spread.
- **Style tab:** Scene (background, width and alignment r, height), Captions, Progress (with clickable stage names, dim option), Visitor controls.
- **Children:** none.
- **Drawing:**
  - PHP `render()` only; the editor redraws the widget after each change and the old scene frees its WebGL context.
  - Script `build-scene-frontend` (`frontend.js`, `scene.js`) bundles three.js 0.187 (MIT, about 700 KB minified, 180 KB gzipped). It is loaded only on pages that use the widget, and the model loads when the section is within a screen of the viewport.
  - Pure logic: `timeline.js` (tested) and `glb-outline.js`. Editor script `build-scene-editor` (`editor.js`: preview slider, part picking and lighting, `refractionBuildScenePick`).
  - `Classes\Glb_File` checks uploaded `.glb` files. Compressed (Draco and Meshopt) models work since 0.204.0-foundation.5 (`load-model.js`).
  - Pin is `position: sticky` inside a track of Scroll length screens. Smoothing follows the scroll.
  - Reduced motion: the finished model shows and the section is not stretched; no float, no looping clip, no follow, no easing-out turn. No WebGL: the still image or a short message.
  - The canvas has `role="img"` and the stage captions are real text.
- **Phone/tablet:** phones draw at a lower pixel ratio and with smaller shadow maps. "Show the still image on phones instead" skips 3D there entirely. Captions are always at the bottom on phones, with the model lifted above. Touch drags turn sideways only, so vertical swipes still scroll.
- **Checks:** `php scripts/test-build-scene.php` (.glb check); `node scripts/test-build-scene.mjs` (timeline logic); `scripts/check-build-scene.mjs` (uploads, editor panel and preview slider, sample house and uploaded model building with the scroll, captions, reduced motion, phones, no WebGL, with screenshots and a scroll recording); `scripts/check-build-scene-parts.mjs` (0.85.0 Parts); `scripts/check-slides-video-3d.mjs` (the 0.29.0 and 0.30.0 animations, with fixtures from `scripts/fixtures/make-figures.mjs`).
- **Pitfalls and not yet:**
  - The Ask Claude panel and Seedance video are planned.
  - A `.glb` upload needs the media upload right and a valid glTF 2 header.

### Scroll Sequence `scroll-sequence` — build-scene
- **What it is:** a second widget in the Build Scene module. It plays a video or a numbered image sequence with the scroll, forward and backward, in a pinned section (the same track and pin as Build Scene).
- **Introduced:** 0.18.0; Gallery mode in 0.23.0.
- **Content tab:**
  - **Media:**
    - Play: Image sequence, Video or Image gallery.
    - Frames (up to 600), Frame order (by file name, natural order, or as selected), Image size.
    - Video: MP4 or WebM without sound; export with a keyframe on every frame (`ffmpeg -g 1`).
    - Gallery mode: Each image (zooms in, zooms out or alternating), Zoom %, Turn degrees, Overlap with the next image.
    - Fit, Description for screen readers, Still image.
  - **Text:** Text over the sequence (row: title, text, from % to %, left/center/right/bottom).
  - **Scroll:** Scroll length, Pause on the last frame, Show a progress line, Show the still image on phones instead, Preview in the editor.
- **Style tab:** Scene (background, height, Shade behind the text) and Text (title and text colors and typography, width).
- **Children:** none.
- **Drawing:**
  - PHP `render()` only.
  - Own small script `scroll-sequence-frontend` (`sequence-frontend.js` with `sequence.js`, about 10 KB, no three.js). Frames are drawn on a canvas and loaded progressively (first and last, then every 16th, 8th, 4th... frame).
  - The video is downloaded once and played from memory so seeking is instant, falling back to the address if that download fails.
  - Reduced motion and "still image on phones": the still image (or first frame) with each text one after another, without the long scroll.
- **Phone/tablet:** same pinned track; the phone option swaps in the still image.
- **Check:** `scripts/check-scroll-sequence.mjs` (needs ffmpeg) covers frames imported in reverse order still playing by name, overlays, video seeking, reduced motion and the editor preview. `sequence.js` logic (`loadOrder`, `frameAt`, `fitRect`, `galleryLayers`) is covered by `node scripts/test-build-scene.mjs`. The Build Scene doc says these are "tested".
- **Pitfalls:** smoothing must follow the scroll at the same speed on slow and fast screens (0.23.0).

### Marquee `refraction-marquee` — interactions
- **What it is:** a band of words, icons and images that runs on and on (one row, or two going opposite ways), speeding with the scroll, tilted, with faded edges.
- **Introduced:** 0.47.0.
- **Content tab:**
  - **Items:** Items (row: text, icon or image, each with a link; text can be Outlined; icons and images get a name for screen readers), Between Items (an icon, a character or word, or nothing), Icon, Character or Word.
  - Names Under The Pictures `image_names` and Pause Button `pause_button` (44 px, class `is-stopped`, hidden when nothing moves), both 0.220.0, each with its style.
  - **Motion:** Runs Towards (left or right), Speed (px/s), Rows (one or two), With The Scroll (steady, speeds up, or speeds up and turns with the scroll direction), Pause On Hover (also on keyboard focus), Tilt (r), Fade The Edges, Fade Width.
- **Style tab:**
  - **Band:** background (and the second row's), Padding, Space Between Items and Rows.
  - **Text:** typography, color, link hover color, Outline Width.
  - **Icons and Images:** Icon Size, Separator Color, Turn The Separator, Image Height, Image Corners, Gray Until Hovered.
- **Children:** none.
- **Drawing:**
  - PHP `render()` only.
  - Markup is `.rf-marquee[data-rf-marquee]` > `.rf-marquee__row[data-dir]` > `.rf-marquee__track` > `.rf-marquee__group`. The second row and every copy are `aria-hidden` with their links out of the tab order, **not inert** (0.220.0): inert made a linked picture dead as soon as it came round again. A link that gets the focus is brought into view by moving the animation's time (`reveal()`); the rows clip instead of scrolling.
  - Script `modules/interactions/assets/js/marquee.js` (`marquee-frontend` in `entries.mjs`; registered as `refraction-marquee` in the Interactions module, shared stylesheet `refraction-interactions`). It copies the group until the track is twice the row's width, sets `--rf-mq-shift` and `--rf-mq-time`, and adds `is-running`. The CSS animation then loops with no seam. The scroll response uses the animation's `playbackRate` (up to 7x, negative for "follow"), eased back each frame. It pauses off screen and on hover, and lays out again on resize and when web fonts arrive.
  - It does not use animejs (CSS animation plus `playbackRate`).
  - Reduced motion: no copies, no animation, and the items wrap.
  - A page with a marquee gets `body { overflow-x: clip }`, so a tilted band never scrolls the page sideways.
  - The module enqueues the Marquee in the editor preview (`enqueue_for_preview`).
- **Phone/tablet:** Tilt is per screen size, and the band is full width with edge fade.
- **Check:** `scripts/check-marquee.mjs` (names, links of copies, keyboard, pause button, phone, Edit Mode), `scripts/check-interactions.mjs` and `php scripts/test-interactions.php`.
- **Pitfalls:** Reveal text splitting must leave a marquee's repeated copies alone (0.40-ish fix recorded in the changelog), and Highlight Words is on Marquee too.

### Phone Showcase `refraction-phone-showcase` — interactions
- **What it is:** an interactive walk-through of an app. Steps on one side, a phone (or tablet) on the other showing the screen of the current step, floating cards around it.
- **Introduced:** 0.53.0.
- **Content tab:**
  - **Steps (up to 20):**
    - Row: icon, title, description, Screen image and its background.
    - Text Above The Steps with Its Icon, Heading and Heading HTML Tag, Description.
    - Step Number (current, every step, or never).
    - Two buttons, each with Show (Text and icon, or Image only), Link, Image, Image Height, Small Text Above (store badges), Icon and Icon Position.
    - Each step also has "Style Of This Step" tabs (Normal, Hover, Active).
  - **Phone:** Device (13 CSS frames: phones with camera island, notch, hole, edge-to-edge, rounded, compact, classic home button, foldable, clay, outline, tablet upright and sideways), Color (9) or Frame Color, or "My own frame image" with Screen From The Top/Right/Bottom/Left and corners. Status Bar and Time, Screenshots (fill from the top, full width scrolling, whole), Screen Change (slide in, fade, zoom, at once), Tap The Phone For The Next Step, Play By Itself, Time Per Step, Phone Floats Gently.
  - **Floating Cards (up to 100):** each card has Content and Style tabs: icon, title, text, stars, Horizontal Orientation and Offset, Vertical Orientation and Offset (responsive, % of the phone, dragged in the editor), Shown On Step (0 means always). Cards Float and Cards On Phones.
  - **Layout:** Phone On The (left or right), On Small Screens, Order Of The Parts (r, 0.128.0), Steps (r show or hide), Phone Width, Steps Width, Space Between, Space Between Steps.
- **Style tab (0.87.0, organised per part):**
  - Highlighted Text sections per part; Pill; Heading; Description.
  - Steps (Normal, Hover, Active; Progress Bar).
  - Phone (colors, box, place, size and tilt).
  - Deco Blob (0.136.0, with Morph On Hover).
  - Grain.
  - Floating Cards (Normal and Hover).
  - Buttons (alignment, per-button colors, border, padding, corners, shadow, Lift On Hover, Hover Transition).
  - Hover animation (the two buttons' quick effects).
- **Children:** none. It is not nested; steps and cards are repeater rows.
- **Drawing:**
  - PHP `render()` only. The widget is `Phone_Showcase` in `modules/interactions/widgets/phone-showcase.php`, and I found no `content_template`.
  - Typing in a text (Label, Heading, Description, a step's Title and Description, a card's title and text, the button texts) changes only that text in the editor, through data bindings (`bind()`: `data-binding-*` attributes, `editType` `lines` = escaped with new lines kept). Before 0.197.0 every letter drew the whole widget again on the server and the preview jumped back to step 1. An emptied text, a part with Highlight Words, a text changed together with another setting, and every other setting still draw it again.
  - Script `phone-showcase.js` (`phone-showcase-frontend`, registered as `refraction-phone-showcase`). Steps are `role="tablist"`/`tab` with `aria-selected`, and the screen is their `tabpanel`. Click, arrow keys, Home and End change the step. A tap inside the phone shows the next step.
  - Screens before the current one get `is-past`. Autoplay shows a timing line, pauses while hovered or focused, off screen and in a hidden tab, and never runs for reduced motion (which also stops the floating).
  - The 13 device frames are CSS and scale as one piece (container query units).
  - The editor drag of cards is `editDrag()` in `phone-showcase.js`.
  - Shared with Device Showcase: `Phone_Showcase::devices()` and the `.rf-phone` CSS.
- **Phone/tablet:** steps stack with the phone on small screens (Order Of The Parts per size, hide Steps per size, default cards on phones setting).
- **Checks:**
  - `scripts/check-phone-showcase.mjs`: steps beside the phone, step and tap changes, number replacing the icon, floating cards tied to a step, 20-step cap, every device and an own frame, autoplay and pause, reduced motion, stacked on phones, editor.
  - `scripts/check-showcase-step-style.mjs`: each step's own style tabs.
  - `scripts/check-box-style.mjs`: step icon colors.
  - `scripts/check-blob-morph-grain.mjs`: Deco Blob and Grain.
- **Pitfalls:**
  - A widget drawn only by PHP `render()` is drawn again on the server for every setting change; for texts add data bindings (see Drawing), or the preview reloads on each letter.
  - A Global Color picked on a repeater item did nothing in the preview before 0.74.0 (the parser used the element's `__globals__`).
  - Repeater items saved without the editor have no `_id`, so every default card sat on top of each other until 0.177.2. `Control_Repeater::get_value()` now gives `rd<index>`.
  - Set the style on the part's own class, not a shared one.
  - `Icon_Box_Style::controls()` is the shared icon box trait.

### Tabbed Menu `refraction-tabbed-menu` — tabbed-menu
- What it is: a menu button with a panel of tabs, links and submenus (0.210.0). Full description: `../tabbed-menu.md`.
- Settings: one repeater `items` whose rows are a tab, a link or a link under a link (order is structure; a tab can take a WordPress menu); Opening, Menu Button, Submenus, Movement. Style: Menu Button, its icon, Size And Lines (also While The Menu Is Open), Panel, Tabs, Links, Submenus.
- Shared parts: Button as `opn` (drawn with `Part_Render::as_button()`; the lines take the place of its text), `Part_Style` for tabs, links, sheet and submenu. Highlight Words leaves it out.
- Drawn: on the server (`is_dynamic_content()` true). Row texts are bound (`data-binding-*`), so typing does not draw it again; what was open is kept by widget id in the handler.
- Phone: submenus open under their link, first tap opens, 44 px links.
- Pitfall: submenus are placed from the panel, so nothing between them may be positioned or keep a transform; `play()` takes every style off again.
- Checks: `check-tabbed-menu.mjs`, `test-tabbed-menu.php`, preset `menus` of `check-edit-and-site.mjs`.

### Flip Book `refraction-flip-book` — flip-book
- What it is: a book whose pages are containers or the pages of a PDF (0.213.0), in three looks. Full description: `../flip-book.md`.
- Settings: Pages, Book, Turning, Controls; Style: Book, Pages, Arrows, Page Bar, Page Number, Play, Full Screen And Download. For a PDF the list of pages, the text color and the space inside are hidden.
- Shared parts: `Part_Style` for the arrows, number and buttons. The pages are plain containers; their paper and padding come from `:where()`, so a page's own settings win.
- Drawn: on the server; the handler (`rf-bk`) lays the pages out and watches the list, so adding, copying and moving pages needs no new draw.
- Phone: one page, swipe with a finger, scrolling up and down stays the browser's.
- Pitfall: put nothing of the book inside a page and never clone one. What must lie over a page is a twin in `.rf-bk__over`, moved the same way. A PDF's sheets are in `.rf-bk__sheets`; `collect()` decides which are the pages.
- Checks: `check-flip-book.mjs`, `test-flip-book.mjs`, preset `books` of `check-edit-and-site.mjs`, `check-slide-order.mjs`.
- **0.217.0:** with the arrows beside the book, its column is `minmax(0, 100vw)`, so the widget is as tall as the book it shows (it was shorter on a phone, and the book ran over what follows).

### User Profile widgets `refraction-profile-*` — user-profile

Seven widgets on one base, `Base\Profile_Widget` (signed-out line, accent and box, title, action buttons, Edit Mode), one
stylesheet (`rf-pf`) and one front-end handler that keeps them in step: each saves by `Classes\Ajax` and the answer goes to
all of them through the `refraction/user-profile/changed` event on the document.

- Button parts: Header `btn` (its own link) and `lo` (log out); Details `eb`, `sb`, `cb`; Activity `btn`; Menu `si`;
  Security `pb`, `ob`. Second-place ones are outlines (`rf-pf-quiet`, `global_defaults => 'fonts'`). Title: Heading part
  `ttl`, with {name}, {first_name}, {greeting}, {email}.
- Phones: one column, the Header stacks, Account Menu's list and row scroll in one line, its panel stays on the screen.
- The rules on whose data is shown and what may be changed are in `docs/refraction/user-profile.md`: read them first.
- Check: `scripts/check-user-profile.mjs`; preset `profile`.

### User Details widgets `refraction-user-*` — user-profile

Twenty-four small widgets in their own panel group, so a page with a design of its own can put each detail where it wants
it: Photo, Cover, Name, First Name, Last Name, Username, Email, Phone, Address, City, State, Zip Code, Website, About Me,
Birthday, Company, Job Title, Member Since, Role, Member Number, Activity Count, Field (any other), Edit Profile Button and
Log Out Button. The details extend `Base\User_Info`, which has all their settings; a widget only says its label and icon
(`about()`), what it shows (`source()`) and which fields change it (`fields()`).

- Layouts (`look`): plain, stack, under, line, icon, card, pill, tab, bar, frame. Color styles (`tone`, for icon, card,
  pill, tab): soft, solid, outline, none. One markup (`rf-uf`), the stylesheet does the rest (`_user-details.scss`).
- Changing (`editing`): page (with the Edit Profile Button, the start), pencil, both, never.
- The answer is drawn by `Classes\Info::draw()` from a signed config, on the page and again after a save.
- Button parts: Edit Profile Button `eb`, `sb`, `cb`; Log Out Button `lo`. Quiet ones as in the User Profile widgets.
- Handler: `user-details.js`, on top of `user-profile.js`. In Edit Mode nothing opens; `preview_form` shows the forms.
- Check: `scripts/check-user-details.mjs`; preset `user-details`.

### Not covered by a separate widget
- **Card stack** (Image Box and old Images) lives in `modules/card-motion` with `docs/refraction/card-motion.md`. `scripts/check-card-motion.mjs` covers it.
- The Slides widget's Timed cards layout shares the timed-slides engine (see Timed Slides).

---

## Patterns across Refraction's own widgets

**Module structure**
- One folder per widget, `modules/<name>/`:
  - `module.php`: class `Module extends Core\Base\Module`, `get_name()`, `get_widgets()` returning class names, and asset registration on `refraction/frontend/after_register_styles` (`wp_register_style( 'widget-<name>', get_css_assets_url( 'widget-<name>' ) )`). Scripts register on `after_register_scripts`.
  - `widgets/<name>.php`: Widget_Base, Widget_Nested_Base or Pro_Widget.
  - `assets/scss/frontend.scss`: built to `assets/css/widget-<name>.min.css`.
  - `assets/js/frontend/handlers/<name>.js`: element handler.
  - `assets/js/editor/{index.js,module.js,<name>.js,views/view.js}`: editor script.
- The module name must be one line in `core/modules-manager.php` (lines 137 to 168 for these).
- Class to file mapping is by convention (`Foo_Bar` becomes `foo-bar.php`), as in `includes/autoloader.php`.
- Module files that two widgets share live in one module. Floating Container and Device Showcase are both in `modules/floating-container`, Marquee and Phone Showcase in `modules/interactions`, Build Scene and Scroll Sequence in `modules/build-scene`.

**Asset registration**
- Editor JS entries go in `BASE_ENTRIES` of `scripts/vite/shared/entries.mjs`: `timed-slides`, `image-stack`, `dynamic-tabs`, `ring-diagram`, `focus-stack`, `showcase-wheel`, `dynamic-container`, `floating-container`, `content-text`, `timeline`, `connector-steps`, `pin-board`.
- Front-end files that are not element handlers are also entries there:
  - `build-scene-frontend`, `scroll-sequence-frontend`, `build-scene-editor`.
  - `marquee-frontend`, `interactions-frontend`, `phone-showcase-frontend`.
  - `connector-editor`, `animated-button-editor`.
  - `card-stack-frontend`, `slides-cards-frontend`.
- Element handlers load lazily through `assets/dev/js/frontend/elements-handlers-manager.js`, one `refraction-<name>.default` line each (lines 46 to 60), plus `'content-text.default'` for the icon-box handler. The nested widgets' stylesheets are generated per widget (`widgets-css.mjs`, `widget-<name>.css`). Module SCSS folders listed in `SASS_TARGETS` of `scripts/vite/plugins/scss-build.mjs` are `content-text`, `build-scene`, `card-motion` and `interactions` (output `assets/css/modules/<name>/`).
- Every new JS or SCSS file must be registered or it never reaches the zip.
- Shared files that conflict on merge: `core/modules-manager.php`, `readme.txt`, `entries.mjs`, `elements-handlers-manager.js`.

**Editor scripts**
- The nested widgets enqueue their editor script on `refraction/editor/before_enqueue_scripts` with `nested-elements` as the dependency. Module editor scripts use `whenEditorReady()` instead of the `refraction/init` event only (lesson 213).
- A settings-driven handler listens to `onElementChange` plus the container's settings model `change` (lessons 182, 202).
- Settings the script reads are `frontend_available` with `render_type: none`.
- Nested widgets keep rows and containers in step (`slide-order.md`, `NestedViewBase.attachHtml()` and `placeChildrenInSlots()`). They give each child its slot through `get_default_children_container_placeholder_selector()` or a placeholder selector.
- Items copy and paste through the repeater insert hook.

**Drawing and "what you set shows in Edit Mode"**
- The nested widgets (Dynamic Container, Dynamic Tabs, Floating Container, Device Showcase, Connector Steps, Timeline, Timed Slides, Showcase Wheel, Ring Carousel, Pin Board, Image Stack, Accordion Panels, Scroll Gallery, Focus Stack) have both `render()` and `content_template()` printing the same markup.
- Widgets built on the server only (Content Text, Animated Button, Before and After, Build Scene, Scroll Sequence, Marquee, Phone Showcase) have no `content_template`, so the editor draws them from the server.
- A layout that must change per screen size is a responsive control whose `selectors_dictionary` writes CSS custom properties, with the other value set to `initial`. The panel writes them per device, so there are no media queries of our own (lesson 49).

**animejs and reduced motion**
- animejs is the one shared script `refraction-anime`; list it in `get_script_depends()` (Dynamic Container, Dynamic Tabs, Floating Container, Image Stack, Ring Carousel, Before and After, Animated Button, Device Showcase, Pin Board's reveal).
- Exceptions use the Web Animations API (Focus Stack, Showcase Wheel) or CSS animation (Marquee, Connector flow, Connector Steps).
- Every widget checks reduced motion and nothing moves for it, or the content changes at once.
- No widget plays its own entrance until the author picks one (0.178.0).

**Docs and check conventions**
- One doc per widget in `docs/refraction/`, updated with the code. `widget-settings-map.md` is generated (`scripts/map-widget-settings.php`) and read before changing a widget. `widget-features.md` and `shared-parts-coverage.md` hold the shared-part rules. `lessons.md` gets every new lesson in the same commit.
- A `scripts/check-<widget>.mjs` per widget: Playwright with Chromium, `--site DIR --port N --shots DIR` arguments, checks the site at desktop, tablet and phone (390 or 430/393/375), no horizontal overflow, reduced motion, and Edit Mode previews of settings, with screenshots.
- A few widgets also have `php scripts/test-<module>.php` or `node scripts/test-*.mjs` for pure logic.
- Before saying a widget change is done run `.claude/skills/verify-widgets/SKILL.md`:
  - `node scripts/check-css-collisions.mjs`;
  - `check-edit-and-site.mjs --preset <family>` on a saved page in Edit Mode and on the site at 1280 and 390 (the `dynamic` preset holds Dynamic Container, Dynamic Tabs, Floating Container, Device Showcase and Timeline; the `text` preset holds Content Text);
  - the widget's own check;
  - looking at the screenshots.
- Naming: each widget has its own CSS prefix (`rf-dc`, `rf-dt`, `rf-fc`, `rf-ds`, `rf-ab`, `rf-cs`, `rf-tl`, `rf-ts`/`rf-tco`, `rf-sw`, `rf-rd`, `rf-pb`, `rf-is`, `rf-fs`, `rf-ba`, `rf-marquee`, `rf-showcase`). Colliding class names break other widgets in the editor (lesson 164).

**Reused rules**
- A widget's button, heading, text, icon list or box uses `Part_Controls` and `Part_Render` (shared parts rule).
- Per-nested-item style uses a repeater control with `{{CURRENT_ITEM}}`.
- A widget that reads settings in PHP must handle `is_type_instance()` (lesson 132).
- Global colors read in PHP use `Color_Value::of()` (lesson 158).
- Hover looks go in `@media (hover: hover)` plus a touch class (lessons 85, 175).
- Nested defaults come from `get_default_children_elements()` through `without_widgets()`: empty containers, no sample widgets (0.177.3, `scripts/test-nested-defaults.php`).
- Build-time pitfall: `git checkout -- assets/dev/scss/direction` after every build.
- Check pitfalls: `$e.run` history waits about 1.2 s, wait for controls to load before `document/elements/create`, and the editor panel covers the preview's left edge.
