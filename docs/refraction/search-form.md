# Search Form (0.236.0)

Widget `theme-search-form`, `modules/theme-builder/widgets/search-form.php`. It is a normal search form: without the
script, or when the site does not answer, Enter still opens the Search Results page.

## Settings

- **Layout**: Field then button, Field and button joined, Button inside the field, Icon inside the field, Only a line,
  Button under the field, Icon that opens the field, Icon that opens a full screen.
- **Look**: Plain, Rounded, Soft fill, Raised, Glass, Dark. A look sets CSS variables (`--sf-*`). Order: the widget's
  Style, then its look, then Site Settings, then the widget's start.
- **Button** is the Button widget's own settings (`btn`), with Button Shows (words, icon, both, none).
- **Results While Typing**: off until turned on. How many, from how many letters, list / list with lines / cards with
  columns per screen size, grouped by kind, image, kind, date, excerpt, price, the typed words marked, the message when
  nothing is found, the link to all results.
- **Searches To Try**: one on each line, in the dropdown before typing or always under the field.
- **Style**: Layout, Input (normal and while typing), Button, Full Screen, Dropdown, Results, Result Image, Link And
  Message, Searches To Try.

## How it works

- `Live_Search` (`classes/live-search.php`) makes the rows, for Edit Mode and for `GET refraction/v1/live-search`. Anybody
  may ask, so it answers only with what the site's own search shows a visitor: published, no password, kinds not left
  out of search, no products hidden from search. At most 20 rows; words up to 100 letters. Do not loosen this.
  Filter: `refraction/search_form/live_query`.
- The script waits 220 ms, drops the older question, keeps answers for the visit, and keeps the panel on the screen.
  Arrow keys, Enter and Escape work (combobox). The full screen is a native `<dialog>`.
- Edit Mode draws the panel open with the newest content. "Show Them While Editing" turns that off.

Check: `scripts/check-search-form.mjs`.
