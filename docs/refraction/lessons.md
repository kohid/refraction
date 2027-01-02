# Lessons learned

Things that went wrong once and how to get them right the first time. Read this before working on Refraction; add a lesson (short: what happened, what to do) as soon as something new is learned, in the same commit as the fix.

## Before changing a widget

- A link in a title: Site Settings > Typography > Link writes `.refraction-kit-N a { font-size }`, which beats any size the title only inherits. Plain links inside h1 to h6 of a widget are covered once in `_global.scss` (0.218.1); a title whose HTML tag can be a div or span still needs `font: inherit` on its link. `check-linked-titles.mjs` sets a link font first: add a widget with linked titles to it.
- `repeat(12, minmax(0, 1fr))` still needs room for eleven gaps: with 36 px between columns that is 396 px, wider than a phone. On phones use as many columns as there are. Compare the items' edge with the grid's own edge: a container with hidden overflow keeps the page width right while the content is cut.
- `Utils::has_pro()` is inherited: true means "a second plugin does this part", and Refraction Pro does not. Never put a free feature behind `! has_pro()` (Floating Elements vanished from every site with Pro until 0.218.1). Run `check-theme-builder.mjs` on a site with Pro active as well as one without.
- A list that says "Not shown until published" needs the button that publishes. The owner had pressed everything they were told to and six card templates were still drafts.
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
- A widget's Content section is split into accordion groups by every HEADING control (General, then one per heading; `groupSection()` in the panel). Since 0.204.0 only a tall group (7 rows or more) opens and closes; a small one is always shown. New settings added after a heading land in that heading's group: give them their own heading (`classes => 'rf-panel-category'`) and open it in a check by its header (`.rf-acc__head` with its text), not by the heading control.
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
- A gradient border that must work over any design: a real child element (`inset: 0`, `border-radius: inherit`, padding = the border width) with the gradient as background and `mask: linear-gradient(#000 0 0) content-box exclude, linear-gradient(#000 0 0)` (plus `-webkit-mask-composite: xor`). The `padding-box` / `border-box` background trick needs an opaque face and replaces the design's own background; `::before` / `::after` are already taken by the designs.
- A conic gradient that turns without rotating its element: register the angle (`@property --x { syntax: "<angle>"; inherits: false; initial-value: 0deg; }`) and animate the variable in `conic-gradient(from var(--x), ...)`.
- A SELECT whose choices come from the page (the Steps widgets to drive): give PHP one fixed option, and in the editor set the choices on both `refraction.widgetsCache[ widget ].controls[ name ].options` and the open control view (`model.set( 'options' )`, `render()`) when the panel opens and when the setting that shows it changes. Store an element id, never a label.
- `.rfb-look-*` sits on the field wrapper (`.rfb-field`), not on the `fieldset.rfb-choice`: a list is `.rfb-field:not([class*="rfb-look-"])`.

- A widget that saves more than one answer (an Address's City, State and Zip boxes): `Editor_Forms::collect` asks the widget for its extra fields (`part_fields()`), keys them from the main field's final key and keeps the key map on the main field; the widget draws them in `after_field()` through `render_field()`, so Group and Repeater names stay right. Each is then a field of its own: records column, CSV, rules and emails need nothing more.
- Secrets typed in a form (passwords): post them outside `values[...]` (`rfb_account[key][...]`), so Schema never sees them and they can never be saved with a record; disable the inputs of the tabs not chosen, so they are neither sent nor checked by the browser.
- A cached answer whose stored shape changes (Photon labels became places with parts): give the cache a new name (`rfb_osm2_`) rather than reading both shapes.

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
- After signing someone in over AJAX (`wp_set_auth_cookie`), a nonce made in that same answer is wrong: `wp_create_nonce` uses the session token from the request's cookies, which do not have it yet. Let the browser ask for a fresh nonce in a second request (Form Builder: `refreshToken( form, true )` after the Sign in button).
- A box filled from an account and locked must be `readonly`, not `disabled`: disabled inputs are not posted. And the server must still put the account's values back (`Account::locked_values()`): readonly is only a hint in the browser.
- Default keys for new fields go in as a hint after the key a field was saved with (`Editor_Forms` key assigner), never as the field's own key: forcing them renames columns of forms that already have records.
- To put one widget back to an earlier version, the clone is shallow first: `git fetch --unshallow origin`, then `git log -- modules/<name>` and `git checkout <commit> -- modules/<name>`. Then remove what other files say about it: `panel-categories` entries for its sections (an entry naming controls that no longer exist), the Ask Claude design guide, check scripts and tests of the removed features, and docs.
- A widget limited to one document type (`show_in_panel()` checking the edited document, as the Form Builder fields and, from 0.168.0, the Records widgets do) is only hidden from the panel: it stays registered, so pages that already use it keep rendering. A check that used to build such a widget on a normal page must now open the right document type (a `refraction_library` post with `_refraction_template_type`).
- A button that must be the Button widget's (shared parts rule) but whose link and words change per record after an AJAX call: draw the part once with placeholder words and a placeholder `#...` link into a `<template>`, have the server answer with a slot (`data-href`, `data-text`), and fill clones of the template (PHP on the page, the script afterwards). The part's style settings keep working because the clone sits in the same scoped wrapper.
- To show a template in place of a page's content, reuse the page-templates module: `set_print_callback()` with the template's `get_builder_content_for_display()` and return its canvas or header-footer path from `template_include`; enqueue the template's `Post_CSS` in `wp_enqueue_scripts` so its styles are in the head.
- `php -l` does not see inheritance errors: redeclaring a parent's concrete method as `abstract` (`abstract public function get_title()` in a widget base) passes lint and is a fatal error the moment the class loads, which blanks every page that loads widgets. Load a new base class on the test site (open the editor or a page using it) before trusting it.
- An option registered with `register_setting( ..., [ 'default' => 0 ] )` that is saved at its default is not written: `get_option()` outside admin (WP-CLI) then returns `false`. Compare `x || 0` in checks, and read options with a default.
- To give a second widget a document's settings (the Popup's for the Sidebar Panel), move the controls into a trait with abstract hooks for the section (tab, conditions), the selectors and the ids to skip; keep the control ids so saved Popups keep their values, and run the old widget's check (`check-popups.mjs`) after the move.
- A nested widget that gains children in a new version: old saved elements keep their old children. Add the missing containers in the editor when the setting that needs them is switched on, from `$e.commands.on( 'run:after' )` on `document/elements/settings` (fires for the panel, undo and scripts alike; a `panel/open_editor` hook only fires when the panel is opened), and let `print_child()` print nothing for a missing child on the site.
- A fixed popup layer under the WordPress admin bar starts at `--rf-sbp-admin`, so "in the middle" is the middle of the space below the bar: a check comparing top and bottom distances must take the bar off.
- A container created inside a nested widget by script needs `isLocked: true` in its model: `NestedModelBase::isValidChild()` refuses unlocked containers, and `$e.run( 'document/elements/create' )` then just returns `false` with no error.
- A button part's background and font start from the kit's globals (`global.default`): the editor applies them to a new element, and a global value wins over the part's own setting until the user clears it, so a script setting `tbtn_background_color` saw no change. For a part that has its own starting look, pass `global_defaults => false` to `Part_Controls::add()`.
- Buttons that a script drives (`<button type="button">`, `disabled`, `hidden`) are still the Button widget's own render: `Records_View::part_button()` draws it with `Part_Render::markup()` (no widget needed, so a script's later request draws the same) and turns its `<a role="button">` into a `<button>`. Hand-written copies of the Button's markup lost its icon and hover animation (0.172.0); the part's markup settings travel in the signed config (`part_looks()`).
- `Part_Controls` with `global_defaults => false` used to leave `global => []`: the editor merges a control's arguments over its type's with jQuery's deep extend, and an empty PHP array arrives as `[]`, which replaces `{ active: true }`, so the color lost its globe. Unset `global` when nothing is left in it. `check-edit-and-site.mjs` presets can list `globes` (panel sections where every color must have the globe).
- A part that `exclude`s a Button setting must drop the conditions on it too: Icon Position waits for `text!` => '' and never applied in parts that take their words from the widget.
- Never call `$document->get_elements_data()` from `refraction/document/after_save`: on a page with no builder data it converts the content and saves, which fires after_save again, without end (every new page took 30 s and failed in the editor in a 0.172.0 build; `check-branding.mjs` caught it). Read the saved elements from the hook's second argument (`$data['elements']`).
- A color chosen from the kit's globals is saved as `__globals__[ key ]` with an empty value. CSS from `selectors` follows it; anything that reads the setting in PHP (inline styles, a script's data, a canvas, an email) must use `Core\Utils\Color_Value::of( $settings, $key )` (the kit's variable) or `of( ..., true )` (the kit's hex where variables do not reach).
- The CSS generator replaced every value in a selector's declarations with the global's variable, so `border-top: 1px solid {{VALUE}}` became `border-top: var(...)` and `opacity: 1` a color. For a COLOR control with `{{VALUE}}` only `{{VALUE}}` is replaced now (`core/files/css/base.php` and `controls-css-parser.js`; `scripts/test-global-color-css.php`).
- `Icons::svg()` used the class `refraction-icon`, which the Icon widget's CSS paints grey at 50px: every Records icon and the Sidebar Panel and Popup close buttons ignored their color settings. Never give a shared helper's markup a class a core widget styles; it is `rf-svg-icon` now (`scripts/test-icons.php`).
- A Form Builder field's "Show the prices" (`choice_prices`) is how the form looks, not whether the answers cost something: record widgets show a Choice details price whatever it says (`Record_Prices::choices()`).
- Flex items drop the spaces between them: "a, b" written as flex children reads "a,b". Text that should run like a sentence needs `display: block` (inline children) with real spaces between the pieces.
- A check that seeds records must clear them first (`Records::delete_all( 'bookings' )`): `check-records-dashboard.mjs` used to add its 14 bookings every run, so a second run on the same site doubled the counts and failed on the export and the row order. A seeded collection should also be saved every run (`save( $def, $slug )`), not only when missing, or a changed definition never reaches a site made by an earlier run.
- Two widgets styling the same class name break each other wherever both stylesheets load, and the editor loads every widget's CSS: Ring Diagram's `.rf-rd__inner` (`height: 0`, padding ratio) hid Record Details in Edit Mode on saved pages only, while both widgets' own checks passed (live-added widgets take the AJAX path). Give each widget its own prefix (Record Details is `rf-rdt`), and run `node scripts/check-css-collisions.mjs` after a build.
- A widget's own check is not enough before saying done: follow `.claude/skills/verify-widgets/SKILL.md` (collisions, `check-edit-and-site.mjs` on a saved page in Edit Mode and on the site at 1280/390, the widget's check, then look at the screenshots).
- A popup's Behavior settings (close, Escape, overlay click, autoclose, scroll lock) must work in the editor preview too: the widget's `content_template` has to print the same `data-config` the PHP render prints, and the script must not skip closing in edit mode. Leave a "Show again" button in the preview (`.rf-sbp__reopen`) so the user can keep editing after closing it.
- A Form Builder checkbox stores a choice picked 3 times as `[ x, x, x ]`, but the form posts it once with its count in `key__qty` (`Schema::clean_value()` drops repeats). Anything that re-validates stored answers (`Record_Editor::apply()`, a seed calling `Schema::validate()`) must turn the list back into a choice plus `key__qty` counts, for every checkbox, not only the changed one, or the Total is worked out from one of each.
- A Total with no `sum_keys` adds up only fields marked `priced`; option numbers alone do not make a field priced. Test definitions (and seeds) need `sum_keys` or `priced`, or the Total is `''` and the test blames the wrong code.
- A check that changes a record (save, status) must run after the checks that read it, or the views checked later see the changed record. `check-edit-and-site.mjs` runs a preset's `flow` after both site views, then once more on a touch phone context (`hasTouch`, `isMobile`; `tap()` needs it) for what phones need: fits the screen, 36 px touch targets.
- Record field widgets talk through document events, with the record as `detail.id` and the sender as `detail.source`: `refraction:record-edit` (inputs on or off), `refraction:record-collect` (each widget adds its answer to `detail.values` at once), `refraction:record-errors` (by field key) and `refraction:record-changed`. A widget that sent `record-changed` skips its own reload (`detail.source === this.root`) so its fresh answer is not drawn twice.
- A nested widget's item is a locked container: copying it used to copy the widget, and pasting a container on it put the container in the widget's children without a row in its list (the two out of step). Paste containers on an item through `document/repeater/insert` (with the copied `element` for the insert hook), never `document/elements/create` on the widget; drop `isLocked` from a copy.
- A row that runs past a boxed widget to the window's edges: measure the widget's offsets in the script (`clientWidth`, not `100vw`, which counts the scrollbar and overflows the page) and use negative margins plus as much padding and `scroll-padding`, so the items keep the box's widths and the snap lines up with the box.
- Dragging a scrolling row with the mouse: turn the scroll snap off while dragging and gliding (else every `scrollLeft` write snaps back), act on `pointerType === 'mouse'` only, swallow the click after a drag, and in Edit Mode leave widgets to the editor's own HTML5 dragging.
- A widget handler's method names share one class with the base handler and the widget's other features: Dynamic Container's entrance already had `play()`, so the slide controls' play needed its own name (`playSlides`). ESLint's `no-dupe-class-members` catches it; run eslint on the handler before building.
- A tapped button keeps `:hover` on a touch screen: put a widget's default hover look in `@media (hover: hover)` (keep `:focus-visible` outside it), or a phone shows the last tapped button as hovered.
- Optional parts inside a nested widget's items (Header / Footer): mark them with a CSS class, hide them in the stylesheet and show them with the switch's `selectors`, so no re-render is needed and their content stays when switched off; add the missing ones from a `run:after` listener on `document/elements/settings` (as Sidebar Panel's `sidebar-parts.js`).
- The first WP-CLI call after a plugin upgrade prints an "updater queued" info line on stdout: a check that reads an id from `--porcelain` output breaks once; run it again (or read the last line).
- A floating motion that must not fight an element's own Transform: write it to the CSS `translate` / `rotate` / `scale` properties (through custom properties), which add to `transform` instead of replacing it. For the hover to ease such a custom property it must be registered with `@property` (`inherits: false`, or the item's inner containers move twice).
- Editor-only handles for a nested widget's items (Floating Container's grips) go in a layer next to the children's placeholder, never inside it or inside an item: the editor inserts children by index there. Follow the items with a `requestAnimationFrame` loop of `getBoundingClientRect()`.
- An item that should drop its offsets per screen size (stacked on phones) is easiest as `position: static`: `left` / `top` do not apply to it, so the free places stay saved for the other sizes without being undone by hand.
- A responsive `selectors_dictionary` value that sets a custom property on one size must unset it on the others: `--x: initial` makes `var(--x, fallback)` use the fallback again.
- A handler's `onElementChange` only hears changes made through the panel's controls, not `$e.run( 'document/elements/settings' )` from a script, undo or redo. To follow every change in the editor, also listen to the element's settings model (`refraction.getContainer( id ).settings.on( 'change' )`, off in `onDestroy`).
- In the editor the left panel lies over the left of the preview iframe: a check that drags or clicks something in the preview must keep it to the right of the panel (give the test container a wide left padding), or the pointer lands on the panel.
- The editor's own REST endpoints (`globals`, `kit-elements-defaults`, `site-navigation`) check `edit_posts`, not the post's own capability: an account with only `edit_pages` can open `post.php?action=refraction` but Edit Mode stays on "Loading" with "Can't Edit?" (403s in the console). Any role meant to use the editor needs `edit_posts` too.
- An Application Password signs in REST calls only; a browser (Playwright) can not open wp-admin with it, even when a proxy adds the `Authorization` header. To let Claude look at Edit Mode use the MCP tool `open_editor` (single-use login link), not a stored password.
- A `uksort`/`usort` comparator must be antisymmetric (swap a and b, the sign flips). `Stylesheet::add_query_hash()` answered 1 both ways for "one query has min-width, the other not", so the @media order followed the order rules were added in and a Tablet (1024) block landed after the Mobile Landscape (820) one, overriding it. Test a sort with shuffled input (`scripts/test-stylesheet-order.php`). Symptom: a responsive value shows at 768 but not at 820; in the page CSS file `@media(max-width:820px)` comes before `@media(max-width:1024px)`.
- A select control can keep its values in `groups` (each with its own `options`) instead of `options`: code that reads a control's choices must read both (`Layout_Sanitizer::option_keys()`).
- A Site Settings (kit) tab's route `panel/global/<tab>` exists only after `$e.run('panel/global/open')`; a check that runs the tab route straight away gets "route not found".
- A standalone PHP test (no WordPress) cannot call `esc_html__()`: keep plain lists (field keys) in a constant and the translated labels in a separate method, so the logic stays testable (`Business_Details::FIELDS` / `labels()`).
- `Widget_Specs` needs a post id (`new Widget_Specs( 0 )` is fine for a test).
- Switchers do not all store "yes": the Form widget's store "true" (`return_value`). Code that takes switcher values from outside (Ask Claude, imports) must map any "on" spelling to the control's own `return_value`, or the switch is silently off (a form with hidden labels and no required marks).
- Dropping a setting is not the same as leaving it empty: a dropped media setting falls back to the control's default, which for images is the placeholder picture. A sanitizer must keep an explicitly empty image as `{id:'', url:''}` (Home's add-on cards use an empty image box over a card background).
- Repeater items from a control's default (or saved without the editor: Ask Claude, MCP, REST, imports) have no `_id`: only the editor's JS gives them one. Without it every item printed `refraction-repeater-item-` and one `{{CURRENT_ITEM}}` rule placed all items (Phone Showcase's three default cards sat on top of each other past the phone, so the page scrolled sideways). `Control_Repeater::get_value()` now gives such items `rd<index>`, the same in the markup and the CSS, and `Widget_Base::get_raw_data( true )` (the editor's data) carries those ids too: otherwise the editor's JS gives the items random ids and its CSS misses the first render's markup. A widget audit should save widgets at their defaults through MCP, not only add them in the editor (`scripts/test-repeater-ids.php`).
- A widget that wants a different default padding for a container it holds must set the container's padding variable (`--padding-right: 0px`) with a selector more specific than `.e-con` but less than the container's own rule, never the `padding-*` property itself: the property overrode the container's own Padding (Timed Slides slide containers lost their right padding). If a shared stylesheet already sets the property (Card Motion's `.rf-tco__text { padding-right: 32px }`), hand it back in the widget's own, more specific rule: `padding-inline-end: var(--padding-inline-end)`. Found by the settings audit (`docs/refraction/widget-settings-audit.md`), which also shows: outside the editor and REST, style controls come without selectors (`Performance::should_optimize_controls()`), and a boxed container's top/bottom padding is on `.e-con-inner`.
- Edit Mode load time grows with elements × controls (a site with 8 screen sizes gives a Container ~2,200 controls), so per-element work on the control list is what makes a long page slow to open. Found and removed in 0.177.3 (`scripts/check-editor-speed.mjs`, CPU profile with the CDP `Profiler`): `getElementData()` deep-copied a container's whole config on every call; `mergeControlsSettings()` deep-merged every control once per element; a container's `serializeData()` serialized its whole subtree on each render (square of the page size), and so did each Navigator row; every element built jQuery UI resize handles (now on first hover); `parseGlobalSettings()` / `parseDynamicSettings()` copied all settings several times per render even with nothing to replace. Modules add repeaters to every element (Dynamic Container items, element conditions, swap rows), nearly always empty: a shortcut for "no repeaters" must test for repeater rows, not repeater controls, or it never applies.
- A settings model's controls are shared by every element of that type (read only): never write into `settings.controls[ name ]` or its nested objects. Code that changes a widget's control definition after the editor started (Animated Button's Steps list) calls `refraction.forgetMergedControl( definition )` so elements added later see it. A panel builds its own copies (`mergeControlsSettings( controls )` without `true`), which control views may change.
- A nested widget's handler hears `activeItemIndex` whenever the editor shows an item, including when a widget inside the open item is selected. Asking for the open item must never close it: Dynamic Tabs' accordion ("tap the open title to close it") closed the tab the moment a widget inside it was picked, so its content could not be edited. Only open on a different index.
- A new nested widget's items are empty containers: `Widget_Nested_Base::get_initial_config()` passes its default children, role parts and new-item copies through `without_widgets()`, which keeps the containers (a slide's text column) and drops sample headings, texts and buttons (`scripts/test-nested-defaults.php`).
- In a browser check, a widget created right after the editor's loader is gone can get a settings model with no controls: widgets that are not on the page get their controls from `get_widgets_config` a moment later (`widgetsCache[ type ].controls` is `{}` until then, which is truthy). Wait for `Object.keys( widgetsCache[ type ].controls ).length` before `document/elements/create`. And clicking a heading's text starts inline editing, which holds re-rendering back: a check that changes settings with `$e.run` must not click the text first.
- The container's Chromium (158) reports a computed `justify-content: flex-start` / `flex-end` as `flow-start` / `flow-end`. Checks that read `getComputedStyle( el ).justifyContent` accept both (`/^(flex|flow)-start$/`).
- Checks written before 0.177.3 that read sample text from a new nested widget's items ("01", "Point 1", "Slide 1 title") or dropped widgets onto a sample button now find empty containers: assert the container count and drop onto the item container itself. An empty container is taller in Edit Mode (the "Drag widget here" area) than on the site, so a check comparing positions in Edit Mode and on the site first puts a widget in it.
- A widget handler's `onElementChange` hears only changes made in the panel's controls, not `$e.run( 'document/elements/settings' )`, undo or redo (controls with `render_type: 'none'` do not re-render the widget either). A handler that lays itself out from settings listens to its settings model's `change` for the same keys (Focus Stack `isStackSetting()`). Focus Stack's check had passed only because jQuery UI resize handles were added inside its slides when the panel opened, a DOM change its MutationObserver took as "rebuild"; since 0.177.3 handles are built on first hover and that accident is gone.
- Playwright's `click()`, `hover()` and `scrollIntoViewIfNeeded()` wait for the element to stop moving, so on an element that floats (or any endless animation) they time out after 30 s with "element is not stable". Click it with `{ force: true }` and scroll with `el.scrollIntoView()` run in the page.
- Settings changes made with `$e.run( 'document/elements/settings' )` reach the Undo history only 800 ms later (`DEFAULT_DEBOUNCE_DELAY`, the history debounce). A check that undoes sooner undoes the step before. Wait about 1.2 s after the change before `document/history/undo`.
- A per-element motion that writes `translate` / `rotate` / `scale` would fight Scrolling Effects, which write the same inline properties. Floating writes CSS variables (`--rf-fl-x/y/r/s`) instead, and `motion.js` adds them into its own values with `calc()`, so both play together. Motions that pause off screen (IntersectionObserver) look frozen to a check that samples an element below the fold: scroll it into view first.
- To find what makes a page heavy, save a page with every widget at its defaults and count each widget's nodes in the browser (`scripts/check-dom-size.mjs`); then look at the real pages. The Country field alone drew 1,008 nodes (a flagged list built at page load), more than the next five widgets together. Build lists and popups that only show on demand when they first open.
- `Element_Base::has_widget_inner_wrapper()` defaults to `true`; module widgets now get `false` from `Widget_Base` when optimized markup is on. A new widget's script or style must not need `.refraction-widget-container`; when it must work with older markup, select both (`:scope > .rf-x, :scope > .refraction-widget-container > .rf-x`).
- In a check, `page.evaluate( () => $e.run( 'document/elements/create', ... ) )` returns the new container to Playwright, which cannot send it back and fails with "Execution context was destroyed, most likely because of a navigation", although nothing navigated. Wrap the call in braces so the evaluate returns nothing (check-pin-board).
- A check that clicks a corner of the editor panel to take focus off text now lands on the panel's dock button; a focused button keeps editor shortcuts (Ctrl+C, Ctrl+V) out, because jQuery's `:input` covers buttons. Blur the focused element instead (check-copy-paste).
- Checks that start from an empty state (check-form-builder's "Create your first collection") fail on a site where other checks already made collections; run them on a fresh site before calling the failure a bug.
- A list control's rows build their fields only when opened (0.76.0, `repeater-row.js filter()`). A row with no title to open (Site Settings > Global Colors / Fonts, `core/kits/assets/js/repeater-row.js`) must build them at once, or it shows only its move and delete buttons. A new always-open row type needs the same `filter()` override.
- A converted Elementor site keeps Elementor's Settings page options (`elementor_disable_color_schemes`, `elementor_unfiltered_files_upload`, ...) but Refraction reads its own `refraction_*` twins; `Migration\Classes\Site_Options` copies them. When adding a Settings page option that Elementor also has, add its name to `Site_Options::NAMES`.
- Module editor scripts must not wait only for the `refraction/init` event: a script that loads after it (deferred or combined by an optimisation plugin) never hears it, and its panel buttons do nothing. Use `whenEditorReady()` from `refraction-editor-utils/when-editor-ready`.
- A Marionette behaviour that puts something on `<body>` (the global colour/font popover) must remove it in `onDestroy()`; otherwise it stays on screen after the panel changes, showing stale data.
- The live sites' "Claude builder" account cannot open Site Settings or read options; reproduce a converted site's problems locally from what `get_site` returns (its global colours and fonts) instead.
- A control's Global Color default (`'global' => [ 'default' => ... ]`) is printed into the CSS even while the control's `condition` hides it. Icon List's Stacked background showed in the Default view until its selector named the view (`{{WRAPPER}}.refraction-icon-list--view-stacked ...`). Give every conditional control with a global default a selector that only matches when its condition does.
- Highlight Words matches the saved HTML, where one character has many spellings: `'` as `&#039;`, `&apos;` or WordPress's curly `&#8217;`; `&` as `&amp;`; `é` as `&eacute;`; a space as `&nbsp;`. `Pure_Highlight::pattern()` turns each phrase character into all its spellings (and `SAME` groups straight/curly quotes and dashes); the editor preview reads decoded DOM text, so it only needs `SAME` and space runs. Never match a phrase escaped with `htmlspecialchars` alone.
- An inline-block icon on its own text line takes the line's height (the page's line-height plus room for letter tails), leaving space under it: the Icon widget was 57px for a 50px icon. Give the wrapper `line-height: 0`.
- Icon Animation is one system for Icon Box, Icon and Icon List: controls from `Icons_Motion_Trait`, styles from the `rf-icons-motion()` mixin (`partials/_icons-motion.scss`), the view handler `handlers/icon-box.js`. The mixin puts the widget class in `:where()` so the rules weigh what Icon Box's always did and an icon's own animation settings still win; compare the compiled CSS before and after when changing it.
- Elementor-style controls cannot be conditioned on whether a container is inner (`isInner` is element data, not a setting). To show a control on main containers only, toggle a class on `#refraction-panel` from the `panel/open_editor/container` hook (it gets the model) and hide `.refraction-control-<name>` with CSS (Floating's Edge, 0.180.0).
- A responsive control with a default and `frontend_available` puts its value on every element's `data-settings`; with `selectors` its default is printed for every element. For a value only a script needs, write a data attribute in `refraction/frontend/<type>/before_render` only when it differs from the default, and let the script hold the default (Floating's `data-rf-fl-edge`).
- Taking structure out of a nested widget's new items (Dynamic Container's Header/Body/Footer, 0.180.0): turn the old switches into HIDDEN controls that keep their selectors, so saved pages render the same, instead of deleting them.
- A scroll container that scrolls one way (`overflow-x: auto`) also clips the other way: `overflow-y: visible` turns into `auto`. To let things stick out above and below a sideways row, pad the row and take the padding back with a negative margin (Dynamic Container Overflow: Visible, 0.181.0).
- To stop a page scrolling sideways, use `overflow-x: clip` (after `hidden` as a fallback) on `html` and `body`: `hidden` makes them scroll containers and breaks `position: sticky`; `clip` does not (Page Settings Overflow, 0.181.0).
- An Absolute widget's saved offsets are written by the editor's jQuery UI drag (`widget-draggable.js`); to limit where it can go, change `ui.position` in the `drag`/`dragstop` events (the saved offsets then agree), and only draw a `translate` correction for offsets that are already out.
- PHP `max( 0, 0.0 )` returns the int `0` (the first of equal values): use `max( 0.0, ... )` before an `is_float()` test.
- Turning a plain widget into a nested one (Hotspot, 0.182.0): saved pages have items but no child containers, and the nested editor pairs item N with child N. Pad `$data['elements']` with empty containers in the widget's constructor (before `parent::__construct`), so both the site and the editor (which builds its elements from `get_raw_data()`) see one container per item; it is kept once the page is saved again.
- A drag started inside a widget in Edit Mode must `preventDefault()` its `pointerdown`: otherwise the editor's own widget drag (HTML5 drag) starts after a few pixels and cancels the pointer (`pointercancel`), so only the first few pixels are saved. And a "swallow the next click" after a drag must expire (setTimeout), or after a cancelled drag it eats the next real click.
- Google's key-less embed (`maps.google.com/maps?ll=LAT,LNG&z=Z&t=m&output=embed`) is centred exactly on `ll` with 256 px tiles at integer zoom, so markers drawn over it with Web Mercator line up (checked to under 1.5 px against Google's own station icon). `q=` drops Google's pin and centres on Google's geocode, so use `ll`. The overlay must stop the map being dragged, or the markers drift.
- Address lookups go through the editor (typed address → REST → saved point in the setting), never the page render: a render-time lookup would run on every keystroke's re-render and on visitors' first views. Debounce per widget at module level (the handler is rebuilt on each re-render) and check the address is still the same before saving the answer.
- An absolutely placed Container with no Width setting is not the size of its content: the container base sets `--width: 100%` and `width: var(--width)`, so it spans the whole parent (Floating Container items 1140 px wide). In the widget's own rule for its items set `--width: auto` (more specific than `.e-con`, less than the item's own Width rule, which still wins). An empty item then shrinks to a dot in the editor: give it room only there, `.refraction-element-edit-mode ... > .e-con:has(> .refraction-empty-view) { min-width: ... }`.
- A nested widget's per-entry style (Timeline's Pointer Color): a repeater control with `{{WRAPPER}} {{CURRENT_ITEM}}` setting a CSS variable reaches the row the widget draws (`refraction-repeater-item-{_id}`) and beats the same variable on the widget's root, live in Edit Mode too. Name it apart from the widget-wide control (`item_pointer_color` beside `pointer_color`) so the settings map finds no duplicate.
- A responsive SELECT cannot use '' as a real choice: '' on a smaller screen size means "take the larger size's choice" (`getResponsiveControlValue()` and the panel's inherit placeholder). Give a "None" choice its own value (`none`, Limit On in 0.184.0) and make it the desktop default. Turning a plain control responsive keeps its desktop key, so saved values still read; only a saved '' changes meaning.
- A PHP control `conditions` term naming a responsive control's screen-size key (`x_tablet`, `x_phone_xs`) raises "Undefined array key" warnings: the device keys are not registered controls (`get_controls()` lists only `x`), so they are missing from the settings PHP compares. Condition on the desktop key only, or show the control always (Limit On's Edge, 0.184.0).
- A loading state that many widgets share is best hooked on the class they already set (`is-loading`), watched by one page-level MutationObserver with `attributeFilter: ['class']` and `attributeOldValue`, not by editing each widget's script: new widgets that set the same class get it for free (Skeleton loading, 0.185.0).
- Text can become one skeleton bar per line without new markup: transparent text, a gradient background clipped to the content box, and a mask `linear-gradient(...) 0 0 / 100% 1lh repeat-y content-box`. Apply it to leaf text blocks only (`:not(:has(p, li, h2...))`), or a parent's mask and a child's mask stack into misaligned stripes.
- A Site Settings colour that overrides a computed default must use its own variable (`--rf-sk-color`), read as `var(--rf-sk-color, color-mix(...))` on the element: the kit sets variables on body, and an element that defines the same variable name itself hides the body's value.
- Skeleton loading's Load More cards (`rf-sk-ghost`) are copies of real loop cards and keep `.refraction-loop-item`, so a check (or script) that counts loop items while a slow request runs must count `.refraction-loop-item:not(.rf-sk-ghost)`; otherwise the count goes up before the real cards arrive.
- An iframe gives no way to ask whether it has already loaded (`contentDocument` is null cross-origin either way), so a script that runs after it may have fired `load` must not wait for that event: wait only for iframes that are lazy, added later, or present while `document.readyState` is not `complete`, and clear the rest on `window` load (Skeleton loading, 0.185.1).
- Panel tab labels get their icon from `span::before` (`_element-settings.scss`): anything added inside a tab as a `<span>` gets the icon too. Use another element (`<em>`) for badges (Edit Mode refresh).
- `refraction.getPanelView()` throws (not returns null) before the panel exists; wrap early calls in try/catch.
- Switching the panel tab renders a new page view: a view reference taken before `activateTab` is stale. Re-read `getPanelView().getCurrentPageView()` after a short timeout before calling `activateSection` or looking up control views.
- Responsive controls are one model per screen size (`align`, `align_tablet`, `align_mobile`...); only the copy for the current size is rendered, so to show or flash "the" setting pick the current size's copy.
- The navigator (Structure) reopens from its stored state; a toggle button that assumes it starts closed closes it instead. Follow `refraction.navigator.isOpen()` (a MutationObserver on `#refraction-navigator` style) rather than tracking clicks.
- The top bar (`#refraction-editor-wrapper-v2`) is a React app that can render after module scripts run: anything measured from it once (the editor's top offset) can be 0. Measure with a ResizeObserver on it.
- The Desktop canvas has `min-width` of the desktop breakpoint (`_devices.scss`), so when the space is narrower it is cut off on the right. Scaling the wrapper (`transform: scale()`, `transform-origin: top left`, width at the breakpoint and height divided by the scale) keeps the desktop layout and fits the space.
- The editor's own panel region (`refraction.panel`, `setDock()`) reads its stored dock side after a module's editor script can start: a side set once at start is overwritten. Set it again after a tick and whenever the `refraction/panel/dock` event reports another side (Edit Mode refresh, 0.186.0-ui.2).
- Site Settings is its own document: leaving it needs `panel/global/close`, which switches documents asynchronously. Opening another panel page during the switch throws ("reading 'widgets_settings'"); wait for the command's promise first.
- Hiding the panel with `panel/toggle` (the header's ×, Ctrl+P, the mode switcher) is the editor's preview mode, which also turns off the editing handles on the page. To hide only the panel, hide it with CSS and stop the header button's click in the capture phase.
- To replace the React top bar's buttons, hide the bar (`display: none`) and press its buttons from outside (`button.click()` works on a hidden React button); copy its label and `disabled` with a MutationObserver. Its MUI menus cannot be used hidden (they anchor to the hidden button): build those menus yourself from the commands they run (`document/save/draft`, `library/save-template`, `editor/documents/view`).
- A chevron at the far right of a row (`>`) reads as "opens another page", not as an accordion: people did not see the panel's section groups as something that opens in place. Use a filled caret before the label (as the section headings have) and put the open group's settings visibly inside the group's frame (0.186.0-ui.3, research: NN/g "Accordion Icons").
- Panel controls are sibling views (Marionette), so a group cannot wrap its controls in a box element: draw the frame with classes on the views (`rf-group-in` on each open control, `rf-group-end` on the last: side borders, tint, bottom border and corners).
- A shared part printed without its wrapper (Content Text, to keep the page's elements down): `Part_Controls::add( ..., [ 'root' => '<core root class>' ] )` aims `{{WRAPPER}} .<root>` and `{{WRAPPER}}` at the element that carries the part's class itself. The core widgets' stylesheets are keyed to `.refraction-widget-<name>`, so a part without the core wrapper also needs its own small base CSS (margins, list layout).
- A repeater's "Add Item" can ask what to add: listen for the click on `.refraction-repeater-add` in the capture phase on `document` (before the repeater's jQuery handler), show a menu, then click the button again with a flag set and write the choice to the new row (`container.repeaters.<name>.children`, `document/elements/settings`). The button's words come from the control's `button_text`.
- `$e.commands.getAll()` returns an array of command names, not an object: test a command with `.includes( name )` (an `all[ name ]` test is always false).
- A menu entry must not repeat a rail button: Site Settings is on the rail, so the logo menu leaves it out (0.186.0-ui.6).
- A nested widget with extra visual parts (Device Showcase, 0.187.0) draws them beside the children placeholder, never inside it (the editor inserts children by index), and lays the placeholder over them absolutely. A widget built on another nested widget subclasses it and reuses its control sections through `protected` methods (`register_items_controls()`, `register_float_controls()`...) and `static::` constants.
- Never size a box with `width: min(<size>, 100%)` when it holds an aspect-ratio frame inside a Container (a column flex box): while the Container is measured the percentage resolves against nothing, the frame counts as 0 tall and the section is too short, so what follows spills out of its background. Use `width: <size>; max-width: 100%` (Device Showcase phone view, 0.187.0).
- Every repeater of a widget writes the same edit setting, `activeItemIndex`, when one of its rows opens: a handler's `onEditSettingsChange( 'activeItemIndex' )` cannot tell which repeater it was. Look in the panel for the open row (`.refraction-control-<name> .editable`, the class the repeater puts on the open row's fields) to know (Device Showcase, 0.188.0).
- To hide an item that already animates `translate`, `rotate` and `scale` (Floating Container's cards), use the `transform` property only in the hidden state: it composes with the individual properties, and leaves the item's own Transform alone when shown.
- To move animated items along a path around another element (Device Showcase Card Motion, 0.189.0), measure layout places with `offsetLeft/Top/Width/Height`, never `getBoundingClientRect()`: the rect includes the item's own translate and scale (the motion being written) and the target's float and tilt, so it feeds back and jitters. Read every place first, then write every variable, so the browser lays out once a frame.
- To let a card pass behind another part of the same widget, give that part `z-index: 1` only while the motion runs (a class on the root) and the cards 2 (front) or 0 (behind) inline; check the canvas between them is not a stacking context (no z-index, transform, opacity or isolation), or the cards' z-index cannot reach the part.
- A widget whose `render()` prints nothing is left out of the page completely, wrapper included (Content, 0.190.0): use that for an empty state that costs no DOM on the site, and print an editor-only hint when `editor->is_edit_mode() || preview->is_preview_mode()`.
- Panel controls side by side (Content's Select and Add Content): give each control `'classes'` and `'show_label' => false`, make the two `.refraction-control` boxes `display: inline-block` with widths, and reset the inline-label input wrapper (`margin-inline-start: 0; width: 100%`), or the select stays a narrow box at the right. A BUTTON control's `event` reaches `refraction.channels.editor` with the control view (`view.container`).

- To make a scrolling row start at the right and move left (Dynamic Container Slide In From: Left, 0.191.0), set `direction: rtl` on the scroller and `direction: ltr` back on its items; do not reverse the order with `row-reverse` (snap, swipe and the end of the row then fight the order). In an rtl scroller `scrollLeft` is 0 at the start and negative toward the end: count positions as `rtl ? -scrollLeft : scrollLeft` and measure stops from the right edge. Write scroll padding as physical `scroll-padding-left/right`, not `scroll-padding-inline`, when the margins and padding next to it are physical, or the two swap sides in rtl.
- A Playwright finger swipe that really scrolls a row (not just a tap): in a `hasTouch` context, `newCDPSession(page)` and send `Input.dispatchTouchEvent` touchStart, about ten touchMove steps ~16 ms apart, then touchEnd (see check-dynamic-container.mjs). `page.touchscreen` only taps, and `Input.synthesizeScrollGesture` does not scroll anything in headless Chromium here.
- No repeater inside a repeater: to give each item of a list its own settings (Content Text's Icon List items with a Link, 0.192.0), make each item its own row and let rows of the same kind next to each other print as one list (`<ul>` around the run). Keep reading an older multi-line value as one item a line.
- A shared part without its core widget's wrapper (Part_Controls with the part class on the host's own element): what the core widget writes on its wrapper with `prefix_class` must be put on that element by hand (`Part_Controls::classes( Part_Controls::unprefixed(...) )`), and controls whose effect lives only in the core widget's wrapper classes or stylesheet rules keyed to `.refraction-widget-<core>` (Icon List Icon View, Icon Animation) are left out with `exclude`: an excluded condition key is dropped from the kept controls' conditions, so exclude the controls that depend on it too.
- With Part_Controls on an element the host prints itself, set `root` to every core class that element carries (the Icon List's `<ul>` is `refraction-icon-list-items`): without it `{{WRAPPER}} .refraction-icon-list-items .x` becomes `.rf-part-li .refraction-icon-list-items .x`, a descendant that does not exist, and settings like Space Between silently do nothing while colours (aimed at children) still work.

## Reused core parts carry everything, Refraction's additions included (0.192.1)

- Content Text 0.192.0 reused the core Icon List but left out Icon View, Shape and Icon Animation ("they are classes on
  the core widget's wrapper"). They were Refraction additions from 0.179.0 the owner had asked for, so leaving them out
  looked like forgetting them. Rule: never `exclude` a core setting because it is awkward to carry; make it work on the
  part instead. Before writing a widget, read `widget-features.md`; after, run `scripts/check-part-coverage.php`.
- Autoplay must not be decided once in `onInit`: a row that only scrolls later (items drawn after the widget in Edit
  Mode, pictures or fonts arriving, a narrower window) never starts. Start it where the "can it play" state is
  re-checked (Dynamic Container's `updateControls()`), and let a visitor's own Pause win.
- "Pause while focused" must use `:focus-visible`: a dot or arrow clicked or tapped keeps focus, so a plain `focusin`
  pause stopped Device Showcase after every click until the visitor clicked elsewhere (on the site too).
- In Edit Mode, a slide picked from the panel may be held, but never "stopped for good": the editor sends no event
  when a repeater row closes (`editRow()` only forgets the row), so check the panel while holding.
- Memory does not carry from one session to the next: what a widget already has must be written down, not
  remembered. The written review of every widget is in `widget-handbook/` (start at its README), the facts taken
  from the code are in the generated `widget-catalog.md`. Read the family's entry before changing a widget and
  update it in the same commit. When the handbook disagrees with the code, the code wins: fix the entry.
- Classes the core widget writes on its own wrapper (`prefix_class`) land on the part's element (`Part_Controls::classes`).
  For them to work there, the core stylesheet's host selector must accept that element at the same weight
  (`:is(.refraction-widget-icon-list, ul.refraction-icon-list-items)`), and a core handler that watches the wrapper must
  also find the part inside a host widget (icon-box.js looks for `.refraction-icons-anim-on-view` inside the element and
  is registered for `content-text.default`).
- Staggered icon animations need the core markup's `--i` on each icon (its place in its list), counted per list when a
  widget prints several lists.
- Site cursor (0.193.0): a press then a move on a link, picture or selected text starts a native drag: the browser
  sends `dragstart`, `pointercancel` and a `pointerleave` on `<html>` at 0,0, then no pointermove and no pointerup
  until `dragend`. Anything that hides on `pointerleave` or waits for `pointerup` must also handle that (follow
  `dragover`, clear on `dragend` and `blur`).
- A test site reused by many checks collects hundreds of pages, and a block theme's header lists them all: the test
  content sits thousands of pixels down, mouse checks land outside the window and fail for no code reason
  (check-interactions' marquee, magnetic and cursor checks, 0.193.0). Run pointer checks on a fresh site.
- The individual transform properties apply in the order translate, rotate, scale, then `transform`. A `scale` on an
  element placed with `transform: translate3d(x, y)` scales the position too (it slides towards 0,0). Place moving
  things with `translate: calc(Xpx - 50%) calc(Ypx - 50%)` and they scale in place.
- Owner's rule (0.192.3): a widget's own child containers (default items, new items, roles) start plain, with no
  background, border, corners, shadow, padding, min height, hover or reveal animation; people style them.
  `scripts/check-plain-containers.php` fails on any decorative key. The defaults live in each widget's
  `*_container()` builder; `Widget_Nested_Base::get_initial_config()` hands them to the editor as `defaults.elements`,
  `new_item_elements` and `role_elements`.
- A child-container default is saved into the page when the widget is added, so changing it leaves old pages alone.
  A control's `default` or a widget stylesheet is applied at render time and changes every saved page: weigh that
  before "cleaning up" a widget-level look.

## Reading a computed style while a transition runs (0.194.0)

- `getComputedStyle()` returns the value *mid-transition*. Shape Mask "Clip background only" removed its inline
  `background: none`, read the container's background and copied it to the fill: the container's own background-color
  transition (from the theme or the kit) had just started from transparent, so the fill got a half-transparent colour
  on load and a fully transparent one after an editor change. Set `transition: none !important` inline before reading,
  then restore it. Check it in the editor, where the timing differs from the site: the site check passed throughout.

## Converted sites are a different case (0.195.0)

- Most live sites were moved from Elementor. Before trusting a local repro, call `get_site` and read `origin`: a
  converted site keeps Elementor-era structure and settings and its other plugins. Two bugs only showed there:
  Shape Mask "Clip background only" cards (inner containers inside a section) lost their picture on the site, because
  lazy-loaded backgrounds are released on the outer `.e-con.e-parent` only, and the MCP `open_editor` link died on a
  directory plugin that redirects `wp-login.php` to `/sign-in/`. Seed the test page like the live one (`get_page`),
  with the section around the card, and copy the plugin behaviour (an mu-plugin) before calling a fix done.
- Live Edit Mode: use `open_editor` (a private study copy when the account may not edit the page). A curl through
  the proxy is signed in as the MCP account; a live CSS file fetched while someone edits can be the 404 page between
  regenerations, so read the styles in a browser (`document.styleSheets`), not from one curl.

## Two colours that can both hide (0.196.0)

- A layer that copies a container's background and then wipes the container's own (`background: none`) makes the
  container's Background Color impossible to change; if the copy also carries its own colour under a Cover picture,
  every colour setting is invisible at once and the owner reports "the colour does not change" however often the
  copy is fixed. Ask which colour should be seen where, and keep each visible: here the container keeps its colour
  when the shape has its own, and only the picture moves.
- Mark a state for a script with a CSS variable set by the control's own selector on the layer the script reads
  (`--rf-mask-own-bg` on the fill), not on the wrapper: custom properties inherit, so a wrapper value would leak into
  nested containers. The layer must be in the DOM before the script reads its computed style.

## Typing in a PHP-only widget redraws it on the server (0.197.0)

- A widget with no `content_template` is drawn again by an AJAX `render_widget` on every setting change, texts
  included: the preview flickers, its script starts again (Phone Showcase jumped back to step 1). For texts, add the
  editor's data bindings to the element that shows the text: `data-binding-type` (`content`, or `repeater-item` with
  `data-binding-repeater-name` and the row's 1-based `data-binding-index`), `data-binding-setting` and
  `data-binding-config` (`{"<setting>":{"editType":"lines","emptyRenders":true}}`). `lines` writes the text escaped
  with new lines as `<br>`, like `esc_html()` + `nl2br()`; `emptyRenders` draws the widget again for an emptied text so
  an element the widget leaves out when empty goes as on the site.
- The core's `renderDataBindings()` used to stop at the first binding it tried, so only one bound text per change
  could ever update in place (a row's second text, or a second copy of a title, still redrew everything), and it
  counted a change as handled even when another setting changed with it. Since 0.197.0 it updates every binding the
  change concerns and renders unless every changed setting was handled. Measure with a marker property on the
  widget's root and a count of `render_widget` requests (`check-phone-showcase.mjs`).
- Don't bind a part that Highlight Words wraps on the server: the in-place text would drop the highlight.
- The live site's own sign-in plugin (community-business-directory) sends limited accounts from `wp-admin` to the home
  page, so the MCP `open_editor` link signs in but the editor itself cannot open there for the Claude account; check
  Edit Mode on a local copy of the page made from `get_page` instead.

## A JS template is not enough: typing still redraws the widget (0.197.1)

- A widget with a `content_template()` does not call the server when a text changes, but it is still drawn again
  from the template on every letter: its front-end script starts over, so whatever the visitor-side state was (the
  open tab, an accordion item, a slide) goes back to the start. Dynamic Tabs did this in every layout. Add the same
  data bindings to the template's text elements (a template `bind( key, index )` helper writing the attributes); a
  text drawn twice (a tab title and its dropdown option) gets a binding on each copy.
- A text changed in place can change an element's size without a redraw: a script that measures (an indicator
  under the open tab) must watch those elements, not only the row around them.- A tab or item opened by a click in the preview is not known to the editor: after a redraw the front-end script
  asks the editor's `activeItemIndex` and goes back to the first. Write it back quietly
  (`refractionFrontend.config.elements.editSettings[ cid ].set( 'activeItemIndex', n, { silent: true } )`), but only
  after the script has started: the openings made while starting (a default first tab) would overwrite the value
  it is about to read.

## Editor saves, hooks and the panel's groups (0.198.0)

- `new ( class extends $e.modules.hookUI.After {} )()` does nothing by itself: call `.register()` on it (or
  `$e.hooks.registerUIAfter( hook )`). Component hooks are registered by `importHooks()`, which hides this.
- A save on a published page asked for with Save draft has the status `autosave`, the same as the timed one: tell them
  apart by the `document/save/draft` command that ran just before, and match the end of a save by its `args` object.
- `refraction-anime` is not registered on the editor page. A script that lists an unregistered dependency is silently
  not printed: register it first.
- The editor sends requests in batches a moment after the command: a check that holds a save must wait until the
  request has arrived before letting it go.
- The Grid Item settings (Advanced > Layout) are hidden unless the element is inside a grid container
  (`grid-container.js`); test them in a grid.
- For a change in `modules/*/assets` or `assets/dev` alone, `build-scripts.mjs` and `build-styles.mjs` side by side,
  then `build-release.mjs --skip-build`, take about a minute instead of five.

## Buttons, themes and what a check really sees (0.199.0)

- A theme's rule for `button` can weigh three classes and more (`button:not(:hover):not(:active):not(.has-background)` is
  (0,3,1)). A widget that draws its own `<button>` repeats its class in every selector, designs and panel alike, and is
  checked as a button **and** as a link: only the button was wrong.
- "It changes on hover" is not "it can be read on hover": Invert sweep's text was white on white for months while its
  check passed. Read the contrast from a screenshot; blend modes and layers never show in a computed color.
- A copy laid over a text (a wipe) is uncovered with `clip-path`, not with `width`: a narrower box wraps differently.
- A form's click is not its sending: listen to `submit` on the document and look at `defaultPrevented`.
- `min(0, 100vw - 3rem)` is invalid CSS and the whole rule is dropped: the zero needs a unit (`0px`).
- `refraction-anime` publishes only the animejs parts listed in `assets/dev/js/frontend/vendors-anime.js`; an import that
  is not listed is `undefined` at run time, with no build error. Add it there.
- Text checks with `innerText` see capitals where the CSS has `text-transform: uppercase`.
- Playwright's `hover()` on a button that never stands still, on a theme with smooth scrolling, can miss it: scroll with
  `behavior: 'instant'`, then move the mouse to its middle.
- A check that holds a page's own form post open also holds Playwright's `evaluate()`: answer it with 204 after a while
  and let the page record what it showed.

## Forms: Enter, focus, rows and names (0.200.0)

- A form's `keydown` for Enter must look at `event.defaultPrevented`: a list inside a field had already used the key.
- Focusing a date box opens its calendar. Anything that moves the focus by itself (a new step, a new row, a message) goes
  through `focusOn()` / `opensCalendar()`; on a touch screen focus the section, or the keyboard covers it.
- `checkValidity()` fires `invalid`, and listeners may move the focus on it. To only look, read `el.validity.valid`.
- Markup cloned from a template needs every `init*` the page got at load. Keep one `setUp( root, form )` for both.
- Two things that share one name space (steps and fields share the keys) rename each other without a word. Give the one
  nobody refers to a prefix, and leave saved names alone: records are stored under them.
- Theme button rules weigh (0,3,1) and theme input rules add margins. A `<button>` drawn as something else (the country
  box, minus and plus) needs its background, color, border AND padding set at that weight, but below a widget's own
  style settings (0,4,0).
- Twenty Twenty-One writes `style="width:100%;height:73%;max-width:..."` into every `wp_get_attachment_image()`. No
  stylesheet beats it. A picture whose size is a setting is printed without it (`Field_Renderer::picture()`). When a rule
  matches and still does nothing, look at the element's `style` attribute first: a list of stylesheet rules leaves it out.
- Editor checks: `refraction.widgetsCache[ type ].controls` is an empty OBJECT until the settings arrive (about 3 s), so
  a truthy test waits for nothing. Wait for `Object.keys( ... ).length`. A widget added before that has no settings at
  all (blank panel, "reading 'children'"). People cannot do it: the panel is locked until then.
- Run the form checks on Twenty Twenty-One too, not only on the block theme. `check-form-builder.mjs` needs an empty site.
- `body :where(.rfb-front) button.rfb-x.rfb-x.rfb-x` (0,3,2) is the weight for a form button's look: above a theme's
  `button:not():not():not()` (0,3,1) whatever the order, below a widget's settings (0,4,0). A new `<button>` in a form
  needs its line in that block (front.scss), with its phone paddings and separators; `check-form-steps-fields.mjs`
  applies a harsh theme rule and lists every button it reaches.
- In a check, move the mouse away before reading a color after a click: the page may scroll another button under it.

## Forms: layouts of a field (0.201.0)

- A `mobile_default` writes CSS for every saved widget, touched or not. When a phone needs another layout only if the
  desktop one was chosen, use a responsive `prefix_class` (`rfb-lp%s-`) and let the stylesheet decide.
- The form's "labels at the left" selector weighs ten classes (its `:not()` list): a field's own layout needs `!important`,
  and must leave out `[hidden]` fields.
- A grid item with an auto side margin shrinks to its content: give it `width: 100%` with the `max-width`.
- Scroll snap includes the scroller's padding: without `scroll-padding` the row rests a few pixels on and "back" shows.
- A calendar on the page measures its field before it chooses how many months fit (270px each), not the window.
- Sass refuses a mixin inside a mixin (`_controls.scss` is one large mixin): declare it at the top of the file. Read the
  style build's exit code; when it fails the zip still packs, with the old styles.
- `setup-menu-test-site.sh` keeps an existing folder's database: a check that needs an empty site needs a new folder.

## Nav Menu: weight, room and pointers (0.202.0)

- A `:not()` added to an existing selector makes it heavier and can beat an effect's own rule (Brackets changed on the current
  page): write `:where( :not( ... ) )`. Compare pictures of saved widgets between the old and the new build; no check saw it.
- `visibility: hidden` submenus still make the page wider than the screen: place them when the page loads, not on hover.
- Replacing the DOM under a resting pointer fires `mouseenter` again: play a hover animation once per visit.
- Clipping with `overflow: hidden` moves an inline-block's baseline; `clip-path: inset(0)` does not.
- A theme's `button:not():not():not()` weighs three classes and a tag. Three classes and four tags win from it and still lose to
  a widget's own style controls (four classes).
- A script that is on every page reads animejs from `window.refractionVendors` when it needs it: an import takes it when the
  file loads, which fails where the script was not enqueued.
- Playwright's `fullPage` picture makes the window 1 px wide for a moment: wait before reading a style after it.
- `check-pro-widgets.mjs` waited for a panel that the editor now opens closed: wait for `attached`.
- PHP tests that call WordPress need `wp eval-file`; the first lines of the file say so.

## Read More and shared buttons (0.203.0)

- A selector value may read another setting (`{{color.VALUE}}` in a gradient). `Part_Controls` prefixed the selectors and
  not those names, so a gradient on any shared part printed no colors: test a group control on the part, not only colors.
- A setting that changes the markup needs `render_type => template` as well as its `prefix_class`; with the class alone, a
  widget drawn by the server keeps the old markup in Edit Mode.
- A trait property set while registering controls is missing on the instance that renders: use a method to override.
- To change an animation on hover without starting the resting one over, append it to the list; don't replace the list.
- `line-clamp` does not count lines in flex rows (icon lists): measure and set a height.
- An `<a>` without an address gets `#` from some settings: the editor's anchor click handler must not query a bare `#`.
- To check a movement, press and sample every frame in the page; a screenshot "after 150 ms" fails on a busy machine.
- For about half a minute after an update the clean-up removes the generated CSS once: a page loading at that moment gets
  404s and shows unstyled. Open the site once and wait before running checks on a newly installed build.

## Panel look and themes in the editor (0.204.0)

- A `<button>` does not inherit its color: without `color: inherit` its icons are the system's black in every dark theme. That
  was the cause of the black icons. Set it with `:where()` so that it weighs nothing against real button styles.
- A theme fails where a stylesheet names a color, not where it names a token. Measure all looks (`check-panel-design.mjs`) before
  fixing by eye: the first run found 108 unreadable parts, most from four causes.
- `#e-theme-ui-dark-css` and "Display mode" know nothing of the Refraction themes: script code that wants to know if the editor is
  dark must look at the panel's real background.
- `refraction.panel.setDock` may not exist yet when the editor says it is ready on a slow load: poll for it.
- `refraction.documents.getCurrent()` is null while another document (Site Settings) opens: anything answering late needs `?.`.
- The site's colors and fonts are only in the editor's memory after Site Settings was opened; `$e.data.get( 'globals/index' )` has
  their names at any time.
- In Chrome `clientWidth` of an `<input>` already leaves out its padding: measure the room for text from `offsetWidth`.
- A full build deletes the generated `assets/dev/scss/direction/widget-*` files: restore only those, not the whole folder.
- Whether something in the panel opens and closes follows from how tall it is, not from its having a heading:
  `pages/section-size.js`. Do not add an accordion by hand, and do not split a small section to get one.
- A check that needs a group's settings uses `openGroup( page, 'Name' )` and `groupNames( page )` from
  `scripts/lib/panel-groups.mjs`: they work for a tall group and for one that is always shown.
- Count a panel section with the element's own values, not the defaults: behind a switch that is off (Floating Shapes,
  Menu Box) a long section looks tiny.
- `_.each()` and `jQuery.each()` take an object with a numeric `length` for a list. A widget with a setting named `length`
  (Post Excerpt) lost its lists on the way to `structuredClone` and could not be added: go over settings with
  `Object.keys()` / `Object.entries()`.
- In a browser that never opened the editor, the Structure list opens first and takes the settings panel's place: a check
  must wait for `refraction.documents.getCurrent().container`, not for `#refraction-panel` to be visible (it is, only for
  a moment).
- A Heading part that takes `section_rf_dual_style` must take `section_rf_hl` too: its style's conditions name
  `rf_hl_words`, and a condition on a setting the widget does not have writes a PHP warning on every page.
- Never print `data-id="<element id>"` on markup inside a widget: the editor and checks find elements by it (Blog
  Archive's form first had it). Use another name (`data-loop`).
- A widget's own entrance (`rf_reveal_part`) is under `section_effects` in the editor, not under its own section id: a
  check opens that section and changes the field in the panel (`onElementChange` answers the panel, not `$e.run`).
- Pictures with `decoding="async"` are loaded (`complete`, `naturalWidth > 0`) before they are painted: a check waits for
  that and then for `img.decode()` before a full-page screenshot, or some pictures are blank in it.
- Text on a picture: the shade belongs to the text's box, not to a share of the picture's height. In a small tile the
  text is taller than the shade, and its first line is lost on a pale picture (Blog Posts' Mosaic).
- `getCurrentPageView().render()` called from a check leaves the panel drawing the old tab's sections after the next tab
  click: click section headings instead.

## Scrolling (0.204.0-foundation.4)

- A switcher that defaults to `yes` saves `''` when it is turned off, never `'no'`: `'no' !== $value` keeps it on for ever. Use
  `'yes' === ( $settings[ $key ] ?? 'yes' )`, and test the pure class with `''`, not with `'no'` (that test passed for months).
- `getBoundingClientRect()` of a sticky or translated section is not its place in the page: anything that scrolls to
  sections reads `data-rf-door-top`.
- A check of two moving containers must also look at every other point of the screen (`elementFromPoint` on a grid): the
  container after the next one showed through while both measured ones were in the right place.
- A `position: sticky` element is no use as a scroll snap target: snap to invisible marks at the flow places.
- `perspective()` in fixed pixels looks right at one width only: make it a share of the element's own width.
- A slider's `placeholder` does not show in the panel: give it a real `default`.
- An effect of the page's scroll is shown in the editor by running the site's own script for a moment
  (`mount()` that returns its undo), never by a second imitation of it.
- A check that opens the editor must not wait for `#refraction-panel` to be visible: the editor opens with Structure docked in
  its place, so the wait passes only when it is quick enough to catch the panel before that. Wait for it `attached`, then select.
- A check that is cut off at its time limit leaves its data on the test site, and its next run fails on it (Custom Fonts: 4 files
  for 2): look at what is left before calling it a fault, and run long checks in parts (`--only`).
- Data bindings and a redraw at the same moment: markup asked for before a letter was typed has the old text. The element's
  model asks again when a text was changed in place meanwhile (`onTextChangedInPlace()`, 0.204.0-foundation.5).
- Dragging something inside a widget in Edit Mode: the editor's own drag starts on the widget *around* it, so a `dragstart`
  listener inside never sees it. Catch it on `window`, on the way down, while the pointer is pressed.
- A widget with a canvas or a player keeps it through redraws: match the new markup by element id and source, move the live
  node in, and re-attach the listeners (`product/loader.js`).
- Twenty Twenty-One styles `button` with three `:not()`: a widget's own buttons need a selector stronger than (0,3,1), and
  every state rule (hidden, picking, failed) must be raised with it.
- An element measured in one layout to choose between two layouts must be measured in its own natural one, or it stays stuck
  in the other (the point's card as a sheet).
- three.js' `DRACOLoader` makes Vite copy five decoder files (1.3 MB) into the build: `scripts/vite/plugins/draco-files.mjs`.
- A click in the preview right after the editor is ready can land on `#refraction-loading` while it fades (about a second): a
  check waits for it to be hidden before it clicks.
- The `hidden` attribute loses against any `display` in a stylesheet: a rail button marked hidden was still drawn. Check with
  `isVisible()`, not with the attribute; a check that fails after a redesign may be right.

## Live Background (0.204.0-foundation.6)

- Custom properties are inherited: a setting whose default writes nothing (a fade "Everywhere") lets an inner container take
  its parent's value. Reset such properties on the feature's own class.
- A default that suits only some choices (blue petals) belongs to the choice: an empty default, and the value in the CSS of
  each choice's class. Pages saved before keep their look, because defaults are never saved.
- Browsers allow about 16 WebGL canvases on a page. Many small ones: draw with one hidden canvas, copy to 2D canvases.
- The editor makes one undo step of the changes made within about a second: a check that undoes waits before the change.
- A check that runs `$e.run( 'document/elements/duplicate' )` must not return its result from `evaluate()`: Playwright then
  copies the whole editor and the page dies ("Execution context was destroyed").
- In a Visual Choice control the first `label` is the control's title: pick a choice by `input[value="x"] + label`.
- Scripts outside the checks need `executablePath: '/opt/pw-browsers/chromium'` too.

## Effects behind the whole page (0.204.0-foundation.8)

- Two features that both add a layer at `z-index: -1` depend on which comes first in the markup. Once a layer can fill the
  container it needs a place of its own: video -3, live layer -2, shapes and grain -1.
- Something fixed behind a page goes in the body at `z-index: -1` with `isolation: isolate` on the body, or it falls behind the
  body's background. Page Settings selectors (`{{WRAPPER}}` = the body) can write to it before the script has made it.
- A page's settings have no `data-settings` on the site: a script that needs them gets them from an inline variable, and global
  colors (`__globals__`) have to be sent along.
- Two rules of the same weight, one per look and one for the palette, fight by order. `:where()` round the look's own colors lets
  any chosen color win.
- A check that opens the editor and clicks in the panel waits for `body:not( .refraction-panel-loading )`: the panel is covered
  until the list of widgets has come. Switches are clicked at `.refraction-switch-handle`.
- A clock and a scan that run apart: the clock can meet an element the scan has not cleaned up yet (its look just taken off).
  What reads an element in a clock checks first that there is still something to read. An error that shows in one run of
  three is such a race: write the check that hits it every time before fixing it.
- foundation.9: test a page effect on a page as people build it, where every section has a background. The first check used an
  empty first section, so it passed while the owner's home page showed nothing. "The canvas draws" is not "a visitor sees it":
  compare two screenshots, with and without the layer.
- `overflow: hidden` does not cut a `position: fixed` child; `clip-path` does, and it needs no script while the page scrolls.
- To test a fix on a live page without touching the site: open it in Playwright and answer the plugin's own js and css files from
  `build/` with `page.route()`.

## Global Colors in Edit Mode, slow opening (0.204.0-foundation.10)

- `$e.data`'s cache is `localStorage`, so it is shared by every tab of the site. What one tab empties is empty for all: a colour
  bound in another tab then drew nothing. What the editor starts over on opening belongs in `TabStorage`.
- "Delete the cache, the next one asks again" is wrong for a cache that is read without asking (CSS parsing). Replace it.
- A setting that works on the site and not in Edit Mode, or only until something is saved: compare what the two read. PHP asks
  the kit, the editor asks its cache.
- PHP: `data_manager_v2->run( 'globals' )`; `'globals/index'` is the JavaScript name and answers `[]`.
- Time a slow request on a site with much data. The widgets' settings took 0.8 s on a small test site and 15 s on a full one.
- In a check, `page.evaluate()` must not return what `$e.run()` gives back (see "Execution context was destroyed" above).
- A check that changes Site Settings puts them back in `finally`, with the browser started before anything is changed.
- A setting asked of every element at opening: look at the one value first (`settings.get()`), never `settings.toJSON()` (it copies
  everything), and never search the whole control list for a control you already hold.
- A check that counts elements on a page also counts a header or footer template another check left behind: `check-theme-builder.mjs`
  leaves "F_ALL".
- `check-site-settings.mjs` still expects the floating panel (the docked one replaced it) and leaves its Site Settings on the test site.
- A console naming `sedoparking.com/.../IONOSParkingUK/park.js` on an IONOS site is not a parked domain: IONOS puts that page in place
  of a 500 that PHP did not answer itself (no `X-Powered-By` header). Look at the status, then the host's PHP error log and process
  and memory limits. `contentscript.js` lines (`ObjectMultiplex`, `MaxListenersExceededWarning`) come from a browser extension.
- Heaviest request at editor opening on a full test site: `get_widgets_config`, 159 MB; the editor page 115 MB; a page 79 MB.

## Whole-plugin QA (0.204.0-foundation.11)

- **A pattern that accepts words is no proof.** Records search asked `Settings::is_reference()` first, and any 4 to 12
  letter word passes it, so "Smith" was looked up as a booking reference and found nothing. Ask whether a reference
  exists (`Records::has_reference()`) before treating the words as one.
- **Look up which class an element really has before styling it.** The Animated Button's faded design pictures were
  "fixed" twice through `.has-names`, which that control does not carry (it has `rf-ab-designs`); its check showed it.
- **A tip or popover placed "to the right" covers the settings now that the panel is on the right.** Use
  `introduction-tooltips/show-beside-panel.js`.
- **`wp_kses` drops what its list does not name.** The audio player's iframe lost its `title` (its name for screen readers).
- **Roles go with what the thing does at that size.** Tabs' phone titles are buttons (`role="button"`), `aria-selected`
  belongs to `role="tab"` only, and an empty `<dl>` needs a role to carry a label. `scripts/check-a11y-widgets.mjs`
  (axe-core on every widget, 1280 and 390) guards it.
- **Checks: snapshot the database and `uploads` together**, after clearing the CSS files; a new database with old uploads
  gives 404 for `custom-frontend.min.css` and false fails.
- **Checks: Node's `fetch` with an unread body can crash the run** (undici); use Playwright's `request.get`.
- **Checks: Playwright never calls a page "stable" with JavaScript off and smooth scrolling on**; use
  `reducedMotion: 'reduce'` there.
- **Checks: the editor panel is hidden until something needs it**: wait for `#refraction-panel` with `state: 'attached'`.
  Small groups are always open, so never read "the first controls" as those of the section just opened.
- **Every full build leaves the 194 tracked files of `assets/dev/scss/direction` missing** (they are generated): check
  them out again before committing.
- **`check-ask-claude.mjs` also uses port + 1**: give `--api-port` when several sites run side by side.
- **A check that hangs on `waitForURL /wp-admin/` never sent the sign-in**: WordPress's login page focuses the username
  200 ms after loading, and `fill()` typed at that moment leaves the password empty. It looked like a slow server; the
  screenshot said "Please fill out this field". `setup-menu-test-site.sh` now switches that focus off on test sites.
- **In Structure, a click on a name must not close Structure at once**: a double-click renames, and its first click
  opens the settings panel in the same place (`dock.js` waits 350 ms).
- **Try a setting before calling it dead**: User Preferences > Panel > Position looked overruled by `dock.js`, yet "Float"
  works (the preferences manager takes the class off again when the preview loads). It was nearly removed.

## Colors, weight, libraries, Buttons (0.204.0-foundation.12)

- **New defaults go in the first kit, not in the controls.** A control's default is what every site that never chose shows, so
  changing it repaints them all. `Starter_Settings` is saved once, on a brand-new site.
- **Two rules of the same weight in two stylesheets are a coin toss.** Site Settings > Buttons won on one theme and lost on
  another and in Edit Mode. A check that reads one page passes by luck: `check-site-settings.mjs` moves each stylesheet last.
- **The package holds only what something loads.** `scripts/vite/shared/shipped-files.mjs` lists the editor packages; a module that
  adds one to `refraction/editor/v2/packages` must add it there (`scripts/test-package.mjs` fails otherwise). `SCRIPT_DEBUG` loads the
  minified files on a released copy (`Utils::is_script_debug()`), as the others are not in it: ask that method, never the constant.
- **`npm audit fix` pulls peers to new majors here** (it asked for another React). Update by name:
  `npm update <names> --package-lock-only --ignore-scripts` in a copy with every workspace `package.json`, then read the lock's diff.
- **An old log looks like a finished job.** Delete a build's log before starting it, and check its time before believing it.
- **`Settings::PAGE_ID` is `refraction`, but the Settings page's address is `admin.php?page=refraction-settings`.** A script loaded
  "on the Settings page" by that constant never loads.
- **Colors fade when a stylesheet moves** (buttons have a transition): wait 600 ms before reading them in a check.
- **`check-branding.mjs` needs a site without Elementor installed** (it lists that plugin's own name).
- **`check-image-optimizer.mjs` needs a fresh site**: it counts what its own uploads leave in the library.

## The dashboard workspace (0.204.0)

- `<body>` carries `rf-admin` on every Refraction screen: a module's own `.rf-admin { max-width }` cut the whole page to
  1200 px. Write `.wrap.rf-admin`.
- `--my-font: inherit` does not pass `font-family: inherit` on: the keyword applies to the custom property itself, which
  then inherits the old value. Write the font stack out.
- `position: fixed` with both `inset-block` ends and `align-self: start` grows with its content and slides over what is
  above it. Give it `align-self: stretch`.
- WordPress's collapse button saves `mfold` for the whole dashboard. A screen that keeps a state of its own must put
  `mfold` back after the click.
- WordPress moves admin notices to just after `.wp-header-end`, or, without one, after the first `.wrap h1`: a head that
  holds more than a title needs that `<hr>` before it. Seen only on a site that had a notice waiting.
- `getComputedStyle` gives `color(srgb 0.7 0.7 0.7)` for a `color-mix()`: a contrast check that reads the numbers as
  0-255 calls it black.

## Late answers (0.204.0)

- A widget that asks the site again on every click or keystroke must draw only the last answer: keep a token on the
  handler, compare it after the `await`, and clear `is-loading` only for the current one. The Records widgets drew
  whichever answer came last, so two rows clicked quickly could show the first one's data. The check holds the first
  requests back to prove it.
- A WooCommerce test site runs out of stock after enough check runs; the add to cart buttons then go away. Restock it.

## Widgets whose code is not there (0.204.0)

- `Document::get_elements_raw_data()` skipped every widget it could not create, for the editor and for the save, so
  one save of a page removed them for good (an add-on or plugin that is off, a widget turned off). It now goes through
  `Addons\Classes\Missing_Widgets::wrap()` / `unwrap()`. Any new way to load or save elements must use that function.
- `save()` writes the document type of the class that opened the page: with a type nothing registers that is the plain
  `post` document, which turned a form page into a post. `is_type_missing()` guards it.
- The stand-in carries the element as base64, because `kses` over JSON breaks it. That skips the cleaning, so `unwrap()`
  cleans the unpacked element for people without `unfiltered_html`.
- A class constant of an add-on (`Account::META`) needs `class_exists()` first, `isset()` does not save it.

## User Profile widgets (0.204.0)

- WordPress registers scripts under plain names (`user-profile`, `comment-reply`, `inline-edit-post`...). A module whose
  name is one of them and enqueues `$this->get_name()` silently loads WordPress's file instead of its own, inline data
  included. Prefix the handle (`refraction-user-profile`).
- `container-type: inline-size` on a widget's box inside a column flex container left the widget four times too tall in
  Chrome on a phone (the height of the text wrapped at width 0). Use `vw` clamps for one text size.
- A core Button part starts with the site's global accent background, written with the control's specificity: a look
  given in the widget's stylesheet never shows. `global_defaults => 'fonts'` leaves the global colors out.
- WordPress's sign-in screen compares passwords with their quotes escaped (`wp_slash`), `wp_insert_user()` with what it
  is given. Code that signs in or checks a password tries both.
- Match a person's things by user id, never by email: Form Builder's registration does not confirm addresses.
- Front-end handlers have no `wp.i18n`: put the words in a data attribute from PHP.
- `.rf-pf button:not(.refraction-button)` (the reset of theme button styles) is stronger than `.rf-pf .my-button`: a small
  button's background was lost. Write such rules as `.rf-pf button.my-button`.
- A widget with `flex-wrap: wrap` inside a grid or flex root, in a column container, kept the height of its wrapped state
  on a phone (50 px of nothing under it). A grid with fixed tracks does not. Compare the widget's height with its root's.
- Two signed payloads with one signing key can be sent in each other's place: check the shape after the signature.
- A bar that has to stay on the screen goes in the top layer (`popover="manual"`): `position: fixed` alone is held by any
  container with a transform, a filter or a scrolling effect.
- Do not run `ship.sh` while `build-scripts.mjs` runs: the zip lacks scripts and the editor never opens.
- Styling gaps are measured, not guessed: `scripts/audit-widget-styling.mjs` lists the parts no setting reaches (corners, border, background, color, font). Fill one by adding a line to `modules/part-styles/classes/parts.php` (settings `rfs_<part>_<what>` from `Part_Style`), then `scripts/check-part-styles.mjs` sets every listed setting and reads the result in the browser, at rest, on hover and in Edit Mode. A setting that is only registered can still lose to the widget's own CSS: repeat the part's class in the selector.
- A box made of joined pieces (minus, number, plus) needs its corners as variables handed to the pieces at its ends; `border-radius` on the input alone rounds the middle.
- A pop-up a library adds to `<body>` (flatpickr) is outside `{{WRAPPER}}`, so no setting reaches it. Open it in a holder at the end of the page with the page's and the element's classes and `display: contents` (`pickerHolder()` in the form's script).
- `getComputedStyle` works on hidden parts, so a check can read menus and pop-ups without opening them; hover is read with CDP `CSS.forcePseudoState`. Widget classes drop `refraction-` from the name (`refraction-widget-timeline`): select by `data-widget_type`.
- A grid with `repeat(auto-fill, minmax(px, 1fr))` in a wrapping flex column (containers on phones) keeps the height of one item per row; give the flex item `width: 100%`.

## Login And Registration (0.204.0-foundation.18)

- `Part_Render::as_button()` makes a real `<button>`, which has the browser's own 2px border and Arial when the theme has no style for buttons. The shared button style resets both since 0.221.5 with `:where(button.refraction-button)`, which weighs nothing, so a theme's `button {}` and the widget's own settings still win (`scripts/check-part-button.mjs`). Each widget's own `border: 0 solid` is no longer needed for a new one.
- Moving between two screens: end the running change **before** reading which screen shows, or a quick third press sees both.
- End a transition by the clock (`setTimeout`), not by the animation's promise: animations stop in a hidden tab.
- `position: sticky` does not work inside `overflow: hidden`; `overflow: clip` cuts the corners and keeps it working.
- Do not focus a box after a tap on a phone (`pointer: coarse`): the keyboard covers the form. Focus the screen instead.
- In SCSS `.is-split &` inside `.rf-la .x` gives `.is-split .rf-la .x`, which never matches when both classes are on the root.
- A titles part shared by several screens takes the Heading's `section_title`, `section_rf_hl`, `section_rf_pill` and `section_rf_dual_style` together: `section_rf_dual_style` has conditions on `rf_hl_words`, so without `section_rf_hl` PHP warns of an undefined key on every page.
- `check-edit-and-site.mjs`: a preset for visitors sets `guest: true` (signed-in people see the greeting). `check-part-styles.mjs` needs `--copy PAGE,TEMPLATE` with the ids the records preset left, or the record widgets read as not on the page. `check-branding.mjs` needs a site without the real Elementor installed (not qa3).
- WordPress colors every link in an admin notice, also a filled `e-button`: `workspace.scss` sets those back.

## Google and Facebook sign-in (0.205.0)

- `.refraction-button:hover` and `:focus` turn the words white. A button part with a light look of its own sets `color` for `:hover`, `:focus` and `:visited` too, and its check reads the contrast there, not only at rest.
- Brand looks on a button part: `:where(.rf-la) .x` keeps them below the part's own settings, so what people choose under Style wins.
- An address is only proven by an email that was opened or by Google for its own addresses. Facebook does not say whether it checked. Connecting accounts by address alone hands them to whoever made the account first.
- A form of its own beside the widget's form (`.rf-la__social`) keeps the submit handler, steps and required boxes out of the way; a form can not be inside a form.
- `.rf-la svg` draws the widget's line icons (`stroke: currentColor`): a company's logo inside needs `stroke: none`, or it gets an outline. Zoom in on logos; at normal size it is easily missed.
- A reminder for a trip to another site and back needs a cookie with SameSite=Lax; Strict is not sent when they come back.

## Refraction Pro beside Refraction (0.204.0-foundation.19)

- A second plugin takes over modules by registering its autoloader **before** Refraction's (`spl_autoload_register( …, true, true )`); the modules keep their namespace, so saved data and hooks need no change.
- Its page scripts replace Refraction's handlers on `refraction/frontend/init`: later than `ElementsHandler` is made, earlier than it starts the widgets. Chunk names in `window.__refractionChunks` must differ (`pro/…`), or the other plugin's file answers.
- `create-config.mjs` can build sources of another folder, but `babel-legacy.mjs` and the entry paths go by Refraction's own path: keep the folders beside each other as `refraction` and `refraction-pro`.
- A test of two plugins that hold the same code proves nothing about the second one: strip the first on a test site (`refraction-pro/scripts/strip-refraction.mjs`) and run the checks there.

## Google and Facebook in a form (0.206.0 and Refraction Pro 0.3.0)

- A button can send another form than the one it stands in: `form="id"`, with the small form printed after the big one. What is typed is not sent along and the required boxes do not stop it.
- `:where()` around a brand look only works when its stylesheet loads after the Button widget's. Edit Mode and the site load them in a different order: a form's buttons were right in Edit Mode and gray on the site. Check the colors on the site, and give the look two classes.
- One new feature that needs a newer Refraction is no reason to raise what Refraction Pro needs: that stops every form of a site that updates Pro first. The feature says it itself.

## More dashboard widgets (Refraction Pro 0.4.0)

- A front-end handler must not have a method named `on`: the base handler has one (`getSettings`, `on`, `trigger` come from its module class) and calls it itself, so the widget quietly does nothing. Look at `core/common/modules` names before naming a method.
- `aspect-ratio` on the cells of a grid is not counted when a flex container measures a widget: the widget got less height than its card and the next card covered it, only on phones. Give cells a height, and compare each card's height with its widget's in the check.
- `.block li { margin: 0; padding: 0 }` as a reset beats every part's own single class. Put the elements in `:where()`.
- White at 70 to 90 % on a mid color fails contrast, and a white wash under white words makes it worse. On a colored card use full white, and darken what lies under words.
- After adding something through a request, show the words the server kept, not the typed ones: they can differ after cleaning.

## Updates (0.206.1 and Refraction Pro 0.4.1)

- The request that updates a plugin still runs the old version's code, and WordPress saves its list of updates once more at its end: comparing with the version constant offers the version just installed again. Read the version from the file, and drop an offer that is not newer when the list is read (the version updated from may have saved one).
- A test site that blocks wordpress.org hides this: WordPress only keeps the list when wordpress.org answers. Let the test answer "nothing new".
- A file of a private GitHub release: ask `releases/assets/ID` with `Accept: application/octet-stream` and no redirects, then fetch the address it gives without the key. WordPress would send the key along, and the file's host refuses it.

## Booking by the hour and payments (Refraction Pro 0.5.0)

- WordPress remembers the page of a form without its site (`wp_get_referer()` gives `/page/`). An address another service sends the visitor back to must be whole: add the site.
- A widget in steps shows only its first one in Edit Mode, so the rest can not be styled. Let the script choose an example there.
- A popup in a page with light text is white by default and nothing can be read. The popup must follow the chosen text color when it has no background of its own.
- A signed "opened at" token that is refreshed with every reload of data makes a quick visitor look like a robot ("try again in a moment"). Keep the first one while it is good.
- Checks of booking must not run into the demo's limit of 3: the pretend server's mu-plugin answers `pre_option_refraction_pro_demo`.

## Drawing the logo (0.207.0)

- A logo picture with fixed colors needs a tile on half of the seven looks. Inline SVG in `currentColor` (or a CSS mask) needs none. `prefers-color-scheme` inside an SVG file follows the computer, not the look chosen in Refraction.
- An animated SVG used as a mask is not sure to move in every browser, and one caught at its first frame is invisible: the loader is inline SVG moved by the page's CSS, and `animation-fill-mode: backwards` leaves the finished logo when nothing moves.
- Thin lines blur at 16 to 40 px: draw a second, simpler mark for small sizes instead of scaling the full one.
- Sharp lines that meet in a tip make a long spike when they are one path with a miter; keep them separate paths.
- WordPress recolors only `fill` in a menu icon, so its icon needs filled shapes, not strokes.
- The first `wp` command after an update also prints the data updater's log: read a new post's id from the last line.
- `check-updater.mjs` says "no stray plugin folder" on a site that also has Refraction Pro: run it on one without.
- The owner wants the brand lettering simple and round. A dashed line with round ends that starts exactly at the end of its dash shows a dot: start a little past it.
- For a matter of taste (a font, a logo look), show the owner three clearly different samples on light and dark before building: two rounds of lettering were built before the samples settled it.
- `check-just-refraction.mjs` runs once per site: it leaves a menu "Main" and a Merriweather body font behind, so a second run fails on "wp menu create" or the font lines. Give it a fresh site (`PORT=N bash scripts/setup-menu-test-site.sh DIR`).

## Fields, pictures and a form's edges (0.207.3, Pro 0.6.0)

- A list of `input[type="..."]` in an admin stylesheet forgets types: `time` was left white on dark looks. When a field type is new to a screen, look at that screen in a dark look. `background:` on a `select` also removes WordPress's arrow: use `background-color`.
- WordPress styles `#titlediv #title` and `#major-publishing-actions` by id: they need rules with ids too.
- `.refraction img { height: auto }` wins over one class: a picture with a height of its own in a widget needs a firmer selector, or its height setting does nothing.
- A document's own container (`get_container_attributes()`) that carries a widget's class also gets that class's outer margin: it was the empty space above a form in Edit Mode.
- `!important` in a widget's stylesheet blocks the Style tab. Repeat the class instead (`.x.x.x.x`): above `.kit button:hover`, below `{{WRAPPER}} .a .x.x`.
- A state (chosen, booked) needs its own settings, and the normal ones must exclude it, or the normal color hides the state.
- `container-type: inline-size` hides the width of what is inside. In a Row the widget is 0 wide, and in a column that wraps (every container on a phone) its height is measured at 0 wide, which leaves a tall empty space under it. Give it `contain-intrinsic-inline-size` and the widget `min-width: 0`. Check a new widget in a Row beside another widget, and compare the widget's height with its content's on a phone.
- The style build removes files from `assets/dev/scss/direction` that git tracks. Before a commit look at `git status` for deletions and run `git checkout HEAD -- assets/dev/scss/direction`; `git add -A` right after a build commits them (it happened twice).

## A header that changes on scroll (0.208.0)

- A sticky header that gets smaller moves the page up, which can take the scroll position back under the offset: it flickers. Keep the lost height free (padding on the `<header>`), and measure the full height with transitions off.
- `transform`, `filter` and `backdrop-filter` on a header trap a fixed phone menu inside it: clear them once the header is back, and put a blur on `::before`.
- `:has()` lets a document's settings style its wrapper (`.refraction-location-header:has(> {{WRAPPER}})`): the `<header>` has no id in the document's CSS.
- A document without `get_css_wrapper_selector()` writes page settings CSS with an empty `{{WRAPPER}}`.
- `:not(:hover)` in a color rule gives the widget's old color back on hover, and a tapped button stays `:hover` on a phone. Look at a hovered item in the screenshots.
- `Conditions::check()` warned when a condition names a device's copy of a setting (`name_mobile`) that was never saved; it reads it as empty now.
- The refreshed panel draws the per-screen icon itself (`panel.js`): page and Site Settings had none until 0.208.0. A new kind of panel page must be added to `settingsView()`.
- In the editor the "Add container" area is inside the document: a background on the document colors it too.
- Two things that react to the scroll on the same element need one owner. On a site moved from Elementor the header was Fixed (Header Settings) and its container still had its own Sticky: two offsets, two state classes, and a `position: fixed` inside a moved header left it. Now the header leads (0.209.0).
- Settings printed in the page (`data-*`) and the script that reads them can be of different versions: a page cache keeps the old HTML. Give every new key a fallback in the script; `y > undefined` is false and made the header flip at each scroll. Found only by running the new script on the real page's old HTML, so do that.
- "Only near the top" must not mean exactly 0 px.
- A blur layer above an element's own rounded background smears its corners. Leave the element without a stacking context so the layer lies under its background.
- A section for one kind of document: `'only_in_documents' => [ 'header' ]` on the section.

## Forms and payments (Refraction Pro 0.7.0)

- A widget that draws its own `<form>` breaks inside a Form page: the browser drops the inner tag and `querySelector( 'form ...' )` finds nothing. A widget that can stand in a form is a field there (`Form_Field`), without a form of its own. Check it in a Form Canvas, not only on a page.
- An element made with `document.createElement( 'form' )` may stand inside another form, but its `submit` goes up to the outer one: stop it.
- Styling settings write selectors with `{{WRAPPER}}`, which beat a state class of the module (`.is-paying > *`): a state that hides needs `!important`.
- A check that looks at a message the server sends back must wait for it; one that waits for an error can miss it when a script replaces it with a better one.

## Site pages and live tables (Refraction Pro 0.8.0)

- Never call `is_login()` inside a `login_url` filter: it asks for the login address itself and the request never ends (the PHP server grew to 5 GB). Test `is_admin()` and `did_action( 'wp' )`, which never runs on wp-login.php.
- A menu item with `is_visible()` false has no page: its address answers "not allowed", because `build_visible_submenu()` takes it off the list WordPress allows pages from. Register it once more with `add_submenu_page( '', ... )` after priority 9999, and set `$title` on `load-{hook}`.
- `false === get_option( 'x' )` is not "never chosen" when `register_setting()` gives a default. Ask `get_option( 'x', null )`.
- A widget that starts with sample figures ("6 visits today") must be emptied when a page is made for somebody: samples pass for real there.
- Twenty Twenty-One paints every button with `button:not(:hover):not(:active):not(...)` (0,3,1). A reset needs `html .rf-x.rf-x button.y` (0,3,2): more than the theme, less than the Style settings. Look at widgets with buttons on that theme too.
- Checks must not seed something for "today at 10:00": before ten it lies in the future and is not counted. Checks that count what is on the site need a fresh copy of it.

## Tabbed Menu (0.210.0)

- A repeater's `title_field` may not hold a `}` inside `{{ }}` (an object literal): the template language stops there, the words are printed as they are, and a `style` made that way is dropped without an error. Use `a ? b : c`.
- Colors for "normal" next to an "open" or "current" look: write the normal ones on `:where(:not(.is-current))`. It leaves the marked one alone and weighs nothing, so hover and submenu settings still win in their order.
- A flyout placed from its panel needs every element between them without `position`, `transform` or `filter`; animate those and clear the styles by the clock.
- A flat list with a kind per row (tab, link, under a link) gives nesting without a repeater in a repeater, and dragging moves things between groups.
- Themes draw a focus box on `a:focus`, which stays after a tap that keeps the page: `:focus:not(:focus-visible) { outline: none }` inside the widget.
- In the editor the header around a page runs its scripts too: open something for the designer only inside `.refraction-edit-mode`.

## Header containers, On Scroll (0.211.0)

- When settings are added to one level (the header), ask at once whether the containers in it need the same. The owner looked for "On Scroll" in the container and found a section with another name and only colors.
- Settings under a heading are a closed group in the refreshed panel. Settings people look for by name get a section of their own, with the same name as where they know it from.
- An element that closes its room with a negative margin needs a parent with `display: flow-root`: as the last child its margin goes through the parent and the parent keeps its height.
- A CSS `transition` on `transform` (every `.e-con` has one) drags behind a script that animates it. Take it out of `transition-property` while the script moves the element.
- The live site answers 500 to several requests at once. Ask it one thing at a time.
- On the live site `open_editor` signs in, but wp-admin sends that role to the homepage (another plugin there, since December 2026), so Edit Mode can not be opened with it.

## Flip Book (0.212.0)

- `isValidChild()` of nested widgets only takes containers with `isLocked`. Pages not made in the editor have none, so copying an item did nothing and **moving one deleted its content**, without an error. `NestedModelBase` now locks the containers it finds. Test nested widgets with a page written straight to the database, not only with one made in the editor.
- Settings changed by a command, Undo or a paste do not reach `onElementChange` (only the panel does). Listen to `change` of the container's settings model for what a script draws.
- A finger is judged by how far it went, not only by its speed: on a busy phone the same swipe is slower. Keep a slow swipe in the check.
- After a swipe the browser takes a tap within some 300 ms for stopping it and sends no click. Wait in the check.
- A `ResizeObserver` answers once as soon as it is made: what was set for the start (a page from the address) must survive that first measure.
- `page.evaluate( () => $e.run( ... ) )` returns the container to Playwright, which walks through the whole editor and can break the page. Use braces, return nothing.
- Two boxes side by side of which one has an edge drawn over it: draw the edge as a border, so their contents start level.

## Ids that are numbers, and a PDF reader (0.213.0)

- **`$element.data( 'id' )` is a number when the id is all digits** (one widget in 27), and `getContainer( 1253058 )` finds nothing: the widget then ignores its settings in Edit Mode until it is drawn again. Use the handler's `getID()` (reads the attribute since 0.213.0), never `.data( 'id' )`. It looked like "the Look does not change", and only on the owner's page.
- Reproduce with the owner's own elements first (`get_page`, saved into a test page). Copied, pasted, tabbed and slow-computer books all worked here; the live page showed the bug at once.
- A check that opens the panel for a widget that does not exist leaves the last widget's panel open and changes that one: a false "reproduction". Compare the setting of the widget itself too.
- The build turns `import( url )` of a script into `require()`. Load an ES module library with `<script type="module">` (PDF.js sets `window.pdfjsLib`), and name it `.js`: servers often send `.mjs` as text.
- PDF.js 6 has no `convertToViewportRectangle()`: convert two corners with `convertToViewportPoint()`.

## A hover animation for every button (0.214.0)

- A setting with `selectors` and no `render_type` is taken out of the widget's settings on the site (`Controls_Manager::is_style_control()`), so its `get_assets()` is never asked and the CSS file it needs is not loaded. It works in Edit Mode, so only a look at the site finds it. Give it `control_type => 'content'`.
- Center with `translate`, not with `transform`: hover animations, reveals and scripts all write `transform`.
- `all: unset` on a button beats the class of a hover animation. Reset the properties by name.
- Read a selector from what the widget prints, not from its trait: two buttons of the first list matched nothing. The check's "not drawn here" list is there to be emptied, not to be accepted.
- A check that hovers: wait for the size, not for a time; scroll with `behavior: 'instant'` (themes scroll smoothly); take WordPress's admin bar away.
- Known and older (same on 0.213.0): in `check-slide-order.mjs` a click on a slide in Structure sometimes does not scroll Timed Slides into view (its top stays at 1062). Waiting longer does not help, so it is not the check's timing.

## Settings per screen size (0.215.0)

- **An empty array is true in JavaScript.** Parts copied from a core widget carried `responsive: []` on every setting. In the editor that meant "has a value per screen size", so on a phone each setting inside a popover waited for a phone copy of the popover's switch, which does not exist: an empty Typography popover in every widget with a shared part. PHP's `! empty()` had it right. It is now taken off in `generateResponsiveControls()`.
- **Editor right, site wrong: look at the duplication mode.** The editor makes the tablet and phone copies in JavaScript; the CSS writer asks PHP for them (`set_responsive_control_duplication_mode( 'on' )`). Anything that caches a list of controls must be kept per mode: `Part_Controls::source()` kept the first one it saw, without copies, and a part's phone and tablet settings never reached the CSS. A check of a responsive setting needs a **saved** page looked at on the site at phone width, not only Edit Mode.
- On a smaller screen an empty value means "as on the larger one". "None" and a switch turned off need a value of their own there (`Per_Device`), or they can never be chosen.
- A script must not read `settings.name` of a responsive setting: `deviceSettings()` in the Floating Container handler (over `getResponsiveControlValue()`), and start again when `getCurrentDeviceMode()` changes.
- `isActiveControl()` with only the popover's switch set answers no when the group also waits for another setting (`conditions`): leave those out in a sweep, or it reports faults that are none.

## The MCP server, read and write (0.216.0)

- **A server that writes pages is tested with a round trip**: read a real page, save it unchanged, compare every setting. It found 117 lost settings on the live homepage (names in Structure, links to pages, move/rotate/scale popovers, hidden map points) that no made-up test had.
- WordPress turns `&` into `&amp;` in what an account without `unfiltered_html` saves (the Claude Code role). It shows right; compare the page, not the stored text.
- Over REST the tablet and phone copies are real controls with their own options; in WP-CLI they are not. Define `REST_REQUEST` before reading controls in a script that stands in for the server.
- `Document::save( [ 'settings' => ... ] )` replaces all page settings: add the ones to keep, or save only `elements`.
- MCP 2026-07-28 has no session and no handshake; clients of the older versions still start with `initialize`. Answer both, and let a client of ours fall back when `server/discover` is unknown.
- A check that signs in with a user it makes must set the password: on a used test site another check may have made that user.

## Copying a design between sites (0.217.0)

- The clipboard can only be read without a permission question inside the browser's own `paste` event, and a `preventDefault()` on the Ctrl+V key stops that event from coming.
- `isSameElement()` compares `isInner`; elements saved over REST or MCP may have none, and then nothing can be pasted next to a selected widget. Set it on what comes in.
- `iterate_data()` skips a `null` from its callback, which leaves the unknown widget in place instead of removing it. Take unknown widgets out before.
- A height of 100% on an `<img>` needs `!important`: the page's `img { height: auto }` and Twenty Twenty-One's inline height both win otherwise. Test sites use that theme, so an old check can fail there for a real reason.
- A flex item in a column takes its height from its widest content: a grid with `minmax(0, 1fr)` around something sized by `aspect-ratio` made the widget less tall than what it shows. A track with a real upper size (`100vw`) does not. Measure the widget's own box, not the box inside it.
- WordPress does not fetch pictures from 127.0.0.1 or odd ports: a check between two local sites needs `http_request_host_is_external` and `http_allowed_safe_ports`.
- `isPasteEnabled` (the hook before `document/elements/paste`) read only this editor's own clipboard, so a design given as `rawdata` was refused in silence next to a widget: `$e.run()` answers `false` without an error. When a command does nothing, look at its dependency hooks.
- With plain links (`?page_id=5`) every page has the same path, so comparing paths marks every link as the current page. Use `Menu_Tree::is_page()` (Mega Menu, Tabbed Menu) instead of `strtok( $url, '?' )`.
- `text-align` does not move the content of a flex row. An Alignment setting on a widget with flex rows needs `justify-content` too (`align_control()` takes the rows as its last argument; Price Table, `scripts/check-price-table-align.mjs`).
- A rule in a phone mixin must outweigh the desktop rule it undoes: Mega Menu's `[data-layout][data-width="custom"] .panel` won from the phone's `[data-breakpoint] .panel`, so a 660 px dropdown stayed 660 px on a phone. Check every layout option at 390 px (`scripts/check-mega-menu-phone.mjs`).
- The Ask Claude and MCP cleaner drops a value it does not accept, and a dropped value brings the control's default back. An empty value given on purpose (no picture, no icon) must be kept as empty in `Layout_Sanitizer`, with a line in `scripts/test-ask-claude.php`.
- A nested widget that is pasted, duplicated or moved is created again, so an empty child list looks like a new widget and the default children come back. `NestedModelBase.isSavedWithoutItems()` tells them apart: a saved widget has its repeater, empty (`scripts/check-design-copy.mjs`).

## Working examples for visitors (Pro 0.9.0, 0.217.2)

- **Fill a widget with real entries before calling it finished.** Six made-up businesses showed thirteen faults that every check had passed: a check looks for what it was told, an example looks like what a customer would build. The list is in Refraction Pro's `docs/improvements.md`.
- What is printed after a document's container misses its colors and does not exist in Edit Mode. Print it inside, and draw it in the editor too.
- `display: block` on table rows for phones beats the `hidden` attribute: every page of the rows shows at once. Say `[hidden] { display: none }` after it.
- Sample words ("+12.5%", "this half year") must go when the numbers become real. `card_open()` compares them with the control's default.
- The preview of the editor has no `window.refraction`: the editor is `window.parent.refraction`. A listener on the wrong one hears nothing and no error is shown.
- A page that opens on an address with `#` inside a tab must open that tab (`dynamic-tabs.js`), or a form in a tab seems to do nothing when it is sent.
- All forms are one option: two checks that make forms on the same site at the same time lose one of them. Give each its own site.
- A limit for each visitor needs the form in its key, or ten answers to one form close all others.
- A public example of something private is another list (marked entries only), never a wider setting on the real one.

## 26 real posts through every post widget (0.218.0)

- **A check that counts spans does not see a gap.** The Portfolio masonry check only asked that every tile had a `grid-row-end`; the tiles stood 3,500 px apart from the first version on. With one-pixel rows the grid's `row-gap` comes back between every row: put the gap in the span and set `row-gap: 0`. Measure the distance between two elements, not the style that should make it.
- A color for an icon goes on its `svg` (`fill`), not only on the button around it: the shared swiper styles color the `svg` themselves.
- `show_in_panel()` looks at the post open in the editor. Outside the editor (MCP, Ask Claude, a queue) it says no for every template-only widget. Ask `Theme_Widget_Base::fits_document( $class )`, as `Widget_Specs::fits()` does. A Loop Item is a Library_Document, not a Theme_Document: a widget that belongs on a card says so with `fits_loop_item()`.
- WordPress gives a **draft** today's date when it is published with Bulk edit. A post that is **pending** keeps the date it was given. Save sample posts that need their own dates as pending.
- A background picture from a dynamic tag inside a Loop Item is the same for every card (the CSS is made once for the template). Use the Post Featured Image widget with a height and Object Fit, and lay the words over it.
- The Loop Builder check needs a site without posts of other checks: its counts are exact.
- Site Settings > Typography > Link paints every `a`, also the one inside a linked heading. A widget whose title can be a link gives that link `font: inherit` and `letter-spacing: inherit`, not only its color. Guard: `scripts/check-linked-titles.mjs`.
- Open a menu, do not only look at the closed bar: the squeezed phone list and the dark cross on a dark panel only showed once opened.
- The element cache (`Document::print_elements()`) stores the scripts and styles a document adds. A header is drawn before `$wp_scripts` exists, so read the queues through `wp_scripts()` / `wp_styles()`, never the globals: with the globals the header was saved with empty lists and lost its scripts from the second visit on. Load a page at least twice before saying a header works. Guard: `scripts/check-header-cache.mjs`.
- A selector for a widget inside a container: `{{WRAPPER}}` of an element weighs three classes, of a document one. A color a container puts on its widgets must weigh more than their own normal color and less than their hover color (`Header_Look`: `:where()` around the row's selector). Guard: `scripts/check-header-scroll.mjs`.
- Two copied designs pasted by hand into one test document need new element ids; real pasting makes them.
- `e-swiper.scss` moves every arrow in a `.swiper` by half its height (`.refraction-element .swiper .refraction-swiper-button`, three classes). It loads only when a core carousel is on the page, so an arrow of our own can stand right alone and wrong beside one. Our rule needs four classes. Guard: `check-readable-widgets.mjs`.
- `overflow-wrap: anywhere` makes the smallest width of a box one letter, so a flex row squeezes it until words break in the middle. Use `break-word` on buttons and labels.
- `role="main"` goes on a wrapper of the content, only when the theme has no `main`: the header and footer of Full Width stay outside it.
- To tell an old failure from a new one, install the released zip (`gh api repos/.../releases/assets/ID`) on the **same** test site and run only that part. Sites differ: `check-pro-widgets` Call to Action fails on one site with every version and passes on another.
- Table of Contents: "the page's content" must never be a card. A selector such as `article` also matches post cards inside widgets; skip matches inside another `.refraction-widget` (0.219.0).
- A page builder flex child does not take `_flex_shrink` alone: `_flex_size` must be `none` (or `custom`). A one-line swipe row on phones needs `_flex_size: none` on its items, or they squeeze over each other.
- A widget that lays itself out with percent sizes needs a definite width as a flex item: `.e-con > .refraction-widget-x, .e-con-inner > … { width: var(--container-widget-width); --flex-grow: var(--container-widget-flex-grow); }` (as core does for its Accordion). Without it a column container measures it at its content's width and reserves too little height (Image Stack in %: 275 px for 384 px, fixed in 0.220.0). `aspect-ratio`, `flex-shrink` and `display` were not the cause.
- `element.getAnimations()` also lists CSS transitions: in a check pick the animation by its keyframes.
- A loop measured once is wrong as soon as a picture loads late. Listen for `load` with capture (it does not bubble) and measure again; slowed-down pictures (`page.route`) do not show it in a check, because `fonts.ready` waits for them; change the pictures' `src` after the page is ready instead.
- A plain `<button>` a widget draws is also styled by Site Settings > Buttons (`.refraction-kit-N button`): one class loses to it. Give it a stronger selector, and look at it on a site with a button style.
- `inert` on the repeated copies of a loop also stops the mouse. Copies that hold links get `aria-hidden` and `tabindex="-1"` on the links.
- A widget's default for an inner Container goes in `:where(…) > .e-con` (one class). Two or more classes beat the widget's own low-specificity settings such as Content Padding.
- In a shell, `tail --pid=$!` on a job started in the same `( … )` never ends: the finished job stays a zombie until it is waited for. Use `wait $PID`.
- Glass belongs on a layer of its own (`::after`, `z-index: -1`, `isolation: isolate` on the box). On the box itself `backdrop-filter` makes it the frame of every `position: fixed` child: a phone menu opens inside the bar. Test it by adding a fixed child and measuring it.
- `prefers-reduced-transparency` cannot be set through Playwright options; use CDP `Emulation.setEmulatedMedia`.
- Swapping an element for a placeholder of the same height (Sticky): take the element out of the flow and put the placeholder in without measuring in between, with `overflow-anchor: none` on both. Otherwise the browser's scroll anchoring adds the placeholder's height to the scroll position.
- A bar fixed at the top must tell the browser its height (`scroll-padding-top` on `<html>`): that serves links to a place, an address with `#place`, and the Tab key at once. Scripts that scroll on their own (`page-scroll.js`) have to read it. `scripts/check-sticky-jump.mjs` guards it.
- Playwright's `keyboard.press( 'Tab' )` only shows a focused link hidden by a bar when the link is already on the screen behind it; scroll it there first, then press the key.
- A panel that covers the page (Off-Canvas over the page) must close when a link in it leads to a place on the same page; the panel that pushes the page may stay. Try every "on this page" list by pressing a link in it, not only by opening it.
- A CSS rule that names several controls (`{{color.VALUE}} {{color_stop.SIZE}}`) is dropped whole when one of them is empty. On a phone the gradient's colors were empty, so a phone's own Angle or Location never reached the page. An empty color on a smaller screen now takes the next larger screen's (`Files\CSS\Base::get_nearest_color_control()` and the same in `controls-css-parser.js`: change both). `scripts/check-gradient-devices.mjs` guards it on the site and in Edit Mode.
- One Color setting over several looks (dots, a "1 / 4" count, a progress line) must be tried on each look: Nested Carousel's Pagination colors did nothing for the count, so it was dark words on a dark page. `scripts/check-nested.mjs` reads the count's color on the site and in Edit Mode.
- The handler base (`refractionModules`) puts `on`, `off`, `trigger`, `getSettings` and `setSettings` on each instance in its constructor. A class method with one of these names is silently replaced: name yours differently (`listen()`), or the clicks do nothing and nothing is logged.
- A check that writes `_refraction_data` straight into a page that already exists must call `files_manager->clear_cache()`, or it looks at the old page.
- A widget root with `container-type: inline-size` has no width of its own. As a flex item in a column container the browser took its height at a width of nothing, so a gap (about 100 px on a phone) stayed under it. Give the widget's wrapper a definite width (`width: stretch`, with `100%` before it as the fallback, inside `:where()` so a width from the panel wins). Compare the wrapper's `offsetHeight` with its content's in the check.
- A heading widget above a list that can be empty (related products, product details) stays there alone. Let the list's own widget draw the title, so both go together.
- WooCommerce's stylesheet shows its closed forms (login, coupon) while the body says `woocommerce-no-js`, and its script takes that away only at the end of the page: the checkout jumps by hundreds of pixels while it opens. Take the class away in an inline script just before the form, and hide what an unchecked box opens with CSS (`:has(input:not(:checked))`).
- A number drawn "for everybody" and corrected by a script is right for cached pages, but the cart and checkout are never cached: draw the visitor's own there, or a slow phone shows a wrong promise first.
- Check a ready design by measuring all of it (one h1, no skipped heading level, one heading color, touch sizes, layout shift), not one widget at a time: every fault the Store audit found was between widgets.

- **Widgets with shaped pictures inside containers on a phone.** Until 0.221.1 every container wrapped on phones, a column too, and a wrapping column asks a widget for its height before it has stretched it to its width: a grid of `aspect-ratio` pictures answered too small and the next widget lay over it (14 of 17 widgets that hold containers, not only Dynamic Tabs). Fixed at the source in 0.221.2: `--flex-wrap-mobile` is `nowrap` for a column (`_container.scss`, the Direction control, Focus Stack's own copy of it) and `wrap` for a row; a Wrap chosen by hand wins. A new Direction-like control must write `--flex-wrap-mobile` too. The Full Width workaround is no longer needed. Guard: `scripts/check-phone-fit.mjs`.
- When one widget is measured wrong, test its whole family with the same content before fixing it: the cause may be the container, and one line there replaces a patch in every widget.
- **A layout chosen by a script jumps while the page loads.** Dynamic Tabs drew tabs first and became an accordion or a dropdown when its script ran. Put the setting's variable on `{{WRAPPER}}` and repeat the layout (a mixin) for `:not(.is-ready)` in `@container style(--name: value)`: a style query asks the parents, never the element itself. Measure with a `layout-shift` PerformanceObserver (`check-dynamic-tabs.mjs`, "loading").
- In Edit Mode checks, device `mobile` opens at 768 px; a phone is `phone_sm` (393). The first `wp` command after an update can print an updater log line into the output (an id read from it is wrong): run one throw-away command first.
- **Screenshots of an element taller than the window** resize the window for a moment: a slider can jump back in the picture while it is right on the page. Use a window screenshot to judge it.

- **A linked picture with a width in percent has no size before its file is here.** The link is `inline-block` (as wide as its content) and the picture a percentage of it, so both are 0 and the `width`/`height` attributes do not help. The skeleton script gives the waiting link `rf-sk-room` with the width from the attribute (`check-skeleton.mjs`, "keeps its room"). It works only while picture skeletons are on.
- **Checks against a slow host:** the staging site takes about 2 seconds to answer. A fixed wait of 1 to 2 seconds reports a working filter or wishlist as broken; wait for the answer itself.
- **A missing plugin is not a missing Pro.** An add-on that could not start because WooCommerce was off said "Part of Refraction Pro" to people who had Pro. When something cannot start, say which step is missing and offer it; test every add-on with what it needs turned off, and on again.
- A phone screenshot taken by making the window smaller catches the admin menu while it slides away: open the page again at the phone's size.
- **Deleting generated stylesheets while a site is open shows pages without styles.** Every update clears the cache; a page opened (or page-cached) just before asked for files that were gone, and a file noted in the database was never looked for on the disk. Keep the old file until the new one takes its place (temporary file, then `rename`), and check that a noted file is there. `scripts/check-css-after-clear.mjs`. Found only because staging was opened by three browsers right after an update: do that after each release.
- **Settings whose choices are made only in wp-admin are empty over MCP** (0.222.0): a list built behind `is_admin() || is_edit_mode()` has no choices in a REST request, so `Layout_Sanitizer` threw away what was chosen, and said nothing. Add `REST_REQUEST` to such a condition; a dropped choice is now named in `ignored_settings`. Find them: every `select2` that `get_widget_controls` prints without `(...)`.
- **A rule made of several settings needs every one of them on a smaller screen** (0.222.0): the gradient's rule is written by its Angle and reads the colors and Locations of the same screen size. An empty one (a slider saves `{unit, size: ''}`) dropped the whole rule, so the change did not show. `Files\CSS\Base` and `controls-css-parser.js` now borrow the next larger screen's value. The 0.221.0 check changed everything at once and never saw it: test one change at a time.
- **Measuring a phone page with Playwright's `isMobile`**: `innerWidth` grows with what sticks out, so `scrollWidth - innerWidth` is 0 on a page that is too wide. Compare with the width you asked for. And try a measuring tool on a page broken on purpose before trusting its "nothing wrong" (`refraction-design/scripts/look.mjs`, found that way).
- **768px is still the phone** in Refraction (`mobile` breakpoint, up to and including): the tablet values show at 769 to 1024. Look at 1024 for the tablet.
- Checking `Mcp_Tools` with `wp eval-file`: start it with `--exec="define('REST_REQUEST',true);"`, or every choice setting is refused as `(value)`.
- **Page size, measured (0.222.0)**: heading and text in one Content Text 3 tags, as two widgets in a container 6; an Icon List of four rows 22, four containers with an icon and a text 38; three paragraphs in one Text Editor 4, in three 8. Hidden tabs count in full: the showcase drafts are 1,758 to 2,920 elements (Lighthouse calls over 1,400 too much) mostly through what their Dynamic Tabs hold.
- **A width in % on a part inside a flex row** (0.223.0, Content Text's picture): the part's wrapper takes its size from the picture and the picture its share from the wrapper, so neither means anything. Give the width to the wrapper and 100% to the picture: `Part_Controls::add( ..., [ 'selectors' => [ 'width' => ... ] ] )`.
- **Layout rules on a widget's own element**: `:where()` keeps `display` from beating "hide on this screen size", but every element has its own `flex-direction`, `align-items` and `gap` rule (`.refraction-element`), which beats a rule that weighs nothing. Only `display` goes in `:where()`.
- **`Box_Style` on an existing widget's own element** writes its Transition default on every page that has one: empty the default (`update_control`) and show it as the placeholder.
- **Twenty Twenty-One writes `height` inline on every picture**, so an Image's Height setting does nothing on the site with that theme (the core Image too), while Edit Mode shows it. Try sizes on another theme before looking for a fault in the widget.
- **Deco Blob's default offset (8%) passes the screen's edge** when a picture fills a phone with 24 px beside it: a few px of sideways scroll. Give Offset X a smaller phone value, or the container `overflow: hidden`.
- Measure an animated element with `offsetWidth`, not `getBoundingClientRect()`: a pulse is up to 8% bigger at the moment of the test.
- **A narrow `type="number"` field loses 15 px to the browser's arrows**, also while they are not shown: a 51 px Padding field showed "26" as "2" in every widget (fixed in 0.223.0 with `appearance: textfield`). Look at the numbers in panel screenshots, not only at the fields.
- **Tabs (Normal / Hover) that depend on a choice** (0.223.1, Accordion > Item Box): a setting that starts to apply is built on its own by `insertControl()` (`regions/panel/pages/editor.js`), not by the inner-tabs behavior, which only runs when a section opens. Check a conditional setting by changing the choice in the panel, not only on a widget saved with it: saved, the fault did not show. `check-panel-tabs.mjs` does both looks.
- **A switch turned off never reaches the front-end script** (0.224.0, Text Effects): `get_frontend_settings()` leaves out empty values, so on the site `getElementSettings()` has no such key, while Edit Mode gives `''`. Compare with `'yes' === value`; `value ?? 'yes'` turns the switch on again.
- **A custom property set by a control on `{{WRAPPER}}` loses to a rule that sets the same name further in.** Let the control set `--x-set` and the stylesheet `--x: var(--x-set, default)` wherever a default changes.
- **Style controls change no markup in Edit Mode**, so what a script worked out from a color or a line is old until the next render: `onElementChange` sees only changes made in the panel, not undo or a changed global. Compare the computed values now and then while editing.
- **A word that is too wide for its column** hides in an inline-block with `max-width: 100%` (its `offsetWidth` is the column's): measure `scrollWidth` of what is inside, and count padding and margins in em, since they shrink with the letters.
- **An absolutely placed child of a grid** with a `grid-column` counts its `inset` from that grid area, inside the padding (0.225.0, Accordion Panels: pictures stopped short of the sides on phones). Give it `grid-area: auto`.
- **Logical places on standing text** (`writing-mode: vertical-rl`) follow the text's own direction: `inset-block-end` became the left side. Use `bottom`, `left`.
- **Child widgets inside JSON** (FAQ Schema): while a page is drawn for the element cache, a widget that changes by visitor prints a shortcode, which breaks inside JSON and comes out empty. Draw it with `refraction/element/should_render_shortcode` off (`child_words()` in Accordion Panels). Only for widgets with `is_dynamic_content()` false: the core Accordion is true, so it is not touched.
- **A full-page screenshot changes the window's size for a moment**, so media queries switch and transitions play again: what a state hides should go at once, and only what it shows fade in.
- **`container-type: inline-size` gives a widget no width of its own** in a row of widgets: it ends 0 px wide. Give it `flex: 1 1` there.
- **The kit's controls are complete only in REST and wp-admin** (0.226.0): on the site and in WP-CLI they are stripped (`Performance::should_optimize_controls()`), so a check in CLI sees fewer settings than the screen saves.
- **A document takes more than its panel shows**: `post_title`, `post_status`. A screen that saves settings accepts only controls of the document's own tabs.
- **Restoring a revision only copies the metas the revision has**: metas added since stay. Delete those first (Undo in Ask Claude).
- **wp-admin styles reach into our screens**: checkboxes and radios are drawn with `::before` and `::after` and get bigger on phones (a switch 3 px too wide, with a tick on it), `#wpcontent .button` shows a hidden button again, and links inside a filled button take the link color (blue on blue). Look at the screenshot, and check that a button's words differ from its background.
- **A theme's reading style can cover Site Settings**: `body.jr-basic { color }` beat the kit's text color. Put a theme's defaults in `:where()`.
- **Holding a section while the page scrolls** (0.227.0): `position: sticky` lasts as long as the parent, so the room to scroll must be in a box of its own around the section. Padding on that box does not count; a block after the section does. Print the box in PHP (`before_render` / `after_render`), copy the hidden-on-device classes to it, and let every script that lists sections accept it.
- **A full-width section is measured with `offsetLeft`, not `getBoundingClientRect()`**: a Scrolling Effect may be moving it at that moment.
- **A theme can write a size on the picture itself** (Twenty Twenty-One: `style="width:100%;height:125%;max-width:1080px"`): a picture that must fill a box needs `!important` on width, height and max-width.
- **`npx eslint --fix` on a folder also rewrites files you did not touch**: give it only your own files.
- **The editor gives every row of a nested widget's list a container** (0.228.0), also when the list is an ordinary repeater (Hotspot relies on it). A widget with a list and one fixed container returns true from `has_fixed_children()`; otherwise adding a row adds a container, and removing the first row deletes the one with the text.
- **`getCurrentDeviceSetting()` stops at an empty slider**: `{ size: '' }` is an object, so on a site with more screen sizes (phone_lg, mobile_extra) a phone gets nothing instead of the phone's value. Use `refractionFrontend.utils.controls.getResponsiveControlValue( settings, name, 'size' )`. Device names are not only desktop, tablet and mobile either.
- **A handler cannot have a method called `on`**: the base class has one, and calls to it do nothing you expect.
- **A movement that ends with its section must be done a few pixels early**: pages scroll in whole pixels, and the last one may never come.
- **Run the test again after tidying a formula**: a rewrite for the linter turned a ring four times too wide, and only the browser check showed it.
- **A picture of a pinned section at one scroll position proves little** (0.228.1): an orbit ends empty, "Gather around" starts empty, a fixed header covers a title only while the section waits. Look at the start, the middle and the end; `refraction-design`'s `look.mjs` saves the three and lists covered titles.
- **Scroll Gallery `show` and `show_mobile` are plain numbers** (`9`), not `{unit, size}`: the other form is refused as a wrong value.

- **A full page is a reason to trim, never to open a second page (showcase, January 2027).** New widgets were put on a page of their own because their family pages were near the 600-element limit; the owner wants each widget on the page where it belongs. Room was there: a heading, a text and the row around them are one Content Text; a container round one label and its grid can go; a tile that holds one widget can be that widget with a background and padding of its own (Advanced); the sample text of an effect can be its own name instead of a second heading; an Arrow Link joins two Text Editors by CSS ID, without containers round them. 149 elements of Text Effects became 39 with nothing lost.

## Lists and sliders that answer every press (0.228.2)

- **A public, read-only REST call must not ask for a nonce.** WordPress treats a cookie request without `X-WP-Nonce` as a visitor, so a nonce the page printed for a signed-in person never matches; a cached page prints an old one. Every page number, Load More and filter answered 403 for the owner, and worked for a visitor in a test. Test such a call three ways: visitor, signed in, and an old page.
- **Press the controls on a draft's preview too**: the call looked for a published page, so a preview answered 404. The signed token now says "preview" for a day.
- **A list that fails in silence looks half working.** The script removed its loading state and said nothing. Each control has a real link: follow it when the request fails, and show words when there is none.
- **A draft page opens with `?page_id=ID&preview=true`**; `?p=ID` answers 404.
- **A slider's number answers the press, not the end of the move** (Timed Slides waited over a second), and a press during the move must count.
- **Checking a live site's controls**: wait for the answer (`aria-busy` gone), not a fixed time. Each new choice cancels the one before, so short waits made a working shop look broken. `[class*=fraction]` also matches `refraction`, and `[class*=next]` also matches `swiper-slide-next`.
- **A widget is dead until its script arrives.** Widget scripts are fetched after the page; on a slow host that took 3.5 seconds, in which a phone's Menu button did nothing and said nothing. `elements-handlers-manager.js` keeps the last press of a widget whose script is on its way and makes it again (not a real link, not a submit button, not one that another script answered). Nothing to do in a handler. Check: `check-early-press.mjs`.
- **Something the plugin lays over a design can cover a control of it**: the Copy Button sat on Code Highlight's own Copy. `design-copy` takes the nearest corner that is free.

## The same four bugs, seen by the owner (0.228.3)

- **Press controls while the page is still loading**, not only after `load`. Filters, page numbers and Load More are links, so a press before the script opened the whole page again at its top; on a host that needs 7 to 10 seconds that is what a person sees first ("the filter does not work"), and a test that waits for `load` never does. `keepPress` in `elements-handlers-manager.js` is itself a script that comes late and leaves links alone; lists print `Early_Press` (inline, once, with the first list). Test with `waitUntil: 'commit'` and count navigations.
- **Every `fetch` needs an end.** One that is never answered kept the list busy, so all later presses waited behind it. Lists stop after 12 seconds and ask once more.
- **A `ResizeObserver` on `document.body` fires in every frame while an accordion opens.** Read first, compare, and write only when something changed: eight Arrow Links replaced their drawings each frame, and with `:has()` rules in the page each one made the browser style 3,000 elements again (16 ms each, 850 ms in all). To find such a thing: trace `UpdateLayoutTree` with stacks in Chromium; the function named there is the cause, not the widget that looks slow.
- **A slider without units can be a size in percent** (Floating Container's Grow: 90 to 125, 100 = the same size). 6 and 1.06 were saved for "6% bigger", so the item became 6% and 1% of its size, lost the mouse, came back, and so on. `get_widget_controls` now gives such a range: `hover_grow:slider(90..125)`. Keep to it.
- **A hover that moves or shrinks an element must keep the mouse inside it**: a lower limit for the size, and an `::after` strip where the element was. Test with a mouse that moves a pixel, as a hand does; a still one hides the flicker.

## Claude used only the basic widgets (0.229.0)

- **A long list of widgets is not a choice.** 190 names in groups, and a guide that describes the showpieces, still gave pages of headings, texts and icon boxes. What helps is the job ("Offer three to eight things") with the two or three widgets for it, and an answer on every save that counts what was used. Both are `Widget_Picks` (`modules/ask-claude/classes/widget-picks.php`). **A new widget is not finished until it stands under its job there** (and in `BETTER` when it replaces a basic one).
- **Effects are advised by kind, not all at once**: background, entrance, scroll, pointer, shape, floating. Forms, dashboards and profiles get the calm list (`CALM`).
- **The cursor, page transitions and skeletons are Site Settings**: no MCP tool changes them; `get_site` > `site_effects` tells their state so Claude can ask the owner.
- **WP-CLI does not see all settings** (`Performance::should_optimize_controls()`): check setting names over MCP, or with `--exec="define('REST_REQUEST', true);"`.
- **The preview link of a dashboard is seen signed out**, so a greeting or records are missing there on purpose. Use `open_editor`.

## Locked panel tabs (0.230.0)

- **Opening an element's settings because it was chosen and because it was asked for are two things.** The first goes through the selection (`updatePanelPage()`); only that one may be held back by a lock. Code that selects an element must not also run `panel/editor/open`: the selection does it, and a second call goes around the lock (the breadcrumb and Ctrl K did).
- **`refraction.hooks.addFilter( name, callback )` has no namespace argument** (it is not `wp.hooks`): a name in second place makes the filter do nothing, with no error.
- **In a browser check, a command that returns a container must not be the last expression of `evaluate()`**: Playwright then says "Execution context was destroyed", which looks like the page navigated.

## Panels behind the edges (0.231.0)

- **A route that is already current does not run**: pressing "Elements" while Elements is the current page tells nobody. To hear "asked for by name", wrap `$e.routes.to` as `sides.js` does, or open the side in the button's own click.
- **A selection opens its panel page in the same tick.** A "do not open by itself" mark set by the selection is still on when a command asks for the settings right after: clear it there.
- **The page's frame swallows the mouse**: while a button is held over it, moves and the release never reach the editor, so a panel cannot be resized over the page. `rf-er-held` lets the pointer through while a button pressed outside is down; not during an HTML5 drag, which needs the frame.
- **The draft notice (`#refraction-toast`) is a `.dialog-widget` too** and stays for seconds: a rule "keep open while a dialog is open" must leave it out.
- **A dragged element may not be hidden while it is dragged** (the drag ends): slide the panel away with a transform.
- **Older checks need the panel in view**: `pinned-panel.php` in the test site's mu-plugins pins the right side.

## Headings inside widgets, link box, rows with their own look (0.232.0)

- **A widget's text that can be a heading has the site's own heading rules on it** (`.refraction-kit-N h3`, 0,1,1). A
  color the widget gives its parent or a variable is only inherited, and a `:where()` selector weighs nothing, so both
  lose. Write the color and the typography on the tag itself. Test with a kit that has its own H1 to H6.
- **`1,75rem` is not a size**: a comma makes the whole value invalid without an error, and the fallback looks plausible.
- **A widget setting for its items' padding loses to the item's own, and should**: do not out-weigh it (saved pages would
  change); say so next to the setting and offer to clear the items' own.
- **WordPress's text editor toolbars (`wptoolbar`) measure the window, not the panel.** Wrap `toolbar.reposition`; the
  handler must be added on `init`, after the plugins that choose the toolbar.
- **The editor's shortcuts listen on the window**: Escape in any box drawn outside the panel also leaves the widget's
  settings unless it is stopped at the document.
- **A core widget's classes can sit on one item** (`<li>` as host): give it the part's scope class too and add it to the
  stylesheet's host list.
- **Conditions of a part do not know rows**: when a switch moves from the widget to its rows, the settings that hung on it
  must show always, with the case in their name.
- **A full-page screenshot turns a phone page's touch screen off** (Playwright): after it `(pointer: coarse)` no longer
  matches. Measure first, take the picture last.
- **A look and the part's own settings**: write a look's hover in `:where(:hover)`, or it beats the color someone set for
  the button at rest. A look that draws with `background-image` must be taken away by the part's Background Color
  (`selectors` of `Part_Controls::add`).
- **One formula for side by side, stacked, either order and right-to-left**: let the settings write 0 or 1 into custom
  properties and multiply; no class per screen size, so every device setting works.
- **A radius of 999px on a joined pair is a ball when it is stacked**: give the stacked one a radius in em.
- **A box with `aspect-ratio` did not grow with a container in it** (0.234.0): neither the automatic least height nor
  `min-height: fit-content` helped. Make the box a grid with a `::before` whose `padding-bottom` is the shape in %, in the
  same cell as the content.
- **Pictures may leave the screen, containers may not**: a movement made for pictures (off the edges, a few hidden on
  phones) loses words when containers take their place. Check that each has a moment whole and clear, and fall back.
- **`page.evaluate( () => $e.run( ... ) )` answers with a whole container**: Playwright then fails with "Execution context
  was destroyed". Write `void $e.run( ... )`, or return its id.
- **On the site, a control that writes CSS no longer has its `options`** (`Performance::should_optimize_controls()`): a
  widget that extends another and reads `$this->get_controls( 'x' )['options']` works in the editor and loses its CSS on
  the site. Hand the changed arguments in when the control is made, and check the setting on the site, not only in Edit
  Mode. `check-dom-size.mjs` catches the PHP warning.
- **Overflow Visible on something that moves sideways** makes the page scroll sideways. Cut at the screen instead of the
  widget: an element as wide as the screen with `overflow-x: clip; overflow-y: visible` (only `clip` allows that pair)
  and the widget's width kept by paddings, `pointer-events: none` on it and `auto` on what moves. An invisible item
  (`opacity: 0`) still makes the page longer: put it back at its place.
- **A widget's box around an input takes over what Site Settings gave the input.** Site Settings > Form Fields writes on
  `input`, with more weight than a plain class. When a widget moves the border and background from the input to a box
  around it (Search Form, 0.236.0), add the box to the selectors in `theme-style-form-fields.php` and take the padding,
  border and background off the input with more weight still.
- **Do not overrule a choice "for their own good".** Scroll Container swapped the movement or stood still when the
  containers were big, with a note; the owner had it removed (0.236.1). Do what was set, help only where it costs nothing,
  and put the advice in the setting's description.
- **Rows of a list do not fire the widget's `change`.** A front-end script that reads a row's setting in Edit Mode
  listens to the collection (`settings.get( 'items' ).on( 'change add remove' )`), not only to the settings model.
- **Themes paint every `<button>` and link.** A mark (clear, close) or a link row in our own panel needs more weight than
  `button:not(:hover):not(:active)`; hand its color setting to it through a variable, or the setting loses as well.
