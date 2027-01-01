# Pitfalls in Refraction

- **Group settings need their switch.** `background_background: "classic"`, `typography_typography: "custom"`,
  `border_border: "solid"`. Without it the values are saved and nothing shows.
- **The phone values hold up to the site's `mobile` width** (`get_site` > `breakpoints`, often 768) and the tablet ones up to
  `tablet` (often 1024). A picture height that suits 390 crops the picture at 768: look at both.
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
