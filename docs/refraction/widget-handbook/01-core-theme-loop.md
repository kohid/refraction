# Widget handbook 01: core, Theme Builder and Loop Builder widgets

## Global additions (apply to every widget; do not re-implement)

All of this is read from the code and docs, not from a running editor.

- **Wrapper:** every widget's element carries `refraction-element refraction-widget refraction-widget-<name>` (`includes/base/widget-base.php:479,495`).
- **Inner wrapper:** `.refraction-widget-container` exists only while optimized markup is off. `has_widget_inner_wrapper()` is `! is_feature_active('e_optimized_markup')` in every core widget. Widget_Base gives the same answer to any class in `Refraction\Modules\*` (`widget-base.php:192`, 0.178.0). Optimized markup is on by default for new sites.
  - Advanced styles then go on the element itself, through the `common-optimized` stack (`includes/widgets/common-optimized.php`).
  - The stock stack is `common.php` / `common-base.php`, where `Widget_Common_Base` holds the Layout, Effects, Background, Border, Mask and Responsive sections.
  - A new widget's JS or CSS must not need `.refraction-widget-container` (lessons.md:207).
  - If it must cope with older markup, select both: `:scope > .rf-x, :scope > .refraction-widget-container > .rf-x`.
- **Added to all widgets by modules** (listed in `widget-settings-map.md` lines 13-36 and `widget-features.md`):
  - Style > Reveal animation (`section_effects`, ids `rf_reveal*`, plus the classic `_animation`, `animation_duration`, `_animation_delay`).
  - Style > Hover animation (`section_rf_hover_motion`, `rf_hover_*`).
  - Style > Floating (`rf_float*`).
  - Advanced: Scrolling Effects, Mouse Effects, Sticky, Interactions (Magnetic, Cursor Word), Transform, Mask, Custom CSS, Display Conditions, Attributes, Conditional visibility.
  - The map says "Reveal animation" and "Hover animation" fold a widget's own classic entrance/hover into the shared sections in the editor (`assets/dev/js/editor/utils/reveal-parts.js`).
    - The classic `hover_animation` (Quick effect) of Button, Icon, Image, Image Box, Icon Box and Social Icons is moved there.
    - That move is done in JS, not in PHP, and must be safe to run twice (lessons.md:64).
  - Highlight Words (`modules/highlight-words`) adds Content > Highlight Words (`rf_hl_words`, `rf_hl_desc`, `rf_hl_case`) and Style > Highlighted Text (`section_rf_dual_style`) to every widget with a title/description-like text control. Its `Module::EXCLUDE` regex (`modules/highlight-words/module.php:30`) skips:
    - forms and login, html, shortcode, wp-widget-*, and animated or script-drawn text widgets;
    - code, maps, video, audio, galleries and carousels, spacer, divider, menu-anchor, sidebar, social-icons, share buttons, nav and mega menus;
    - `loop-*`, `posts`, `archive-posts`, `portfolio`, `taxonomy-filter`, `theme-site-logo`, `theme-search-form`, `theme-sitemap`, and a few others.
    - Matching is on the saved HTML (`Pure_Highlight`), so a widget that splits or repeats its text must be added to `EXCLUDE` (lessons.md:83, :217).
  - Form Builder "Changes with the answers" (`section_rfb_swap`, `rfb_swap_rows`, `rfb_swap_preview`) appears on Heading, Text Editor, Button, Alert, Icon Box, Image Box, Icon List, Image and Icon (readme: "Heading, Text Editor, Button, Alert, Icon Box, Image Box, Icon List, Image and Icon on a Form page"; the map shows the section on those).
- **Duotone** (`Second Color` `rf_icon_duo_color`, `Second Layer Opacity` `rf_icon_duo_opacity`) is added by `modules/solar-icons/module.php:28-34` to the Icon, Icon Box, Icon List, Button and Social Icons style sections.
- **Style depends caveat:** on the site, controls that write CSS are in `get_stack()['style_controls']`, apart from `['controls']`. Anything reading a widget's controls must merge both (lessons.md:13).
- **Mobile and editor rules** (CLAUDE.md): a new widget's setting must show in Edit Mode (`content_template`), and the phone breakpoint is 768px and below.

---

## Core widgets (`includes/widgets/*.php`)

### Accordion `accordion` — includes/widgets/accordion.php
- A legacy FAQ accordion, hidden from the panel when the `container` experiment is active (`show_in_panel`, line 103). Active by default on new sites, so Nested Accordion `nested-accordion` replaces it.
- Refraction additions: none known beyond the global ones (Highlight Words with Title and Description words, Highlighted Text section). Has `FAQ Schema` (`faq_schema`).
- Drawn by `render()` and `content_template()` (line 690). Handler `accordion.default` loads `assets/dev/js/frontend/handlers/accordion.js`. Style `widget-accordion`.
- Wrapper prefix_class: none.
- Pitfalls: still renders on saved pages even though it is hidden from the panel (`show_in_panel` only hides it).

### Alert `alert` — includes/widgets/alert.php
- Notice box with type, title and content, and an optional dismiss icon.
- Additions:
  - `Text_Display_Trait`: Show The Description, Lines, Show More Toggle, Show More Text, Show Less Text, Toggle Style, Toggle Icon, Full Text In A Tooltip, Tooltip Position (`box_*`). Added in 0.46.0, see `text-display.md`.
  - Style > Show More Toggle (`section_style_read_more`).
  - Form Builder "Changes with the answers".
  - Highlight Words with title and description lists.
- Drawn by `render()` with `text_display_classes()` and `text_display_after_html()` (lines 495-509). `content_template()` uses `print_text_display_template()` (line 557). Handler `alert.js` (dismiss). Style `widget-alert`.
- Wrapper prefix_class: `refraction-alert-<type>` (line 129), `refraction-box-desc-<text|clamp|tooltip>`, `refraction-box-tooltip-<bottom|top>`.
- Pitfalls: see Text_Display_Trait below.

### SoundCloud `audio` — includes/widgets/audio.php
- SoundCloud embed (title is "SoundCloud").
- Additions: none known.
- Drawn by `render()`; `content_template()` is empty (server render). No style handle. (The `wp-widget-media_audio` handler `wp-audio.js` belongs to the WordPress Audio widget, not this one.)
- Pitfalls: excluded from Highlight Words.

### Button `button` — includes/widgets/button.php
- The core Button. It is the shared "button part" for Call to Action, Flip Box, Price Table, Slides (two), Records widgets and record fields. Uses `Button_Trait`.
- Additions:
  - **Style > Icon** section (`section_style_icon`): `Icon_Box_Style::controls( 'button_icon' )` gives Icon Size, Icon Padding, Icon Corners, Icon Color, Icon Background. Button adds Icon Color on Hover, Icon Background on Hover, Border, Move Up or Down, Hover Transition (ms) (button.php:114-180).
  - Duotone controls (solar-icons module).
  - `render_part()` (line 186), required for `Part_Render`.
  - External links get `rel="noopener"` (0.152.0-foundation.6, `button-trait.php:540`).
  - Highlight Words and Highlighted Text sections.
  - The classic Hover Animation moved to Style > Hover animation.
- Drawn by `render_button()` and `render_text()` in `traits/button-trait.php`, with a JS template at line 583. No front-end handler. No `get_style_depends`, so styles come from the frontend stylesheet; `Part_Controls::style_depends('button')` therefore returns `[]`.
- Wrapper prefix_class: `refraction-button-<type>` (`button_type`).
- Pitfalls (lessons.md):
  - A button's background and font start from the kit's globals. A part that needs its own look passes `global_defaults => false` (:153, :155).
  - Buttons driven by a script are still the Button's render, via `Part_Render::markup()` (:154).
  - A part that excludes `text` must also drop conditions on it (:156).
  - A tapped button keeps `:hover` on touch, so put the hover look in `@media (hover: hover)` (:175).
  - Site Settings > Buttons styles only the Button widget. Its "Use as the default" (on for new sites) puts it ahead of the Button's own Accent color and font; a Type (Info, Success…) and the Button's own settings still win (`site-settings-scope.md`).

### Counter `counter` — includes/widgets/counter.php
- Animated number with a title.
- Additions: Highlight Words (title and description lists) only. The Reveal text effect once collapsed a title ("CoolNumber"), fixed in the changelog.
- Drawn by `render()` and `content_template()` (line 614). Handler `counter.js`. Script `jquery-numerator`, style `widget-counter`.
- Wrapper prefix_class: none.

### Divider `divider` — includes/widgets/divider.php
- A line, pattern, text or icon divider.
- Additions: none known.
- Drawn by `render()`; no `content_template`. Style `widget-divider`. No handler. Excluded from Highlight Words.
- Wrapper prefix_class: `refraction-widget-divider--separator-type-<…>`, `refraction-widget-divider--view-<…>`, `refraction-widget-divider--element-align-<…>`, `refraction-view-<…>` (icon view). `pattern_spacing_flag` and `pattern_round_flag` also write `refraction-widget-divider--` classes.

### Google Maps `google_maps` — includes/widgets/google-maps.php
- Key-less Google embed by address.
- Additions (0.182.0, `docs/refraction/map-markers.md`):
  - **Content > Markers** (`section_markers`):
    - repeater `markers`, with fields `label` (Name), `address`, `geo` (Map Point), `geo_for` (hidden), `marker_text`, `tooltip` (More Text), `link`, `link_text`, `side` (Tooltip Side);
    - below it: Map Shows (`markers_view`: fit or location), Closest Zoom (`markers_max_zoom`), Tooltip Trigger (`markers_trigger`), Address In The Tooltip (`markers_show_address`), Pulse Animation (`markers_pulse`).
  - **Style > Markers** (`section_markers_style`): `marker_size`, `marker_color`, `marker_bg`, `tooltip_width`, tooltip text and name typography, `tip_bg`, `tip_padding`.
  - The editor looks up addresses through REST `refraction/v1/map-geocode` (Nominatim, then Photon) and saves the point in `geo`. Markers can be dragged in Edit Mode.
- Drawn by `render()` and `render_with_markers()` (line 708). With no markers it is the old `q=` embed. With markers: `.refraction-custom-embed.rf-gmap` holding an iframe plus `.rf-gmap__layer.refraction-hotspot.refraction-hotspot--<trigger>[--pulse]` and `.refraction-hotspot__point` items with `data-lat` and `data-lng`. `content_template()` is empty (server render).
- Handler: `google_maps.default` loads `modules/map-markers/assets/js/frontend/map-markers`, which extends the Hotspot handler. Style `widget-google_maps` plus `widget-hotspot`.
- Wrapper prefix_class: none. The marker layer reuses the Hotspot classes, so the Hotspot stylesheet draws it.
- Pitfalls (lessons.md:229-230):
  - Use `ll=LAT,LNG` (centred exactly), never `q=`, or markers drift.
  - The layer must stop map dragging.
  - Lookups happen in the editor only, never in render. Debounce per widget at module level.
  - Excluded from Highlight Words.

### Heading `heading` — includes/widgets/heading.php
- The core Heading, and the shared heading part (via `Part_Controls`, source `heading`).
- Additions:
  - **Dual Heading** (`Heading_Dual_Trait`, docs `heading-dual.md`):
    - Content: Dual Heading `rf_dual`, Highlighted Text `rf_dual_text` (default "highlighted words"), Text After `rf_dual_after`, Highlighted Text On A New Line `rf_dual_break`.
    - Style > Highlighted Text (`section_rf_dual_style`), shared with Highlight Words: Text Fill `rf_dual_fill` (color or gradient), `rf_dual_color`, `rf_dual_grad_a` / `rf_dual_grad_b` / `rf_dual_grad_angle`, `rf_dual_typography`, Mark Behind `rf_dual_mark`, `rf_dual_mark_color`, `rf_dual_mark_height`, `rf_dual_mark_offset`, `rf_dual_mark_extend`, `rf_dual_mark_radius`, Draw When Scrolled Into View `rf_dual_draw`, Draw Every Time `rf_dual_draw_repeat`, Drawing Time `rf_dual_draw_duration` (default 800), Delay `rf_dual_draw_delay` (default 150).
  - **Pill Label** (0.67.0, added by `modules/highlight-words/module.php:49,240` on `section_title_style/after_section_end`, Style > Pill Label `section_rf_pill`):
    - `rf_pill`, `rf_pill_badge`, `rf_pill_badge_icon`, `rf_pill_caps` (default yes), `rf_pill_bg`, `rf_pill_border`, `rf_pill_padding`, `rf_pill_radius`, `rf_pill_badge_bg`, `rf_pill_badge_color`, `rf_pill_badge_size`, `rf_pill_badge_icon_*` (via `Icon_Box_Style`, colors off), `rf_pill_typography`, `rf_pill_gap`.
    - The badge is printed by `Module::pill_badge()` through the `refraction/widget/render_content` filter. Styles are in `_pill-label.scss`.
  - Highlight Words and Form Builder swaps.
- Drawn by `render()` (line 415) with `heading_dual_html()`, and `content_template()` (line 487) mirroring it. The title is `<span class="refraction-heading-dual">` after the title text. Inline editing is turned off while the dual part is shown (line 433). Handler: global `heading-dual.js`, run by `handlers/global.js`. Style `widget-heading`, plus the `_heading-dual.scss` and `_pill-label.scss` partials in `frontend.css`.
- Wrapper prefix_class: `refraction-dual-fill-<color|gradient>`, `refraction-dual-mark-<style>`, `refraction-dual-draw-<yes>`, `refraction-dual-redraw-<yes>`, `rf-pill-yes`, `rf-pill-caps-yes`.
- Pitfalls:
  - `Heading_Dual_Style` selectors exclude nested widgets (`:not({{WRAPPER}} .refraction-element *)`).
  - Content Text cannot yet carry Size, Dual Heading or Pill (PENDING in `shared-parts-coverage.md`).
  - `size` is hidden unless non-default.

### HTML `html` — includes/widgets/html.php
- Raw HTML code box.
- Additions: none known. Offered in the panel only if `User::is_current_user_can_use_custom_html()` (line 77).
- Drawn by `render()` via `print_unescaped_setting`, and `content_template()`. No handler or style. Excluded from Highlight Words.

### Icon `icon` — includes/widgets/icon.php
- Single icon with view, shape and link.
- Additions:
  - **Icon Animation** from `Icons_Motion_Trait` (0.179.0): `icons_animation` (Pulse, Float, Bounce, Spin, Swing, Shake, Heartbeat, Fade in, Zoom in), Play `icons_animation_trigger` (all the time, while the icon is hovered, or once in view), Duration `icons_animation_duration`, Delay Between Icons `icons_animation_stagger`. Play, Duration and Delay are hidden while the animation is None.
  - No empty space under the icon: `.refraction-icon-wrapper { line-height: 0 }` (0.179.0, lessons.md:218).
  - Duotone controls, and Form Builder swaps.
- Drawn by `render()` and `content_template()` (line 502). Handler `icon.default` loads `handlers/icon-box.js` (chunk `icon-box`). Style `widget-icon`.
- Wrapper prefix_class: `refraction-view-<view>`, `refraction-shape-<shape>`, `refraction-icons-anim-<name>`, `refraction-icons-anim-on-<loop|hover|view>`.
- Pitfall: never give a shared helper's markup the class `refraction-icon` (the Icon CSS paints it grey, 50px; `Icons::svg()` is `rf-svg-icon`, lessons.md:160).

### Icon Box `icon-box` — includes/widgets/icon-box.php
- Icon, title and description, with a Box look. Uses `Box_Extras_Trait` (which uses `Text_Display_Trait`) and `Icons_Motion_Trait`.
- Additions (docs `icon-box.md`, `box-fixes.md`):
  - **More Icons** `more_icons` (repeater, 0.43.0). Each has icon, link, label, and its own style via `add_own_icon_controls()`.
  - **Icon Layout** `icons_layout` (row or free arrangement, 0.44.0, `--rf-icons-area-w/h`, per-icon `--x --y --r --z`).
  - **Style > Main Icon** (`section_style_main_icon`, `main_icon_*`, 0.45.0). Normal and Hover tabs with the same settings, 0.48.0.
  - **Style > Icon**: Each Icon's Hover Starts When `icons_hover_on` (box or icon), Space Between Icons `icons_gap`, Area Width and Height, Icon Animation block.
  - **Style > Box** (`icb_box_*`, 0.103.0): `Box_Style::controls( ..., ['animation' => true] )` adds Normal and Hover background, border, corners, shadow, Change Duration, Padding, Cut The Content To The Corners, and a Hover Animation for the whole box (`icb_box_hover_animation`).
  - **Style > Content**: Content Padding, Title Margin (0.43.0), and a linked title that takes the title's look (0.56.0).
  - **Button** (`box_button_*`, 0.44.0) and **Description display** (`box_description_*`, 0.46.0), with Style > Button, Show More Toggle and Tooltip sections.
  - Duotone, Highlight Words, and Form Builder swaps.
- Drawn by `render()` (line 999) and `content_template()` (line 1380, via `print_box_extras_template()`). Handler `icon-box.js` (once-in-view icon animation). Style `widget-icon-box`.
- Wrapper prefix_class:
  - `refraction-view-<…>`, `refraction-shape-<…>`
  - `refraction-icons-layout-<row|free>`
  - `refraction-icons-hover-on-<box|icon>`
  - `refraction%s-position-<…>` (responsive icon position)
  - `refraction-icons-anim-*` and `refraction-icons-anim-on-*`
  - `refraction-box-desc-*` and `refraction-box-tooltip-*`
- Pitfalls:
  - The button is hand-written (`Box_Extras_Trait`), not the Button part. `shared-parts.md` lists it as "still to convert".
  - A linked title needs its own CSS (a theme or kit link style otherwise changes it).
  - Per-icon selectors are more specific than Style > Icon on purpose.
  - Icon animation uses variables (`--rf-ib-anim`, `--i`) set per icon.

### Icon List `icon-list` — includes/widgets/icon-list.php
- Bulleted list with icons. Uses `Icons_Motion_Trait`.
- Additions (0.179.0):
  - Content: **Icon View** `icon_view` (Default, Stacked, Framed) and **Shape** `icon_shape`.
  - Style > Icon: Icon Color `icon_stacked_color` and Background Color `icon_bg_color` (stacked), Frame Color `icon_frame_color` and Background Color `icon_frame_bg_color` (framed), hover Background and Frame colors, Space Around The Icon `icon_view_padding` (`--rf-il-icon-pad`), Frame Width `icon_frame_width` (`--rf-il-frame-w`), Border Radius `icon_view_radius`.
  - Icon Animation block (Play: all the time, while its item is hovered, or once in view), with its own animation on hover, and Words On Hover `text_hover_effect` (0.203.0).
  - Each icon carries `--i`.
  - Duotone, Highlight Words, swaps ("Changes with the answers" can build a whole new list).
- Drawn by `render()` and `content_template()` (line 996). Handler `icon-list.default` loads `icon-box.js`; `content-text.default` is registered to it too. Style `widget-icon-list`.
- Wrapper prefix_class: `refraction-icon-list--layout-<…>`, `refraction-list-item-link-<…>`, `refraction-icon-list--view-<default|stacked|framed>`, `refraction-icon-list--shape-<…>`, `refraction%s-align-<…>`, and the icon-animation classes.
- Pitfalls:
  - Its SCSS host selector is `$rf-il-host: :is(.refraction-widget-icon-list, ul.refraction-icon-list-items)`, so a part printed as a bare `<ul>` gets the look.
  - `rf-icons-motion()` puts the widget class in `:where()`.
  - A control's Global Color default prints even when its condition hides it, so selectors must name the view (lessons.md:216).

### Image `image` — includes/widgets/image.php
- The core Image.
- Additions:
  - **Card stack** (`section_rf_stack`, `rf_stack*`), still present but retired (0.152.0-foundation.2). Added by `modules/card-motion/module.php:31` with `rf_retired => true`. It shows only when `rf_stack` is not Off, and Image Stack replaces it. Ask Claude, MCP and the settings map no longer offer it.
  - **Shape Mask** (`section_rf_mask`, `rf_mask_*`) and **Deco Blob** (`section_rf_blob`, `rf_blob_*`) from `modules/organic-fx` (`image_controls`, hooked on `section_style_image/after_section_end`).
  - Hover Animation moved to the shared section. Highlight Words (caption only) and Form Builder swaps.
- Drawn by `render()` (ends line 775), `content_template()` (line 841). No front-end handler of its own. Style `widget-image`.
- Wrapper prefix_class: none known.
- Pitfalls: a lightbox needs the usual attributes.

### Image Box `image-box` — includes/widgets/image-box.php
- Image, title and description card. Uses `Box_Extras_Trait`.
- Additions:
  - **Card stack** (`section_rf_stack`, stays live here; `STACK_WIDGETS = ['image','image-box']`).
  - **Style > Box** (`ib_box_*`, 0.89.0 / 0.103.0): `Box_Style::controls( ..., ['animation'=>true] )`.
  - Content Padding, Title Margin, linked title (0.56.0), the Button, the description display (text, cut to lines, or tooltip) with Show More Toggle and Tooltip styles.
  - The editor redraws the image once its size arrives (`images-manager.js`, 0.56.0).
  - Reveal text no longer breaks the widget in Edit Mode (`motion-effects/assets/js/reveal.js`, 0.103.0).
  - Highlight Words (title and description lists) and swaps.
- Drawn by `render()` (line 798) and `content_template()` (line 870). The markup is `.refraction-image-box-wrapper` > `figure.refraction-image-box-img` + `.refraction-image-box-content`. No handler. Style `widget-image-box`.
- Wrapper prefix_class: `refraction-position-<left|top|right>` (responsive), `refraction-vertical-align-<…>`, `refraction-box-desc-*`, `refraction-box-tooltip-*`.
- Pitfalls: with optimized markup there is no inner wrapper, so Reveal's text root is the widget element itself (the 0.103.0 bug).

### Image Carousel `image-carousel` — includes/widgets/image-carousel.php
- Swiper carousel of images.
- Additions: none known (the map shows no Highlight Words).
- Drawn by `render()`. Handler `image-carousel.js`. Styles `e-swiper` and `widget-image-carousel`, script `swiper`.
- Wrapper prefix_class: `refraction-arrows-position-<…>`, `refraction-pagination-position-<…>`.
- Pitfall: excluded from Highlight Words.

### Basic Gallery `image-gallery` — includes/widgets/image-gallery.php
- Grid of images.
- Additions: none known. Style `widget-image-gallery`. No handler.
- Wrapper prefix_class: `gallery-spacing-<…>`.

### Inner Section `inner-section` (type `section`) — includes/widgets/inner-section.php
- Legacy "inner section" widget, a stub with no controls of its own.
- Additions: none. No render or template. Category `basic`.

### Menu Anchor `menu-anchor` — includes/widgets/menu-anchor.php
- Anchor target by ID.
- Additions: none known. Style `widget-menu-anchor`. `content_template()` at line 180. Excluded from Highlight Words.

### Progress Bar `progress` — includes/widgets/progress.php
- Progress bar with title and percent.
- Additions: Highlight Words (title and description lists). Handler `progress.js`. Style `widget-progress`. `content_template()` at line 508.
- Wrapper prefix_class: none known.
- 0.219.0: the words inside the bar turn dark or light by the bar's color (`--rf-progress-bar`, CSS relative color); a Text Color of your own wins.

### Rating `rating` — includes/widgets/rating.php
- The newer rating widget with schema.org markup (`e-rating`, `e-icon-marked`).
- Additions: none known beyond Highlight Words and Highlighted Text, which the map lists although the widget has no text control. Style `widget-rating`. `render()` only (no `content_template`).
- Drawn with CSS variables: `--e-rating-icon-font-size`, `--e-rating-gap`, `--e-rating-icon-marked-color`, `--e-rating-icon-color`, `--e-rating-justify-content`. No prefix_class.

### Read More `read-more` — includes/widgets/read-more.php
- Prints `<!--more TEXT-->`.
- Additions: none. It is theme-dependent: the panel note says it only affects themes that use `the_content` on archive pages.
- Drawn by `render()` and `content_template()` (line 155). No style or handler.

### Shortcode `shortcode` — includes/widgets/shortcode.php
- Runs a shortcode.
- Additions: **Form Builder form** (`rfb_form`, added by `modules/form-builder/module.php:109` before the section ends). It appends a chosen form below the shortcode through a render filter (`shortcode_form_content`).
- `content_template()` is empty (server render).
- Pitfall: excluded from Highlight Words.

### Sidebar `sidebar` — includes/widgets/sidebar.php
- Runs `dynamic_sidebar()` for a chosen sidebar.
- Additions: none. The Choose Sidebar options are read at `register_controls` from `$wp_registered_sidebars`. `content_template()` is empty.
- Excluded from Highlight Words.

### Social Icons `social-icons` — includes/widgets/social-icons.php
- Row or grid of social links.
- Additions: Duotone (Style > Icon, `section_social_style`); classic Hover Animation moved to the shared section. Styles `widget-social-icons` and `e-apple-webkit`. `content_template()` at line 680. No handler.
- Wrapper prefix_class: `refraction-shape-<…>`, `refraction-grid%s-<…>`, `e-grid-align%s-<…>`.
- Excluded from Highlight Words.

### Spacer `spacer` — includes/widgets/spacer.php
- Blank vertical space.
- Additions: none. Style `widget-spacer`. `content_template()` at line 183. Excluded from Highlight Words.

### Star Rating `star-rating` — includes/widgets/star-rating.php
- Legacy star rating, hidden from the panel (`show_in_panel` false, line 102). Rating replaces it.
- Additions: Highlight Words (title). Style `widget-star-rating`. `content_template()` at line 522.
- Wrapper prefix_class: `refraction--star-style-<…>`, `refraction-star-rating%s--align-<…>`.

### Tabs `tabs` — includes/widgets/tabs.php
- Legacy tabs, hidden like the Accordion when the `container` experiment is on. Nested Tabs replaces it.
- Additions: Highlight Words (title and description). Handler `tabs.js`. Style `widget-tabs`.
- Wrapper prefix_class: `refraction-tabs-view-<…>`, `refraction-tabs-alignment-<…>`.

### Testimonial `testimonial` — includes/widgets/testimonial.php
- Quote with picture, name and title.
- Additions: `Text_Display_Trait` on the content (Show The Text, Lines, Show More Toggle, Full Text In A Tooltip, Tooltip Position, plus Style > Show More Toggle), Highlight Words, Highlighted Text. `render()` (lines 484-488) and `content_template()` (line 582). Style `widget-testimonial`.
- Wrapper prefix_class: `refraction-box-desc-*`, `refraction-box-tooltip-*`.

### Text Editor `text-editor` — includes/widgets/text-editor.php
- The core WYSIWYG text, and the shared text part (source `text-editor`). Uses `Text_Display_Trait`.
- Additions:
  - **Long Text**: Show The Text `box_description_display` (text, cut to lines, tooltip), Lines, Show More Toggle, Show More/Less Text, Toggle Style, Toggle Icon, Full Text In A Tooltip, Tooltip Trigger Text and Trigger Icon (`box_tooltip_trigger`, `box_tooltip_trigger_icon`), Tooltip Position. Style > Show More Toggle and Tooltip.
  - Drop Cap and Columns (`text_columns`, `column_gap`): in the code `Drop Cap` / `Columns` are stock controls. They count as Refraction additions only in `widget-features.md`.
  - Highlight Words, swaps, and Highlighted Text.
- Drawn by `render()` (line 602). The widget wraps its text in its own `.refraction-text-editor.refraction-clearfix` only in Edit Mode or when cut or in tooltip mode; in tooltip mode the trigger and text sit in `.refraction-text-tooltip-anchor`. `content_template()` (line 679). Handler `text-editor.js`. Style `widget-text-editor`, loaded only in the editor or when drop cap is on.
- Wrapper prefix_class: `refraction-drop-cap-<yes>`, `refraction-drop-cap-view-<…>`, `refraction-box-desc-*`, `refraction-box-tooltip-*`.
- Pitfalls: no space above the first paragraph or below the last (readme); the Content Text pending gaps are in `shared-parts-coverage.md`.

### Toggle `toggle` — includes/widgets/toggle.php
- Legacy toggle list, hidden like the Accordion when the `container` experiment is on.
- Additions: Highlight Words (title and description). `FAQ Schema` (`faq_schema`). Handler `toggle.js`. Style `widget-toggle`. `content_template()` at line 684.

### Video `video` — includes/widgets/video.php
- YouTube, Vimeo, Dailymotion, VideoPress or hosted video, with an optional image overlay and lightbox.
- Additions: skeleton loading (Site Settings > Skeleton Loading), lightbox entrance (`lightbox_content_animation`, per screen size). Handler `video.js`. Style `widget-video`. Excluded from Highlight Words.

### WordPress widget `wp-widget-<id_base>` — includes/widgets/wordpress.php
- Wraps any WordPress core widget. Name is `wp-widget-` plus the id base. `show_in_panel` false.
- Additions: none. Styles `e-swiper`, script `swiper`. Handler `wp-widget-media_audio.default` (`wp-audio.js`) exists for the audio one. Excluded from Highlight Words (`wp-widget-`).

### Common stacks `common`, `common-base`, `common-optimized` — includes/widgets/common*.php
- `Widget_Common_Base` (`common-base.php`) holds the shared Advanced and Style sections: `_section_style` (Layout), `section_effects` (Reveal animation), `_section_background`, `_section_border`, `_section_masking`, `_section_responsive`. `show_in_panel` is false. The selector constants differ by class:
  - `common` uses `{{WRAPPER}} .refraction-widget-container`;
  - `common-optimized` uses `{{WRAPPER}}`.
- Additions: the Effects section label is "Reveal animation" (0.152.0) with a "Classic entrance" heading `rf_entrance_heading` (`common-base.php:850`). The control ids are unchanged.
- Pitfall: a widget cannot add to a shared section from PHP. Move controls in the editor (lessons.md:64).

---

## Theme Builder widgets (`modules/theme-builder/widgets/*.php`)

All extend `Theme_Widget_Base` (`theme-widget-base.php`). Category `theme-elements`. Style handle `refraction-theme-elements`. They are dynamic, never cached, and `render_plain_content()` is empty. They have **no `content_template()`**: the editor server-renders them, and Preview Settings changes the query. They use no `Part_Controls`, `Text_Display_Trait`, `Box_Style` or `Icons_Motion_Trait`, except Author Box (`Text_Display_Trait`). No front-end handlers.

The shared helpers are:
- `add_html_tag_control()`;
- `tag()`;
- `add_link_choice_control()` (none, home, custom);
- `open_choice_link()`;
- `add_text_style_section()` (Alignment, Typography, Text Color, Link Hover Color, Text Shadow);
- `print_editor_hint()` (editor-only message).

Modules widgets lose `.refraction-widget-container` when optimized markup is on.

`is_template_only()` makes the widget appear in the panel only while editing a Theme Builder template (`Theme_Document`).

- ### Post Title `theme-post-title` — post-title.php
  - Post title, optionally linked (`link_post`). HTML Tag defaults to `h1`. Output `<tag class="refraction-theme-text">`. Gets Highlight Words (the readme counts "the theme titles").
- ### Page Title `theme-page-title` — page-title.php
  - `Page_Context::page_title()` (post, archive, search or 404 heading). HTML Tag `h1`.
- ### Site Title `theme-site-title` — site-title.php
  - `get_bloginfo('name')`, link choice `link_to` (none, home, custom), HTML Tag `h1`.
- ### Site Tagline `theme-site-tagline` — site-tagline.php
  - `get_bloginfo('description')`, HTML Tag `p`.
- ### Archive Title `theme-archive-title` — archive-title.php
  - `Page_Context::archive_title()` with "Hide prefix" (`hide_prefix`). Template-only.
- ### Post Excerpt `theme-post-excerpt` — post-excerpt.php
  - Excerpt with Length (`length`, words) and `link_post`. Class `.refraction-theme-excerpt`. Template-only.
- ### Post Content `theme-post-content` — post-content.php
  - Prints `the_content()` with a recursion guard (`self::$depth`). Class `.refraction-theme-content`. Template-only; shows the Preview Settings item in the editor.
- ### Featured Image `theme-featured-image` — featured-image.php
  - `Group_Control_Image_Size` (name `image`, no custom), `link_to` (none, post, file, custom), `link_custom`, `placeholder`. Style: align, width, height, object fit, border, radius, shadow. Class `.refraction-theme-image`. Works on any page.
- ### Post Info `theme-post-info` — post-info.php
  - `<ul class="refraction-theme-info">` of a repeater `items` (types: author, date, time, comments, terms, custom, each with link, prefix, icon, avatar, date and time formats, taxonomy). Style: space between, align, divider, colours, typography, icon colour and size. Template-only.
  - Wrapper prefix_class: `refraction-theme-info--<layout>`, `refraction-theme-info--divider-<…>`.
- ### Author Box `theme-author-box` — author-box.php
  - Avatar, name, biography and link. Uses `Text_Display_Trait` for the biography (clamp, toggle, tooltip). Classes `.refraction-theme-author*`. Template-only.
- ### Post Comments `theme-post-comments` — post-comments.php
  - Uses the theme's `comments.php` through `comments_template()`, or comment blocks for block themes (`render_comment_blocks`). Nothing shows if comments are closed and there are none (editor hint only). Template-only.
- ### Post Navigation `theme-post-navigation` — post-navigation.php
  - Previous and next links with show label, labels, arrow, title, and in the same term (taxonomy). Classes `.refraction-theme-nav*`. Template-only.
- ### Breadcrumbs `theme-breadcrumbs` — breadcrumbs.php
  - `<nav class="refraction-theme-breadcrumbs">` with Home label, separator and Show current. Built from WordPress data only (no SEO plugin support).
- ### Site Logo `theme-site-logo` — site-logo.php
  - Customizer logo or a chosen image, falling back to the site title text (`.refraction-theme-logo--text`). Style: align, tabs "At The Top" (width, max width, height) and "When Scrolled" (`rf_scrolled_width`, `rf_scrolled_height`, `rf_scrolled_speed`), radius, opacity and hover opacity. Excluded from Highlight Words.
  - The scrolled size applies under `.rf-scrolled` (a Fixed or Sticky header, `theme-builder.md` "Position and scrolling") or `.rf-sticky--effects` (a container with its own Sticky). In a header the script animates it (animejs, from measured size to measured size); in a sticky container it is a CSS transition. A sticky container inside a header that stays on the screen follows the header (0.209.0). Containers in a header have their own At The Top / When Scrolled look: Style > On Scroll Look. Check: `check-header-scroll.mjs`.
- ### Search Form `theme-search-form` — search-form.php
  - Layout (`skin`, prefix_class `refraction-theme-search--<skin>`): classic, joined, inside, minimal, line, stacked, expand, overlay. Look (`look`, prefix_class): plain, pill, soft, raised, glass, dark. Since 0.236.0 the button is the Button part `btn` (old `button_*`, `rfs_button_*`, `rfh_button_*` renamed in `migrate_settings()`), and the box of the field is `__field`, not the input.
  - Results While Typing (off by default), Searches To Try, "show it open" in Edit Mode. Handler `assets/js/frontend/search-form.js`, server `classes/live-search.php`. All of it: `search-form.md`. Check: `check-search-form.mjs`; preset `search` of `check-edit-and-site.mjs`. Excluded from Highlight Words.
- ### Sitemap `theme-sitemap` — sitemap.php
  - Sources, orderby, order, depth, show count, title tag, columns (`column-count`). Classes `.refraction-theme-sitemap__*`. At most 500 items per non-hierarchical type. Excluded from Highlight Words.

Pitfalls (docs and code):
- Never cached and never baked into the post content.
- Preview Settings only affects the editor.
- A widget method reading settings must return a default when `is_type_instance()` (lessons.md:132).
- `get_taxonomy_options()` and `get_user_options()` run during `register_controls`.

---

## Loop Builder widgets (`modules/loop-builder/widgets/*.php`)

Category `refraction-loop`. Style and script handle `refraction-loop-frontend`. The script (`modules/loop-builder/assets/js/frontend.js`, entry `loop-builder-frontend`) handles pagination, load more and infinite scroll over REST `refraction/v1/loop-page`, the Portfolio filter and masonry, and the Taxonomy Filter. `content_template()` is empty (server render). Loop widgets are never cached and `render_plain_content()` is empty.

Pagination links use `?rpage-<widget id>=N`.

### Base_Loop_Widget `base-loop-widget.php`
Abstract base. It supplies:
- `register_query_controls()` (`Group_Control_Query`, prefix `query_`), `register_columns_controls()`, `register_pagination_controls()`, `register_pagination_style_controls()`;
- `render_page()`, used by the page and by REST;
- `get_context_token()` (signed HMAC with `signing_key()`);
- `with_post()`, `get_thumbnail_html()`, `get_before_items_html()`.

A subclass implements `render_item()` and `get_layout_class()`. Query, pagination and columns controls are shared by the widgets below. Wrapper classes: `refraction-loop`, the layout class, with `data-pagination`, `data-page`, `data-total`, `data-widget-type`, `data-filterable`, `data-token`.

Items sit in `.refraction-loop-items`, with `--refraction-loop-columns`, `--refraction-loop-column-gap` and `--refraction-loop-row-gap`. Every query is forced to `post_status=publish` and no password (see `loop-builder.md`).

Skeleton loading uses `.is-loading` and `.rf-sk-ghost` copies of loop cards, which keep `.refraction-loop-item` (lessons.md:238).

### Posts `posts` — posts.php
- Categories in the meta line come from **Categories From** (`meta_taxonomy`, 0.218.0; default category).
- Grid of posts. Skin (`skin`: classic, cards, full_content), columns, image toggle, size and ratio, title and tag, meta items, excerpt length, read more.
- Item Style section: align, background, content padding, border, shadow, title, meta and excerpt typography.
- Pagination plus its style section.
- Wrapper prefix_class: `refraction-posts--skin-<skin>`. Layout class `refraction-loop--posts`. Items are `<article class="refraction-post ...">` with `.refraction-post__image/__body/__title/__excerpt/__read-more`.
- `is_filterable()` true. It does not use the Button part (`read more` is a plain link).

### Archive Posts `archive-posts` — archive-posts.php
- Extends Posts and uses the current archive's query (`uses_archive_query()`). Its only query setting is `archive_posts_per_page`. Layout class `refraction-loop--posts refraction-loop--archive`.
- The signed token carries `Query_Runner::archive_vars()`. Elsewhere it shows the latest posts.

### Blog Posts `blog-posts` — blog-posts.php
- 0.204.0. Seven layouts (`layout`: cards, lead, overlay, mosaic, list, index, timeline), described in `loop-builder.md`. Places from `classes/blog-layout.php`; styles in `assets/scss/blog.scss` (`refraction-blog-frontend`); animejs handler `assets/js/frontend/handlers/blog.js`.
- 0.218.1: on phones Lead Story uses as many columns as the phone has, not twelve (eleven wide gaps are wider than the screen). A linked title takes the title's typography, also when its tag is a div.
- Wrapper prefix classes `rf-blog-side-`, `rf-blog-between-`, `rf-blog-hover-`, `rf-blog-underline-`. Layout class `rf-blog rf-blog--<layout>` (`rf-blog--swipe`, `rf-blog--picture-follow`). Items are `<article class="rf-blog-post refraction-loop-item">` with `__pic (with __open, and the __terms on it)/__terms/__term/__body/__title/__meta/__excerpt/__more/__day`; months are `.rf-blog-date` between them.
- Sizes go through custom properties on `.rf-blog` (`--rf-blog-ratio`, `--rf-blog-tile`, `--rf-blog-pic`, `--rf-blog-gap`, `--rf-blog-line`...). Selectors for a layout's grid start `.rf-blog.rf-blog--x > .refraction-loop-items`, to win over the loop's own grid.
- Button part: Read More `rm_`, Load More `lm_`. Box_Style prefix `post`. Own entrance `arrive` (`rf_reveal_part`). `is_filterable()` true.

### Blog Archive `blog-archive` — blog-archive.php
- Extends Blog Posts with `Archive_Query_Trait` (shared with Archive Posts). Adds the archive's name (Heading part `ttl_`, empty = the archive's own), description, and the tools: `show_filter`, `show_search`, `show_sort`, `show_count`. State is read in `read_state()`, kept in page links by `get_page_url()`.
- Heading's `render_part()` prints the title through `refraction/widget/render_content`, so Highlight Words works in the part.

### Portfolio `portfolio` — portfolio.php
- Masonry: one-pixel rows; the script puts the row gap in each tile's span and sets the grid's own `row-gap` to 0 (0.218.0).
- Image tiles in a grid or masonry layout. Controls: `layout`, columns, image size and ratio, Title on hover, filter bar (`show_filter`, `filter_taxonomy`, `filter_all_label`). The filter acts client-side on the tiles already on the page.
- Layout class `refraction-loop--portfolio refraction-portfolio--<layout>`. The filter bar is built in `get_before_items_html()` as `.refraction-portfolio-filter` buttons with `data-filter-term`. Items are `.refraction-portfolio-item` with `data-terms`.
- Not filterable by Taxonomy Filter.

### Loop Grid `loop-grid` — loop-grid.php
- Prints a chosen Loop Item template for every post, via `Template_Loop_Widget` (`template-loop-widget.php`).
  - Template section: `template_id`, `edit_template` and `create_template` buttons (events `refraction:loop:edit-template`, `refraction:loop:create-template`).
  - `render_missing_template()` prints an editor-only notice.
  - Each item is wrapped in `.refraction-loop-item`.
- Layout class `refraction-loop--grid`. `is_filterable()` true. Loop Grid has Layout > Columns and gaps only.
- Pitfall: a template that is not published, or is the one being printed, prints nothing.

### Loop Carousel `loop-carousel` — loop-carousel.php
- Arrow colors are set on the button and on its `svg` (0.218.0).
- Same template mechanism inside Swiper: slides to show, to scroll, space between, navigation, autoplay, Arrows and Dots style (0.62.0 audit).
- Markup: `.refraction-loop--carousel` > `.swiper` > `.refraction-loop-items.swiper-wrapper` > `.swiper-slide` > `.refraction-loop-item`; arrows `.refraction-swiper-button-prev/next`; `.swiper-pagination`.
- Styles `e-swiper` and `refraction-loop-frontend`, scripts `swiper` and `refraction-loop-frontend`.
- Pitfalls: the Dots Color must not paint the current bullet (`:not(.swiper-pagination-bullet-active)`, audit); not filterable.

### Taxonomy Filter `taxonomy-filter` — taxonomy-filter.php
- Extends `Widget_Base` directly, not the loop base. Buttons for the terms of a taxonomy that filter a Loop Grid or Posts widget by CSS ID (`target_id`; empty means the first filterable list).
- Controls: taxonomy, All button and label, show count, hide empty, order by; Style > Buttons (align, typography, colours, and so on).
- Dynamic content, with `render_plain_content()` empty.

Pitfalls (loop-builder.md "Limits"):
- A press before `loop-builder-frontend.js` is there is kept by `classes/early-press.php` (inline, printed once with the first list or Taxonomy Filter) and made again by `answerEarly()`; without a script the link is followed 1.5 s after `load`. A request ends after 12 s and is asked once more on no answer, a 5xx, or a 403 with a stale nonce (0.228.3).
- No nonce since 0.228.2 (it refused signed-in people, previews and cached pages with a 403, without a word). `loop-page` is public and read-only, guarded by the signed token; a draft's token works for a day. When a request fails the list opens its own link (`?rpage-<id>=`), or says so in `.refraction-loop-error`.
- "Avoid duplicates" only knows posts printed earlier in the same request.
- "Related posts" finds nothing on archives.

---

## Traits and parts (`includes/widgets/traits/*.php`, `includes/widgets/parts/*.php`)

### Traits (real PHP traits)

- **`Text_Display_Trait`** (`traits/text-display-trait.php`)
  - Methods: `add_text_display_controls( ['label','trigger','tooltip','condition'] )`, `add_text_display_style_controls()`, `text_display_mode()`, `text_display_classes()`, `text_display_after_html()`, `text_display_trigger_html()`, `print_text_display_template()`.
  - Adds:
    - `box_description_display` (text, clamp, tooltip; prefix_class `refraction-box-desc-`);
    - `box_description_lines` (responsive, `--rf-box-lines`);
    - `box_read_more`, `box_read_more_text`, `box_read_less_text`, `box_read_more_style`, `box_read_more_icon`;
    - `box_description_full_tooltip`;
    - with `trigger => true`, `box_tooltip_trigger` and `box_tooltip_trigger_icon`;
    - `box_tooltip_position` (prefix_class `refraction-box-tooltip-`);
    - the Style sections `section_style_read_more` and Tooltip.
  - Since 0.203.0: cut by height or elements, faded or colored edge, button words, places, openings, icon turns (`text-display.md`). A widget whose toggle is the Button part overrides `read_more_part()` (Content Text: `rm`).
  - Used by Content Text (whole widget), Text Editor, Alert, Testimonial, Author Box, Image Box and Icon Box (via `Box_Extras_Trait`), and Call to Action (the doc says no tooltip there).
  - Reuse it by calling `add_text_display_controls()` in the Content section, `add_text_display_style_controls()` after the last Style section, `text_display_classes()` on the text element and `text_display_after_html()` after it, and `print_text_display_template()` in the JS template. Styles `_text-display.scss`, script `handlers/read-more.js` (global).
  - Pitfalls: names start with `box_` because they began in the box widgets; the cut uses `-webkit-line-clamp`; a widget without a place to hover needs `trigger => true`; a tooltip is cut off in a box that clips overflow, so pass `tooltip => false` (Call to Action does).
- **`Box_Extras_Trait`** (`traits/box-extras-trait.php`)
  - Uses `Text_Display_Trait`. Adds:
    - Content: `box_button_text`, `box_button_link`, `box_button_style` (filled, outline, text), `box_button_icon`, `box_button_icon_position`;
    - Style: a Button section (`section_style_box_button`) and the text-display styles.
  - Methods: `add_box_extras_content_controls()`, `add_box_extras_style_controls()`, `box_has_button()`, `box_description_classes()`, `box_after_description_html()`, `print_box_extras_template()`. Styles `_box-extras.scss`.
  - Used by Image Box and Icon Box. The button is hand-written, not the Button part (listed in `shared-parts.md` as still to convert).
- **`Icons_Motion_Trait`** (`traits/icons-motion-trait.php`)
  - `add_icons_motion_controls( $hover_label, $description = '', $hide_when_none = true )` adds `icons_animation`, `icons_animation_trigger` (prefix_class `refraction-icons-anim-on-`), `icons_animation_duration` (`--rf-icons-anim-duration`) and `icons_animation_stagger` (`--rf-icons-anim-stagger`).
  - Since 0.203.0 it has Normal and Hover tabs: `icons_hover_anim`, `icons_hover_play`, `icons_hover_duration`.
  - Used by Icon Box (`hide_when_none` false), Icon and Icon List. Content Text reuses the Icon List's.
  - Styles come from the `rf-icons-motion()` mixin (`_icons-motion.scss`). The handler is `handlers/icon-box.js`, registered for `icon-box`, `icon`, `icon-list` and `content-text`.
  - Each icon needs `--i` (its place in its list), counted per list.
- **`Heading_Dual_Trait`** (`traits/heading-dual-trait.php`)
  - `add_heading_dual_content_controls()`, `add_heading_dual_style_controls()`, `heading_dual_html()`, `heading_dual_after()`. Used by Heading only.
  - The JS template must mirror it (`heading.php:487-503`).
- **`Button_Trait`** (`traits/button-trait.php`): `register_button_content_controls()`, `register_button_style_controls()`, `render_button()`, `render_text()`, `get_button_sizes()`, `on_import()`. It is the stock Elementor button code. The Button widget uses it, and Pro widgets can too.

### Static helper classes (in `traits/`, not PHP traits)

- **`Box_Style`**: `Box_Style::controls( $el, $prefix, $selector, ['background','padding','clip','animation'] )` and `Box_Style::animation_class( $settings, $prefix )`.
  - Adds a Box heading (`rf-panel-category`), Normal/Hover tabs (background, border, Rounded Corners, shadow), Change Duration, an optional whole-box Hover Animation (Button widget's list), Padding, and "Cut The Content To The Corners".
  - Used by Image Box (`ib_box`), Icon Box (`icb_box`) and Timed Slides (`ts_box`). The widget puts `animation_class()` on its box.
- **`Icon_Box_Style`**: `Icon_Box_Style::controls( $stack, $id, $box, ['size','colors','condition','conditions','heading'] )`. Gives `{id}_size`, `_padding`, `_radius`, `_color`, `_bg`. Used by Button's Icon section, the Heading Pill badge, and Phone Showcase and others.
- **`Heading_Dual_Style`**: `controls( $el, $show, $section_id )` makes the Style > Highlighted Text section shared by Heading and Highlight Words. `part_controls( $el, $key, $label, $class )` makes the per-part "Highlighted Text: <part>" section (0.102.0, `rf_hl_<key>_*`). A widget lists its parts with `public static function highlight_parts()` (docs `highlight-words.md`, 0.71.0).

### Parts (`includes/widgets/parts/`)

- **`Part_Controls`** (`part-controls.php`)
  - `Part_Controls::add( $widget, $core, $prefix, $sections, $args )` reads the core widget's registered controls (merging `controls` and `style_controls`) and adds the chosen sections under a prefix: same types, options, defaults, per-device copies, tabs and popovers.
  - It prefixes ids, conditions and parents, and scopes selectors (`{{WRAPPER}}` becomes `{{WRAPPER}} .rf-part-<prefix>`). The core `prefix_class` becomes `rf_part_class`.
  - `$args`: `condition`, `defaults`, `labels`, `exclude`, `global_defaults` (false drops kit global colors and fonts as starting values), `root` (0.186.0-ui.3, for a part printed with no wrapper).
  - Helpers: `unprefixed()`, `classes()` (the classes the core widget would put on its wrapper), `scope()`, `style_depends( 'button' )`, and the `$uses` list that `scripts/check-part-coverage.php` reads.
  - Used by (grep): Content Text, Call to Action, Flip Box, Price Table, Slides, Records Table, Record Actions, Record Status, and the record fields (email, phone, url). Pro widgets use `Pro_Widget::button_part()` and `render_button_part()` (`modules/pro-widgets/base/pro-widget.php`).
  - Reuse rule (`shared-parts.md`, `widget-features.md`): take **all** core sections, Refraction additions included. Leave something out only with a reason in `scripts/check-part-coverage.php`, then run the coverage check and regenerate `widget-settings-map.md`.
  - Pitfalls: excluding a Button setting also drops conditions on it; the shared Hover animation target `self` was already taken (:27); set `root` to every core class the host prints (Icon List's `ul.refraction-icon-list-items`, :270); put core wrapper classes on the host element yourself with `Part_Controls::classes( Part_Controls::unprefixed( ... ) )`; the core stylesheet's host selector must accept the part's element (:278).
- **`Part_Render`** (`part-render.php`)
  - `html()` / `print()` take a host widget; `markup( $source, $prefix, $own, $id, $classes )` needs no widget (for markup redrawn from a script). Both build a hidden core widget with the part's unprefixed settings and call its public `render_part()`, then wrap the result in `<div class="rf-part rf-part--<core> rf-part-<prefix> …">`.
  - **Button**, **Heading**, **Icon** and **Image** have `render_part()` among the core widgets (Icon and Image since 0.223.0; Text Editor does not. Content Text prints its headings and texts without a wrapper, using `root`).
  - Needs a core widget with `render_part()`; Part_Render returns `''` if it is missing.

### Where each pattern lives in the CSS and JS

- Frontend partial SCSS: `assets/dev/scss/frontend/partials/_box-extras.scss`, `_text-display.scss`, `_pill-label.scss`, `_heading-dual.scss`, `_icons-motion.scss`.
- Per-widget SCSS: `assets/dev/scss/frontend/widgets/*.scss`.
- JS: `handlers/global.js` imports `read-more` and `heading-dual`; per-widget handlers are registered in `assets/dev/js/frontend/elements-handlers-manager.js`.
  - Core: `accordion`, `alert`, `counter`, `icon-box`, `icon` and `icon-list` and `content-text` (all load `icon-box.js`), `progress`, `tabs`, `toggle`, `video`, `image-carousel`, `text-editor`, `wp-widget-media_audio`.
  - Modules: `google_maps.default` (map-markers).

### Short checklist for the developer

1. Read `widget-settings-map.md`, `widget-features.md`, `lessons.md` and `shared-parts.md`.
2. Reuse the core part with `Part_Controls`, carrying all sections.
3. Use `Box_Style` for card looks and the `Text_Display_Trait` for long text.
4. Add the Highlight Words exclusion if the text is split or repeated.
5. Carry the `prefix_class` classes to the part's element.
6. Give a `content_template` or mirror the server render, so every setting shows in Edit Mode.
7. Check the phone (390px).
8. Run `check-css-collisions.mjs` and `check-part-coverage.php`, and regenerate the map.

### Files essential to read

- `/home/user/refraction/docs/refraction/lessons.md`
- `/home/user/refraction/docs/refraction/widget-features.md`
- `/home/user/refraction/docs/refraction/shared-parts.md`
- `/home/user/refraction/docs/refraction/shared-parts-coverage.md`
- `/home/user/refraction/docs/refraction/widget-settings-map.md`
- `/home/user/refraction/includes/widgets/parts/part-controls.php`
- `/home/user/refraction/includes/widgets/parts/part-render.php`
- `/home/user/refraction/includes/widgets/traits/text-display-trait.php`
- `/home/user/refraction/includes/widgets/traits/box-extras-trait.php`
- `/home/user/refraction/includes/widgets/traits/box-style.php`
- `/home/user/refraction/includes/widgets/traits/icons-motion-trait.php`
- `/home/user/refraction/includes/widgets/traits/heading-dual-trait.php`
- `/home/user/refraction/includes/widgets/traits/heading-dual-style.php`
- `/home/user/refraction/includes/widgets/icon-box.php`
- `/home/user/refraction/includes/widgets/heading.php`
- `/home/user/refraction/includes/widgets/button.php`
- `/home/user/refraction/modules/highlight-words/module.php`
- `/home/user/refraction/modules/solar-icons/module.php`
- `/home/user/refraction/modules/card-motion/module.php`
- `/home/user/refraction/modules/theme-builder/widgets/theme-widget-base.php`
- `/home/user/refraction/modules/loop-builder/widgets/base-loop-widget.php`
- `/home/user/refraction/assets/dev/js/frontend/elements-handlers-manager.js`
