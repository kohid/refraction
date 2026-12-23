# Editor panel speed (0.75.0)

Refraction has eight screen sizes (desktop, tablet, mobile extra, mobile and the four phone sizes), and every
responsive control is copied once per size (`editor-base.js`, the responsive duplication). The panel used to build a
view for every copy of every control in the open section and hide the other sizes with CSS, so a section full of
responsive controls was slow: Advanced > Layout built 184 views (169 of them copies) on every element; on a slower
computer opening the Advanced tab took over two seconds.

`assets/dev/js/editor/views/controls-stack.js`: `filter()` now skips another screen size's copy
(`isOtherDeviceCopy()`: the control's `responsive.max || responsive.min` is a device other than the current one).
Copies that start or end a popover (`popover.start` / `popover.end`, such as the last copy of a typography group) are
always built, or the popover would not close. `onDeviceModeChange()` builds the new size's copies by rendering the
children again. Measured on the test machine: Advanced 220-250 ms -> about 30 ms, 184 -> 44 views.

Check: `node scripts/check-panel-speed.mjs --site DIR --port N` (speed; mobile copies built, shown and saved to the
mobile setting; typography popover on mobile; back to desktop).

## What else had to change

- `controls/base-data.js`: a responsive control's views looked up their other screen sizes' copies (to refresh their
  inherited placeholders, `getResponsiveChildrenViews()`), and one that was not built made the change handler fail
  before the preview's CSS was redrawn. Missing copies are now skipped. When a copy's parent has no view (editing
  mobile while the desktop copy is not built), the inherited placeholder is worked out from the saved settings
  (`preparePlaceholderFromSettings()`, same cleaning as the views: only the parts that are set and differ from the
  default), so the greyed values still show.
- The check also proves: a responsive setting changed with its section open reaches the preview at once, and the
  mobile copy shows the desktop margin as its placeholder.


## Sections, colours, fonts, lists (0.76.0)

Measured per section across a container, Heading, Button, Image, Icon Box and Phone Showcase: the slow ones built
many settings that were hidden (83 of 114 in Phone Showcase > Style > Steps; 68 of 89 in Advanced > Background) and
spent most of their time creating colour pickers (Pickr) and font lists (select2).

- `regions/panel/pages/editor.js`: `filter()` also skips controls whose conditions fail (`isActiveControl`);
  popover start / end controls are always built. A settings change runs `syncShownControls()` on the next frame,
  which builds the views of controls that now apply and inserts them in place (`insertControl()`: before the next
  built control or after the previous one, inside or outside its popover, closed under a hidden inner tab). The views
  already built are never destroyed by this, because the change can come from a click whose code is still running.
- `controls/color.js`: a swatch with the picker button's look until the control is pointed at, focused or clicked
  (`showSwatch()`, `ensurePicker()`; `activate()` builds it too). Dynamic tags move their switcher into the picker
  on `picker:ready`.
- `controls/font.js`: the select2 font list is built on first pointer, focus or press (`buildFontSelect()`).
- `controls/repeater-row.js` / `repeater.js`: a row builds its fields when it is opened (`buildFields()`) or a field
  of it is asked for.
- Guards for views that are not built or already destroyed: `component-base.js` (activateControl),
  `utils/font-variables.js`, `controls/select2.js` and `box-shadow.js` (destroy), and
  `core/kits/assets/js/globals/global-select-behavior.js` (a global value arriving after its view was drawn again).

Results on the test machine: Phone Showcase > Style > Steps 233 -> 143 ms, Floating Cards 180 ms -> fast, Button >
Style 126 -> 49 ms, Advanced > Background 121 ms -> fast; median section 15 -> 8 ms. Checked by
`scripts/check-panel-speed.mjs` (conditions, typography popover, gradient, typing that reveals a field, list rows,
lazy colour picker and font list).

## Section groups (0.86.0)

`groupSection()` in `assets/dev/js/editor/regions/panel/pages/editor.js` (after each render of the section and after
lazily built settings are added): (since 0.204.0 only for groups of 7 rows or more, see editor-refresh.md) a section with 12 or more top-level settings whose HEADING controls (not inside
inner tabs or popovers) divide it into at least two groups gets a row of tabs (`.rf-section-groups`) under its title:
General (before the first heading) and one per heading (the heading itself hides, the tab names it). The other groups'
settings get `.rf-group-off` (display none, with their popover). The tab is kept per element type and section for the
editing session (`shownGroups`). No widget had to change: giving a long section headings is enough.

### An accordion (0.104.0)

The groups are no longer a row of tabs: each group has a header row in place (`.rf-section-groups.rf-acc`, its button
`.rf-section-groups__tab.rf-acc__head` with the label and a chevron), General first. One group is open at a time;
clicking the open header closes it (the choice, `-1` for none, is kept per element type and section like before). Tabs
in the panel are left to the states (Normal / Hover / Active / Focus / Selected), which stay inside their group.
Check: `node scripts/check-panel-accordion.mjs --site DIR --port N`.

## Categories in every widget (0.88.0)

Every widget was audited (`node scripts/audit-widget-panels.mjs --port N --all [--min 12] [--flagged out.txt]`: for each
Content and Style section, the settings it can show, its category headings and state tabs). Each section of 12 or more
settings without categories got them:

- **Module `panel-categories`** (`modules/panel-categories/module.php`): a map of `element/section` (or `*/section`, or
  `*` for any section) to `[ first setting id => category label ]`. Once an element's controls are registered
  (`refraction/element/after_register_controls`, fired at the end of `Controls_Stack::init_controls()`), it injects a
  heading (`rfcat_<id>`, class `rf-panel-category`) before each first setting. The heading takes that setting's
  condition, so it hides with it, unless the map gives one. Widget files and saved settings are untouched. Shared
  blocks: Highlighted Text (Text, Mark Behind, Drawing), Long Text and Tooltip, Card Stack, Query, Card.
- **Reordered in their own files** (settings in a mixed order, hover colors next to normal ones): Nav Menu > Submenu
  (Effect, Panel, Items, Colors with Normal / Hover / Current Page), Hamburger Button (Icon, Box, Colors with Normal /
  Hover, Animation), Mobile Menu (Button, Opened Menu, In The Panel); Timed Slides > Arrows, line and number (Place, Arrows, Progress Line, Numbers). Only the
  order, labels inside state tabs and separators changed; every id is the same.

With the section groups above, a long section shows its categories as tabs. Check:
`node scripts/check-panel-categories.mjs --site DIR --port N` (runs the audit, the Nav Menu tabs,
the shared Highlighted Text categories, a category hiding with its settings, and saved colors still on the page).

## Shadow colors from the Global Colors (0.86.0)

Box Shadow and Text Shadow (`controls/box-shadow.js`) have their own picker; a globe in it lists `globals/colors`, and
picking one saves the shadow's color as `var(--e-global-color-ID)`, so it follows the kit. The picker shows the resolved
color with a ring (`.rf-shadow-global`); a color picked by hand unlinks it.

Check: `node scripts/check-section-groups.mjs --site DIR --port N`.

## Nested widgets: drawn again without rebuilding their slides (0.111.0)

Measured in the editor (three short slides, `/tmp` probe with the Chrome profiler): every settings change that needed
the widget drawn again, and every **Add Slide**, re-rendered the whole nested widget, which in Marionette rebuilds every
child container with every widget inside it and runs all their handlers again (about 0.9 s of the 1 s render). Focus
Stack: 1.8 s per settings change and 2.1 s per new slide; Timed Slides: 1.2 s per new slide; Nested Carousel: 0.5 s.

- `modules/nested-elements/assets/js/editor/views/view.js` `renderKeepingChildren()`: the nested view redraws its own
  template and puts the existing child views back through `getChildViewContainer()` (detached first, so jQuery's
  `empty()` keeps their data and events). Used by `renderHTML()` for every nested widget (Tabs, Accordion, Carousel,
  Timed Slides, Focus Stack, Mega Menu, Off-Canvas...); falls back to a full render when the views do not match the
  models. Core's repeater insert/duplicate re-render goes through the same path.
- Settings a widget's script reads should be `render_type: none` (and `frontend_available`), so the change reaches the
  handler (`onElementChange`) without drawing the widget again; `prefix_class` controls `ui`.
- After: Focus Stack 0.1 s per settings change and 1.1 s per new slide (now including its Header, Content and Footer
  with six example widgets); Timed Slides 0.15 s and 0.35 s; Nested Carousel 0.1 s and 0.25 s. Colour changes (plain or
  global) were already 60 to 100 ms on these widgets: they only change CSS.
- `Widget_Nested_Base::new_items_like_defaults()`: a widget can have Add Slide copy a default child's settings and
  inner elements (new ids) instead of an empty container (the insert hook `nested-repeater-create-container.js`).

## Tooltips left on screen (0.112.0)

The panel's tooltips (`jQuery.tipsy`: choose buttons such as "Row - horizontal", the device switchers) only hide on
their element's `mouseleave`. When a click draws the control again (a device switch draws the whole panel again) the
element under the pointer is removed, no `mouseleave` comes, and the tooltip stayed. `assets/lib/tipsy/tipsy.js`
(and `.min.js`, built with terser) now guards a shown hover tooltip: the next pointer move away from its element, or
its element removed or hidden (checked every 250 ms, as the pointer may leave into the preview frame), hides it.
`controls/base-data.js` also hides a control's tooltips before it is drawn again or destroyed. Check: the tooltip step
of `scripts/check-focus-stack.mjs`.

## Loading in a background tab (0.117.0)

`EditorBase.onStart()` opens the document (`editor/documents/open`: an AJAX request, sent on a timer, then
`documents/load` sets `refraction.config.document`) while the preview iframe loads. In a foreground tab the document
always came first. In a background tab the browser slows timers to about once a second and pauses animation frames, so
the preview could finish first: `onPreviewLoaded()` built the panel, whose templates read
`refraction.config.document.panel`, threw "Cannot read properties of undefined (reading 'panel')", and the loading
screen stayed until the tab was shown again. `onPreviewLoaded()` now waits for `this.documentOpening` when the document
settings are not there yet. `scripts/check-logo-loader.mjs` runs the editor with a background tab's rules (hidden, no
animation frames, timers at most once a second) and checks that it finishes loading.

## Settings shown on a condition inside tabs (0.118.0)

`insertControl()` (`assets/dev/js/editor/regions/panel/pages/editor.js`) places a control built on demand next to the
nearest built control. A tab's own button (`type: tab`, "Normal" / "Hover") is moved into its tabs row by the
inner-tabs behaviour, so placing next to it put the new control inside that row: Background > Color and Image after
choosing Classic, on every widget's Advanced tab (and any Normal / Hover tabs with conditional settings). Tab buttons
are no longer used as neighbours. Check: `scripts/check-panel-tabs.mjs`. `scripts/audit-widget-settings.mjs` sets each
style setting of every Refraction widget in the editor and lists those that change nothing (none in 0.118.0).

## What the opening waits for (0.204.0-foundation.10)

- `get_widgets_config` built all widgets in 15 s on a site with 202 forms (0.8 s on a small one): about 30 Record widgets asked
  for `Collections::all()`, 0.2 s each time. It is read once per request now (`scripts/test-collections-cache.php`).
  Measured there, page to usable: 20.4 s before, 4.9 s after.
- It is sent at once instead of after the 500 ms batch timer, which a background tab holds back. The server checks
  `editor_post_id`, so `onStart()` sets that before the first request; without it the answer is "Not found." and the panel
  stays covered.
- The Global Colors and Fonts are in the page's config: no request between the preview and the panel.
- `retry: 'read'` on an ajax request: tried again after a 5xx as well as a 429. Only for requests that just read.
- The editor asks for about 400 files (7 MB). `core/files/asset-headers.php` puts `assets/htaccess.txt` in place as
  `assets/.htaccess` once per version on Apache: files asked for with `?ver=` may be kept for a year, text is compressed
  (`editor.min.js` 1.24 MB to 273 KB). The site then asks itself for one file and takes the rules away unless it answers 200
  (`scripts/test-asset-headers.php`). Nginx and hosts that ignore .htaccess are not changed.
- The safe mode notice counts 30 s of visible time only.
- A long page (40 sections, 80 headings) from click to usable: 13.3 s before, 8 to 9.5 s after (CPU profile). Conditions stop at
  the first term that settles them and term names are parsed once; `getStyleControls()` looks at a control's own selectors
  instead of searching the whole list for it (once per control, for every control); the Floating script no longer copies the
  settings of elements that do not float, nor lays the page out again while the loading screen is up.
