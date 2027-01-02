# Content Text widget (0.186.0-ui.3)

Owner's request: a text widget that keeps the page's elements down. It starts with a **Heading** and a **Description**;
**Add element** asks which element to add: **Sub Heading**, **Description**, **Text Editor**, **Icon List** (or another
**Heading**). The elements are rows of one repeater, so they can be dragged into any order.

Files: `modules/content-text/` (module, `widgets/content-text.php`, `assets/js/editor.js` for the Add element menu,
`assets/scss/frontend.scss`, `assets/scss/editor.scss`). Check: `scripts/check-content-text.mjs`.

## Fewer elements

The widget has no inner wrapper (`has_widget_inner_wrapper()` false) and each element is printed straight into it, one
element each: `<h2>`, `<h4>`, `<p>`, `<div>` (rich text), `<ul>` (one `<li>` per line). Two Heading widgets and a Text
Editor are three widget wrappers plus their contents; here they are one widget.

## Settings

| Tab | Section | Settings |
| --- | --- | --- |
| Content | Content | Elements (repeater): Element (type), Text, HTML Tag (Auto: Heading H2, Sub Heading H4), Link (headings and Icon List items), Icon (Icon List), Space Above (per screen size); an Icon List row also has Layout, Apply Link On, Icon View and Shape (0.232.0) |
| Content | Layout | Alignment, Space between elements (14 / 12 / 10 px), Text width |
| Content | Paragraph | the Text Editor's Columns and Columns Gap (part `ds`, 0.192.0) |
| Style | Heading, Sub Heading | the Heading widget's Style settings (shared part `hd`, `sh`; Alignment is Layout's) |
| Style | Paragraph, Text Editor | the Text Editor widget's Style settings (shared part `ds`, `tx`) |
| Style | Icon List, Icon List Icon, Icon List Text | the Icon List widget's List, Icon and Text settings (part `li`, 0.192.0): Space Between, Divider; Icon Color Normal / Hover, Size, Gap, alignment; Typography, Shadow, Text Color Normal / Hover |

Each element carries its part's class (`rf-part-hd`...), so the core widgets' selectors aim at it (`root` in
`Part_Controls`, see `shared-parts.md`). The editor renders the widget on the server (no `content_template`), so Edit
Mode shows exactly the site's markup; style settings apply live.

## Phones

Every element is a block that wraps; the gap gets smaller on tablet and phone; list lines wrap beside their icon.
Checked at 390 px (no horizontal overflow).

## Content widget (0.190.0, removed in 0.192.0)

0.190.0 added a second widget, Content (`content-blocks`): empty to start, with a Select (Heading, Paragraph, Icon
List) and an Add Content button above the list. At the owner's word it was removed in 0.192.0 and its ideas moved to
Content Text (Add Content under the list, Paragraph as the name of the Description element). A page saved with a
Content widget no longer shows it.

## Icon List items and the core settings (0.192.0)

Owner's request: each Icon List with a Link, every element with its core widget's settings (Normal and Hover), and
Add Content under the Elements list; on Content Text, the Content widget removed.

- **One row, one item.** An Icon List row has the core Icon List item's settings: Text (`lines`, now a one-line text),
  Icon and Link. Rows next to each other print as one `<ul>` (render() gathers them; `list_items()` / `list_html()`),
  so a list of three is three rows and still one list. A text saved with several lines (0.186.0-ui.3 to 0.191.0) shows
  one item a line, each with the row's icon and link.
- **Core markup and settings.** The list is the core Icon List's markup (`refraction-icon-list-items`,
  `refraction-icon-list-item`, `refraction-icon-list-icon`, `refraction-icon-list-text`, the `<a>` inside the item) with
  the part class `rf-part-li` on the `<ul>`, and the widget loads `widget-icon-list`. `Part_Controls::add( 'icon-list',
  'li' )` brings Content > Icon List (Layout, Apply Link On; their classes go on the `<ul>` with
  `Part_Controls::classes()`) and Style > Icon List / Icon List Icon / Icon List Text. Left out only Alignment (Layout > Alignment does it)
  and the core repeater (the rows are the items). 0.192.0 also left out Icon View, Shape and Icon Animation; that was
  wrong and 0.192.1 put them back (below).
- **Old settings carry over**: `migrate_settings()` renames `list_space`, `list_icon_color`, `list_icon_size`,
  `list_icon_gap`, `list_text_color`, `list_typography*` to the `li_` names (`Content_Text::RENAMES`).
- **Paragraph**: the Description element is called Paragraph (still `description` in the saved data, a `<p>`), and
  `register_paragraph_columns()` adds the Text Editor's Columns and Columns Gap (part `ds`; its other content settings,
  the text itself and Drop Cap, are left out with `all_but()`).
- **Add Content**: the list's own button (was "Add element") reads Add Content, centred and solid under the elements
  (`rf-ctx-blocks`, editor.scss). `assets/js/editor.js` opens a menu of Heading, Sub Heading, Paragraph, Text Editor
  and Icon List and inserts the chosen one with its starting words (`document/repeater/insert`, one undo step).
- **Icon View, Shape and Icon Animation (0.192.1)**: Content > Icon List has the core Icon View (Default, Stacked,
  Framed) and Shape; Style > Icon List Icon has the stacked and framed colours, space around the icon, frame width,
  corners, and Icon Animation (Play, Duration, Delay Between Icons). Their classes go on the `<ul>`; the core
  stylesheet takes `ul.refraction-icon-list-items` as a host as well as the Icon List widget (`$rf-il-host`), each icon
  has `--i` (its place in its list) for the delay, and the `icon-box` handler, registered for `content-text.default`,
  starts "Once, when it comes into view" for each list. Known gaps still to build are listed as PENDING in
  `shared-parts-coverage.md`.
- The Icon List part's `root` is `refraction-icon-list-items` (the `<ul>`), so core selectors such as
  `.refraction-icon-list-items:not(.refraction-inline-items) .refraction-icon-list-item` (Space Between) reach it.

Check: `scripts/check-content-text-parts.mjs` (Add Content menu, rows, an Icon List row's Text / Icon / Link, one list
from rows, tel: link on the site and in the preview, Icon / Text colours and hover, Heading hover, old settings and
spacing, Paragraph columns, the core settings present, Normal and Hover tabs) and `scripts/check-content-text.mjs`.

## Read More and the icons' hover animation (0.203.0)

Owner's request: Icon List icons that move differently on hover than at rest; Read More / Learn More / View More to
show and hide the full text, a gradient on the cut text, and a button with style, animation and layout settings.

- **Content > Read More**: Show The Text, Cut After (lines, height, elements), End Of The Cut Text (fade or colors), Wording,
  Button Place, The Text Opens. Settings in `text-display.md`, "0.203.0: Read More". The first headings stay outside the cut;
  the rest is printed in `.rf-ctx-more` only when the text is cut, so other widgets keep their markup.
- **The button is the core Button** (part `rm`): Content > Read More Button (icon, size) and all of its Style settings.
- **Style > Icon List Icon > Hover**: Icon Animation On Hover, Play, Duration (`icon-box.md`, "0.203.0").
- **Style > Icon List Text > Hover**: Words On Hover (underline, nudge).
- Fixed: a gradient on any button drawn as a shared part had no colors.

Check: `scripts/check-read-more.mjs`.

## Each Icon List item its own look (0.232.0)

Owner's request: Space Above on Icon List items, the Icon List section's settings on each item, and Image Or Icon above
the Elements.

- **Rows**: `list_layout`, `list_link_click`, `list_icon_view`, `list_icon_shape` (`Content_Text::ROW_LIST`; labels and
  choices come from the core Icon List). The Content > Icon List section is gone. Colors, sizes and animation stay in
  Style, for all items; the ones for a view say so ("Stacked: Background", "Framed: Frame Width").
- **Layout is a list's**: rows next to each other with the same Layout are one `<ul>`; another Layout starts a new one.
- **The `<li>` is a host**: it carries `rf-part-li` and the core classes for its view, shape and link, and
  `icon-list.scss` takes it in `$rf-il-host`.
- **Space Above**: the first item moves its list (the `<ul>` has that row's class); a later item in a Default list gets a
  top margin in place of Space Between. In an Inline list only the first one's counts.
- **Saved pages**: `migrate_settings()` puts `li_view`, `li_link_click`, `li_icon_view`, `li_icon_shape` on the rows that
  have none of their own.
- Add Content > Icon List starts the new item like the last one.

Check: `scripts/check-content-text-rows.mjs`.
