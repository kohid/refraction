# Lessons learned

Things that went wrong once and how to get them right the first time. Read this before working on Refraction; add a lesson (short: what happened, what to do) as soon as something new is learned, in the same commit as the fix.

## Before changing a widget

- Read its entry in `widget-settings-map.md` (generated: `scripts/map-widget-settings.php`) first: what it already has on each tab, so a new setting is not a second copy of one it has (the Button had a classic "Hover Animation" in Style > Button and the shared Hover animation section). Regenerate the map after changing controls, and fix anything new under "Possible duplicates".
- Put each setting on the right tab (`settings-tabs.md`): Content = what it shows and how it behaves; Style = how it looks, including Reveal animation and Hover animation; Advanced = place, visibility, code. A widget's own entrance goes in a Style section marked `rf_reveal_part`; its own hover effects belong in the shared Hover animation section.
- Name a widget-specific motion by what it animates ("Panel opens with", "Line motion", "Lightbox entrance"), never a bare "Animation" or "Entrance Animation": next to the shared Reveal and Hover animation sections a bare name reads as a duplicate.

- A widget's button, heading or text: use a shared part (`Part_Controls` / `Part_Render`, `shared-parts.md`), never copied controls. Every control of a widget's final stack already carries its `responsive` key and its device copies, Normal / Hover tabs and popovers: replaying them with `add_control()` and that key kept makes no new device copies. Moving settings to new names: `migrate_settings()` (Controls_Stack::init) so the editor and the site both get the new names.

- On the site (`Performance::should_optimize_controls()`) a widget's controls that write CSS are kept in `get_stack()['style_controls']`, apart from `['controls']`. Anything that reads a widget's controls on the site must merge both, or CSS settings go missing (the button parts lost their colors and radius on the site while the editor showed them).

- Sample texts (defaults) are neutral, never from one site: headings "Add your heading here", texts "Lorem ipsum dolor sit amet, consectetur adipiscing elit.", steps "Step 1", "Step 2"..., items "Item 1", buttons "Click here". A default that a live page may rely on to work (Address field's address list) is not removed without the owner's say.
- A check that compares a picture's address can pass while the picture is missing (a test image that does not exist): check `naturalWidth > 0` and look at the screenshot.
- Replacing a widget's settings with new ones (two colors -> the Container's Background group): override `migrate_settings()` to carry saved values over, then search the design guide recipes and docs for the old names (`check-ask-claude.mjs` catches recipes, not docs).
- A layer between a container's background color and its background picture: the picture cannot be split from the color on the element itself, so draw the layer at `z-index: -2` and a copy of the picture on `::before` (`background-image: inherit` and the size, position, repeat) at `-1`; it takes the Background Overlay's layer (Texture's "Under the background picture").
- Two settings that both want `background-image` (a gradient and a picture over it) overwrite each other in CSS order. Pass one as a variable that the other's value starts with (`var(--rf-bg-gradient-image,) linear-gradient(...)`, the empty fallback when unset). Register the variable `inherits: false` with `@property`, or children pick up their parent's value.
- A check that slices a computed value before matching (`.slice( 0, 80 )`) fails on long values such as data-URI pictures: match first, shorten only the evidence.
- Checks that click the editor panel: the loading cover (`#refraction-panel-state-loading`) can come back just after it went (the widget's controls load late), so one wait is not enough: wait, try the click with a short timeout, and try again (`clickRow()` in `check-ring-diagram.mjs`).
- A widget's content area that the owner wants to arrange: make its container fill the area (height too) and let the container's own settings place the content, rather than adding a position setting to the widget (Ring Carousel's hub).
- Options that must match another control's (the gradient image's Position, Size...): make them from that control's fields in code, so they never drift apart.
- A setting moved to another widget but kept for older pages: mark its section `rf_retired` (Image's Card stack). Ask Claude, MCP and the settings map then stop offering it, while the sanitizer still keeps it on existing elements. Also update the design guide recipes that used it (`check-ask-claude.mjs` runs every recipe through the sanitizer).
- A part's hover is one list (CSS effects + animejs `rf-...`, hover-motion module): never add a second hover setting for the same part.

- Before giving a value a name in shared code, look for that name already in use (Hover animation's target `self` was taken: reusing it for parts sent the element-wide animation to the wrong node).

- Main-container-only features: `hide_in_inner => true` on the section and every control, and CSS scoped to `.e-con.e-parent` (never inherited by inner containers: `settings-tabs.md`, "Main and inner containers").
- A layer between a container's background and its content: `::after` with `z-index: -1` and `isolation: isolate` on the container (Elementor's background overlay uses `::before`). Children are not touched, so absolutely placed ones keep their place.

- An SVG in a CSS `url("data:image/svg+xml,...")`: single quotes inside the SVG and `#` encoded (`%23`), or the url is broken and the property silently becomes `none`. For a pattern whose lines must stay the same width at any tile size: `vector-effect='non-scaling-stroke'` on each shape. Colour a pattern with `background-color` and the SVG as a mask (a CSS variable cannot reach inside a data URI).
- A `mask-image` layer of `none` hides everything when masks are combined (`mask-composite: intersect`): use `linear-gradient(#000 0 0)` for "no mask".
- `document.elementFromPoint()` returns null outside the viewport: scroll the element into view before testing what is on top of it.

- The settings map groups controls by name and type: a control named like a group's first field (`ring_size`, `_flex_size`) is not that group unless its type is the same too (it showed as "Image size (group)" and hid a duplicate label).

- A panel that leaves the editor loses its document: read the page from the site and write results on the server (a REST route that checks the result again, gives every element an id, wraps widgets that land at the top level in a container, and saves a revision first with `wp_save_post_revision()`). Keep the old client functions' names so the flows using them barely change (Ask Claude's `insert.js`).
- "Edit this page" means the live page, also for Claude Code: a finished queue result goes on the page as the person who asked (switch to the request author, check `edit_post`, switch back in `finally`), never into a separate draft and never as the Claude Code account, which may only make its own drafts. The owner noticed a result left waiting in the panel and read it as "a draft instead of the page".
- Loading a React panel on the site's own pages: register the UI and icon packages there too (wp-admin registers them only for itself), and raise the panel's z-index above sticky theme headers (and its menus above the panel).

- A panel over the site's pages takes the site's type (a kit's or theme's h2 and body fonts and sizes win over MUI's classes): give it its own type with an ID-scoped rule. Its interface theme goes on its own host (`data-refraction-theme` on the host, not on <html>), and its menus must open inside that host (`container`) to get it too. Global `--e-a-*` values on the site can override the panel's own: set the ones it uses from the theme.
- Reading a Word file: it is a zip; walk `word/document.xml` in order (paragraph styles for headings, `w:numPr` for lists, `w:b` for bold, `a:blip/@r:embed` -> `word/_rels/document.xml.rels` for pictures), with `LIBXML_NONET`, size limits and no `..` in paths.
- A check that reads the clipboard after a copy must wait for that copy's own request (`waitForResponse`): an earlier "Copied" notice is still on screen and the clipboard can still be empty.

## Phones and tablets

- Refraction's phone breakpoint is **768 px and below** (the editor's views: 1024, 820, 768, 480, 430, 393, 375). Test tablets at 820 and 1024, phones at 390.
- A layout that changes per screen size: one responsive control whose `selectors_dictionary` writes CSS variables, and the other value sets them back to `initial` (the variable's fallback); the panel writes them per device, so no media queries of our own and Edit Mode shows them at once (Ring Diagram's Arrangement).
- Touch: `pointerout` fires as soon as the finger lifts. A tap that should keep something lit must ignore `pointerout` with `pointerType === 'touch'` and clear on the next tap elsewhere.
- A check that only measures positions can pass while the layout is broken: always look at the screenshots (Ring Diagram's cards were 40 px wide with every check green), and check sizes, not only places.

## CSS

- `max-width: 100%` on an absolutely placed child of a zero-size box makes the child zero wide. Use `max-width: none` there.
- A padding in `%` is a share of the containing block's width, not the element's own: in a round hub on a wide stage, 14% + 14% left a 32 px column (Ring Carousel). Work it out from the element's own size variable (`calc(var(--size) * 0.14)`).
- `transform-style: preserve-3d` sorts children by depth and ignores `z-index`: turned cards cut through the front one. Put `perspective` on the parent and leave children flat when z-index must decide (Image Stack).
- CSS `cos()` / `sin()` place items around a circle without script, the same in the editor and on the site.
- A cover overlay above a clickable card: `pointer-events: none` on the overlay, `auto` on its links and buttons, and `auto` again in the editor (`.refraction-editor-active`) so its widgets can be selected.

## Editor and controls

- WP-CLI runs as the front end: controls are trimmed and every section reports the Content tab. For anything that reads controls, `wp_set_current_user( 1 ); set_current_screen( 'dashboard' );` first.
- The common controls (shared sections) are one stack merged into every widget; a widget cannot add to a shared section in PHP. Move things in the editor (`assets/dev/js/editor/utils/reveal-parts.js`) and make the move safe to run twice: the editor loads a widget's own controls later and merges them back on top (`addWidgetsCache`).
- `onElementChange` does not fire for `$e.run( 'document/elements/settings' )`; listen to the container's settings model (`settings.on( 'change' )`) for settings drawn by a script.
- Nested widgets: the default rows' names must follow `get_default_children_title()` ("Point %d" with rows "Point 1"...): rows still named by that pattern are renumbered in turn (`renumberNestedTitles`), so with rows "Point 1" and a pattern "Point #%d" a new row came out as "Point #1".
- Nested widgets: a new item copies the default children in turn, so a special child (Ring Diagram's hub) would be copied; give `get_new_item_elements()`. Slots: `get_default_children_container_placeholder_selector()` plus an editor view whose `attachBuffer` puts each child in its own slot.
- A control without a `label` shows its type's default name (every HOVER_ANIMATION control says "Hover Animation"): give each one its own label, naming its part (`add_hover_animation_control( $id, [ 'label' => ... ] )`).
- The panel keeps the last opened section open when another element is selected: a check that clicks a section header to open it can close it instead. Check whether its settings are visible first.
- `render_type => 'none'` plus a script reading the live settings avoids redrawing a widget (and replaying its entrance) on every change; play the entrance in the editor only when the entrance setting itself changes.

- Memory: never register a hook with a non-static closure inside a control/element method (`add_action( ..., function () {...} )` in `register_controls()`): it captures `$this`, and `$wp_filter` keeps that element and its whole child tree alive for the rest of the request. Use `static function`. To find who holds an object, walk statics, `$GLOBALS` and closures (`ReflectionFunction::getClosureThis()`); `WeakReference` tells whether it is still alive.
- Memory: every element's settings cost about a megabyte while it lives (hundreds of controls times the device copies). The post stylesheet builds a section's whole tree at once, so `Post::release_element()` drops each element's settings after its CSS; a subclass that visits elements again (Dynamic_CSS) must keep them. A page that fails only on the live host with a bare critical error and only above some size is likely memory: measure `memory_get_peak_usage()` around `Post::create( $id )->update()`.

- CSS files: `Post::add_controls_stack_style_rules()` is called again for every row of a repeater with styled fields (`style_fields`), with that repeater's fields as `$all_controls`; it walked the element's children each time (their CSS written again) and, once settings were released (0.152.8), visited them with none ("foreach() argument must be of type array" in `parse_global_settings`). Walk the children only when `$all_controls` is null.
- Form tooltips sit inside `<label>` / `<legend>`: only spans there (no buttons or blocks), a `span role="button" tabindex="0"` trigger, and `preventDefault()` on clicks inside so the label does not tick its choice or focus its box. Anything that reads a label's words (Summary, Itemization) must leave the tooltip out.
- An `<input>` or `<button>` nested inside a choice's `<label>` (a number field on a tile) is interactive content: clicking it does not tick the choice, so the script keeps the tick and the number in step. Rules on `.rfb-check input` reach it too: scope them to `> input`.
- Playwright in the editor: the floating panel covers the preview's left edge, so `hover()` there lands on the panel. Use `focus()` to check hover-style states, or point at something further right.
- A widget's Content section is split into accordion groups by every HEADING control (General, then one per heading; `groupSection()` in the panel). New settings added after a heading land, closed, in that heading's group: give them their own heading (`classes => 'rf-panel-category'`) and open it in a check by its header (`.rf-acc__head` with its text), not by the heading control.
- Parts placed in a row of a small box (a choice tile) must never draw over each other: a grid with `minmax(0, ...)` columns lets words overflow into the next cell. Use wrapping flex lines (sides `flex: 1 1 0` so the center stays centered) and check on a phone that no part's box crosses another's. Room kept for corner marks must be the same on both sides, or a centered part moves off center.
- A repeater row's control can use `conditions` (relation and nested terms) as well as `condition`: an OR across two settings ("a number line, or one line for a field") needs `conditions`. A check that changes a row's settings with `$e.run( 'document/elements/settings' )` does not redraw the open row's panel: change the row's own select in the panel to test which controls show.
- Form number fields with a minimum: from empty the first + gives the minimum (0), not 1. A check counting presses must start from a typed number.
- Highlight Words adds itself to every widget with a text control: a widget that splits or repeats its text (letters in spans, a copy laid over the text for a wipe) must be in its `EXCLUDE`, or the highlight spans break the look.
- animejs v4 `utils.set( el, { opacity: '' } )` does not take the inline style off: remove the properties (`el.style.removeProperty`) to give the look back to the CSS.
- A hover look that must also work on phones: write it once in a mixin for `:hover` inside `@media (hover: hover)`, a class the script sets on a tap (`.is-on`), and `:focus-visible`; plain `:hover` sticks after a tap on touch screens.
- A hover color for many designs with different parts: do not write a hover rule per part. Write the normal color as two variables (`--ab-bg` and `--ab-bg-n`) and on hover set `--ab-bg: var(--ab-bg-h, var(--ab-bg-n))`: with neither set the variable is invalid and every `var(--ab-bg, own)` falls back to the design's own, so nothing changes until a color is chosen (Animated Button 0.163.0).
- An icon size in `em` set as `width`, `height` and `font-size` together counts twice: the width's em is of the font-size just set (2em became 4× the text). Set the size as `font-size` and the box as `1em`.
- `transition-timing-function` alone (a wrapper class, specificity doubled with a repeated class) changes the easing of every transition under it without rewriting each design's `transition` shorthand. To move a whole button on hover without fighting its own `transform`, use the separate `translate` / `scale` / `rotate` properties on a wrapper.
- A Playwright click in the editor's preview that "does nothing" may have landed on the floating panel (it covers the preview's left edge): first log the clicks in the preview (a capturing `document` listener) before changing code; click with `dispatchEvent( 'click' )` there.
- A widget drawn again in the editor loses classes another widget's script put on it: let it announce itself (a `document` event from its handler's `onInit`) so that script sorts it again.
- `.rfb-look-*` sits on the field wrapper (`.rfb-field`), not on the `fieldset.rfb-choice`: a list is `.rfb-field:not([class*="rfb-look-"])`.

## Scripts and animation

- animejs is one shared file (`refraction-anime`, `window.refractionVendors.anime`); every `animejs` import is mapped to it. Add `refraction-anime` to a widget's `get_script_depends()`. Frontend handler chunks are ~30 KB anyway (the base handler): check `refractionVendors` is in a chunk, not its size.
- animejs v4: `svg.createDrawable()` + `draw: ['0 0', '0 1']` draws a stroke; `utils.set()` puts the start state at once; `stagger( ms, { start } )`.
- Every new JS entry and module stylesheet must be registered (`scripts/vite/shared/entries.mjs`, handlers in `elements-handlers-manager.js`, the module in `core/modules-manager.php`).

## Process

- Check scripts that create fixed names (a menu "Main") fail on a site another check already used: run such a check on a fresh site (`/tmp/fresh.sh PORT`).
- `check-records-dashboard.mjs` does not start its own server, and it adds sample records: run it on a fresh site with the server started in its own call, or rows show twice.
- The build deletes the tracked `assets/dev/scss/direction/` files (and they stay deleted when it ends): after every build run `git checkout -- assets/dev/scss/direction` before committing, and never commit while a build runs (`git add -A` would commit their deletion).
- Never run `php -S 127.0.0.1:PORT` in the same command as the site setup or a check script (it kills the shell). Start the server in its own call; a check that starts its own server stops it when it ends.
- Check the latest tag before choosing a version (`git tag --sort=-v:refname`). The cloud session cannot push tags (GitHub 403): give the owner the one tag command. `v0.152.0-foundation.3` is a stray tag without a release.
- ESLint here wants JSDoc `@param {type} name`, parentheses around mixed `*` and `-`, and capitalised comments: run `npx eslint --fix` and then fix the rest by hand.
- PHP 7.4 is supported: no `array_is_list()`, `str_contains()` or other PHP 8 functions.
- `php scripts/test-form-builder.php` runs without WordPress: every WordPress function the classes call needs a stub at its top (it stopped at `sanitize_hex_color()` from `Settings::clean()` until 0.155.0 added one). Run it before trusting a Schema change.
- Field widget Style sections are grouped in the panel by their `rf-panel-category` headings (an accordion: "General", "Options", "Selection mark"...): a check must open the group (`.rf-acc__head` with its text) before a control there is `:visible`. Open a widget with `$e.run( 'panel/editor/open', { model, view } )`; clicking a fieldset's legend in the preview does not select it.
- The editor's Navigator lies over the preview's right edge: close it (`$e.run( 'navigator/close' )`) before clicking anything there, or the click lands on the Navigator.
- An unpicked mark is drawn at `scale(0.5)`: measure its size with `offsetWidth`, not `getBoundingClientRect()`.
- A Look's own rule can beat a placement rule of the same weight by `align-self: stretch` (image cards' picture): set what the placement needs explicitly (`align-self: auto`), and check the drawn size, not only the edge.
- A control shown when either of two settings applies (a Number's Show the price: a price for each, or a price table) needs `conditions` with `relation: or`, not `condition`; `register_currency_choice( [], $conditions )` takes them.
- Per-item styles of a repeater whose rows a script draws (Itemization lines): give each drawn row the class `refraction-repeater-item-{_id}` (pass `_id` in the config) and the `{{CURRENT_ITEM}}` selectors reach it in Edit Mode and on the site; typography group controls work inside a repeater. Prefer setting a CSS variable on `{{CURRENT_ITEM}}` over a property, so the weight of the base rule does not matter.
- A SWITCHER with `default => 'yes'` saves '' when switched off, and a repeater row saved before the switch existed has no value at all: read it as `in_array( $row['x'] ?? 'yes', [ '', 'no' ], true )` for off.
- Moving controls into another section breaks older checks that click the old section (`section_tooltip`, Choices > Choice details): grep the check scripts for the old section id and update them in the same change.
- Content-tab headings group the section into accordions too (General, then one per heading, closed; see the `groupSection()` lesson above): a check opens the group by its `.rf-acc__head` text before a control there is `:visible`. (An earlier note here said the opposite; it was wrong.)
- Newer Chromium reports `align-items: flex-start` as `flow-start` in computed style: accept both in checks.
- A settings set that both a field and each of its repeater rows offer (a tooltip's trigger, icon, position): give the row controls their own names (`opt_tip_*`) so the settings map finds no duplicates, store them cleaned under the plain names, and read either name when cleaning, so a cleaned definition cleans the same again.
- In a check, `.rfb-check ... locator( 'input' )` also finds a choice's Number field input: say `input[type=checkbox]`.
- In the editor's preview a Playwright `.check()` on a field's checkbox does not tick it (the preview takes clicks for selecting widgets): set `checked` and dispatch a bubbling `change` from the script; the editor's own refresh then runs.
- A Promo code field keeps its codes on the server: the browser asks `admin-ajax.php?action=refraction_fb_promo` for one code at a time (rate-limited), and `Schema::totals()` takes the discount again on submit. Only in Edit Mode (editors) are the codes put in the field's `data-rfb-promo`, so "Show in the editor" works without a request. A check asserts the codes are not in the page source.
- A discount that depends on the amount (a percentage, a lowest total) is worked out where the amount is known: the Total in `applyTotals` (`applyPromos`), the Itemization from its own subtotal after the discounts above it, and the server in the same order. Never store a single "discount amount" on the field.
- `classList.toggle( name, force )` with `force` undefined flips the class instead of removing it: `a === b || ( flag && a === b )` gives undefined when `flag` is unset, and every other panel opened (Dynamic Tabs). Always pass a real boolean (`!!`, or one plain comparison).
- A widget method that reads settings (`is_dynamic_content()`, a `source()` helper) also runs on the type instance, when the editor lists widgets: there are no settings, `get_settings()` throws a TypeError and the whole editor page is a critical error. Return a default when `$this->is_type_instance()`.
- A scratch Playwright script outside `scripts/`: `createRequire( '/home/user/refraction/scripts/x.mjs' )` to find playwright, and `chromium.launch( { executablePath: '/opt/pw-browsers/chromium', args: [ '--no-sandbox' ] } )`; the default headless shell is not installed.
- One markup for tabs and an accordion: `display: contents` on the wrappers and `order` on tabs (2i) and panels (2i+1) puts each panel under its title without moving elements, which the editor needs (its containers must stay where the nested view put them).
- A transition that lays the leaving element over the coming one must measure it (place, width, the box's height) before the classes switch: once its "open" class is gone it is `display: none` and measures 0 wide, so its text spills down the page in a 0 px column while it moves. A check that both panels show mid-change is not enough; check their width too.
- A ResizeObserver on a widget whose content animates its height fires on every frame of that animation. If its callback re-places things "at once" (an indicator), it stops their motion and snaps them: the motion looked fine between tabs of the same height and broke between different ones. React only to what matters (the width, the tabs' own size), and record frames (`requestAnimationFrame` sampling) in the check, not just the end state.
- A motion stopped part way (`pause()`) leaves its inline values: a placing "at once" must also reset opacity, or a stopped fade stays half shown. Start a new motion from where the element is drawn now (`DOMMatrix` of its transform), not from where it was meant to be.
- A height animation must never use an overshooting or bouncing easing (spring, anticipate, bounce, elastic): the page below moves with it. Use the chosen easing for the content and a gliding one for the height.
- Grow a timer or progress fill with `clip-path: inset(0 X% 0 0)`, not `scaleX`: scaling squashes its round corners into a square edge.
