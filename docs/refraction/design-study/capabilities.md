# What Refraction can do (capability atlas)

The study's map of Refraction's features that make a page memorable, with the settings Ask Claude uses and what each is good for. Read it before designing; the design guide (`modules/ask-claude/classes/design-guide.php`) carries the short version into every prompt. Everything here is built in and works offline.

## Whole-page experiences (Ask Claude: `page_settings` of a whole-page answer, since 0.65.0)

| Feature | Settings | Good for |
| --- | --- | --- |
| Pages side by side | `rf_hp` `slide` (pages slide in from the right, with parallax depth, arrows, a big page number and a progress line) or `book` (pages turn over like a book); `rf_hp_speed`, `rf_hp_counter` (number, fraction, none), `rf_hp_counter_prefix` (`*`), `rf_hp_loop`, `rf_hp_phone` (rotate, stack, ask), `rf_hp_accent` | Portfolios, tours, menus, annual reports: each top-level container becomes a full screen |
| Loading screen | `rf_loader` `yes`, `rf_loader_style` (bar, spinner, counter), `rf_loader_exit` (fade, slide, split), `rf_loader_logo` (site, text, image), colours `rf_loader_bg` / `_color` / `_accent` / `_accent_2` | Launches and landing pages with heavy imagery |
| Canvas template | `template` `refraction_canvas` | Landing pages without the theme's header and footer |
| Page transitions, site cursor | Site Settings > Motion & Cursor (not set by Ask Claude) | Whole sites |

## Section showpieces

| Feature | Where | Good for |
| --- | --- | --- |
| Scroll doors | Container `rf_door`: slide, slide-right, lift, push, cover-left, cover-right, left, right, split, book, cube, zoom, zoom-out, fade, circle; `rf_door_hold`, `rf_door_length`, `rf_door_ease`, `rf_door_corners`, `rf_door_shade_strength`, `rf_door_angle`, `rf_door_shade`, `rf_door_phones` | One full-screen statement that opens onto the next section |
| Live Background | Any container, `rf_live`: `soft`, `silk`, `fog`, `waves`, `particles`, `petals` (cherry blossom), `snow` (Christmas, winter), `lines`, `lights`, `drops`; glass and metal: `fluted`, `glass`, `holo`, `metal`, `mesh`, `folds`, `heatmap`; light: `rays`, `caustics`, `aurora`, `stars`, `bokeh`, `orbs`; print: `riso`, `halftone`, `dots`, `ascii`, `pixels`, `topo`, `shimmer`; `smoke`; `rf_live_ground: 0` draws only the marks; the same settings work in the page's own settings, behind the whole page; `rf_live_palette` (`lagoon`, `dusk`, `ember`, `meadow`, `candy`, `ice`, `ink`, `site`, or `custom` with `rf_live_c1`-`rf_live_c4`); `rf_live_where: edges` keeps it calm behind text | One section that sets the mood: a hero, a closing call to action. One per page, and check the text's contrast over it |
| 3D Product Viewer | `product-viewer` widget (sample chair or an uploaded .glb): visitors turn and zoom it, points on it open a card with title, text and button; starting view, light, full window | One product worth a close look: furniture, shoes, devices, tools |
| 3D Build Scene | `build-scene` widget (sample house or an uploaded .glb), stages with captions, pinned while scrolling | Architecture, products, vehicles, "how it is made" |
| Scroll Sequence | `scroll-sequence` (a video or frames played by the scroll) | Product turntables, journeys |
| Timed Slides | `refraction-timed-slides` with many transitions and cards of the next slides | Destinations, tours, collections |
| Phone Showcase | `refraction-phone-showcase`: steps beside a phone that changes screen, floating cards, store buttons | Apps, booking flows |
| Card stack | Image / Image Box `rf_stack`: fan, deck, carousel, shuffle, with `rf_stack_images`, glow, reflection | Places, products, rooms to browse |
| Marquee | `refraction-marquee`: text, icons or logos, tilt, two rows, speeds up with the scroll | Services, places, client logos |
| Text Effects: 36 ways to move one to three words of a heading (drawn circle, word wheel, edits, scroll fill, letters that answer the pointer), and a button that copies text | `refraction-text-effects`: `effect`, `hd_title`, `text`, `text_after`, `play`, `accent` | The one signature moment of a hero, a promo code to copy |
| Accordion Panels: an accordion as wide pictures, cards, full-height chapters, quotes or rows; the open panel grows and its words come in | `refraction-accordion-panels`: `look` (pictures, features, chapters, quotes, rows), `items` (`item_title`, `subtitle`, `text`, `image`, `video`, `panel_color`, `panel_text`), `open_with`, `hover_effect` | Destinations, services, a story in parts, reviews, questions with pictures |
| Scroll Gallery: pictures or videos move round a text while the page waits: they circle in, one grows until it fills the screen, they orbit and leave, cross the screen, or grow at their own speed | `refraction-scroll-gallery`: `move` (gather, grid, orbit, diagonal, trio), `items` (`image`, `image_alt`, `video`, `link`), one child container for the text, `length`, `ring`, `turn`, `text_place`, `show_mobile`, `still_on` | A place, a portfolio, a collection, a closing call to action |
| Scroll Container: the same movements with a container of any widgets in each place; where they do not fit they come one after another | `refraction-scroll-container`: `move`, `items` (`item_title`, `role` "middle" for the words, `own_size`) with one child container per row in the same order, `box_background` / `box_color`, `round`, `box_padding`, `ratio` ("auto" = as tall as its content) | Steps, services, people, prices |
| Hotspot, Flip Box, Animated Headline, Lottie, Text Path | The widgets of the same names | Explaining a picture, reveals, playful headings |
| Floating gallery | Images with `_position` absolute, `_offset_x/_y` in %, `rf_mouse_track`, `rf_scroll_preset` around a centred heading | A hero that feels alive without video |
| Typographic index | Link rows (container `html_tag` a) with big light headings and a hairline under each | Lists of projects, tours, rooms, services |
| Dashboard | `refraction-chart`, `refraction-data-table`, `refraction-stat-card` with Dynamic Tags | Reports, impact pages, members' areas |

## Newer showpieces and working parts (up to 0.216.0; look their settings up first)

- **Flip Book** (`refraction-flip-book`): pages that turn, from containers or a PDF. **Showcase Wheel**, **Focus Stack**, **Pin Board**, **Before and After**, **Connector** (an arrow between two elements).
- **Device Showcase** and **Floating Container**: screens and containers that float, orbit or fly in, set per screen size.
- **Dynamic Tabs**, **Dynamic Container** (a grid that becomes a swiped row on phones), **Content Text**, **Blog Posts**, **Tabbed Menu**, **Login And Registration**, **Animated Button**, **Dual Button** (two buttons as one pair: joined, a slanted cut, a ticket, a highlight that slides over, app badges, "or" between).
- **Glass** (`rf_glass`) on a menu bar or on controls over a picture; gradients that turn on a phone (`background_gradient_angle_mobile`).
- **Accordion** as cards or one panel (`item_look`), with numbers (`item_numbers`); **Marquee** with names under the pictures (`image_names`) and a pause button; **Copy Button** (`rf_copy`) for designs people may take.
- **Live Background** (`rf_live`) on a container or the whole page; **page scrolling** (`rf_page_scroll` smooth, sections, snap).
- **Headers**: containers with a look at the top and one when scrolled (`rf_onscroll_top_*`, `rf_onscroll_scrolled_*`).

## Element motion and interaction (any widget or container, Advanced tab)

- **Grows with the scroll** (containers): `rf_grow` "edges" (a picture section widens to the screen's edges) or "fill" (the page waits while it fills the screen), with `rf_grow_width`, `rf_grow_height`, `rf_grow_corners`, `rf_grow_around`, `rf_grow_text`. Needs a background; once per page.
- **Reveal**: `rf_reveal` (fade-up, zoom-in, blur, rise, wipes...), `rf_reveal_text` lines / words / chars with an effect (mask), `rf_reveal_children` one after another, `rf_reveal_trigger` scroll (scrubbed with the scroll).
- **Parallax and scroll effects**: `rf_scroll_preset` far, mid, near, float, drift-left, drift-right, depth, or each effect on its own; `rf_scroll_devices` to keep it off phones.
- **Mouse**: `rf_mouse_track`, `rf_mouse_tilt`; **Magnetic** `rf_magnetic`; **Cursor word** `rf_cursor_label`.
- **Sticky**: `rf_sticky` top with `rf_sticky_parent` for a column that stays while its neighbour scrolls.
- **Two-tone headings**: `rf_dual` with marks (marker, underline, round, block) that draw in, or a gradient fill.
- **Icon animations** (Icon Box): `icons_animation` pulse, float, bounce... on loop, hover or view.

## Content that stays live

- **Dynamic Tags** on texts, numbers, links and images (site statistics, post fields, ACF-like fields).
- **Posts / Loop Grid / Loop Carousel**: the latest posts or any query, with a Loop Item template.
- **Forms**: multi-step forms with choice cards, signatures, payments; **Events**: calendar, lists, tickets.
- **Popups, Off-Canvas, Mega Menu**: triggered layers for offers, menus and details.

## Combinations that surprise

- **Story pages**: `rf_hp` slide + a `rf_reveal_text` heading on each page + a page number prefix `*`: a magazine-like story without a single line of code.
- **Opening act**: a loading screen (counter, split) that reveals a floating gallery hero.
- **Door to detail**: a scroll door (book) with one statement, opening onto a typographic index of the things it promised.
- **App moment**: a phone showcase whose steps use real screenshots, followed by a marquee of what the app does.
- **Live proof**: stat cards fed by Dynamic Tags (site statistics) next to a chart of the same numbers.
