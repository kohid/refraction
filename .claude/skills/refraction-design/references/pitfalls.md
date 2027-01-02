# Pitfalls in Refraction

- **Group settings need their switch.** `background_background: "classic"`, `typography_typography: "custom"`,
  `border_border: "solid"`. Without it the values are saved and nothing shows.
- **The phone values hold up to the site's `mobile` width** (`get_site` > `breakpoints`, often 768) and the tablet ones up to
  `tablet` (often 1024). A picture height that suits 390 crops the picture at 768: look at both.
- **Global colors**: `"__globals__": { "title_color": "globals/colors?id=primary" }` in the element's settings, with an id from
  `get_site`. A plain hex never follows Site Settings. Check that the site's colors can be read where you put them: the
  Text color is used by default, and a site nobody has set up can have a pale one.
- **Fonts**: a heading or text without `typography_font_family` already has the site's font, also when you set its size with
  `typography_typography: "custom"`. Naming a family cuts it off from Site Settings. A whole global font is
  `"typography_typography": "globals/typography?id=primary"` inside `__globals__`; then give no size of your own.
- **Screen sizes go down**: a size without its own value takes the next larger one's. Usually `tablet` 1024, `mobile_extra`
  820, `mobile` 768, `phone_lg` 480, `phone_md` 430, `phone_sm` 393, `phone_xs` 375. Most rows need `_tablet` and
  `_mobile`; add `_phone_lg` where 768 and a phone want different things (picture heights, big headings, columns).
- **Ids.** A choice listed as `12=Summer card` takes `12`. Names of things: `list_content`.
- **A grid container has two rows by default.** One row of cards: `grid_rows_grid` 1 fr (also `_mobile`), or an empty
  band stays under it.
- **Cards**: one `image-box` or `icon-box`, not four widgets in a container. A page holds 600 elements, 8 levels deep.
- **Icons**: `list_icons`. Font Awesome needs the full class (`fas fa-phone`). An icon that is a link needs `link_name`.
- **Overlay over a photo**: text covers the whole picture on a phone, so an overlay that is clear on one side fails
  there. Keep its light end at about 0.35.
- **Parallax** on a picture above a heading can cover the heading on a phone: `rf_scroll_devices` desktop and tablet.
- **Rotating headline words** must fit on one line at 390px.
- **Accordion `item_look: "card"`** draws only what you set: also `item_background_normal_*` and `item_border_normal_*`.
- **Glass** is for bars and controls over a picture, not behind long text.
- **Pages side by side** (`rf_hp`): each page fits one screen, also a phone held sideways.
- **A shape divider is white** unless its color is set to the neighbour's.
- **URL settings take real addresses.** A placeholder link is `#contact`, named in the hand-over.
- **Raw HTML, code and shortcodes are refused.** There is a widget for it, or it is left out and said.
- **Preview links change with every save** and open without signing in: use the newest, do not post them in public.
- **A busy host** answers 500: one request at a time.
- **A converted site** (`get_site` > `origin`) carries older settings: `copy_page` and change, do not rebuild blind.
- **Scroll Sequence inside a container with Overflow Hidden** does not pin and leaves a blank screen: set the container's `overflow` to `''`.
- **Sections that wait while you scroll** (Scroll Gallery, `rf_grow` `fill`, Scroll Sequence): none may be inside Overflow Hidden. Look at
  the start, the middle and the end of each; look.mjs saves those (`<width>-pinned-...`) and lists a title that a fixed header covers.
- **Scroll Gallery `gather`** shows no picture at its start: never the first section. `grid` has holes with fewer than nine pictures.
  Under a fixed header give `trio` an `edge` of 112, 92 on a phone.
- **Accordion Panels and Content Text on a dark page** use the site's Text color until you set theirs (`text_color`, `item_color`,
  `subtitle_color`, `number_color`; Content Text `ds_text_color`, `tx_text_color`).
- **`flex_grow` on a container does nothing**: an element that should take the rest of the room has `_flex_size: "grow"`.
- **Price Table `currency_symbol`** is a name (`dollar`, `peso`, `euro`), not the sign. `$` is ignored.
- **A picture of a section goes stale**: after changing a section, capture its thumbnail again on every page that shows it, and search the pictures too, not only the text, for `[Price]`.
- **Device Showcase cards on a tablet** overlap when `card_motion_tablet` is `none` and both keep the default place: `layout_tablet: "stack"`. On a desktop leave room above and below the device for cards that go round it.
