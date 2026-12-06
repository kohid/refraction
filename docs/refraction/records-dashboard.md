# Records Dashboard (0.129.0)

Widgets for building a page where people work with Form Builder records (bookings, orders, enquiries): a menu on the
left, a table of records in the middle, and the chosen record's details on the right. They live in their own
**Records** category in the editor panel, offered only while a **Dashboard** template is edited (0.168.0, see
`dashboard-pages.md`). Module: `modules/records-dashboard`.

Records come from a collection made in **Refraction > Builder** (or from a Form page). A plugin that keeps its
bookings in its own tables (for example a separate booking plugin) is not read by these widgets.

## Sidebar Panel (`refraction-sidebar-panel`)

A nested widget holding three containers: the body (child 0), the header (child 1) and the footer (child 2). Put a
menu, a logo, links or any widgets in them. A panel made before 0.169.0 has only the body; turning on Header or Footer
container in the editor adds the missing containers (`assets/js/editor/sidebar-parts.js`, on any
`document/elements/settings` run).

| Setting | What it does |
| --- | --- |
| Side | Left or right edge. |
| Placement | **Docked**: fixed, full height, against the edge. **Floating**: fixed, a card `Space from the edge` away from it, rounded, with a shadow. **In the page**: stays where it is placed and sticks while the page scrolls (`Full screen height` makes it as tall as the window). |
| Move the page aside | Docked and floating panels give `<body>` a padding on their side (the panel width, plus twice the space for floating) so nothing is covered. The widest panel on each side wins. |
| Width, Space from the edge, Space at the top | Per screen size. The top space leaves room for a fixed header; the WordPress admin bar is added on its own. |
| Small screens > Fold into a button on | Never, phones, tablets and phones, or every screen. Folded, a **Menu** button (fixed in the top corner, or where the widget is) opens the panel as a drawer from its side over an overlay; Escape, the overlay or the close button closes it, and the page is not moved. |
| Placement: Popup (0.169.0) | A dialog over the page with the Popup's settings, shared through `Modules\Popups\Traits\Popup_Controls`: Popup Layout (height, horizontal and vertical position, distance from the screen edge; the width is the panel's Width and the padding Style > Panel padding), Popup Animation (in / out and their durations, animejs), Popup Behavior (page scroll, overlay click, Escape, close after N seconds), Popup Triggers (page load, scroll, scroll back up, click on a selector, exit intent, inactivity, page views) and, on Style, Popup Box, Popup Overlay and Popup Close Button. Rules are read by `Popup_Rules::normalize()` like a Popup's. In Edit Mode it shows as a popup at once; "Show it as a popup in Edit Mode" off draws it in its place so the page around it can be edited. |
| Can be hidden and shown (docked, floating) | A close button hides it (the page moves back), "Hidden until it is opened", "Open when a record is chosen" (a Records Table row, `refraction:record-select`; also for the Popup) and "A button that shows and hides it". The Popup Animation and Close Button settings apply. Edit Mode always shows it. |
| Header container, Footer container, Only the body scrolls | Header above and footer below the body; with "Only the body scrolls" they stay put and only the body scrolls. Style > Header, body and footer: space and line between them, scroll bar (thin, the browser's, hidden). |
| Keep the drawer open in Edit Mode | In the editor's tablet/phone preview the folded drawer stays open so its content can be edited. |
| Style | Background (colour or gradient; dark navy by default), text colour, padding, border, radius, shadow, stack order; button typography and colours; overlay colour. |

Script: `assets/js/frontend/handlers/sidebar-panel.js` (show/hide, triggers, focus trap and scroll lock for the Popup, animejs motion with none for reduced motion; screen-size checks use the site's breakpoints; the same code
runs in the editor preview). Styles: `assets/scss/frontend.scss`. Check: `scripts/check-sidebar-panel.mjs`.

## Records Table (`refraction-records-table`)

| Setting | What it does |
| --- | --- |
| Collection | Which Builder collection. |
| Who can see the records | Administrators, editors and administrators, or anyone signed in. Records are never public; others see **Message for others**. |
| Title, count, rows per page, sort by, order, "when nothing matches" | |
| Columns (drag to reorder) | Each column: heading, what it shows, its field, a second line, a width in px and the alignment, and whether its heading sorts. |
| Viewers can drag the headings to reorder | Kept in the viewer's browser (`localStorage`, per widget and set of columns). **Reset columns** brings the set order back. |
| Rows as cards on phones | Below 768px each row is a card, every cell with its heading. |
| Toolbar | Search, status filter, from/to dates (the day a record was made), Refresh, Export CSV. |
| A row opens this Off-Canvas | The Panel ID of an Off-Canvas (opening from the right) holding a Record Details widget. |
| Column type: Choices (0.170.0) | A choice field's picks (Choices (many) with their quantities, "Laundry × 3"; Choice (one); Dropdown; choice cards) as **badges**, **a list** (one per line) or **text with commas**. "Show at most" keeps the first N and adds a "+N more" button that opens the rest (tap or click, `Records_View::choices()`, `moreChoices()` in the script); it never chooses the row. Other fields show one piece per line. |

Style (0.170.0): **Table** (accent, background, lines, border, radius, shadow, title font), **Headings and rows**, **Table layout**
(column widths fit or fixed, narrowest table, wrapping, vertical alignment, striped rows, lines between columns, row line
width, spacing around the title / filters / page bar, gap between buttons, title and count colors), **Table header**
(line, sortable heading hover, sort arrow, padding, header that stays in view with a table height), **Cell texts** (main and
second line, reference, amount, empty dash, initials, journey, status badge font and padding), **Choices in cells**,
**Search, dropdown and dates**, **Buttons (toolbar and pages)** and **Export CSV button** (the Button widget's style settings
as parts `tbtn` and `xbtn`, without the kit's global colors so the table keeps its look until they are set) and **Page
bar**. Check: `scripts/check-records-table-style.mjs`.

Column types:

- **Text**: a field, with an optional second line from another field.
- **Reference and date booked**: the record title (or a field) in bold, the date it was made below (or another field).
- **Person**: initials in a circle, the name, and a second line (phone, email...).
- **Journey**: From (A), stops, To (B). Stops can be a repeater field (each row is a stop) or a text field with one
  stop per line (also `;` or `|`). Markers: A, 1, 2... B.
- **Badge**: the status in its colour, or any field as a grey badge.
- **Amount**: in the collection's currency (any number field can be shown as an amount).
- **Date booked**.

The record parts every collection has are offered beside the fields: title (reference), date booked, last changed and
status. The field lists show every collection's fields, since the panel cannot know which collection was just picked.

Choosing a row (click, Enter or Space) marks it, sends `refraction:record-select` (`{ collection, id }`) on `document`,
and opens the Off-Canvas when one is named (not in Edit Mode, where the Off-Canvas is shown in the page). The table
loads again on `refraction:record-changed` for its collection.

Export CSV writes the table's columns as plain text for every record matching the filters (up to 5000), with a
byte-order mark for spreadsheets; a cell starting with `=`, `+`, `-` or `@` gets a leading `'`.

### Reference and field choices (0.147.0)

- Field `_reference` ("Reference number", record meta `_rfb_reference`): a Reference column with no field shows it, or the record title when the form gives no reference. A reference typed in the search (`IT-251113-4821`) finds its record.
- Once the Collection is chosen, `assets/js/editor/collection-fields.js` narrows every field select of Records Table and Record Details to that collection's fields, by their own label (`window.refractionRecordsFields`, from `Records_View::fields_by_collection()`).

## Record Details (`refraction-record-details`)

| Setting | What it does |
| --- | --- |
| Collection, Who can see the records | As above. Only editors and administrators can change a status. |
| Title, Show the date booked, Words before the date | The header: `ICT-1013` / `Booked 13 June 2026`. |
| Link to the record in the Builder | For administrators, an "Open in the Builder" link under the details. |
| Before a record is chosen | The text shown until a row is chosen. |
| Sections (drag to reorder) | **A field** (label above, bold, label and value in a row, an amount in a row, a total with a line above, or a badge; full or half width), **Heading**, **Journey**, **Person with Call / Email** (name, phone and email fields; the buttons are `tel:` and `mailto:` links), **Status buttons** (one per status, the current one filled; pressing another changes the status), **Divider**. |
| Style | Accent colour, title, headings, labels, values, space between sections, button radius. |

It shows the record a table chose, or the one in `?record=ID` (when the viewer may see it). Edit Mode shows the newest
record so the layout can be styled; its status buttons change nothing there. After a status change it sends
`refraction:record-changed`, and the action `refraction/records_dashboard/status_changed` (`$id, $status, $definition`)
runs on the server.

## Record field widgets (`refraction-record-field-{type}`, 0.168.0)

One widget for each Form Builder field type (`Base\Record_Field`, one small class in `widgets/record-field-*.php` per
type, listed in `Module::FIELD_WIDGETS`), in the **Record Fields** category. Like the other Records widgets they are
offered only while a Dashboard template is edited (`docs/refraction/dashboard-pages.md`).

Each shows one field of the record chosen in a Records Table (`refraction:record-select`), or `?record=ID`, or the
newest record in Edit Mode, and loads again on `refraction:record-changed`.

- Content > Field: Collection, Field (only fields of the widget's type; the editor script narrows them to the
  collection), Who can see it (default Administrators), Label (the field's own / my own words / none), Show it as
  (the looks of its kind), kind settings, When it was left empty, Before a record is chosen.
- Looks (`Classes\Field_View::KINDS`): text kinds with words before / after; Long text with line breaks or one
  paragraph; Email, Phone and Website as a link, a button (the Button widget's own settings as a part, prefix `btn`,
  shared parts rule) or text, with link words; Number as the form writes it or the number only (decimals); Amount and
  Total in the collection's currency; Rating as stars or "4 / 5"; Date, Time, Date and time in the site's format or a
  custom one; Dropdown, Choice (one) and Yes / No as text or a badge (Yes / No with its own words); Choices (many) and
  Choice cards in a line, a list or badges; File upload in a line or a list (download links for administrators);
  Signature as the picture for administrators, else "Signed".
- Style > Field: label above or beside (per device, phone above), alignment, gap, label width, label and value
  typography and colors, empty, link, words, star and badge colors; Button and Button icon sections for the button look.

The page draws the value with `Field_View::html()`; the script asks with op `field` (same signed config). A button look
is drawn once with placeholders (`Field_View::BUTTON_HREF` / `BUTTON_TEXT`) into a `<template>`, and each record's
`.rf-rf-btn-slot` is filled from it (`Field_View::fill_buttons()` on the page, `fillButtons()` in
`assets/js/frontend/handlers/record-field.js`).

### Prices, quantities and details (0.171.0)

Choice, Dropdown, Choices (many) and Choice cards widgets read prices from the form (`Classes\Record_Prices`, the
option `number` and Choice details): Show the price, Show "price × how many" ("$24.00 × 3"), Show the choice's
description and badge, and for Choices (many) a **Lines** look (one line per choice: "Laundry (per load) × 3 ......
$72.00" with "$24.00 × 3" under it) and an optional sum. Style > Choices styles the lines, prices, details and badges.

0.172.0: a Choice details price shows even when the form hides its prices ("Show the prices" is the form's look); the
count shows once ("$24.00 × 3", not again after the name). Number fields with a price per one show it too ("2
($20.00, $10.00 × 2)", or the Line look). Promo Code can show what the code takes off: the percent ("10% off", its
words can be changed), the amount ("−$21.20") or both, each with its own style.

### Reference Number, Total Amount, Itemization (0.171.0)

- **Reference Number** (`refraction-record-reference`): the record's reference (`_rfb_reference`) as text, a badge or
  code, with a Copy button. A record with no reference: give it one now (the form's format), show its number, or
  nothing. The format is the form's (Form Builder > Settings > Reference number): a prefix ("LC-") and Date
  (`IT-YYMMDD-NNNN`, as before), Digits (random digits), Letters and digits (no I, O, 0, 1) or the record number,
  4 to 12 characters long (`Settings::reference()`).
- **Total Amount** (`refraction-record-total-amount`): the form's Total field, or the priced lines added up less the
  promo code's discount (`Record_Prices::total()`).
- **Sub Total** (`refraction-record-sub-total`, 0.172.0): the priced lines added up, before the discount.
- **Current Booking Status** (`refraction-record-booking-status`, 0.172.0): where the booking stands, for anyone who
  may see it: a tracker of the statuses (the passed ones ticked, the current one in its color, `aria-current="step"`),
  across on desktop and down on a phone (Content > Direction, per device), or a badge. Its statuses are its own list
  (as Record Status) or the collection's; "Statuses that end it" (Cancelled) show on the track only when the booking has
  one. Style > Tracker: dot size, line, icon size, words, and Done / Current / Still to come colors.
- **Itemization** (`refraction-record-itemization`): every priced answer as a line (the fields can be chosen), then
  Subtotal, Discount (the code used) and Total, each optional with its own words.

### Record Status and Confirm Booking and Edit (0.171.0)

- **Record Status** (`refraction-record-status`): the chosen record's status as buttons (the current one filled in its
  color), a dropdown, one "Mark as …" button (the Button widget's settings, prefix `sbtn`) or a badge. People who may
  not change records see the badge. Ask before changing it, words after a change.
  0.172.0: Content > **Statuses** lists the statuses it offers (empty: the collection's): a name (a status of the
  collection, in any case, or a new one), a badge color (Blue, Green, Red, Orange, Light blue, Dark, Grey or a color of
  its own, with the kit's globals) and an icon (`Classes\Status_List`). Saving the page adds the new names to the
  collection (`Module::add_new_statuses()`, only for those who may change collections). The status buttons are one
  Button part (`stbtn`: every Button setting, the status's color as the starting look, its icon); Style > Status
  buttons: layout and the current one; Style > Dropdown (typography, width, height, padding, colors, border, focus,
  radius, shadow); Style > Badge.
- **Confirm Booking and Edit** (`refraction-record-actions`): Confirm booking (sets the chosen status; once a record has
  it, "Booking confirmed" shows instead), Edit, Save and Cancel, each the Button widget's with all its settings (prefixes
  `cbtn`, `ebtn`, `vbtn`, `xbtn`; 0.172.0: Content > each button's type, size and icon, Style > its icon, the hover
  animation, and every color with the globe), side by side and wrapping on a phone (Style > Buttons layout: alignment, stretch, gap, messages).
  Edit turns this collection's Record field widgets on the page into inputs (`Classes\Field_Input`: boxes, dropdowns,
  choices with a "how many" box for choices with a number field; files, signatures, choice cards and Totals stay as
  they are). Save sends every input; the server keeps the record's other answers, checks the changed ones with the
  form's own rules (`Classes\Record_Editor` → `Schema::validate()`), works the form's Totals out again and saves.
  An answer that breaks a rule comes back under its field. Cancel puts the answers back. Action
  `refraction/records_dashboard/record_saved` (`$id, $changed_keys, $definition`).

Both need permission to change records (Who can see it is checked again on every request). Events between the
widgets: `refraction:record-edit`, `refraction:record-collect`, `refraction:record-errors`,
`refraction:record-changed` (see `lessons.md`).

## How the scripts ask for records

One admin-ajax action, `refraction_records`, registered for signed-in people only (no `nopriv`). Each request carries
a nonce and the widget's settings as they were drawn, signed with an HMAC of the site's salt
(`Records_View::sign/verify`), so they cannot be changed in the browser; the access level in them is checked again on
every request. Operations: `rows`, `csv`, `record`, `status`, `field` (a Record field widget), `input` and `save` (Confirm Booking and
Edit, 0.171.0). Rows and details come back as HTML written by
`classes/records-view.php`, the same code that draws the first page and the editor preview.

`Records::query()` (Form Builder) takes `from` / `to` (`Y-m-d`) for the day a record was made.

## Check

`node scripts/check-edit-and-site.mjs --site DIR --port N --preset records` and `--preset record-edit` (saved pages
in Edit Mode and on the site at 1280 / 390 px; record-edit also edits, saves, cancels, confirms and changes the
status, and edits on a touch phone). `php scripts/test-record-prices.php`, `php scripts/test-record-editor.php`.


`node scripts/check-records-dashboard.mjs --site DIR --port N`: the docked, floating, right and in-page panels and the
phone drawer; the table's rows, cells, pages, search, status and date filters, sorting, Export CSV, dragging and
resetting columns and phone cards; a row opening Record Details in an Off-Canvas and a status change; signed-out and
changed-config requests refused; and in Edit Mode the Records category, a new panel's container, Placement / Side /
Width shown at once, the table's rows and a column moved in the panel, Record Details' newest record and a changed
section look, and the folded phone preview.
