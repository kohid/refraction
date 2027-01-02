# Widget handbook 0: rules, what every widget gets, checks, pitfalls

# Refraction: what every widget gets for free, and the rules for building a new one

Source of truth: `CLAUDE.md`, `docs/refraction/{lessons,widget-features,settings-tabs,shared-parts,shared-parts-coverage,widget-settings-audit,widget-settings-map,hover-motion,floating-motion,highlight-words,skeleton,texture,motion,interactions,editor-refresh,copy-paste,backgrounds,nested,performance,devices}.md`, `.claude/skills/verify-widgets/SKILL.md`, and module code read for hooks. `parity-audit.md` covers admin and editor entry points (menu, tabs, library), not widgets, so it holds nothing for widget building.

The generated per-widget map is `docs/refraction/widget-settings-map.md`. It lists every setting id and has a "Shared by every widget" block at its top. `docs/refraction/widget-features.md` is the single "read before building a widget" page.

---

## 1. Added to every widget/container

Hook patterns: the shared stacks are `common` (widgets), `container`, `section`, `column`. Modules attach with `refraction/element/{$stack}/section_effects/after_section_end` and similar, or with `refraction/element/after_section_end` filtered to `_section_responsive`.

| Feature | Panel location (tab > section, id) | Module / file | How it hooks in | What a new widget must do or avoid |
|---|---|---|---|---|
| Reveal animation (Reveal effects `rf_reveal*`, classic Entrance Animation `_animation`/`animation`, duration, delay) | Style > Reveal animation (`section_effects`) | `modules/motion-effects` (`motion.md`, `settings-tabs.md`) | `refraction/element/{common,container,section,column}/section_effects/after_section_start` (Reveal) and `/after_section_end`. `Pure_Reveal_Settings` clamps the settings into `data-rf-reveal`, `reveal.js` draws them. | Do not add a bare "Animation" or "Entrance Animation". A widget's own entrance goes in a Style section marked `rf_reveal_part => true`. The editor moves it to the top of `section_effects` (`assets/dev/js/editor/utils/reveal-parts.js`). Its main entrance control defaults to `''`/`none` (0.178.0). Text split into spans (`rf-rv-run`) skips live text (`LIVE_TEXT` in `reveal.js`, `data-rf-rv-skip`). Elements in the first screen get `rf-intro-skip` (`modules/first-screen`). |
| Grows with the scroll (`rf_grow`, `_width`, `_height`, `_corners`, `_around`, `_scroll` / `_length`, `_hold`, `_look`, `_text`, `_devices`, `_preview`), containers only | Style > Reveal animation; check `check-grow.mjs` | `motion.md` |
| Hover animation (`rf_hover_fx`, `rf_hover_target`, `rf_hover_strength`, `rf_hover_feel`, `rf_hover_duration`, `rf_hover_stagger`) | Style > Hover animation (`section_rf_hover_motion`), after Reveal | `modules/hover-motion`, `assets/js/hover-motion.js` | `refraction/element/{stack}/section_effects/after_section_end`. The filter `refraction/controls/hover_animations/additional_animations` adds the part animations. Document-level pointer listeners, no handler per element. | A part's hover is one list (CSS effects plus animejs `rf-...`). Never add a second hover setting for the same part. Name a widget's own hover control by its part (`add_hover_animation_control( $id, [ 'label' => ... ] )`). Hover target `self` is already taken. Default hover looks go in `@media (hover: hover)`. Classic `hover_animation` controls are moved by the editor into this section. |
| Floating (`rf_float`, `rf_float_when`, `_distance`, `_grow`, `_tilt`, `_duration`, `_out_of_step`, `_own_speed`, `_pause_hover`) | Style > Floating (`section_rf_float`), after Hover animation | `modules/floating-motion` | Same `section_effects/after_section_end`. `refraction/frontend/before_render` and `refraction/frontend/container/before_render` (`edge_attribute()` writes `data-rf-fl-edge`). `refraction/editor/after_enqueue_scripts`. | It writes the CSS variables `--rf-fl-x/y/r/s`, mapped to the `translate`, `rotate` and `scale` properties by the class `rf-fl`. Do not write `translate`/`rotate`/`scale` inline on the root, or you fight Floating and Scrolling Effects. Compose with `calc()` as `motion.js` does. Active-state detection uses `.is-active`, `.e-active`, `.is-current`, `.is-selected`, `.is-open`, `[aria-selected=true]`, `[aria-expanded=true]` and similar, so a widget that marks its open item with those classes floats correctly. |
| Keep Inside This Container: Limit On `rf_float_edge_sides`, Edge `rf_float_edge` (both per screen size) | Style > Floating, main containers only | `modules/floating-motion` | An inline editor script toggles the class `rf-fl-inner-con` on `#refraction-panel` from the `panel/open_editor/container` hook, and CSS hides `.refraction-control-<name>`. | Applies to every `.refraction-absolute` widget inside a main container (except Floating Container items). A new Absolute-capable widget gets it free. Editor drag goes through `refractionFloating.limitDrag()`. Defaults: Limit On = `none`. `''` on a responsive SELECT means "inherit", so never use it as a real choice. |
| Scrolling Effects (`rf_scroll_*`), Mouse Effects (`rf_mouse_*`), Sticky (`rf_sticky*`) | Advanced > `section_rf_scroll`, `section_rf_mouse`, `section_rf_sticky` | `modules/motion-effects` | Same stacks. `refraction/element/after_add_attributes` writes `data-rf-fx`. | Root element of the widget is what moves, so don't depend on the wrapper's own transform. Entrance animation stacks with these because they use `translate`/`rotate`/`scale`/`filter`. Mouse and scroll effects are per device. A full-width bar stuck at the top reserves its height (`scroll-padding-top`) for links and the Tab key; check `check-sticky-jump.mjs` |
| Interactions: Magnetic, Cursor Word, No Site Cursor Here, Depth When Pages Slide | Advanced > Interactions (`section_rf_interactions`) | `modules/interactions` | Stacks `common`, `container`, `section`, `column`, `section_effects/after_section_end`. `refraction/element/after_add_attributes` writes `data-rf-magnetic` and similar. | Magnetic moves the element's inside with `translate` (`--rf-mag-x/y`). Do not take `translate` on the wrapper. |
| Container Scrolling Effect "doors" (`rf_door*`: 15 effects, stay, length, movement, shade, corners; plays in Edit Mode) | Container Layout tab > Scrolling Effect (`section_rf_scroll_effect`) | `modules/interactions` | `refraction/element/container/section_layout_additional_options/after_section_end` | Containers only. |
| Display Conditions (`refraction_dc_*`) | Advanced > Display Conditions (`section_display_conditions`) | `modules/display-conditions` | `refraction/element/after_section_end`; filters `refraction/frontend/should_print_element` and `refraction/element/is_dynamic_content`; `refraction/frontend/before_render` for browser rules | A hidden element is not printed, so a widget's script must tolerate its absence. |
| Custom Attributes (`_attributes`) | Advanced > Attributes (`section_custom_attributes`), after Responsive | `modules/custom-attributes` | `refraction/element/after_section_end` (`_section_responsive`), `refraction/element/after_add_attributes` | Do not overwrite `_wrapper` attributes blindly. `on*` and `javascript:` are stripped. |
| Custom CSS (`custom_css`) | Advanced > Custom CSS (`section_custom_css`) | `modules/custom-css` | `refraction/element/after_section_end`; `refraction/element/parse_css` | Nothing needed. |
| Conditional visibility, Form Builder (`rfb_el_cond_enabled/action/match/rules`) | Advanced > Conditional visibility (`section_rfb_conditions`), after Responsive | `modules/form-builder/classes/element-conditions.php` | `refraction/element/after_section_end` (priority 20, hosts `common`, `common-optimized`, `container`, `section`, `column`); `refraction/frontend/before_render` writes `data-rfb-cond` | On the site an element with rules is printed with `data-rfb-cond`. A widget inside a conditional container must not hold answers that the form still requires. The server "guards" drop answers of fields the visitor could not see. |
| Answer swaps "Changes with the answers" (`rfb_swap_rows`) | Content > `section_rfb_swap`, right after the widget's first Content section | `modules/form-builder/classes/answer-text.php` | `refraction/element/after_section_end` (priority 20); `refraction/widget/render_content` (filter `carry`) emits `<template data-rfb-swap>` | Only for these core widgets, with the listed selectors: heading, text-editor, button, alert, icon-box, image-box, icon-list, image, icon, rfb-price, rfb-field-currency. A widget that reuses a core part gets nothing from it (`section_rfb_swap` is excluded in `shared-parts-coverage.md`: "answer swaps are for whole widgets"). To support swaps on a new widget, add it to `Answer_Text::widgets()`. |
| Highlight Words (`rf_hl_words`, `rf_hl_title`, `rf_hl_desc`, `rf_hl_part_<key>`) | Content > Highlight Words (`section_rf_hl`), before the widget's first Style section; Style > Highlighted Text (`section_rf_dual_style`, `section_rf_hl_style_<key>`) | `modules/highlight-words`, `includes/widgets/traits/heading-dual-style.php`, `classes/pure-highlight.php`, `assets/js/highlight-preview.js` | `refraction/element/before_section_start` (`maybe_add_sections`, only for `Widget_Base` in the Style tab); filter `refraction/widget/render_content` | Added automatically when the widget has a text/textarea/wysiwyg control (also inside repeaters) named like `title`, `heading`, `description`, `text`, `content`, `editor`, `caption`, `subtitle`, `quote`, `label`, `tweet`, `testimonial`. A widget that splits or repeats its text MUST be in `Module::EXCLUDE`. A multi-component widget can list `public static function highlight_parts(): array` (`[ key => [ label, class ] ]`). Editor preview uses `window.refractionHighlightParts`. Matching is on saved HTML (`Pure_Highlight::pattern()`), so never match a phrase with `htmlspecialchars` alone. |
| Pill Label on Heading; Dual Heading | Heading > Style > Pill Label; Highlighted Text | `modules/highlight-words`, `includes/widgets/traits/heading-dual-*.php` | `refraction/element/heading/section_title_style/after_section_end` | Heading only. A part reusing the Heading carries them (coverage check, PENDING for Content Text). |
| Long Text / Show more / Full Text In A Tooltip on descriptions | In-widget (Content Text (whole widget, 0.203.0), Testimonial, Alert, Author Box, Call to Action, Icon Box, Image Box, Text Editor) | `includes/widgets/traits/text-display-trait.php`, `text-display.md` | Trait used by those widgets | Reused through a part, it must carry all of it (check-part-coverage; Content Text lists these as PENDING). |
| Background: Image over the gradient (`gradient_image_*`) | Any Background group (containers, widgets, Hover state) | `includes/controls/groups/background.php`, `assets/dev/scss/frontend/_global.scss` | The group itself | Uses `--rf-bg-gradient-image`, registered `@property` with `inherits: false`. Two settings that both want `background-image` must pass one as a variable the other starts with. Option lists come from the classic fields in code, so they never drift. |
| Global Colors handling | Every COLOR control | `core/files/css/base.php`, `controls-css-parser.js`, `Core\Utils\Color_Value` | CSS generator | With a `{{VALUE}}` selector only `{{VALUE}}` is replaced by the global's variable (`scripts/test-global-color-css.php`). In PHP read colours with `Color_Value::of( $settings, $key )` (or `of( ..., true )` for hex). A control's Global default is printed even while hidden by `condition`, so its selector must match only when the condition does. |
| Per-device values | Every Style and Advanced setting | `docs/refraction/devices.md` | Breakpoints manager | Eight views: Desktop, 1024 (`tablet`), 820 (`mobile_extra`), 768 (`mobile`), 480 (`phone_lg`), 430 (`phone_md`), 393 (`phone_sm`), 375 (`phone_xs`). A smaller view without its own value uses the next larger one. |
| Skeleton loading | Site Settings > Skeleton Loading (kit tab `settings-skeleton`: `rf_sk_data`, `rf_sk_images`, `rf_sk_preview`, `rf_sk_color_mode`, `rf_sk_color`, `rf_sk_shine_color`, `rf_sk_animation`, `rf_sk_speed`, `rf_sk_radius`, `rf_sk_delay`) | `modules/skeleton`, `assets/js/skeleton.js` | `refraction/kit/register_tabs`, `refraction/frontend/before_render`, `refraction/preview/enqueue_scripts` | A widget that fetches new content should put `is-loading` on its root while it waits (one MutationObserver, `attributeFilter: ['class']`). The listed roots and parts (`.refraction-loop`/`.refraction-loop-items`, `.rf-rt`/`.rf-rt__scroll`, `.rf-rdt`/`.rf-rdt__inner`, `.rf-rf`/`.rf-rf__inner`, `.rf-cal`/`.rf-cal-month`) are listed in `skeleton.md`. Every `.refraction img`, `iframe`, `video` shows a shimmer until loaded (`rf-sk-wait`). Load-more cards are copies with `rf-sk-ghost` (count `.refraction-loop-item:not(.rf-sk-ghost)`). Do not do page-load waits for form submits or address lookups. Use `--rf-sk-color` for overrides. |
| Glass (`rf_glass*`, 0.221.0) | Container Style > Glass (`section_rf_glass`), all containers | `modules/glass`, `.rf-glass-yes` in `assets/dev/scss/frontend/_container.scss` | `refraction/element/container/section_background/after_section_end` | CSS only. The blur is on `::after` (`z-index: -1`), never on the container: a `backdrop-filter` there traps a fixed phone menu. The tint takes the place of the background color; the Solid Color is for reduced transparency and browsers without the effect. Texture also draws on `::after`, so use one or the other on a container. |
| Live Background (`rf_live*`) | Container Style > Live Background (`section_rf_live`), all containers | `modules/live-background`, `live-background.md` | `refraction/element/container/section_background/after_section_end`; assets through the hidden `rf_live_assets` control | The look is the class `rf-live--<look>`; every other setting is a custom property (`--rf-live-*`) the script reads from the container's CSS, so a new setting needs no editor code. The layer `.rf-live-layer` is the container's first child at `z-index: -2`; a background video or slideshow goes to `-3`, Floating Shapes, Text and Grain stay at `-1`. Page Settings > Style has the same settings for the whole page (`.rf-page-back`, and `.rf-live-section` in sections with a background), and Floating Shapes and Text. New properties without a default must be reset on `.e-con[class*="rf-live--"]`, or inner containers take the parent's. |
| Texture (`rf_texture*`) | Container Style > Texture (`section_rf_texture`), main containers only | `modules/texture` | `refraction/element/container/section_background_overlay/after_section_end`; `refraction/frontend/container/before_render` | `hide_in_inner => true` on section and every control; CSS scoped to `.e-con.e-parent`. Draws on `::after` (z-index -1/-2/3) and, for "Under the background picture", also on `::before`, so that placement shows no Background Overlay. |
| Organic FX on containers and images: Shape Mask `section_rf_mask`, Deco Blob `section_rf_blob`, Grain `section_rf_grain`, Floating Shapes `section_rf_fs`, Floating Text `section_rf_ft` | Container Style (after Shape Divider); Image Style > Shape Mask (after `section_style_image`) | `modules/organic-fx` (`rf_wgrain` shared with `interactions`, `showcase-wheel`) | `refraction/element/container/section_shape_divider/after_section_end`, `refraction/element/image/section_style_image/after_section_end` | Layers are built by `organic-fx.js` from the live model, so edits show in Edit Mode. Flat Edge has nine positions (corners, sides, Center Center), shared by the mask and the blob (`edge_control()`). Clip background only: with the shape's own Background Color the container keeps its colour and only the picture is clipped; a lazy-loaded picture is copied when the outer section loads. |
| Panel categories (`rfcat_*` headings) | Long sections of many widgets | `modules/panel-categories` | `refraction/element/after_register_controls` (map by control id, "element/section", `*/section_x`, `*`) | A new long section gets category headings from this map or by `classes => 'rf-panel-category'`. Editor groups a Content section into accordions at every HEADING control (`groupSection()` in `regions/panel/pages/editor.js`). A heading takes the condition of the setting it precedes. |
| Edit Mode refresh | Editor panel (all widgets) | `modules/editor-refresh` (`devices.js`, `topbar.js`, `chrome.js`, `sides.js`, `panel.js`, `palette.js`) | `refraction/editor/after_enqueue_scripts` | Find a setting (type-ahead over control labels/sections), section summaries and a changed dot, tab counts of changed settings, responsive dots, Advanced "Add an effect" chips, per-screen-size colours. All work from each control's `label`/`section` and value, so give every control a real, distinct label and a proper section. Tab-label icons come from `span::before` (use `<em>` for badges). |
| Copy/paste of nested items | Editor | `modules/nested-elements`, `assets/dev/js/editor/...` (`document/elements/copy`, `document/ui` `copyTarget()`, `container.js` menu) | Editor commands | Copy stores what a save stores (defaults removed); a nested item is a locked container, "Copy <widget>" is offered on it, containers are pasted on an item through `document/repeater/insert`. |
| Copy Button for visitors (`rf_copy`, `_what`, `_design`, `_label`, `_on`, `_place`, `_show`, `_background`, `_color`; 0.217.0) | Advanced > Copy Button (`section_rf_copy`) | `modules/design-copy` (`copy-paste.md`) | Stacks `common`, `container`; the site's script asks `refraction/v1/design-copy/<post>/<element>` for the design | A setting that holds an address, a key or a webhook must match `Design_Source::PRIVATE_SETTING`, so it is never handed to visitors. The button takes another corner when the chosen one covers a button or a field of the design (0.228.2). |
| Nested widgets start with empty containers | Nested widgets | `Widget_Nested_Base::get_initial_config()` -> `without_widgets()` | PHP | Default children keep containers, drop sample headings/texts/buttons (`scripts/test-nested-defaults.php`). |
| No inner wrapper (optimized markup) | Module widgets | `Widget_Base::has_widget_inner_wrapper()`, stack `common-optimized` | PHP | Module widgets get `false` by default; Advanced padding, background and border go on the element itself. Scripts and CSS must not need `.refraction-widget-container`. |
| Per-element cache, Layout, Transform, Mask, Background, Border, Responsive hide | Advanced | core `includes/widgets/common-base.php`; `modules/element-cache` | Common stack | Standard Elementor-era common controls, with `_element_cache` and `refraction_dc_*` extras listed in the map. |
| Site-wide, not per-element | Site Settings > Motion & Cursor (`settings-interactions`); Page Settings > Scrolling (`section_rf_page_scroll`: smooth, one section per scroll, snap, dots, progress line, Try It Here), Overflow, Home page section (`section_rf_hp`); Settings > Performance > Animations On The First Screen (`refraction_first_screen_animations`) | `modules/interactions`, `modules/motion-effects`, `modules/first-screen`, `modules/page-loader` | `refraction/documents/register_controls`, `refraction/kit/register_tabs` | Site cursor and page transitions apply to every widget. A mouse-only cursor means no hover-only features on phones. |
| Ask Claude / MCP | Not a panel setting | `modules/ask-claude` (`Widget_Specs`, `Layout_Sanitizer`, `Prompt_Builder`, `Design_Guide`, `Mcp_Tools`) | A widget is offered automatically when it is registered, not `show_in_panel() === false`, and its name does not start with `Widget_Specs::UNSAFE` (`html`, `shortcode`, `wp-widget-`, `template`, `global`, `code-highlight`) | Retired sections (`rf_retired`) are hidden from Claude/MCP/map but kept by the sanitizer. A new section's controls appear in `get_widget_controls`. `Prompt_Builder::CHAT_SKIP` hides `_transform_`, `_background_hover_`, `_mask_`, `_element_cache`, `_attributes`, `hide_`, `rf_mouse_`, `rf_assets`. Switchers store `return_value` (not always "yes"). Image dropped = placeholder, so keep an empty image as `{id:'',url:''}`. Recipes using old setting names are run through the sanitizer by `check-ask-claude.mjs`. |

---

## 2. Rules for building a widget

**Process (CLAUDE.md)**
- Always invoke installed skills first, even for small tasks: `superpowers:*` (debugging, brainstorming, TDD, verification), `frontend-design:frontend-design`, `anthropic-skills:fullstack-developer`, `feature-dev:feature-dev` on every feature (CLAUDE.md).
- Before changing a widget read its entry in `docs/refraction/widget-settings-map.md` and all of `lessons.md`; after changing controls regenerate the map and fix "Possible duplicates"; add every new lesson to `lessons.md` in the same commit (CLAUDE.md).
- Read `widget-features.md` before writing a widget, and run `scripts/check-part-coverage.php` after (`lessons.md` 0.192.1, `widget-features.md`).
- Do not stop to ask what to do next: decide, build, verify, report (CLAUDE.md).

**Plain containers (owner's rule, 0.192.3)**
- The containers a nested widget puts in by itself (its default items, a new item, its roles such as Heading/Footer) start plain: no background, border, corners, shadow, padding, min height, hover or entrance/reveal animation. People design them. Only layout goes in (`content_width`, direction, alignment, gap, width, position and offsets), plus zero padding or room the widget's own overlay needs, written down in `scripts/check-plain-containers.php` (`$allowed`; Showcase Wheel's thumbnail room is the one entry).
- `scripts/check-plain-containers.php` (WP-CLI `eval-file`) walks every `Widget_Nested_Base` widget's `defaults.elements`, `new_item_elements` and `role_elements` and fails on a decorative setting. Run it after touching any `*_container()` builder.
- Changing a child-container default changes only new widgets and new items (old pages keep the settings saved in them). A widget control's default, or the widget stylesheet, changes every saved page: the frames some widgets draw around their slots (Pin Board's note card, Focus Stack's slide card, Image Stack's card colour) are widget styles, with their own Style controls, and were left as they are.

**Tabs and naming**
- Content = what it shows and how it behaves; Style = how it looks, including Reveal animation and Hover animation; Advanced = place, visibility, code (`settings-tabs.md`). A motion that is part of how the element works stays on Content; decorative motion goes on Style.
- A widget's own entrance goes in a Style section with `rf_reveal_part => true`, and starts at None/off. Shaping controls (duration, repeat, stagger) may have defaults (`settings-tabs.md`).
- Name a widget-specific motion by what it animates ("Panel opens with", "Line motion", "Lightbox entrance"), never a bare "Animation"/"Entrance Animation" (`lessons.md`).
- Give each HOVER_ANIMATION control its own label (`lessons.md`).
- Main-container-only features: `hide_in_inner => true` on the section and every control, and CSS scoped to `.e-con.e-parent` (`settings-tabs.md`, `lessons.md`).
- Sample texts are neutral: headings "Add your heading here", texts "Lorem ipsum dolor sit amet, consectetur adipiscing elit.", steps "Step 1", items "Item 1", buttons "Click here" (`lessons.md`).
- A control shown on either of two settings needs `conditions` with `relation: or`, not `condition` (`lessons.md`). Do not condition on a responsive control's device key (`x_tablet`): condition on the desktop key (`lessons.md`).
- A responsive SELECT cannot use `''` as a real choice (`lessons.md`).
- Before naming a value in shared code, search for that name already in use (`lessons.md`).
- A control name that equals a group's first field name is only that group if its type matches too (`lessons.md`).
- Names and prefixes: namespace `Refraction\`, constants `REFRACTION_*`, hooks `refraction/...`, text domain `refraction`, CSS `refraction-`, icon font `rficon-`, JS global `refraction*`, saved keys `refraction`/`_refraction_*`; widget CSS classes `rf-<own prefix>` (CLAUDE.md, `lessons.md`).

**Shared parts**
- A widget's button, heading, description/text and box are the core Button, Heading, Text Editor and Container: use `Includes\Widgets\Parts\Part_Controls` and `Part_Render` (Pro widgets: `button_part()` / `render_button_part()`), never hand-written copies (CLAUDE.md, `shared-parts.md`).
- Migrate old settings with `settings_renames()` / `button_style_renames( old, new )`; `Controls_Stack::migrate_settings()` renames on load for editor and site (`shared-parts.md`, `lessons.md`).
- A reused part carries ALL the core widget's settings including Refraction additions. Never `exclude` something merely awkward. Every legitimate `exclude` needs a reason in `scripts/check-part-coverage.php` (`lessons.md` 0.192.1, `widget-features.md`).
- A part that excludes a Button setting must also drop the conditions on it (`lessons.md`).
- `global_defaults => false` for a part with its own starting look, and unset an empty `global` (`lessons.md`).
- A part printed without its wrapper: set `root` to every core class the element carries; put `prefix_class` classes on by hand with `Part_Controls::classes( Part_Controls::unprefixed(...) )`; the core stylesheet host selector must accept the element (`:is(.refraction-widget-icon-list, ul.refraction-icon-list-items)`); a core handler that watches the wrapper must also find the part (`lessons.md`, `widget-features.md`).
- Add `Part_Controls::style_depends( 'button' )` to the widget's style dependencies; the core widget needs a public `render_part()` (`shared-parts.md`).
- Buttons driven by a script are still the Button's markup: `Records_View::part_button()` uses `Part_Render::markup()`; fill clones of a `<template>` (`lessons.md`).
- Style sections hold controls with `responsive` keys and device copies already: replaying them with `add_control()` keeps them (`lessons.md`).
- Style controls that write CSS live in `get_stack()['style_controls']` on the site (`Performance::should_optimize_controls()`), so code reading controls on the site must merge `['controls']` and `['style_controls']` (`lessons.md`).
- Not yet converted to parts: Form Builder buttons, Image Box/Icon Box buttons, Phone Showcase, Login, Search Form, triggers, Event Button, Link in Bio, Floating Bars, Share Buttons, Gallery filters, Mega Menu toggles, plus heading/text/container phases (`shared-parts.md`).

**Phones, Edit Mode, motion**
- Phones first-class: reflowing layouts with per-device `tablet_default`/`mobile_default`, sizes that fit, touch that works (tap, swipe), no hover-only features, nothing wider than the screen; the widget's `check-*.mjs` checks the 390 px view and screenshots it (CLAUDE.md "Mobile view rule").
- Phone breakpoint is 768 px and below; test tablets at 820 and 1024, phones at 390 (`lessons.md`, `devices.md`).
- What you set in the panel must show in Edit Mode at once: `content_template` carries the same data as the PHP render, the script runs on `frontend/element_ready`, add the editor check to the feature's `check-*.mjs` (CLAUDE.md "Common sense rule").
- Animations use animejs through the shared `refraction-anime` script; list `refraction-anime` in `get_script_depends()`; respect reduced motion (CLAUDE.md, `settings-tabs.md`).
- Use `render_type => 'none'` plus a script reading live settings for settings that must not redraw; listen to the container's settings model `change` event for `$e.run` and undo (`lessons.md`).
- Per-element motions: write CSS variables, not inline `translate`/`rotate`/`scale` (`lessons.md`).
- Touch: do not rely on `pointerout`; hover looks go in `@media (hover: hover)` plus `.is-on` and `:focus-visible` (`lessons.md`).

**Assets and registration**
- Every new JS entry and module stylesheet is registered in `scripts/vite/shared/entries.mjs` / `scripts/vite/plugins/scss-build.mjs`; handlers in `assets/dev/js/frontend/elements-handlers-manager.js`; modules in `core/modules-manager.php` (CLAUDE.md, `lessons.md`).
- Class to file mapping: `Refraction\Modules\Foo\Module` = `modules/foo/module.php`, underscores become dashes (`CLAUDE.md`). Renaming a class means renaming its file.
- Do not require `.refraction-widget-container`; select both forms if needed (`lessons.md`).
- A widget class method reading settings must return a default if `$this->is_type_instance()` (`lessons.md`).
- `php -l` misses inheritance errors (an abstract redeclaration): open the editor or a page using the class (`lessons.md`).
- PHP 7.4 only: no `array_is_list()`, `str_contains()` (`lessons.md`).
- Never register a non-static closure hook in `register_controls()`; use `static function` (`lessons.md`).
- Do not call `$document->get_elements_data()` from `refraction/document/after_save` (`lessons.md`).

**Nested widgets**
- Default rows follow `get_default_children_title()`; give `get_new_item_elements()` for special children; items are locked containers (`isLocked: true` when created by script) (`lessons.md`).
- No repeater inside a repeater (`lessons.md`).
- Extra visual parts go beside the children placeholder, never inside it (`lessons.md`).
- Empty nested containers: new widgets start with empty containers; a check that expects sample text will fail (`lessons.md`).
- Repeater items need ids: `Control_Repeater::get_value()` now gives `rd<index>` (`lessons.md`).

**Colours and CSS**
- Read colours in PHP through `Color_Value::of()` (`lessons.md`).
- Never give a shared helper markup a class a core widget styles (`rf-svg-icon`, not `refraction-icon`) (`lessons.md`).
- Each widget has its own CSS class prefix; run `check-css-collisions.mjs` (`lessons.md`, verify-widgets skill).
- Set a container's padding variable (`--padding-right`), not the `padding-*` property, as a widget default (`lessons.md`).
- Absolutely placed items: set `--width: auto` in the widget's own rule (`lessons.md`).

**Network and branding**
- No remote calls, no telemetry, no upsell, no Atomic Editor. Allowed: updater against this repo's releases, user-initiated form webhooks and embeds, the Address field's OpenStreetMap lookup (opt-in), the Google Maps marker lookup (editor-typed), Ask Claude (when Generate is pressed). Never copy code from any commercial or tampered Elementor Pro source; do not read `kohid/elementor`'s `elementor-pro` folder (CLAUDE.md).
- Keep attribution (`NOTICE`, `license.txt`, plugin header). Run `scripts/rename-to-refraction.mjs` after merging code with upstream names (CLAUDE.md).
- A setting moved to another widget but kept for old pages: mark the section `rf_retired` (`lessons.md`).
- Moving settings to new names: `migrate_settings()`, then search the design guide recipes and docs for old names (`lessons.md`).
- If you add a Settings page option that Elementor also has, add its name to `Migration\Classes\Site_Options::NAMES` (`lessons.md`).

**Release**
- Bump the version in `refraction.php` (header and `REFRACTION_VERSION`), `readme.txt` Stable tag, `package.json` and the two root fields of `package-lock.json`; they must agree. The cloud session cannot push tags (403): give the owner the tag command. Check `git tag --sort=-v:refname` first (CLAUDE.md, `lessons.md`).
- After every build run `git checkout -- assets/dev/scss/direction` (`lessons.md`).

---

## 3. Checks to run

Static, on a test site: `scripts/check-plain-containers.php` (default containers start plain), `scripts/check-part-coverage.php`, `scripts/map-widget-settings.php`.


All browser checks use `--site DIR --port N` on a SQLite test site (`PORT=8777 bash scripts/setup-menu-test-site.sh /tmp/some-site`, install `dist/refraction.zip`, start the server in its own call: `PHP_CLI_SERVER_WORKERS=4 nohup php -S 127.0.0.1:8777 -t /tmp/some-site/wordpress &`). Never put `php -S` in the same command as setup or a check. Playwright and Chromium come from `/opt/pw-browsers`; do not run `playwright install`.

**Verify-widgets sequence (`.claude/skills/verify-widgets/SKILL.md`)**

| Step | Command | Verifies |
|---|---|---|
| 1 | `node scripts/build-release.mjs` then `wp plugin install dist/refraction.zip --force --activate` | A fresh zip on the test site. Checks against an old install prove nothing. |
| 2 | `node scripts/check-css-collisions.mjs [--dir build/assets/css]` | No two widget stylesheets (`build/assets/css/widget-*.min.css`) style the same non-allowed class. `ALLOWED` covers `refraction-`, `e-`, `rf-part`, `rf-rec-`, `rficon`, `swiper`, `is-`, `has-`. `SHARED` is deliberate sharing (`rf-tco`, `rf-wgrain`, skeleton parts). Rename a new widget's prefix rather than adding to the lists. |
| 3 | `node scripts/check-edit-and-site.mjs --preset <family> --site DIR --port N [--shots DIR] [--wpcli PATH]` | Saves the preset as a template and a page. Edit Mode: no `refraction-widget-empty`, height above 0, the preset's `expect` selector. Site at 1280 and 390: widget present, `expect` visible, no overflow, no script errors; then a touch phone pass (`hasTouch`, 36 px targets) after the preset's `flow`. Presets: `records` exists. Add one for each new family (`expect` per widget, seed data, `siteReady`, optional `globes`). Screenshots in `/tmp/edit-and-site-<preset>`. |
| 4 | the widget's own `scripts/check-<widget>.mjs` | Its settings, editor preview of each setting, the phone view. |
| 5 | Read the screenshots with the Read tool | A green check can hide a broken layout. |
| 6 | Report what ran and passed, with numbers | Do not say done from `php -l` or one check. |

**Generated docs and guards**

| Script | Run | Does |
|---|---|---|
| `scripts/map-widget-settings.php` | `php -d memory_limit=2G /tmp/rsite-dl/wpcli.phar --path=SITE/wordpress --allow-root eval-file scripts/map-widget-settings.php docs/refraction/widget-settings-map.md` | Rewrites the map (every widget's sections and setting ids, "Shared by every widget", "Possible duplicates"). Runs as admin on an admin screen (`wp_set_current_user(1); set_current_screen('dashboard')`). Fix every new duplicate. |
| `scripts/check-part-coverage.php` | `php -d memory_limit=2G /tmp/rsite-dl/wpcli.phar --path=SITE/wordpress --allow-root eval-file scripts/check-part-coverage.php [OUT.md]` | Fails (exit 1) when a part leaves out a core setting without a reason. Rewrites `docs/refraction/shared-parts-coverage.md` (PENDING list). |
| `scripts/check-settings-tabs.mjs` | `node scripts/check-settings-tabs.mjs --site DIR --port N` | Tabs for heading, button, container, Before and After, Pin Board, Chart; order inside Reveal animation; reveal and hover chosen in the panel playing together; animejs loads only where used. |
| `scripts/check-panel-categories.mjs`, `check-panel-accordion.mjs`, `check-panel-tabs.mjs`, `check-section-groups.mjs` | `--site --port` | Long sections have categories or tabs; accordion; no setting inside a tabs row; `audit-widget-panels.mjs --port N [--all]` lists long unorganised sections. |
| `scripts/check-accordion-title.mjs`, `check-content-text-rows.mjs`, `check-text-link.mjs` | `--site --port` | 0.232.0, on `scripts/lib/page-check.mjs` (pages, Edit Mode, Site Settings that are put back): Accordion titles as headings and Content Padding; each Icon List row's look; the link box |
| `scripts/check-button-parts.mjs`, `check-part-hover.mjs`, `check-content-text-parts.mjs` | `--site --port` | Parts carry exactly the core Button settings; old styles migrated; Edit Mode shows part changes; Content Text elements. |
| `scripts/check-hover-motion.mjs`, `check-hover-parts.mjs` (every button a widget draws by itself), `check-floating-motion.mjs`, `check-reveal.mjs`, `check-motion.mjs`, `check-interactions.mjs`, `check-highlight-words.mjs`, `check-texture.mjs`, `check-live-background.mjs`, `check-glass.mjs`, `check-gradient-devices.mjs`, `check-skeleton.mjs`, `check-organic-fx.mjs`, `check-first-screen.mjs`, `check-copy-paste.mjs`, `check-design-copy.mjs` (two sites: `--to DIR --to-port N`), `check-editor-refresh.mjs` | `--site --port` | Each shared feature in the site and Edit Mode; reduced motion; phone (390). `check-texture.mjs` also covers the gradient-over-image background. |
| `scripts/check-devices.mjs`, `check-device-styles.mjs`, `check-overflow.mjs` | `--site --port` | Eight views, per-device values, no sideways scroll. |
| `scripts/check-dom-size.mjs [--site] [--port] [--wpcli]` | | Saves every widget at defaults; no extra `.refraction-widget-container`; node budget per widget; Padding still applies. |
| `scripts/check-global-colors-editor.mjs --site --port [--shots]` | | Site Settings' fields in words; new, saved and other-tab Global Colors draw in Edit Mode and on the site (phone too); opening requests and the safe mode notice. |
| `scripts/check-editor-speed.mjs --site --port [--max-document 12000] [--max-ready 16000]` | | Edit Mode load time on a 40-section page, shared merged controls. |
| `scripts/check-ask-claude.mjs [--api-port]` | | Every design-guide recipe passes the sanitizer; widgets, MCP, retired sections. Also `php scripts/test-ask-claude.php`. |
| `scripts/check-a11y-widgets.mjs` | | axe-core on every widget's default content at 1280 and 390 px. |
| `scripts/check-branding.mjs`, `node scripts/check-brand-static.mjs` | | No visible "Elementor" text or requests; static branding scan. |
| `scripts/check-admin-menu.mjs`, `check-admin-ui.mjs` (plain permalinks), `check-updater.mjs`, `check-theme-builder.mjs` | | Admin and editor entry points (the earlier-listed pitfalls). |
| `scripts/audit-widget-settings.mjs --site --port [--widgets a,b]` | | Drops each widget and sets every style setting with CSS; lists settings that change nothing (about 20 minutes). Full audit procedure with `scripts/audit-settings/` (`dump.php`, `match.cjs`, `colors.cjs`, `anim.cjs`, `pad.cjs`, `make-pages.php`) is in `widget-settings-audit.md` (needs `REST_REQUEST` defined so style selectors load). |
| `scripts/audit-widgets-editor.mjs PORT SITE OUT.json` then `audit-widgets-render.mjs PORT SITE IN.json OUT.json` | | Colour settings that appear nowhere; widgets that render nothing; phone overflow. |

**Pure-logic PHP tests (no WordPress; stub any WP function they call at the top)**

`php scripts/test-<name>.php` for: `motion`, `interactions`, `highlight-words`, `nested` (option logic), `nested-defaults`, `repeater-ids`, `icons`, `global-color-css`, `stylesheet-order`, `part-globals`, `color-value`, `form-builder`, `forms`, `ask-claude`, `organic-fx`, `card-motion`, `page-loader`, `loop-builder`, `popups`, `record-prices`, `record-editor`, `status-list`, `migration`, `pro-widgets`, `pro-widgets-2`, `woocommerce`, `build-scene`, `dynamic-tags`, `dashboard`, `ui-theme`, `image-optimizer`, `extras-a`, `theme-builder-engine`, `theme-builder-templates`, `converted-site`.

**Other commands**: PHP lint `find . -name '*.php' -not -path './vendor*' -not -path './node_modules*' | xargs -n100 php -l | grep -v 'No syntax errors'`; `npx eslint --fix` on a handler before building; `npm run lint`. About 11 old jest suites fail for pre-existing reasons; do not trust them alone.

---

## 4. Pitfalls already hit (from `lessons.md`, condensed by topic)

**Before changing a widget / duplicates**
- Read the map entry first: the Button had a classic Hover Animation and the shared one. A bare "Animation" next to Reveal/Hover animation reads as a duplicate.
- A widget's part's hover is one list; never a second hover setting.
- Dropping a setting is not the same as empty: dropped media falls back to the placeholder image.
- Mark a setting moved to another widget `rf_retired`; update recipes and docs that used it.
- Replacing settings: override `migrate_settings()`, then search recipes and docs for the old names.
- Sample defaults must be neutral; a default a live page relies on is not removed without the owner's say.

**Controls, panel and settings model**
- On the site style controls sit in `style_controls`, apart from `controls`; merge both.
- WP-CLI runs as the front end: `wp_set_current_user(1); set_current_screen('dashboard');` first.
- Shared sections cannot be added to in PHP; move in the editor (`reveal-parts.js`) idempotently.
- `onElementChange` misses `$e.run`, undo and redo; listen to the settings model `change`.
- A SELECT with `groups` instead of `options`: read both (`Layout_Sanitizer::option_keys()`).
- Switchers don't all store "yes" (`return_value` "true"); a SWITCHER default `yes` saves `''` when off and old rows have no value.
- Repeater rows built from defaults or MCP have no `_id`: `rd<index>` now; `{{CURRENT_ITEM}}` selectors need `refraction-repeater-item-{_id}`.
- A responsive control's `''` means inherit; do not use it as a choice.
- PHP conditions naming `x_tablet` keys raise warnings.
- Control views: list rows build their fields only when opened (`repeater-row.js filter()`); Global Colors / Fonts rows need an override.
- Settings models' controls are shared (read only): never write into them; use `refraction.forgetMergedControl( definition )`.
- A control's Global default is printed even when hidden; make its selector match only when its condition does.
- A color from the kit saves as `__globals__[key]` with an empty value: PHP must use `Color_Value::of()`.
- The CSS generator used to replace every value in a declaration with the global variable (fixed; `scripts/test-global-color-css.php`).
- `global_defaults => false` leaves `global => []` which removed the globe; unset `global`.
- Heading controls group Content sections into accordions; open the group by `.rf-acc__head` text in checks. Adding settings after a heading puts them in that heading's group.
- A control without a label shows its type's default; give each its own label.
- The panel keeps the last opened section open; check visibility first. `getPanelView()` throws before the panel exists; re-read the view after `activateTab`; responsive controls are one model per screen size.
- Tab label icons come from `span::before`; use `<em>` for badges.
- Moving controls to another section breaks older checks that click the old id; grep scripts.

**Editor behaviour**
- `refraction.getPanelView()`, navigator state, top-bar (React) timing, panel dock timing, Site Settings document switching, `panel/toggle` preview mode, Marionette behaviours must clean up in `onDestroy()`.
- Module editor scripts use `whenEditorReady()`, not just `refraction/init`.
- Edit Mode load time is elements × controls: avoid per-element work over the control list; "no repeaters" shortcuts must test rows, not controls.
- Nested: handler hears `activeItemIndex` from every repeater (look for `.editable`); asking for the open item must never close it; widgets with new children need `run:after` listeners and `print_child()` that prints nothing for missing children; turning a plain widget nested pads `$data['elements']` in the constructor; `isLocked: true` for script-made containers; `renumberNestedTitles`; `get_new_item_elements()`.
- A drag inside a widget must `preventDefault()` on `pointerdown` in Edit Mode; swallow-next-click expires.
- A widget redrawn in the editor loses classes added by another widget's script: announce with a document event.
- A script-created container needs `isLocked: true`.
- Copy: store a save's data, not defaults; browser storage quota; shortcuts in inline editing; nested items; paste on items via `document/repeater/insert`.
- Editor REST endpoints need `edit_posts`.
- `render_type => 'none'` avoids redraws and replays.

**Memory and performance**
- Never non-static closures as hooks in `register_controls()`. Settings cost about 1 MB per element; `Post::release_element()` drops settings after CSS; a subclass that revisits must keep them. `Post::add_controls_stack_style_rules()` walks children only when `$all_controls` is null.
- Build lists and popups on demand (Country field 1,008 nodes). Module widgets have no inner wrapper.
- `Post::` and `refraction/document/after_save` must not call `get_elements_data()` (loops).

**CSS**
- `max-width: 100%` on an absolute child of a zero box gives 0 wide; `%` padding is of the containing block; `preserve-3d` ignores z-index; `width: min(<size>, 100%)` with an aspect-ratio frame in a flex column measures 0; tapped buttons keep `:hover` on touch; flex items drop spaces ("a,b"); inline icon line-height (use `line-height: 0`); icon `em` set on width, height and font-size counts twice; sort comparators must be antisymmetric (`@media` order).
- SVG data URIs: single quotes, `%23`, `vector-effect='non-scaling-stroke'`; `mask-image: none` hides everything when masks combine.
- Gradients and backgrounds: two settings wanting `background-image` need a variable; a conic gradient that turns needs `@property`; gradient border via a real child plus `mask-composite`; a layer between a container's background and content: `::after` z-index -1 with `isolation: isolate`; between color and picture: -2 and `::before` copy at -1.
- Elements: a container with no Width is 100% wide (`--width: auto` for items); padding variable rather than property; a container's top/bottom padding in boxed mode sits on `.e-con-inner`; `overflow-x: auto` clips Y (pad the row, negative margin); `overflow-x: clip` on `html`/`body`, never `hidden`.
- A cover overlay above a clickable card: `pointer-events: none`, `auto` on links and in the editor.
- Two widgets styling one class name break each other (Ring Diagram `.rf-rd__inner` vs Record Details): own prefix, run collision check.
- `Icons::svg()` must not use `refraction-icon`; use `rf-svg-icon`.
- An absolutely placed widget kept in a box: `position: static` for stacked on phones.

**Phones and touch**
- Breakpoints: 768 and below is phone; tests at 820, 1024, 390.
- Layout per size: a responsive control with `selectors_dictionary` writing variables, the other value `initial`.
- Touch `pointerout` fires on lift.
- A check that only measures positions can pass while the layout is broken: look at screenshots and check sizes.
- Playwright finger swipe: CDP `Input.dispatchTouchEvent` in a `hasTouch` context (see `check-dynamic-container.mjs`); `tap()` needs `hasTouch`/`isMobile`.

**Scripts and animation**
- animejs is one shared file (`refraction-anime`); add it to `get_script_depends()`; `utils.set( el, { opacity: '' } )` does not clear inline style in v4: use `removeProperty`; stagger and draw patterns.
- A height animation never uses an overshooting easing; a progress fill grows with `clip-path: inset()`, not `scaleX`.
- Motions: `pause()` leaves inline values (reset opacity); start new motions from the drawn transform; ResizeObserver on a height-animating widget fires every frame; a layer that overlays must be measured before the classes switch; use `offsetLeft/Top` not `getBoundingClientRect()` for path motions; per-element floating uses CSS variables.
- A loading state shared by many widgets: hook the class they already set (`is-loading`) with one MutationObserver; an iframe cannot tell if it already loaded.
- `classList.toggle( name, force )` with undefined `force` flips the class: always pass a real boolean.
- ESLint: JSDoc `@param`, parentheses around mixed `*` and `-`, capitalised comments, `no-dupe-class-members` for shared handler classes.

**Highlight, text and icons**
- Highlight matches saved HTML (many spellings of `'`, `&`, space, `é`): use `Pure_Highlight::pattern()` and `SAME`.
- A widget that splits or repeats its text must be in `Highlight_Words::EXCLUDE`.
- Icon Animation is one system (`Icons_Motion_Trait`, `rf-icons-motion()` mixin, `handlers/icon-box.js`).

**Form Builder and Records**
- Tooltips only as spans inside labels; inputs inside a choice's label do not tick it; scope `.rfb-check input` rules to `> input`; `.rfb-look-*` is on `.rfb-field`; passwords posted outside `values[...]`; readonly (not disabled) for locked values; secrets, nonces, promo codes, address caches (rename a cache when its shape changes), checkbox quantities (`key__qty`), `Total` needs `sum_keys` or `priced`; extra answers go through `part_fields()`; default field keys as hints, never forced; records widgets talk through `refraction:record-*` events; a seeded collection is cleared and saved on every run.
- Record widgets draw buttons through `Records_View::part_button()`; the Records widgets are limited to one document type (`show_in_panel()`), hidden but registered.
- Never `get_elements_data()` in `after_save`.

**Process and tooling**
- Fresh test sites for checks that create fixed names or empty states (`/tmp/fresh.sh PORT`; `check-records-dashboard.mjs` adds samples; does not start its own server).
- The build deletes tracked `assets/dev/scss/direction/` files: `git checkout -- assets/dev/scss/direction`; never commit during a build.
- Never `php -S` in the same shell call as setup or a check.
- Check the latest tag first; the cloud session cannot push tags (403); `v0.152.0-foundation.3` is a stray tag.
- `php -l` is not verification; follow the verify-widgets skill.
- First WP-CLI call after an upgrade prints an "updater queued" line.
- `wp option` defaults: an option saved at its default is not written; read with a default.
- The Claude builder account cannot open Site Settings; reproduce from `get_site`. To let Claude see Edit Mode use the MCP tool `open_editor`; an Application Password signs in REST only.
- Edit Mode checks: floating panel covers the preview's left edge (use `focus()`, `dispatchEvent('click')`, keep targets right of it); close the Navigator; wait for `Object.keys( widgetsCache[ type ].controls ).length`; `$e.run` returns a container (wrap in braces); wait about 1.2 s before undoing; use `{ force: true }` for floating or animated elements; `getComputedStyle().justifyContent` may read `flow-start`/`flow-end`; first matching `expect` must be visible; check `naturalWidth > 0` for images; match before slicing evidence.
- Restoring an older widget version: `git fetch --unshallow origin`, `git log -- modules/<name>`, `git checkout <commit> -- modules/<name>`, then clean `panel-categories`, the Ask Claude design guide, checks and docs.
- To find what makes a page heavy use `scripts/check-dom-size.mjs`.

**Essential files for understanding**: `/home/user/refraction/CLAUDE.md`, `/home/user/refraction/docs/refraction/lessons.md`, `/home/user/refraction/docs/refraction/widget-features.md`, `/home/user/refraction/docs/refraction/settings-tabs.md`, `/home/user/refraction/docs/refraction/shared-parts.md`, `/home/user/refraction/docs/refraction/shared-parts-coverage.md`, `/home/user/refraction/docs/refraction/widget-settings-map.md`, `/home/user/refraction/.claude/skills/verify-widgets/SKILL.md`, `/home/user/refraction/core/modules-manager.php`, `/home/user/refraction/modules/{hover-motion,floating-motion,motion-effects,interactions,highlight-words,texture,organic-fx,skeleton,display-conditions,custom-attributes,custom-css,panel-categories,editor-refresh}/module.php`, `/home/user/refraction/modules/form-builder/classes/{element-conditions,answer-text}.php`, `/home/user/refraction/includes/widgets/parts/{part-controls,part-render}.php`, `/home/user/refraction/includes/controls/groups/background.php`.

Not verified: how the Edit Mode refresh panel computes tab counts and summaries line by line (I read `editor-refresh.md` and the module hook only, not `panel.js`), and the exact placement of the `common` Advanced sections inside `includes/widgets/common-base.php` (I took it from the generated map).

## Styling of small parts (0.204.0)

Every visible part of a widget needs a way to set its corners, border, background, color and font. New widgets use `Part_Style::add()`; what older widgets lacked is listed in `modules/part-styles/classes/parts.php` and added to their Style sections (settings `rfs_*`). Run `scripts/audit-widget-styling.mjs` after adding a widget and `scripts/check-part-styles.mjs` after changing the list.
