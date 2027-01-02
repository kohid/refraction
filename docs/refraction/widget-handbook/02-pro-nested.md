# Widget handbook 02: pro widgets, nested widgets, floating elements, forms, shapes, migration

## Widget review: pro-widgets, nested family, mega-menu, off-canvas, forms, floating-buttons, link-in-bio, shapes, migration

Basis: I read the PHP of the base classes and widgets, `docs/refraction/{pro-widgets,pro-widgets-2,nested,nested-plan,forms,migration,nav-menu-effects,shared-parts,shared-parts-coverage,lessons,pro-roadmap,widget-catalog}.md` and the `readme.txt` changelog. Facts I did not verify by running anything are marked "(not verified)". Control counts come from `docs/refraction/widget-catalog.md` (generated).

**Corrections to the brief**
- None of the modules in scope uses animejs. Animated Headline, Flip Box, Countdown and the others use CSS and JS timers. The animejs rule applies to new animated widgets; copy Dynamic Tabs, Ring Diagram and Animated Button for the pattern (`refraction-anime` in `get_script_depends()`).

Do not read `modules/*` as proof for a rule that is only in lessons.md. Read both docs before building: `docs/refraction/widget-settings-map.md` (per-widget settings) and `lessons.md`.

---

## A. Pro widgets (`modules/pro-widgets`, category `refraction-advanced` "Advanced")

**Common to every widget here (not repeated per entry):**
- Class extends `Refraction\Modules\ProWidgets\Base\Pro_Widget` (`base/pro-widget.php`), which extends `Widget_Base`.
- `Pro_Widget` gives each widget the category `Module::CATEGORY`, `has_widget_inner_wrapper() = false` and `is_dynamic_content() = false`, so output is cached. Nav Menu, Share Buttons and Blockquote override it to `true`.
- Section helpers: `content_section()`, `style_section()`, `end_section()`.
- Style helpers: `text_style()`, `box_style()`, `align_control()`, `space_control()`.
- Output helpers: `heading_tag_options()` and `render_editor_hint()`. The hint prints only in edit mode and is used for empty states.
- Styles are `modules/pro-widgets/assets/scss/widgets/<name>.scss`, compiled to `assets/css/widget-<name>.min.css`. The handle is `widget-<name>` and the list is `Module::get_style_names()`. A new widget needs its name added there.
- Front-end JS is a lazy handler in `modules/pro-widgets/assets/js/frontend/handlers/`, registered in `assets/dev/js/frontend/elements-handlers-manager.js` as `refraction-<name>.default`.
- Edit-mode sync: all widgets except Hotspot are server-rendered. The editor asks PHP to re-render on each change, so the preview is the front end's own markup.
- Only Hotspot has a `content_template()`.
- No pro widget uses animejs. Every widget's CSS is also loaded in the editor, so use prefixed class names (see Pitfalls).
- Widgets list their sections in the order given in the entries below.

**Module-level facts**
- `module.php` also registers the Advanced category.
- It allows `.json` uploads only if the content is a real Lottie animation (`Lottie_Json::is_valid`, max 5 MB).
- It enqueues `refraction-hotspot-editor` (depends on `nested-elements`).
- Helper classes in `classes/`: `code-tokenizer`, `countdown-logic`, `headline-logic`, `review-logic`, `share-links`, `video-url`, `facebook-url`, `lottie-json`, `motion-easings` and the `nav-menu-walker`.

**Base-class helpers: how buttons are reused**
- `button_part( $prefix, $default_text, $args )` calls `Part_Controls::add( $this, 'button', ... )`.
  - It builds the Button widget's own Content section (`section_button`) and Style sections (`section_style` and `section_style_icon`).
  - Args: `which` (`content`, `style` or `all`), `label`, `condition`, `defaults`, `exclude`.
  - Call it twice, once per tab, outside any section.
- `render_button_part( $settings, $prefix, $classes, $override )` calls `Part_Render::print( $this, 'button', ... )`. `$override` carries a slide's own `text` and `link`.
- The widget's `get_style_depends()` must add `Part_Controls::style_depends( 'button' )`.
- Old saved style names are migrated by `settings_renames()` plus `button_style_renames( old, new )`. `migrate_settings()` never overwrites a value saved under the new name.
- Legacy helpers still exist: `button_content_controls()`, `button_style_controls()` and `render_button()` (class `refraction-pro-button`). Only Blockquote (`tweet`) and Gallery (`gal_filter`) still call `button_style_controls()`. These are the hand-written copies that `shared-parts.md` lists as "still to convert". Do not copy them.
- Parts in use: Call to Action, Flip Box, Price Table (`btn`) and Slides (`btn`, `btn2`). All other pro widgets use no shared part.
- `Carousel_Kit` trait (`base/carousel-kit.php`):
  - `carousel_options_section( [ default_per_view, effects, condition, tablet_per_view ] )`: slides to show (1-6, per device, tablet/mobile defaults), space between, effect, autoplay and so on.
  - `carousel_nav_style_section()` and `render_carousel_nav()`.
  - Used by Media Carousel, Testimonial Carousel and Reviews. The behaviour is the `pro-carousel` handler on the bundled Swiper.

### Nav Menu `refraction-nav-menu` — modules/pro-widgets/widgets/nav-menu.php
- What it is: any WordPress menu as a horizontal, vertical or dropdown menu, with a hamburger collapse. Server-rendered through `Nav_Menu_Walker`. Handler `nav-menu.js`; CSS `widget-nav-menu`.
- Settings:
  - **Content > Menu**: Submenu Levels, Submenu Indicator (none, chevron, caret, plus or a chosen icon; 0.41.0), Descriptions (0.202.0).
  - **Content > Layout** (0.202.0): Layout (horizontal, vertical, columns, dropdown), Align Items, Items Width, When It Does Not Fit (More menu, swipe), Submenus Open (vertical, at the side), Submenu Columns, Between Items.
  - **Content > Mobile Menu**:
    - Collapse At (mobile, tablet or never), Button Label, Button Icon, Close Icon, Button Animation (x, spin, arrow-left, arrow-right, collapse, none).
    - Menu Panel (0.41.0), with Dropdown Width, Open Over Content, "Mobile menu opens with" (dropdown, slide from either side, full screen), Open Animation and Animation Duration.
    - Panel Header (0.43.0: logo, site name, image or text) and Buttons In The Panel (0.43.0, a repeater with its own style).
  - **Content > Logo or Site Title** (0.81.0; `bar_brand`):
    - Position (left, middle, right) and When (always, show after N px, hide after N px).
    - Animation and Duration, plus a Visible switch per screen size (0.132.0).
    - Style has Before Scrolling and After Scrolling tabs (0.83.0; ids ending `_scrolled`, applied under `.is-scrolled`).
  - **Style**:
    - Menu Box (0.202.0): background, blur, padding, border, corners and shadow behind the items.
    - Menu Items: Item hover effect (19 effects; 0.202.0 added gliding, fills, wavy, Second color, Effect on the current page, Words on hover, The other items), Item hover motion, effect width, position, roundness and speed (0.55.0).
    - Submenu Icon, Submenu (its own hover effect and open animation), Hamburger Button (hover and click animations, 0.55.0), Collapsed Menu Panel.
- Shared parts: none. The panel buttons are a hand-built repeater.
- Preview: server render, so the editor shows the same walker markup.
- Dynamic content: `is_dynamic_content()` is true, so it renders per page. It was cached with the Theme Builder header, so the current item stuck on the first page visited (fixed in 0.132.0).
- Phone and touch:
  - Real `button` submenu toggles and a hamburger below the chosen breakpoint.
  - `--refraction-nav-stretch-width` is set from `clientWidth`, because `100vw` counts the scrollbar and made the page scroll sideways (0.43.0).
  - Items wrap in the panel.
  - Escape and outside click close it.
- Pitfalls:
  - Main-item effects apply to top-level items only; submenus have their own effect (before 0.55.0 the main effect leaked into submenus).
  - A widget in a sticky header relies on the panel floating over the page.
  - Z-index is `--refraction-nav-panel-z`.
  - Rules for the full menu only go in the `rf-nav-full` mixin; animejs is loaded only for the settings that move (0.202.0).
  - Checks: `check-nav-menu.mjs`, `check-nav-effects.mjs` (fresh site, it creates menu "Main"), `check-nav-brand.mjs`, `check-nav-current.mjs`, `check-iconbox-navpanel.mjs`, `check-nav-layouts.mjs` (0.202.0).

### Slides `refraction-slides` — widgets/slides.php
- What it is: a hero slider on the bundled Swiper.
- Settings:
  - Slides repeater: subtitle, heading, description, button text and link, **Second Button** text and link (0.29.0), background colour and image, **YouTube Video**, **Next Slide When the Video Ends**, **Sound Button**, image alt, overlay colour. Defaults are three coloured slides.
  - Slider Options > Layout: Classic slider or **Timed cards** (card width, shape, corners and accent colour; see `card-motion.md`).
  - Also: height (per device), navigation, transition, autoplay, content position (h, v, text alignment).
  - Style: Slide, Title, Description, the two button parts, Buttons, Arrows, Dots.
- Shared parts: `btn` and `btn2`, both with `exclude => [text, link, button_css_id]`, so each slide keeps its own words and link. The Button's type, size, icon and all style settings are shared. Old styles are migrated through `settings_renames()`.
- Drawn: `render()` calls `render_button_part( ..., [ 'text' =>, 'link' => ] )` per slide. Script depends are `swiper` and `refraction-slides-cards`; style depends are `e-swiper`, `widget-slides`, `refraction-card-motion` plus the button style.
- Video: handlers `slides.js` and `slides-video.js`. The video is muted background YouTube from youtube-nocookie.com, loaded when the slide shows; with no image the video thumbnail from i.ytimg.com is used (0.30.0). Nothing plays for reduced motion.
- Pitfalls: the slider once collapsed to nothing when alone in a row container (fixed); the arrow keys must not move the slider while typing in a field (fixed). This is a repeater, not a nested widget; see Timed Slides for a container-based slider.

### Price List `refraction-price-list` — widgets/price-list.php
- What it is: items with image, title, price, description and optional link, with a dotted, dashed or solid separator. No front-end JS, no parts.
- Settings: items repeater (Title, Price, Description, Image, Link); Image Position includes **Above** (picture over the text, for narrow screens); Title HTML Tag; Space Between Items; Vertical Align. Style: List, Image, Title & Price, Description.
- Nothing for phones beyond the Image Position "Above" choice.

### Price Table `refraction-price-table` — widgets/price-table.php
- What it is: header, price, feature list, button, additional info and a corner ribbon.
- Settings: Header (Title, Description, tag); Pricing (Currency Symbol and custom symbol, Price, Sale, Original Price, Period and Period Position); Features (repeater, with Included and Not Included colours); Footer (button part plus Additional Info); Ribbon (Show, Title, Position, Distance).
- Shared parts: `btn` (Content and Style); the default text is "Choose Plan". Old styles migrated.
- Drawn: server render, `render_button_part( $settings, 'btn', [ 'refraction-price-table__button' ] )`. No JS.
- Pitfall: the `Highlight Words` module adds itself to widgets with title and description fields.
- 0.219.0: a feature's words sit in `.refraction-price-table__words`, so a long line stays beside its mark.

### Flip Box `refraction-flip-box` — widgets/flip-box.php
- What it is: two sides with flip, slide, push, zoom or fade effects in four directions.
- Settings: Front and Back (Graphic: image or icon, Title, Description); Back has the button part; Settings (Height, Flip Effect, Flip Direction, **Flip On**, Duration, Title tag, Accessible Name). Style: one section per side, Box, plus the button part.
- Shared parts: `btn`. Old styles migrated (`settings_renames()`).
- Drawn: server render, `render_side()`, handler `flip-box.js`.
- Phone and touch: flips on hover and keyboard focus or on click/Enter; always flips on tap on touch screens. With reduced motion the flip is immediate.

### Call to Action `refraction-call-to-action` — widgets/call-to-action.php
- What it is: a classic (image beside or above) or cover skin with a button, an optional whole-box link (still one real link) and a corner ribbon.
- Settings: Content (Layout/skin, Image, Image Position, Background Image, Title, Description, Title tag, Apply Link On); Ribbon; Style: Box, Image, Title, Description, button part, Ribbon. Cover has Minimum Height, Vertical Align, Overlay Color and Image Hover Effect.
- Shared parts: `btn` (Content and Style). Old styles migrated. CSS class `refraction-cta__button`.
- Drawn: server. No JS. A "Quick effect (CSS)" hover now lives in the shared Hover animation section (0.15x).

### Animated Headline `refraction-animated-headline` — widgets/animated-headline.php
- What it is: rotating text (typing, clip, flip, swirl, blinds, drop-in, wave, slide, fade) or a highlighted phrase (highlight, underline, circle, strikethrough).
- Settings: Headline effect, Text Before, Highlighted Text, Rotating Text, Text After, HTML Tag; Timing (time each phrase stays, typing speed, Loop, Transition Duration). Style: Headline, Animated Text.
- Drawn: server render, handler `animated-headline.js` (CSS and timers, not animejs). With reduced motion it shows the first phrase.
- Pitfall: the reveal text splitting once doubled its words. Text effects that split text must be listed in the Highlight Words `EXCLUDE` (a widget that splits or repeats its text).

### Countdown `refraction-countdown` — widgets/countdown.php
- What it is: a timer to a fixed due date (site timezone) or an evergreen timer remembered per visitor.
- Settings: Type, Due Date, Timer ID, Layout, Show Separator; **When It Ends** (Action: keep zeros, hide, message or redirect; Message; Redirect To). Style: Boxes, Digits, Labels, Expired Message. Alignment, Space Between, Minimum Width are responsive.
- Behaviour: evergreen uses the cookie `rf_cd_<id>`, localStorage as a second place and memory when both are blocked. Redirect and "hide" never act inside the editor.
- Drawn: server, handler `countdown.js`; logic is in `classes/countdown-logic.php` (tested by `scripts/test-pro-widgets.php`).
- Pitfall: countdown digits are excluded from Reveal text splitting.

### Share Buttons `refraction-share-buttons` — widgets/share-buttons.php
- What it is: Facebook, X, LinkedIn, Pinterest, WhatsApp, Telegram and Email as plain links; Copy link and Print as buttons. No SDK.
- Settings: Networks repeater (Network, Custom Label); View, Skin, Shape, Columns, Alignment; What To Share (Link, URL, Message / Title, Pinterest Image). Style colours with primary and secondary (hover colours for custom mode added later).
- Shared parts: none; the network look is the widget's own (listed as "keep their network looks").
- Drawn: server, handler `share-buttons.js`. `is_dynamic_content()` is true, so it shares the page being viewed even in a header or footer.

### Blockquote `refraction-blockquote` — widgets/blockquote.php
- What it is: `figure > blockquote` with an author and four skins, plus an optional "Tweet" link to the X compose page (quote shortened to fit).
- Settings: Blockquote (Quote, Author, Author Title, Skin); Tweet Button (Show, Label, Link To Share, URL). Style: Box, Quote, Author, Tweet Button (conditional).
- Shared parts: none; the tweet button uses the legacy `button_style_controls( 'tweet', ... )`.
- Drawn: server, no JS. `is_dynamic_content()` is true.

### Progress Tracker `refraction-progress-tracker` — widgets/progress-tracker.php
- What it is: reading progress of the page, the post content or a CSS selector, as a bar (inline or fixed top/bottom) or a ring. `progressbar` role with a live `aria-valuenow`.
- Settings: Type, Track Progress Of, CSS Selector, Show Percentage, Accessible Name, Position, Fills From. Style: Bar, Ring, Percentage (conditional on type).
- Drawn: server, handler `progress-tracker.js`.

### Table of Contents `refraction-table-of-contents` — widgets/table-of-contents.php
- What it is: a list built in the browser from the page's headings: unique ids, hierarchical numbers, collapsible, sticky, smooth scroll with offset, current-section highlight.
- Settings: Title, Title HTML Tag, Headings To List, Look For Headings In, Skip Headings Matching, Marker, Hide When No Headings, Message When Empty; Behavior (Smooth Scroll, Scroll Offset, Highlight Current Section, Collapsible, Start Collapsed, Follows the page (sticky), Distance From Top, Maximum List Height). Style: Box, Title, List.
- Drawn: server renders an empty shell; `table-of-contents.js` builds the list (tested by `scripts/test-pro-widgets-js.mjs`).
- 0.219.0: "Automatic" skips an `article`, `.entry-content` or `main` inside another widget (a post card), so a page with Blog Posts on it lists its own headings. Guard: `check-readable-widgets.mjs`.
- Limits: needs JavaScript (there is no server-side list); sticky mode needs a parent container as tall as the article.

### Media Carousel `refraction-media-carousel` — widgets/media-carousel.php
- What it is: images and videos on the bundled Swiper, as a Carousel (coverflow or fade effect) or a Slideshow with thumbnails.
- Settings: Layout; slides repeater (Type, Image or video poster, Video Link, Caption); Lightbox; Show Captions; Carousel Options from `Carousel_Kit`. Style: Slides, Thumbnails, Navigation.
- Behaviour: images open in the site lightbox as one group; video slides show a poster and play button and open in the lightbox, so nothing loads until clicked. "Lightbox: No" turns a video slide into a normal link.
- Drawn: server, `render_carousel_nav()`; script depends `swiper`; styles `e-swiper`, `widget-pro-carousel`, `widget-media-carousel`; handler `pro-carousel.js`.

### Testimonial Carousel `refraction-testimonial-carousel` — widgets/testimonial-carousel.php
- What it is: quote, name (optional link), role and photo per item; 1-6 per view.
- Settings: Items (Quote, Photo, Name, Title or Company, Name Link); Layout (photo below, above or beside; a beside layout chosen for a larger screen still stacks on phones, 0.1xx); Quote Mark and its colour. Style: Slide, Text, Photo, Navigation.
- Shared parts: none. Uses `Carousel_Kit`; handler `pro-carousel.js`.
- Not a testimonial schema widget: it prints no structured data on purpose.
- 0.219.0: on a phone the arrows stand under the quote, with the dots between them. Dots have a 24px press area.

### Reviews `refraction-reviews` — widgets/reviews.php
- What it is: review cards with a star rating (0-5 in half steps; 3, 4, 5 or 10 stars), name, date, source label, avatar and optional rating number. Grid or carousel.
- Settings: Reviews repeater (Name, Rating, Review, Date, Source Label, Avatar); Layout, Columns, Gap; Stars (Show Rating Number, colours, size); Carousel Options when Layout is carousel. Style: Card, Text, Stars, Navigation.
- Each rating is `role="img"` with "Rated x out of y". All data is typed in; no review service is contacted. Same `Carousel_Kit` and handler as above. Logic in `classes/review-logic.php`.
- 0.219.0: the carousel's arrows stand under the cards at every width (they lay over the words); arrows with nothing to slide hide. Guard: `check-readable-widgets.mjs`.

### Hotspot `refraction-hotspot` — widgets/hotspot.php (nested)
- What it is: an image with markers at percentage positions. It is the one pro widget that is a **nested widget** (since 0.182.0, class extends `Widget_Nested_Base`, not `Pro_Widget`; the section helpers are private copies).
- Settings: Image; Hotspots (repeater `hotspots`: Name, Marker Text, **Container Instead Of Text** (`tip_container`), Tooltip Text, Link and Link Text, Tooltip Side, Horizontal and Vertical Position in % with separate tablet and phone positions). Style: Image (0.236.0: Width, Max Width, Height, Object Fit, Object Position, Alignment per screen size, with the picture's border, corners and shadow), Marker, Tooltip. Width goes on `.refraction-hotspot`, the box the markers are a share of, so they stay on their spots; Height goes on the picture (cover by default). Check: `check-hotspot-size.mjs`. Trigger is click, hover/focus or always visible; optional pulse.
- Nested details:
  - The repeater is the plain `REPEATER` control, not `Control_Nested_Repeater`.
  - `tip_container()` builds each item's child: an empty, plain container (0.192.3; until then a white card with padding 16, radius 8, shadow); `get_default_children_container_placeholder_selector()` is `.refraction-hotspot__slot`; `new_items_like_defaults()` is true.
  - The constructor adds an empty locked container for each saved item that has none, because Hotspots saved before 0.182.0 have items but no containers. Pad `$data['elements']` before `parent::__construct`.
  - Every item keeps a slot in the tooltip; a text tooltip hides it.
- Drawn: `content_template()` in the editor plus PHP `render()`; handler `hotspot.js`; editor JS `assets/js/editor/hotspot/*` (registered in `module.php` with dependency `nested-elements`).
- Markers are dragged into place in Edit Mode and the position is saved for the screen size shown. A drag in Edit Mode must `preventDefault()` its `pointerdown` (lessons).
- Phone: markers are buttons; Escape and outside click close; tooltips are kept inside the image.
- Also used by Google Maps markers (`map-markers.md`; the Google Maps widget loads `widget-hotspot`).

### Code Highlight `refraction-code-highlight` — widgets/code-highlight.php
- What it is: code highlighted on the server by `Classes\Code_Tokenizer` (linear time, no library). Languages: JavaScript, PHP, CSS, HTML, JSON, Bash, Python, plain.
- Settings: Language, Code, File Name, Show Language, Line Numbers (CSS counters), Highlight Lines ("2, 4-6"), Copy Button with text and copied text, Wrap Long Lines, Theme (four), Font Size, Max Height, Tab Size. Style: Code Block.
- Drawn: server; handler `code-highlight.js` (copy button, live-region message). It is a compact tokenizer: template strings with nested code, heredocs and regex literals are approximate; the text is always complete and escaped.

### Lottie `refraction-lottie` — widgets/lottie.php
- What it is: Lottie animation JSON from the Media Library or a URL, loaded only when within 300 px of the viewport. The player is lottie-web 5.13.0 (light SVG build, MIT, in `assets/lib/lottie/`).
- Settings: Source, JSON File, JSON URL, Accessible Description; Playback (Play as it loads, while in view, on hover, on click as a real toggle, tied to scroll; Loop; Speed; Play Backwards; When the Pointer Leaves). Style: Width, Alignment, Opacity.
- Limits: SVG renderer only, no expressions. An external URL needs CORS on the other site. Reduced motion shows the first frame. Skeleton loading covers Lottie (0.185.0).
- Handler `lottie.js`.

### Video Playlist `refraction-video-playlist` — widgets/video-playlist.php
- What it is: a player plus a playlist (right, left or below). YouTube through youtube-nocookie.com, Vimeo with `dnt=1`, or video files; nothing is loaded from a video site until the visitor presses play.
- Settings: Videos repeater (Title, Video Link, Thumbnail, Duration), Playlist Title, Playlist Position, Play Next Video Automatically, Start Over After the Last Video, Show Numbers. Style: Player, Playlist.
- Phone: Right or Left chosen for desktop still goes below on tablets and phones; chosen on a tablet or phone view it stays beside.
- Play next for YouTube and Vimeo depends on the players' postMessage events; only the video-file case was testable offline.

### Gallery `refraction-gallery` — widgets/gallery.php
- What it is: one or more named galleries with grid, masonry (CSS columns) and justified layouts, and filter buttons when there is more than one gallery.
- Settings: Galleries repeater (Gallery Name, Images); Filter Buttons and "All" Button Text; Layout, Columns, Row Height, Image Ratio, Gap (responsive); Caption, Lightbox, Zoom on Hover. Style: Filter Buttons (uses legacy `button_style_controls( 'gal_filter' )`), Images.
- Handler `gallery.js`. The lightbox walks only the shown images; filters are `aria-pressed` with a live count. Masonry order runs down the columns.

### Facebook Button / Comments / Embed / Page
- Slugs: `refraction-facebook-button`, `-comments`, `-embed`, `-page`. They live in `widgets/facebook-*.php`, extend `Base\Facebook_Widget` (an abstract class over `Pro_Widget`) and share the `widget-facebook` style.
- Each prints one lazy `iframe` to `https://www.facebook.com/plugins/...`, only when the address is valid (Page and Embed need a facebook.com or fb.watch address). No SDK, no pixel. This is one of the documented external services in `readme.txt` (the visitor's browser contacts Facebook).
- Settings: Button (Like or Recommend, layout, size, share); Comments (address or current page, number of comments, height); Embed (post or video address); Page (tabs, size, small header, cover, faces). Style: "Frame".
- Server render; no JS; URL builders in `classes/facebook-url.php`.

---

## B. Nested widgets

### Nested elements base — modules/nested-elements
- `base/widget-nested-base.php` (`Widget_Nested_Base`) is the base of every nested widget. Abstract methods: `get_default_children_elements()` and `get_default_repeater_title_setting_key()`.
- Optional overrides:
  - `get_default_children_title()` ("Item #%d").
  - `get_default_children_placeholder_selector()`: where the children are placed.
  - `get_default_children_container_placeholder_selector()`: a slot per item.
  - `new_items_like_defaults()` (0.111.0): a new item copies a default child, in turn.
  - `get_new_item_elements()` (0.152.0-foundation.4): what new items copy instead.
  - `get_default_role_elements()` (0.144.0): content for rows with a role.
- `get_initial_config()` passes the default children, role parts and new-item copies through `without_widgets()`. This keeps the containers and drops sample headings, texts and buttons, so new items are **empty containers** (0.177.3, `scripts/test-nested-defaults.php`).
- `print_child( $index )` prints one child and prints nothing for a missing one. `get_raw_data()` includes the children.
- `module.php` registers the `Control_Nested_Repeater` control (`controls/control-nested-repeater.php`) and enqueues the editor script `nested-elements`.
- Editor:
  - `nested-repeater/hooks/data/document/repeater/insert/nested-repeater-create-container.js` creates a **locked** container for each repeater row (`isLocked: true`, `_title` from `extractNestedItemTitle`). An unlocked container is refused by `NestedModelBase::isValidChild()`. It honours `options.at` and the pasted element.
  - The duplicate, move and remove hooks keep rows and containers in step; `duplicate` runs `document/elements/duplicate` on the child.
  - **Paste** of a container on an item goes through `document/repeater/insert` with `element`, never `document/elements/create` on the widget (0.173.0).
- Rules (lessons.md):
  - Child titles follow `get_default_children_title()` ("Point %d"). Rows named by that pattern are renumbered.
  - Slots: a placeholder selector plus an editor view whose `attachBuffer` puts each child in its own slot.
  - Extra visual parts go beside the placeholder, never inside it (the editor inserts by index).
  - Old saved widgets that gain children: add them in the editor from a `run:after` listener on `document/elements/settings`, and let `print_child()` print nothing for a missing child.
  - Every repeater writes the same edit setting `activeItemIndex`; a handler cannot tell which repeater it was.
  - The editor's own handlers listen to `settings.on( 'change' )` for changes made by `$e.run`.

### Tabs `nested-tabs` — modules/nested-tabs/widgets/nested-tabs.php (class `NestedTabs`)
- What it is: tabs where each tab's content is a container. It is the upstream nested-tabs design kept as is.
- Settings:
  - **Tabs** section: Tabs Items (`Control_Nested_Repeater`: Title, Icon, Active Icon, CSS ID; default Tab #1 to #3), Direction (above, below, before, after; `selectors_dictionary` sets `--n-tabs-*` variables), Justify, Width, Align Title.
  - **Additional Settings**: Horizontal Scroll and Breakpoint.
  - Style: Tabs, Titles, Icon, Content. All colour sets have Normal, Hover and Active.
- Nested details: default children are 3 containers titled "Tab #%d" (`content_width: full`); placeholder `.e-n-tabs-content`; `get_initial_config()` adds `support_improved_repeaters`, `target_container .e-n-tabs-heading`, `node: button`.
- Drawn: `render()` plus `content_template()` and `content_template_single_repeater_item()` (JS template; `print_template()` also prints `tmpl-refraction-nested-tabs-content-single`). `print_child()` decorates each child through the `refraction/frontend/container/should_render` filter. Handler: `modules/nested-tabs/assets/js/frontend/handlers/nested-tabs.js`. Style `widget-nested-tabs`.
- `show_in_panel()` depends on the `container` experiment; the widget wrapper depends on `e_optimized_markup`.
- Pitfalls:
  - Solar and Phosphor icons were hidden on tabs until the fix (icons drawn as inline SVG; `refraction-tab-icon` colours).
  - Default hover colours must only apply when a control's condition is met (Global Color default lesson).
  - Dynamic Tabs is the Refraction-made tab widget (`dynamic-tabs.md`), not this one.

### Accordion `nested-accordion` — modules/nested-accordion/widgets/nested-accordion.php
- What it is: accordion items, each a container, drawn as `<details>` / `<summary>`.
- Settings: Layout (Items: Title and CSS ID; default Item #1 to #3; title position; icon and active icon; Title HTML tag; **FAQ Schema** which prints JSON-LD `FAQPage`); Interactions (default state, max items expanded, animation duration). Style: Item Box, Accordion, Content, Header (typography and colours per Normal, Hover, Active), Icon.
- Item Box (0.220.0), the `<details>` itself: Look `item_look` (class `rf-acc-look-card|panel` on the widget): apart (default, nothing changes on older pages), **Card** (each title and answer in one box) or **Panel** (one box around all, a line between). Background, border, shadow per Normal, Hover, Active (`item_*_{state}`), radius, padding, Space Between Cards (`item_gap`, which takes over from Space between Items), panel background, border, shadow, radius, padding, line. Card and Panel set the title's and the answer's default border to 0 and give both paddings, as light as one class so every setting wins. An answer as a box inside the card: Item Box padding plus a Content background and radius.
- Numbers `item_numbers` (01, 02, a CSS counter on the title's `::before`, no template change) with their own Style section; icon box: background per state, Room Around The Icon, Icon Box Radius.
- The open and close movement ends at title + title space + answer + the item's own padding and border (`getItemFrame()`); duration 0 for reduced motion.
- Heading titles (0.232.0): `title_tag` H1 to H6 puts the site's `.refraction-kit-N h3` rules on the title's words, so Typography and the three Colors are written on the words themselves (`title_selector()`); with none set, the site's heading color and size show. Class `rf-acc-tag-h3`: Hover and Active fall back to Normal.
- Content Padding (0.232.0) is over a container's default and under an item's own. `own-padding.js` shows `content_padding_same` ("Use this for all") while an item has its own.
- Check: `scripts/check-accordion-title.mjs` (titles as headings, Content Padding), `scripts/check-accordion-item.mjs`, `check-edit-and-site.mjs --preset boxes` (with Marquee and Image Stack).
- Nested details: default children "item #%d"; placeholder `.e-n-accordion`; container placeholder `.e-n-accordion-item`; config `support_improved_repeaters`, `target_container .e-n-accordion`, `node details`, `is_interlaced true`.
- Drawn: `render()` and JS template; `print_child()` adds `role="region"` and `aria-labelledby`. Handlers: `nested-accordion.js` and `nested-accordion-title-keyboard-handler.js`.
- Pitfall: Dynamic Tabs (not this widget) as an accordion once closed the open tab when a widget inside it was selected; an "ask for the open item" must never close it.

### Nested Carousel `refraction-nested-carousel` — modules/nested-carousel/widgets/nested-carousel.php
- What it is: every slide is a container, on the shared Swiper.
- Settings: **Slides** (repeater `slides`: Title, default Slide #1 to #3; Accessible name); **Carousel** (Slides to show, Spacing (per device), Effect slide or fade, Direction horizontal or vertical with Height, Speed, Loop, Autoplay with speed and pause on hover, Arrows, Pagination (bullets, fraction, progress), Lazy slides). Style: Arrows (size, colour, background, placement), Pagination (dot colours and size; the same Color and Active color paint the "1 / 4" count and the progress line).
- **0.167.0: back to its first version at the owner's request.** The Stack effect, Slide Titles, extra arrow and bullet styles and the settings categories were removed. A saved `effect: stack` falls back to slide (`Carousel_Logic::sanitize()`).
- Nested details: children are `Slide #n` containers; placeholder `.swiper-wrapper`. Script `swiper`, styles `e-swiper` and `widget-nested-carousel`. `is_dynamic_content()` is true.
- Drawn: `render()` decorates only the slide's own container through the `should_render` filter (`swiper-slide`, `role=group`, "n / total - title") and prints arrows, pagination and an autoplay pause button; a JS `content_template()` for the editor. Handler `nested-carousel.js`; editor `nested-carousel.js`.
- Accessibility: region with `aria-roledescription="carousel"`, out-of-view slides are `inert`, no autoplay with reduced motion.
- Limits: loop rewinds (no slide clones); slides out of view use `content-visibility: auto`. The Swiper is rebuilt in the editor on add, remove, duplicate or move, and built when its box first has a size (tabs, dropdowns and panels work).
- Pitfall: slides stayed together with their settings after reordering (fixed; the readme notes the bug about slides swapping content).

### Mega Menu `refraction-mega-menu` — modules/mega-menu/widgets/mega-menu.php
- On a phone or tablet (0.217.0) the dropdown's Width and Align To Item don't apply: it is as wide as the list. Theme button colors don't paint the menu. Guard: `scripts/check-mega-menu-phone.mjs`.
- Stacked list beside a logo (0.218.0): when the closed menu shares its row (or is narrower than three quarters of the screen), the handler (`placeUnderBar()`) opens the list under the nearest container, screen wide, over the page; a menu with the row to itself still opens in place and pushes. Close button color: `close_color`. In a header the closed menu takes "Text, Menu And Icon Color" (`Header_Look`); the menu's own Hover and Current colors win.
- What it is: menu items that are links or open a dropdown made of a container with any widgets.
- Settings: **Menu** (Items repeater: Title, Item Type (link or dropdown), Link, Icon, CSS ID; Menu label; Layout horizontal or vertical; Items alignment); **Dropdown** (Trigger hover or click, Hover and Close delays, Dropdown Width (menu width, full, custom), Custom Width, Position, Show Indicator); **Mobile** (Breakpoint, Mobile Layout (stacked list or slide-in panel), Toggle Label). Style: Items, Dropdown, Indicator, toggle and mobile menu colours.
- The current page (`aria-current`) comes from `Tabbed Menu\Menu_Tree::is_page()`, which knows plain links (`?page_id=5`); tested in `scripts/test-tabbed-menu.php` (0.217.0).
- Nested details: default children are "Dropdown #%d" containers; the second default shows sample widgets in the code but `without_widgets()` strips them, so new Mega Menus start empty (0.177.3). Placeholder `.refraction-mm__list`; container placeholder `.refraction-mm__item`.
- Drawn: `render()` prints a `<nav>` with `data-*` options from `Mega_Menu_Logic::sanitize()`. Only dropdown items print their container, closed (`hidden`). `content_template()` shows the dropdown of the item selected in the panel. Handler `mega-menu.js`. `is_dynamic_content()` is true.
- Accessibility: arrow keys, Home and End; `aria-haspopup`, `aria-expanded`, `aria-controls`; `aria-current="page"`; focus leaving closes it.
- Phone: from the chosen breakpoint (stylesheet media queries, so custom breakpoints are honoured) items sit behind a toggle button as a stacked list or a slide-in panel with scrim, focus trap and scroll lock. Inside an Off-Canvas panel it is always the stacked list without a button.
- Shared parts: none; the toggle and close buttons are hand-drawn `<button>`s with `Icons::svg()`.

### Off-Canvas `refraction-off-canvas` — modules/off-canvas/widgets/off-canvas.php
- What it is: a panel holding any widgets that slides in from the left, right, top or bottom, opens centered, or pushes the page aside.
- Settings: **Panel** (Opens from, Mode overlay or push, Width, Height, Accessible name, Panel ID); **Trigger** (built-in button with text and hamburger icon, "Open from any element" CSS selector); **Behavior** (close button, close on overlay, Escape, lock page scroll, "Panel opens with", Duration). Style: Button, Panel, Overlay (colour and blur), Close button.
- Nested details: one default child, a locked container ("Off-canvas content", `content_width full`); there is no repeater. Placeholder `.refraction-offcanvas__content`; `get_initial_config()` adds `target_container .refraction-offcanvas__content`.
- Open from `#refraction-offcanvas:ID`; `window.refractionOffCanvas.open/close/isOpen`. The layer is `inert` and `aria-hidden` while closed; Tab is trapped; focus returns to the opener; scroll lock is counted for stacked panels. A link in a panel over the page that leads to a place on the same page closes it (`onPanelClick`); a pushing panel stays. Check: `check-sticky-jump.mjs`.
- Drawn: `render()` plus a JS `content_template()`; in the editor the panel shows open in the page flow. Handler `off-canvas.js`; logic `Off_Canvas_Logic`.
- Shared parts: none; the trigger button is hand-drawn (`trigger_html()`), listed as "Off-Canvas triggers" to convert. Remember the fixed layer: an ancestor with a CSS `transform` becomes its containing block.

---

## C. Floating Elements and Link in Bio (Refraction-adapted upstream code)

### Floating Bar CTA `floating-bars-var-1` — modules/floating-buttons/widgets/floating-bars-var-1.php
- What it is: a floating banner with icon, text, CTA link and close button. Extends `Base\Widget_Floating_Bars_Base`; renders through `Classes\Render\Floating_Bars_Core_Render`.
- Settings: Content tab Icon, Text, Link, Accessible Name, Pause and Play, Close Button; Headlines; Announcement; CTA Button (Type, Icon Position, Spacing, Normal and Hover colours, hover effect, border, corners, padding, **Button entrance**); Layout (Vertical Position, **Bar stays on screen (sticky)**); Responsive; its own Advanced tab `advanced-tab-floating-bars`. The catalog counts Content 9 / Style 208 / own Advanced 4.
- Parts: **the CTA button is hand-written** (not the Button part).
- Visibility: `show_in_panel()` is false. The widget is available only inside a Floating Elements document (document type `floating-buttons`, CPT `e-floating-buttons`, meta `_refraction_floating_elements_type`; conditions through `_refraction_conditions`, shown with the Theme Builder rules engine).
- Drawn: server; handler `floating-bars.js` plus `floatin-bar-dom.js` (class name is spelled that way in the filename).
- No check names it (catalog: "**none**").

### Single Chat `contact-buttons` — widgets/contact-buttons.php
- What it is: a chat-style contact launcher with a message bubble and links (base `Widget_Contact_Button_Base`, rendered by `Contact_Buttons_Core_Render`). Category `general`; `show_in_panel()` is false, so it is a Floating Elements widget only.
- Settings: Chat button (Platform, Icon, Notification Dot, Display Text, Call to Action Text, Profile Image, Active Dot); Message Bubble (Name, Message, Time format, Typing Animation); contact links (Email, Subject, Message, Number, Username, Link, Location, Action); Button entrance and its duration; Chat button hover effect; the hover control `hover_animation_contact_buttons`; its own Advanced tab `advanced-tab-floating-buttons`. Content 23 / Style 190.
- Click tracking: `wp_ajax_refraction_send_clicks` writes `_refraction_click_tracking`.
- Drawn: server; handler `contact-buttons.js`.
- Parts: none. Buttons and links are hand-built.

### Minimalist `link-in-bio` — modules/link-in-bio/widgets/link-in-bio.php
- What it is: the only Link in Bio layout (the upstream variants 2 to 7 are not registered; only `Link_In_Bio` is in `get_widgets()`): an image, a bio, up to 4 CTA links and up to 5 icons. Title "Minimalist".
- Base: `Base\Widget_Link_In_Bio_Base` with `Shared_Widget_Controls_Trait`; `get_configuration()` is a per-variant array (defaults, icon platform groups with `limit => 5`). Category `link-in-bio` (title "Link In Bio", `hideIfEmpty`, registered in `includes/managers/elements.php`).
- Settings: Identity (profile or cover image), Bio (title, description), Image links, CTA links, Icons (platform groups); Style: Identity, Bio, CTAs (type, colours, borders), Icons, Background. Content 14 / Style 224.
- Drawn: server through `Classes\Render\Core_Render` (`render-base.php` holds the markup builders). No JS. Style handles `widget-link-in-bio` and `widget-link-in-bio-base` (the others are registered but unused).
- Parts: none; CTAs are hand-built. No check script names it.
- Pitfall: its CSS and markup use upstream class prefixes; it sets `WIDGET_HAS_CUSTOM_BREAKPOINTS`.

---

## D. Shapes, forms and migration

### Text Path `text-path` — modules/shapes/widgets/text-path.php (class `TextPath`)
- What it is: text along an SVG path (wave, arc, circle, line, oval, spiral, or custom SVG). Title "Text Path", icon `rficon-wordart`.
- Settings: Text Path (Text, Path Type, SVG, Link, Alignment, Text Direction, Show Path). Style: Text Path (Size, Rotate, Text typography and stroke, Word Spacing, Normal and Hover colour, Hover Animation, Transition Duration), Path (colour, stroke colour and width for Normal and Hover). Content 14 / Style 68.
- Paths: `Shapes\Module::get_paths()` and `get_path_url()` read `assets/svg-paths/<name>.svg`.
- Drawn: server `render()`; the handler `modules/shapes/assets/js/frontend/handlers/text-path.js` is attached by the module's own `frontend.js` (`attachHandler( 'text-path', ... )`), not by `elements-handlers-manager.js`. Style `widget-text-path`.
- Parts: none. No check script names it.

### Form `refraction-form` — modules/forms/widgets/form.php
- What it is: the classic forms widget, with email, redirect, webhook and Collect Submissions actions. It is **separate from the Form Builder module** (`modules/form-builder`).
- Settings: Form Fields (`form_name`, repeater of 18 field types: text, email, textarea, url, tel, number, select, radio, checkbox, acceptance, date, time, file, password, html, hidden, step, honeypot; options one per line as `Label|value`; width options 20% to 100%); **Submit Button** (Text, Size, Column Width, Alignment, Icon, Icon Position, Spacing); Steps; Actions After Submit (repeater, hidden in the panel for other types); Messages and Spam Protection; Style: Form, Labels, Fields, Buttons, Messages, Steps. Content 27 / Style 120.
- Drawn: server render, `is_dynamic_content()` is true. Script and style depend on `refraction-forms` (`modules/forms/assets/js/frontend.js`). Without JavaScript it posts normally.
- Switchers store `'true'` (`return_value => 'true'`), not `'yes'`; anything that sets them from outside (Ask Claude, imports) must map "on" spellings.
- Parts: **the submit button is hand-built** (text, size, icon, Normal and Hover colours, border, radius, shadow, padding); the Form Builder's buttons are the ones listed as "to convert".
- Module classes: submit handler, validator, schema, mail builder, spam guard, rate limiter, captcha (reCAPTCHA, hCaptcha, Turnstile with the user's own keys), upload policy, submissions repository and admin page. Details in `forms.md`.
- Checks: `check-forms.mjs`, `test-forms.php`, `test-migration.php`.
- Pitfalls: pages from a long page cache keep their nonce and time token; uploads are kept only with Collect Submissions; fields are re-read from the saved document on the server on submit.

### Login `refraction-login` — modules/forms/widgets/login.php
- What it is: username or email and password sign-in, with a logged-in state, using `wp_signon()`, a nonce, one generic error, an attempt limit (10 per 15 minutes) and validated redirects.
- Settings: Login Form (labels and placeholders, Labels switch, Button Text, Remember Me, Lost Password, Register Link (only when "Anyone can register" is on), Redirect After Login, Error Message, Show Logged-in State). Style: Form, Fields, Button (typography, text, background and hover background, radius, full width). Content 17 / Style 85.
- Drawn: server, `is_dynamic_content()` is true. Shares the `refraction-forms` script and style and the form's CSS classes. Parts: none (the button style is a short hand-written set).

### Login And Registration `refraction-login-register` — modules/login-register/widgets/login-register.php
- What it is: sign in, create an account, forgotten and new password on the site's own page; eight layouts, on the page, in a popup or a drawer; ten transitions. Full notes: `../login-register.md`.
- Files: `base/controls.php` (settings), `base/screens.php` (markup), `classes/account.php` (what the forms ask), `classes/fields.php` (boxes and where answers are kept), `classes/confirm.php` (confirm by email). Style and script `login-register`; class prefix `rf-la`.
- Drawn: server, `is_dynamic_content()` is true. Texts are bound in Edit Mode, except hidden labels (they are placeholders) and titles with {name}.
- Parts: Button (`btn`, `pnl`, `opn`), Heading (`ttl`, style only).
- Google and Facebook (0.205.0): Content > Google And Facebook (`social`, `social_screens`, `social_place`, `social_layout`, `social_look`, texts, `finish_*`), Style > Google And Facebook and the button part `soc`. Keys are for the whole site, in Refraction > Social Sign-In (`classes/keys-screen.php`); the way there and back is `classes/social.php`. Buttons are real submits in a form of their own beside the widget's form.
- Checks: `check-social-login.mjs` (Google and Facebook, against pretend ones), `check-login-register.mjs` (parts server, browser, editor), `check-edit-and-site.mjs --preset login-register`.

### Template `refraction-template` — modules/migration/widgets/template.php
- What it is: shows a saved template (a section, container or page) by id. Editing the template changes every place that shows it. This is also the target of converted Elementor global and template widgets, and of the `[refraction-template id="..."]` shortcode.
- Settings: only `template_id` (a `SELECT2` listing up to 300 saved `refraction_library` posts, skipping the types kit, header, footer, single, archive, search-results, error-404, popup and loop-item). Content 1 / Style 40 (common).
- Drawn: server, `Migration\Module::template( $id )`. In edit mode with no choice it shows an editor hint (`rf-ed rf-ed-hint`).
- Migration module (no other widgets): `classes/converter.php` (pure, tested by `scripts/test-migration.php`), `importer.php`, `upstream.php` (Elementor names assembled from parts so the rename script leaves them alone), `site-options.php` (`Site_Options::NAMES` copies Settings page options to their `refraction_*` twins; add a name there when a Settings page option also exists in Elementor), `admin.php`. A widget with no Refraction version becomes an HTML widget. Details in `migration.md`.

---

## Patterns in this group

**Base classes**
- `Widget_Base` is the root. Pro widgets extend `Pro_Widget` (Advanced category, no inner wrapper, cacheable by default, shared section and style helpers, `button_part()`).
- Nested widgets extend `Widget_Nested_Base` (children are real containers, their rows are a `Control_Nested_Repeater` list, and the editor keeps rows and containers in step). Hotspot is the one pro widget that does this.
- Floating Elements, Link in Bio and Text Path (upstream-derived) use their own bases or `Widget_Base` directly, with a render-strategy class split.
- Forms and Login extend `Widget_Base` directly and share a stylesheet.

**How nested widgets are built**
- A repeater control lists items. Each row gets a **locked** child container, created by the editor hook `document/repeater/insert--nested-repeater-create-container`.
- The widget declares the defaults, the title pattern and the placeholder selectors.
- `render()` prints children with `print_child()`, decorating only the item's own container through the `refraction/frontend/container/should_render` filter (Mega Menu, Carousel, Accordion, Tabs).
- The editor view mirrors the markup (`content_template()`; Tabs, Accordion and Hotspot also print a `...-content-single` template).
- New items are empty containers (`without_widgets()`); copy-in behaviour is opt-in (`new_items_like_defaults()`, `get_new_item_elements()`, `get_default_role_elements()`).
- Items added later, copies and pastes get a fresh id and a title. Paste goes through `document/repeater/insert`.
- Off-Canvas is the single-child variant with no repeater.

**How buttons are reused**
- The rule: a widget's button is the Button widget through `Part_Controls` and `Part_Render`. Pro widgets use `button_part()` and `render_button_part()`, with `exclude` when the item has its own text and link (Slides), `settings_renames()` and `button_style_renames()` for old saved names, and `Part_Controls::style_depends( 'button' )`.
- Only Call to Action, Flip Box, Price Table and Slides (two) use it. Everything else in this review still hand-writes its button: Nav Menu panel buttons and toggle, Mega Menu toggle, Off-Canvas trigger, Share Buttons, Blockquote tweet, Gallery filters, Form submit, Login button, Floating Bar CTA, Single Chat and Link in Bio CTAs. A new widget should not copy those; use a part.
- Hover looks that work on phones: put the default in `@media (hover: hover)` and keep `:focus-visible` outside it.

**Pitfalls to remember (full list: `lessons.md`)**
- Each widget needs its own CSS prefix. Two widgets styling the same class break each other because the editor loads every widget's CSS (Ring Diagram vs Record Details); run `node scripts/check-css-collisions.mjs`.
- `is_dynamic_content()` and similar methods run on the type instance with no settings: return a default when `$this->is_type_instance()`.
- A `render()` that prints nothing leaves the widget out of the page entirely.
- Do not hook with a non-static closure inside `register_controls()`. Never `exclude` a core Button setting just because it is awkward; make it work.
- Nested widget items must be locked containers. Never call `get_elements_data()` from `refraction/document/after_save`.
- A setting must show in Edit Mode as soon as it is chosen (`content_template()` carrying the same data, or the server re-render).
- Every new widget needs: `Module::get_widgets()` and `get_style_names()` entries, a handler line in `elements-handlers-manager.js`, SCSS registered in `scss-build.mjs`, JS in `entries.mjs`, a `check-*.mjs` that checks desktop and phone (390 px, no horizontal overflow, touch), and a regenerated `widget-settings-map.md`.
- The widget set and default sample texts must stay neutral ("Item 1", "Click here").

**Files essential to understand this group**
- `/home/user/refraction/modules/pro-widgets/base/pro-widget.php`
- `/home/user/refraction/modules/pro-widgets/base/carousel-kit.php`
- `/home/user/refraction/modules/pro-widgets/module.php`
- `/home/user/refraction/modules/pro-widgets/widgets/slides.php`
- `/home/user/refraction/modules/pro-widgets/widgets/call-to-action.php`
- `/home/user/refraction/modules/pro-widgets/widgets/hotspot.php`
- `/home/user/refraction/modules/pro-widgets/widgets/nav-menu.php`
- `/home/user/refraction/modules/nested-elements/base/widget-nested-base.php`
- `/home/user/refraction/modules/nested-elements/assets/js/editor/nested-repeater/hooks/data/document/repeater/insert/nested-repeater-create-container.js`
- `/home/user/refraction/modules/nested-carousel/widgets/nested-carousel.php`
- `/home/user/refraction/modules/mega-menu/widgets/mega-menu.php`
- `/home/user/refraction/modules/off-canvas/widgets/off-canvas.php`
- `/home/user/refraction/docs/refraction/{shared-parts,lessons,pro-widgets,pro-widgets-2,nested,nav-menu-effects,widget-catalog,widget-settings-map}.md`
