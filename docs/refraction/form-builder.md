# Builder (Form Builder)

Refraction > Builder lets the site owner design their own record types ("collections") such as Bookings, Listings or Transactions, manage the records in an admin table, and optionally take submissions or show records on the site. Added in 0.6.0; since 0.16.0 every form is built in the page editor (a Form page, see below). Pure-logic tests: `php scripts/test-form-builder.php`; browser checks (each `--site DIR --port N`, serve the site with `php -d upload_max_filesize=20M -d post_max_size=25M -S ...`): `check-form-builder.mjs` (overview, records, public form, listings, delete), `check-form-builder-9.mjs` (Form page, panel, cog, save, site), `check-form-builder-10.mjs` (Steps, Group, Repeater, conditions, uploads, signature) and `check-form-builder-11.mjs` (Choice cards, Badge, Price). Test collections are seeded with `scripts/fixtures/form-builder-seed.php` and the starting points in `scripts/fixtures/form-builder-presets.php`.

## Design reference

The screens follow the layout language of the Metronic 8 admin demo (cards with a header, solid light inputs, soft colored badges, round initials, dashed table rows, pill pagination). Metronic is a paid ThemeForest template, so **no Metronic file, CSS, JavaScript, font or markup is copied or shipped**; the styles in `modules/form-builder/assets/scss/` are written from scratch (`--rfb-*`, `.rfb-*`).

## What it does

- **Collections** (Builder overview): "New form" opens a new Form page in the editor; each collection has "Edit form", records, its shortcodes and a delete card. Stored in the option `refraction_form_builder_collections`.
- **The old designer (0.7.0 to 0.15.0) was removed in 0.16.0.** Its Design screen, "New collection" screen and `builder.js` are gone; collections are made and changed only as Form pages in the page editor. The notes from 0.11.0 to 0.13.0 below describe the Builder field types and rules the editor widgets save into (panels, columns, icon lists, cards), which `Schema` still cleans, validates and stores.
- **Accordion, Tabs and Choice cards (0.11.0)**:
  - **Accordion and Tabs** hold *panels*. A panel is a real field of the hidden type `panel` (not in the field list; add and remove panels from the host's settings or its "Add panel" button) that holds any field, including groups, repeaters and choice cards, but not steps or another accordion or tabs. They have no value: `Schema::flat()` replaces them by their fields, so values are validated, stored, exported and sorted as if the fields sat at the top (or in the group or repeater row around the host). The renderer keeps the same input names. A panel's visibility rule hides and skips every field inside it (server and browser). The accordion uses `<details>` (works without JavaScript; one open at a time unless "several open" is on); tabs are a tab row with arrow keys that appears only when the script runs (without it every panel is shown). On submit a closed panel or inactive tab holding an invalid field opens first, so its message is visible.
  - **Choice cards** (`choice_set`): children are Group or Repeater *cards* (nothing else). Each card has a title, badge, short text, price, period, a note for "no price" and a "What's included" details area. The set is the value: a list of picked cards `[{key, title, price, per}]` (one, or several when "pick several" is on). Title and price are written by the server from the form definition, so a post can not change them; a card that does not exist or is hidden by its rule can not be picked. The fields inside a card are rendered with every control disabled under the name `rfb_locked[...]` and are never read on submit; they can not be required. The classes are `.rfb-choice-card`, `.rfb-cc-*`.
  - **Styling**: each has its own Style groups (accordion panel and header, tab buttons and content, each card, title and price), with Normal / Hover / Open-Selected states.
- **Free layout (0.12.0)**:
  - **Widths**: every field, column and card takes a share of the row: full, 90, 80, 3/4, 70, 2/3, 60, 1/2, 40, 1/3, 30, 1/4, 1/5 and 10 percent (`Schema::WIDTH_PERCENT`, one table; the SCSS and the designer mirror it). A share is the percent of the row minus its share of the gaps, so shares that add up to 100% fill the row exactly. The two older widths (half, third) still stretch when alone on a row; the newer ones keep their width. On screens under 640px everything is full width.
  - **Columns** (`columns`): a host of panels where each panel is a column with a width. Ready-made splits in the settings panel (50/50, 33x3, 25x4, 20x5, 10/90, 20/80, 25/75, 30/70, 40/60 and their mirrors, 25/50/25, 20/60/20); choosing fewer columns moves the fields of the removed ones to the last column. Columns holds fields, groups, repeaters (not uploads in a repeater), choice cards and more Columns, but no Accordion or Tabs, and works inside a group, a repeater row, a panel and a card. Like Accordion and Tabs it stores nothing of its own.
  - **Choice card layout**: the set has `card_columns` (1 to 6) and `card_gap`; a card has `card_width` (auto = an equal share of the set's cards per row, or any width key) and `card_inline` (always show the content instead of "What's included"). A card holds any content block, Columns and non-upload fields (inputs stay locked as before; headings, paragraphs, images, Icon Lists and HTML are plain content). Nesting rules live in one function, `Schema::allowed_in( type, parent, root )` (the old designer mirrored it in `builder.js`).
  - **Icon List** (`icon_list`, a layout block): up to 30 items `{text, icon, link}`; the icon is a name of a bundled icon (`assets/icons/material`, fetched with `scripts/fetch-icons.mjs`; the designer offers `Schema::list_icons()`), the link must be http(s). Vertical or horizontal. Style groups: list gap, icons (color, background, size, hover color), item text (color, size, weight, hover color).
  - **Image style**: the picture has an *Image box* group (alignment and width, written as margins and a percent on `.rfb-image`) and a *picture* group (fit, height, border, radius, shadow, hover); the text options of the old Input group no longer apply to images. The block's own Alignment (in Settings) still works and shows only when the width is below 100%.
- **Free choice cards (0.13.0)**:
  - **Card modes**: a card (a Group or Repeater inside a Choice cards set) is `standard` (the old fixed header: title, badge, short text, price, "What's included") or `free`. A free card is an empty container: a pick control plus any blocks (heading, paragraph, badge, price, image, Icon List, HTML, Columns, Accordion or Tabs, and non-upload fields). Switching a standard card to free puts its title, badge, text and price into blocks (`cardToFree`). What is saved with a record never depends on the blocks: the title is the card's name and the price is the card's own "Price saved with the record" setting (a Price block can show it, or have its own amount).
  - **Pick control**: `marker_pos` (left, right, top-left, top-right, hidden) and `marker_look` (radio, tick, none), set on the set and optionally overridden per card (empty = same as the set). The real radio or checkbox covers the whole card, invisibly, so a click anywhere picks it, keyboard and screen readers work, and a script click handler covers themes that stop the click. Links, toggles and controls inside a card do not pick it.
  - **Styles**: a card is styled as the virtual type `card` (`type_styles.card`, the card's own `style`): the generic box groups (spacing, background, border, shadow, hover) apply to the card element itself, plus its **Selected** look (`cs_*`), the pick control (`mk_*`, `mko_*`) and its size. Selecting a card never edits the Group style.
  - **Blocks**: `badge` (text in a pill) and `price` (the card's price or its own amount, with your currency and period; empty when there is no price). A heading with "Show the card's name" prints the card's name.
- **Forms in the page editor (0.14.0, stage 1)**:
  - **Form page**: document type `rfb-form` (`Documents\Form_Document`, a library document on `refraction_library`), created from Refraction > Builder ("New form in the page editor", `Editor_Forms::new_url()` through the editor's own `refraction_new_post` action) and previewed on the blank canvas. Its container carries `rfb-front`, so the form styles apply in the preview and on the site.
  - **Panel**: the field widgets (`Base\Field_Widget`, one small class per type in `widgets/field-*.php`, names `rfb-field-<type>`, plus `rfb-submit`) live in the `refraction-form-fields` category ("Form Builder"), which `Form_Document::get_editor_panel_categories()` puts first. They only show in the panel on a Form page. There are no form copies of the editor's own widgets: layout and content come from Container, Grid, Heading, Image, Text Editor, Icon List, Accordion, Tabs and the rest.
  - **Field widget**: Content (label, hide label, required, placeholder, choices as `value|Label` lines, lowest / highest, price period, name parts, hidden source, default, description, help), Style (label, input with Normal / Hover / Focus, choices, description and help, all with the editor's typography, border, shadow and responsive controls) and Advanced (the editor's Layout, Motion, Responsive and other sections, plus **Records table**: field key, table column, public, filter). `raw_field()` maps the settings to a Builder field; the markup is `Field_Renderer`'s, so validation and look match the rest of the Builder.
  - **Cog**: the page settings hold the form-wide values (sections Form, Submit and steps, Notifications, Availability and spam, Currency; Style: form colors and sizes as `--rfb-*` variables on the page, so a field's own Style still wins).
  - **Save**: on `refraction/document/after_save`, `Classes\Editor_Forms::sync()` reads the saved elements (`_refraction_data`, not through the document, because opening a new page saves it) in page order, gives each field widget a key once (its own Field key, else the key it had, else one from its label; stored per element id in `_rfb_field_keys`) and saves the collection through `Collections::save()` with the cog values. The page id is kept per collection in the option `refraction_fb_editor_forms`; an empty new page does not become a collection.
  - **Site**: `[refraction_form]` of such a collection prints the editor page inside the form (`get_builder_content_for_display`), and the field widgets print the collection's cleaned fields with the visitor's answers and errors (`Editor_Forms::begin()` / `rendering()`). Without a Submit button widget a plain button is added at the end. The Builder's own designer is not used for these collections ("Edit form" opens the editor).
- **Forms in the page editor, stage 2 (0.15.0)**:
  - **Group and Repeater** (`rfb-field-group`, `rfb-field-repeater`, `Base\Nested_Field` on the editor's `Widget_Nested_Base`) hold one container where you drop fields. On save their fields become the group's or repeater's children (`Editor_Forms::collect()` keeps the nesting); groups and repeaters do not nest inside each other (the Builder rule). On the site the group prints its container inside its fieldset, the repeater prints it once per row and once more as the `__INDEX__` template; while they print, `Editor_Forms::push_scope()` gives the fields inside their name (`values[address][street]`, `values[guests][0][guest_name]`), error path and saved answers.
  - **Steps** (`rfb-steps`): a nested widget with a step repeater (title, description) and one container per step, shown in the editor each under its numbered title. On save each step becomes a step break followed by its fields, so `Schema::steps()` works as before. On the site every step is a `section[data-rfb-step]` inside `[data-rfb-steps]`; the script shows one at a time, puts Back / Next in a row after the steps and, when the Submit button sits in the last step, Back next to it.
  - **Conditional visibility** (Advanced tab of every field, group and repeater): on or off, shown or hidden when all or any rules match; a rule names the Field key of another field, a condition and a value. Saved as the Builder's `conditions` and enforced in the browser and on the server as before.
  - **File upload** (`rfb-field-file`: allowed types, size per file, number of files) and **Signature** (`rfb-field-signature`: text on the pad, pad height).
  - **Live printing**: `Form_Document::print_elements()` skips the page cache and the shortcode turns the element placeholders off while it prints, because fields carry the visitor's answers and errors and get their names from the group or row they are printed in.
  - The editor script `form-builder-editor` (`modules/form-builder/assets/js/editor/`) registers the three nested widgets as nested element types.
- **Forms in the page editor, stage 3 (0.16.0)**:
  - **Choice cards** (`rfb-field-choice_set`, `Widgets\Field_Choice_Set` on `Widget_Nested_Base`): a card repeater (name, price saved with the record, period, width, pick control position and look) and one editor container per card, where you drop any widget (Heading, Image, Badge, Price, Icon List, Accordion, fields...). The set has a label, required, pick several, the card picked at first, cards per row, gap and the pick control; Style has Cards (padding, radius, Normal / Hover / Selected) and Pick control. On save each card becomes a free `card` Group of the set (`Editor_Forms::collect()`), named and priced from the card settings, with the fields of its container as children; the record stores `[{key, title, price, per}]` written by the server.
  - **On the site** each card prints its container inside `.rfb-cc-content` with every input disabled (nothing typed in a card is read), the invisible pick input over the whole card, and `Editor_Forms::push_card()` so a Price inside knows its card.
  - **Badge** (`rfb-badge`: text, alignment, colors, typography, padding, radius) and **Price** (`rfb-price`): in a card it shows the card's own price and period (in the editor it finds the card in the saved page, `Editor_Forms::card_item_of()`), otherwise its own amount and period; written with the form's currency settings. Both sit in the Form Builder category.
  - Forms made in the old designer are not converted (there were none to keep).
- **Amount and the currency (0.11.0)**: the Amount field (`currency`) is a text box with the currency symbol and an optional period (hour, day, week, month, quarter, year or your own text). While typing, `frontend.js` writes thousands and decimals with the collection's separators (1200 -> 1,200; 350329.45 -> 350,329.45), limits the decimals, ignores letters, keeps the caret next to the same digit and checks the lowest and highest values. The **General** tab has a **Currency** card: symbol, position, thousands separator, decimal separator and decimal places (`settings.currency_*`, `thousands_sep`, `decimal_sep`, `decimals`; `Classes\Money`). The same format is used by the table, the public list and the cards. The server parses what was typed with the collection's separators and stores a plain decimal (`1234.50`), so sorting, CSV and rules keep working; visibility rules see the plain number too.
- **Field types**: text, long text, number, amount, email, phone, link, date, time, date and time, dropdown, single choice, multiple choice, yes/no switch, rating, **file upload**, **signature**, **hidden field**, **name**, **country**, **group**, **repeater**, and layout blocks **step**, **heading**, **paragraph**, **image**, **custom HTML** and **divider**. Per field: required, width, placeholder, help, default, options, number limits, CSS class, hide label, "show in table", "add a filter", "show publicly", and **conditional visibility**.
- **Name** (choose prefix, first, middle and last name; a required name needs first and last) and **Country** (ISO list, optional pre-selected country, stored as the code and shown as the name). **Image** (media library picture with size, width, alignment, alt text and link; only the attachment ID is stored). **Signature**: visitors draw on a pad with a mouse, finger or pen; the picture is sent as a PNG, decoded strictly on the server (PNG signature, dimensions, some ink), and stored as a private file like an upload. It needs JavaScript and is not keyboard-accessible, so offer another way to confirm when that matters.
- **Titles and descriptions**: every field and block can have a description under its label. A step, group or repeater title can be shown or hidden on the form (hidden titles stay for screen readers) and is written as `div`, `p` or `h2` to `h6`.
- **Multi-step**: Step fields split the form into pages with Back / Next, a progress display and per-step validation. Without JavaScript every step is shown on one page.
- **Conditional visibility**: show or hide a field when all or any of up to ten rules match (is, is not, contains, does not contain, is empty, is not empty, greater, less). Rules look at other fields, including siblings inside a group or repeater row. A hidden field is never required and never saved; a hidden field counts as empty for rules that follow it. The same rules run in the browser and on the server (the server decides).
- **Group**: fields kept together; their answers are stored under the group. **Repeater**: rows visitors add and remove (minimum and maximum rows, button text); blank rows are dropped.
- **File upload**: allowed extensions per field (jpg, jpeg, png, gif, webp, pdf, doc, docx, xls, xlsx, csv, txt, zip, mp3, mp4), size limit up to 64 MB (the server's own `upload_max_filesize` also applies), up to 10 files. Checked in the browser and again on the server by extension, WordPress's file type check and the real content type. Files are stored outside the media library in `wp-content/uploads/refraction-builder/<collection>/` under a random name; the original name is only a label. Only administrators can download them (through a nonce-protected handler, always as an attachment); deleting a record or collection deletes its files.
- **Hidden field**: a fixed value, a URL parameter, the page address, the referrer, the logged-in user's ID or email, or today's date. It is filled when the page loads, so a visitor can change it: never use it for anything that must be trusted.
- **Records** are posts of the private type `refraction_fb_record` (meta: collection, status, JSON values, one meta key per plain top-level field for sorting and filtering). The table has status tabs with counts, search, dropdown filters, sortable columns, pagination (20 per page), bulk status change, bulk delete and CSV export (group children get their own column, repeater rows and file names are summarised; cells that start with `=`, `+`, `-` or `@` get a leading apostrophe).
- **Public form**: `[refraction_form collection="bookings"]`, only when the collection has "Accept submissions from visitors" on. Protected by a nonce, the Advanced tab's spam settings, the opening window and the submission cap. Hook: `refraction/form_builder/submitted` ( $id, $definition, $values ).
- **Public list**: `[refraction_records collection="listings" status="published" view="cards|table" per_page="12"]`, only when "Show records publicly" is on; it shows only the status named in the shortcode and only fields marked "Show publicly" (uploads and hidden fields can not be public). An administrator who mistypes a shortcode sees a hint; visitors see nothing.
- Deleting a collection needs its name typed and removes its records and uploads. Only users who can `manage_options` can use the admin screens; every action has a nonce.

- **Choice looks (0.92.0)**: Choice (one) and Choice (many) fields have a **Look** (`choice_look`): List (as before), Segmented bar, Pill switch, Icon tiles, Cards with text and Image cards. **Full width** (segmented and pill) and **Columns** (tiles, cards and image cards, 0 = as many as fit; on phones cards go one under another and image cards two to a row). Grid tracks use plain fractions, never percentages: in a phone-width editor container, which wraps, a percentage made the field reserve one tile per row of height. **Choice details** (`option_extras`) give a choice a picture (Image cards; a media library id), an icon from the icon libraries, a line of text and a badge; each row names its choice by label or value, is stored keyed by the value, and rows for choices that do not exist are dropped (`Schema::option_extras`). Icons are stored as class names and a library only (no uploaded SVG). The markup keeps the real input in each label with the label text right after it (the Summary reads it); `.rfb-opt-icon`, `.rfb-opt-text` and `.rfb-opt-badge` follow, and the look's CSS places them. Colors are `--rfb-ch-*` variables on the field (`-color`, `-bg`, `-border`, `-icon`, with `-hover-` and `-on-` versions, `-track`, `-track-border`, `-mark`, `-text`, `-radius`, `-gap`, `-icon-size`, `-badge-bg`, `-badge-color`), set from Style > Choices, and fall back on the form's own colors. **Selection mark** (Style > Choices, for tiles, cards and image cards): hide it, Horizontal and Vertical Orientation each with an offset (`--rfb-mark-l/r/t/b`, `--rfb-mark-x/y`), and size; tiles default to a dot at the top left, image cards to a check badge at the top right of the picture, cards keep their radio in the row (the horizontal orientation puts it at either end, the vertical one aligns it, the offsets nudge it). Image cards also have a small radio beside the name (it can be hidden) and a picture shape (4:3 by default). Keyboard focus shows a ring on the option; reduced motion turns off the transitions. Check: `scripts/check-choice-looks.mjs`.

- **Field extras (0.93.0)**:
  - **Icon in the box** (`icon`, `Schema::ICON_TYPES`: text, long text, email, phone, website, number, date, time, datetime, dropdown): an icon from the icon libraries (class names and a library only), printed as `.rfb-field-icon` inside `.rfb-icon-box` around the box, which gets room on the left. A number with minus and plus buttons shows none. Style > Icon in the box: color, color while typing, size, space from the edge, space before the text (`--rfb-icon-*`).
  - **Phone format** (`phone_format`: '' / national / international, `phone_pattern`): `#` is a digit; brackets, spaces, dashes, dots and a leading + are written as the digits reach them (`initPhone` in frontend.js). Backspace over a separator removes the digit before it; the caret stays after the same digit; extra digits are not accepted (maxlength = the pattern's length). A pattern with letters, digits or markup falls back on the format's own (`Schema::phone_pattern`). The server keeps the number as sent (the usual phone check).
  - **Long text grows** (`autogrow`): `data-rfb-autogrow`; the box grows to its content, up to Content > Tallest (max-height), then scrolls.
  - **Country flag** (`country_flag`, on unless switched off, so older forms get it): `.rfb-flag-box` with the chosen country's SVG from `assets/lib/flag-icons/4x3/` (flag-icons 7.2.3, MIT, see NOTICE); a `<select>` can not hold pictures, so the flag sits at the left of the box and follows the choice. Emoji flags were not used: Windows shows them as two letters.
  - **Name parts**: Style > Name parts > Space between First Name and Last Name (`column-gap` of `.rfb-name-row`) and Space when they wrap.
  - Check: `scripts/check-field-extras.mjs`.

- **Icons everywhere and Choice details by order (0.94.0)**:
  - **Choice details** rows follow the choices' order unless a row names its choice (label or value); a name that matches nothing falls back on the row's place, a choice is never given twice, rows past the last choice are dropped (`Schema::option_extras`). The rows show only the parts the Look uses (picture: images; icon: segmented, pill, tiles, cards, images; line of text: tiles, cards, images; badge: all), and the whole list is hidden for List.
  - **Repeater fields that read their widget**: a condition key starting with "@" (`'@choice_look' => 'images'`) reads the widget's setting. Editor: `controls/base.js` (`getOwnerSettings`, `rowValues`, re-checked when the widget's settings change) and `utils/control-conditions.js` (the "@" in names); server: `Controls_Stack::get_active_settings()` and `is_control_visible()`.
  - **Country**: with Show the flag on, `initCountry` (frontend.js) puts a button in place of the select (the select stays, hidden, for sending, conditions, the summary and the browser's required check) and a list with a flag beside every country and a search box (arrow keys, Enter, Escape, typing filters). "Icon in the box" is shown while no country is chosen. The same script runs in the editor's preview for each field as it is drawn (`enhance()` on `frontend/element_ready/global`), so the flag and the list work there too.
  - **Name**: Icon in the First Name box (`icon`) and Icon in the Last Name box (`icon_last`).
  - **Amount**: Icon in the box; the currency symbol beside the box is opt-in (`currency_symbol`, off by default).
  - Panel: fields with an icon get the categories "In the box" (icon, format, flag, growing text, currency symbol) and "Limits" (lowest and highest). Check: `scripts/check-field-icons.mjs`.

- **Calendar, clock and submit icon (0.95.0)**:
  - `picker` (on unless switched off; widget: Calendar picker / Clock picker) adds `data-rfb-picker="date|time|datetime"` and loads `flatpickr` (bundled in `assets/lib/flatpickr`, MIT; also a script/style dependency of the date widgets so the editor preview has it). `initPicker` (frontend.js, run by `enhance()` on the site and in the preview) opens flatpickr with a visible box (`altInput`, same classes as the field, so icons and styles apply) showing `j F Y` / `H:i` / `j F Y, H:i`, while the real input keeps `Y-m-d` / `H:i` / `Y-m-d\TH:i`. It reads the field's limits: min and max dates, closed weekdays (disabled), opening hours (minTime / maxTime), the minute step. The calendar opens on `<body>` and takes the form's colors (`--rfb-*` copied onto it); its look is `.flatpickr-calendar.rfb-fp` in front.scss, written from scratch in the admin look. A Clear and a Today (Now) button sit at the bottom. The closed-day and hours messages (`initWhen`) are set on the visible box.
  - Submit button: Icon, Icon position (left / right), space between icon and text, icon size (`.rfb-submit-icon`, `.rfb-submit-text`).
  - Check: `scripts/check-date-picker.mjs`.

- **Booking calendar (0.96.0)**: Date fields have `calendar` (single, range = a stay, flight = departure and optional return, multiple = several days), `min_nights` / `max_nights` (stay), `max_picks` (several days), `inline` (the calendar shown under the box), and with Date & time also `no_past` (today is the earliest; `min` = today) and `unavailable` (days and stretches, `Schema::unavailable`, as `[from, to]` pairs). A stay, a flight or several days is one text answer: "2026-11-16 to 2026-11-20" or "2026-11-16, 2026-11-18" (`Schema::RANGE_SEPARATOR`, `DAYS_SEPARATOR`; the box is `type="text"`, since a date box would drop it). The server (`validate_booking`) reads the days (`dates_of`), checks each like a single day (`when_problem`: closed weekdays, unavailable, no past days, notice, last day), stores them in order, and for a stay needs a check-out day, keeps to the nights and refuses a night on an unavailable date (the check-out morning may be one). In a Total a stay counts its nights, a return flight its days away, several days how many (`number_of`; `numberOf` in frontend.js reads the same). In the browser `initPicker` uses flatpickr's range and multiple modes, a `disable` function that also follows the stay's nights and the most days while the visitor picks, two months for a stay or a flight from 720px wide, and a line in the footer (`.rfb-fp-summary`). Check: `scripts/check-booking-calendar.mjs`.

- **Button icons and hover animations (0.97.0)**: `Classes\Form_Buttons` adds the Button widget's settings to a form button (prefix + `_icon`, `_icon_position`, `_icon_gap`, `_icon_size`, `_hover_animation`; no prefix for Submit, which keeps its 0.95 names) and prints it (`inner()`: `.rfb-btn-text` and `.rfb-btn-icon` in order; `classes()`: `has-icon` and `refraction-animation-*`, whose stylesheet the hover animation control loads). Used by Submit, the Repeater (`add_*`, `remove_*`: an icon in place of the cross) and the Steps widget (`back_*`, `next_*`): the script builds Back and Next, so the widget hands it their icon markup, classes and inline size and space (`data-rfb-back-icon`, `-place`, `-class`, `-style`). Check: `scripts/check-form-buttons.mjs`.

- **Step layouts and progress looks (0.98.0)**: the Steps widget's `step_layout` (top, sidebar, accordion), `step_progress` ('' = the form settings' progress; connected, steps, bar_percent, slider, segments, ring, dots, chevrons, bar_label, bar, none), `step_counter`, `side_heading`, and per step `step_icon`. They reach the script as `data-rfb-layout`, `data-rfb-progress-style`, `data-rfb-counter`, `data-rfb-side-heading` on `.rfb-steps` and `data-rfb-description` / `data-rfb-icon` on each step. frontend.js: `buildProgress()` (each look's markup and `update(current)`), `buildSidebar()` (a `<nav>` of buttons beside the steps, a CSS grid; a row on phones) and `buildAccordion()` (a header button before each step, `aria-expanded`, status texts; Back and Next move into the open step). Clicking a step goes back at once and forward only through each step's checks (`goTo`), up to one step past the furthest reached. Colors: `--rfb-pg-active`, `--rfb-pg-track`, `--rfb-pg-text`, `--rfb-side-bg`, `--rfb-side-w`, `--rfb-acc-done`, `--rfb-acc-now` (Style > Progress, sidebar and accordion). Check: `scripts/check-step-layouts.mjs`.

## Form buttons: the Button widget's settings (0.99.0)

Submit, the Repeater's Add and Remove buttons and the Steps widget's Back and Next take the Button widget's settings,
built once in `classes/form-buttons.php`:

- Content (`Form_Buttons::controls()`): Type (Default, Info, Success, Warning, Danger: `rfb-type-*`), Size (`rfb-size-xs`
  to `xl`, "As the form" by default), Icon, Icon position, Space between icon and text, Icon size, Button ID. The Link
  option does not apply: these buttons send the form, add or remove a row, or move between steps. Position: Submit's
  Alignment, the Add button's Position (`add_align`), Back and Next's row (`nav_align`). The Steps widget also takes Back
  and Next texts (`back_text`, `next_text`); empty, the form settings' texts stay.
- Style (`Form_Buttons::style_controls()`), one section per button: Typography, Text Shadow, Normal / Hover tabs (Text
  Color, Background classic or gradient, Box Shadow; Hover Border Color, Transition Duration, Hover Animation), Border,
  Border Radius, Padding. Setting names are the prefix (`add`, `remove`, `back`, `next`; none for Submit) + the name.
  Submit keeps its earlier names (`typography`, `color_normal`, `border_normal`, `shadow_*`, `radius`, `padding`); its
  older `bg_normal` / `bg_hover` colors and hover border, and the Repeater's `add_bg`, `add_color`, `remove_color`, still
  apply and show in the panel only while they hold a value.
- Advanced: each widget's own Advanced tab (margin, padding, position, motion, responsive, attributes, custom CSS).
- Selectors repeat the button's class so the Style tab wins over the form's own look and the theme's. Back and Next are
  built by the script, wherever the form places them: they carry `rfb-from-<Steps widget id>`, and the selectors use
  `{{ID}}`.

## Animated Buttons as Back, Next and Submit (0.163.0)

An Animated Button in a form with "Acts as" Steps: Back / Steps: Next / Form: Submit takes the place of the Steps
widget's own button, on the site and in Edit Mode: `syncStepRoles()` / `bindStepRoles()` in `frontend.js`, the own
button hidden with `.rfb-step-replaced`, the animated one hidden off its steps with `.rf-ab-step-off` (faded in Edit
Mode). `Editor_Forms::has_submit()` and `formHasSubmit()` count an animated Submit. 0.164.0: a button's "Controls" (`data-rf-step-target`) aims it at one Steps widget; `stepRoleButtons()` decides which buttons each Steps widget drives. Details:
`docs/refraction/animated-button.md`; check: `scripts/check-animated-button-steps.mjs`.

## Steps layouts in Edit Mode (0.100.0)

Whatever the Steps widget is set to shows in the page builder's preview as on the site. The widget's
`content_template` puts on its box (`data-rfb-steps-preview`) what the form script reads on the site: the layout, the
progress display, "Step 1/6", the sidebar heading, each step's title, description and icon (`data-rfb-meta`), Back and
Next (icon, place, classes with type, size, animation and `rfb-from-<id>`, text, ID) and the steps' texts
(`Shortcodes::step_i18n()`). `frontend.js` `previewSteps()` runs on the editor's `frontend/element_ready` and draws them
with the site's own `buildProgress()`, `buildSidebar()`, `buildAccordion()` and `dressStepButton()`. An empty progress
setting falls back to the form settings' (read from the editor's page settings), as do the Back and Next texts.

One step shows at a time. The progress items, the sidebar, the accordion headers and Back / Next move between steps
without checks, so every step's fields stay reachable; the step shown is kept while the widget is drawn again. The
editor moves the step boxes when it draws them and when steps are added or removed: a MutationObserver on the box draws
the preview again after that.

Step transition (`step_animation`, `step_animation_ms`): fade, slide (forward from the right, back from the left), slide
up, zoom or flip, 100 to 1500 ms, on the box as `data-rfb-anim` / `data-rfb-anim-ms`. `animateStep()` plays it with the
Web Animations API on the step coming in, on the site (not on the first step shown) and in the editor's preview; never
with `prefers-reduced-motion: reduce`.

0.101.0: more kinds (`slide_down`, `slide_flow` (up or down with the direction), `zoom_out`, `flip_x`, `blur`, `rotate`,
`skew`, `bounce`, `drop`) and settings: `step_animation_delay`, `step_animation_ease` (smooth, ease, in_out, linear, back
(overshoot), snappy), `step_animation_distance` (slides, skew, rotate, drop) and `step_animation_stagger` (ms between the
step's head, fields and buttons, each animated in turn). `Steps::animation_attributes()` writes them as `data-rfb-anim-*`.

Step icons (0.101.0): a step's `step_icon` takes the place of its number in the connected progress, the numbered steps,
the arrows (beside the title), the sidebar and the accordion (`buildProgress( style, titles, i18n, icons )`). The icon
stays in the done state (the colour shows it is done), instead of the tick a number gives way to.

## The Steps widget's own Submit button (0.105.0)

Steps widget > **Back, Next and Submit buttons** > **Submit**: `submit_show` (on by default), `submit_text` (empty: the
form settings' submit text), and the Button widget's settings through `Form_Buttons` (`submit_*`, Style > Submit
button, on `.rfb-steps-submit.rfb-from-<id>`). The server prints it at the end of the last step (`.rfb-actions.rfb-steps-actions`),
so the step script's existing rule for a Submit in the last step applies: Back joins it there, Next never shows on that
step, and the Submit shows only there. It is printed only when the form has no other submit button
(`Editor_Forms::has_submit( $elements, false )`: a Submit button widget, or a button set to submit like the event form's
Event button), and `has_submit()` counts the Steps widget's Submit, so the form's plain default button is left out. In
Edit Mode `previewSteps()` adds it to the last step. The Position setting places Back and Submit on that row too.

## New form wizard (0.106.0)

Refraction > Builder > **New form** opens a dialog in steps (`classes/wizard.php`, `assets/js/wizard.js`,
`assets/scss/wizard.scss`): **Name it** (form name, required; what it is for), **Choose its type** (`Wizard::kinds()`:
contact, booking, order, registration, survey, blank, each with its icon, record name, statuses and starting fields; or a
ready-made form from `Starters`), **Options** (one page or in steps, which puts the fields in a Steps widget, their
details first; accept submissions; email each entry and to whom), **Last look** (the answers as chosen). Create posts to
`admin-post.php?action=refraction_fb_wizard`, which makes the Form page with `documents->create()` and saves its
elements and settings (`rfb_icon`, a hidden page setting, becomes the collection's icon): the save makes the collection,
and the Builder page opens with a "ready" card offering **Edit form** and **Open records**, its card in the list marked.
Without the script the button still goes to the editor. The same dialog makes events (modules/events, `Event_Wizard`).
Check: `node scripts/check-new-wizard.mjs --site DIR --port N`.

## Limits

- Building a form needs the page editor (JavaScript). The public form works without it (all steps on one page, server validation).
- **Upload folder protection**: the folder holds an `.htaccess` and `index.php`. Apache honours the first; nginx does not read `.htaccess`, so on nginx add `location ~* /uploads/refraction-builder/ { deny all; }`. Names are random 32-character values, so they can not be guessed, but a deny rule is the proper protection.
- Signatures inside a repeater are not supported (like uploads). A refused form submission asks the visitor to sign again.
- Uploads inside a repeater are not supported (use a group or a top-level upload).
- Hidden fields can be changed by the visitor; webhooks and email run when the page is submitted, not queued, and are not retried.
- Public form pages should not be fully page-cached (the nonce and minimum-time token are per page load); exclude them from caching plugins.
- Sorting and filtering rely on post meta, which is fine for thousands of records, not millions; only plain top-level fields can be sorted or filtered.
- Conditions can not look at an upload; a group inside a repeater and a repeater inside a repeater are not possible.
- Tested in Chromium on a classic and a block theme, SQLite test site, with PHP's built-in server; not on MySQL, Apache or nginx.
- **Showing a form on any page (0.32.0)**:
  - **Form Canvas** (`rfb-form-canvas`, `widgets/form-canvas.php`): in the Form Builder category on every page except a Form page. Content: the form (all collections; "(not accepting submissions)" marks one with that switch off), a title with its tag and a text above the form. Style: Canvas (width, alignment, padding, background, border, corners, shadow), Title and text, and **Form colors on this page** (main color, button text, labels, field background, border and text, form background, corners), written as `--rfb-*` overrides with `!important` on the form box and the Form page's own container, because the form writes its colors inline. The form itself is `Module::form_html()`, the same output as `[refraction_form]`; the widget is never kept in the element cache.
  - **Shortcode widget**: "Form Builder form" (`rfb_form`, added by the module through `refraction/element/shortcode/section_shortcode/before_section_end`) prints the chosen form below the shortcode, through the new `refraction/widgets/shortcode/content` filter (the widget now prints when only a form is chosen).
  - **The Form page's own address**: `Form_Document::print_elements()` prints the real form (the shortcode's output) when the page is shown on the site by itself, outside the editor and its preview; the shortcode prints the page with `get_builder_content()` there, because the builder's recursion guard returns nothing for the page being viewed.
  - **Page caches**: the form carries `data-rfb-issued` and `data-rfb-token-url`; when the page is older than five minutes, `frontend.js` fetches a fresh nonce and time token from `admin-ajax.php?action=refraction_fb_token` (only for a collection that takes submissions) and a submit made before it arrives waits for it. The script also starts when it is loaded after `DOMContentLoaded`.
  - Check: `scripts/check-form-canvas.mjs`.
- **Booking fields and the taxi booking starter (0.90.0)**:
  - **Total** (`total`, widget `rfb-field-total`): an amount worked out from the answers. **Formula** uses field keys in braces, numbers, `+ - * /`, brackets and `min max round ceil floor abs` (`Classes\Formula`, a small parser with no `eval`, mirrored in `frontend.js`). A field counts as its number; a select, radio or checkbox counts the **number of the chosen choice(s)**, written `value|Label|number`; a set of choice cards counts the prices of the picked cards; a Yes / No switch counts 1 when on. **Other formulas when...** are rules of one or two conditions each (the Conditions engine); the first that matches gives the formula, and an empty formula means no price, shown as the **Text when there is no price**. The script shows the total live; the server never reads a posted total and works it out in `Schema::validate()` (`totals()`) once every answer is known. Only top-level totals and those in Accordion, Tabs or Columns are worked out.
  - **Choice cards**: each card has a **Card key** (stable keys for rules, totals and prefill) and **Offer this card only when** (up to two rules, such as `passengers is less than 5`). These are saved as the card group's `conditions`, so the server also refuses a hidden card.
  - **Date limits** (Date, Date and time): **Notice needed (hours)** (the browser's `min` and a server check), **Bookable up to (days ahead)** (`max`), **Closed on** weekdays (the script's own message, checked on the server). **Time limits** (Time, Date and time): **From**, **Until** and **Minutes between choices** (`step`). "Now" is the site's time zone (`Schema::now()`, which tests set).
  - **Number**: **Minus and plus buttons** (`.rfb-count`, whole steps within the lowest and highest). **Text**: **Suggestions while typing** from your own list (a `<datalist>`, no outside service).
  - **Summary** (`rfb-summary`): the answers given so far as label and value, filled by the script (choices by their labels, cards by their names, the total as shown). Hidden fields, locked card inputs and uploads are left out. Nothing is stored.
  - **Reference** (cog > Notifications > **Reference prefix**): `PREFIX-yymmdd-NNNN`, unique per collection (record meta `_rfb_reference`). **Reference format** and **Characters** (0.171.0, `reference_format` date|digits|mixed|number, `reference_length` 4–12, default 6): Date keeps `PREFIX-yymmdd-NNNN`; Digits gives `LC-482913`; Letters and digits `LC-7KQ2XM` (no I, O, 0, 1); Record number the padded record id (`Settings::reference()`, previews use `sample_reference()`). It is passed back as `rfb_ref` (only a well-formed one is shown), replaces `{reference}` in the message after sending, and is added to the office email and the webhook (`reference`).
  - **Email the visitor a copy**: to the address in a field, with a subject and a plain-text message using `{reference}`, `{summary}` (every answer, one per line) and `{field_key}`. Replies go to the first notification address. Amounts and totals are written with the form's currency.
  - **After sending** (0.147.0, cog > After sending; settings `done_heading`, `done_ref_label`, `done_note`, `done_copy`, `done_again`): `Shortcodes::done_html()` prints `.rfb-done` (check, heading, message, `.rfb-done__ref` with the number, Copy and note, `.rfb-done__again`). When the message has `{reference}` the number shows there instead of the box. Form Canvas > **Show the message after sending** shows it in the editor with a sample reference (`Module::done_preview_html()`), styled by Style > **Message after sending**.
  - **Email design** (0.147.0, cog > Notifications; `email_style` html|plain, `email_accent` (empty: the form's main color), `email_logo`, `email_footer`): `Classes\Email` builds both emails. Visitor: the message's paragraphs, `{summary}` alone on a paragraph becomes the answers table, `Reference: {reference}` alone on a paragraph becomes the reference box (added on top when the message has no `{reference}`). Office: the reference box, the answers table and an "Open the record" button. The preview buttons post the panel's values to `wp_ajax_refraction_rfb_email_preview` (form editors only) and show the email in a window, with the latest record's answers or the field names in brackets.
  - **Required choices** (0.147.0): a required radio list carries `required` on its inputs; a required checkbox list or multi-pick choice cards carry `data-rfb-need-one`, and `initNeedOne` puts "Please choose at least one." on the first box while none is ticked, so Next and Send stop there.
  - **Name parts width** (0.147.0): Style > Name parts > First / Last / Prefix / Middle name width, per screen size, a share of the row with the space between taken off (`--rfb-name-gap`).
  - **Steps sidebar on phones** (0.147.0): Style > Sidebar on phones (on top), only below 768px: `rfb-sm-{scroll|wrap|fit|numbers}`, `rfb-sm-bar-{hide|show}`, `rfb-sm-head-hide`, `rfb-sm-desc-show` classes on the widget and `--rfb-sm-*` variables; the row brings the current step into view.
  - **Prefill**: Form Canvas > **Answers filled in on this page** (field key = value) becomes the shortcode's `fill="key=value;key=value"`; `?fill_key=value` in the address does the same. Only top-level fields. Choice cards and checkboxes take keys or values separated by commas. Visitors can change them, and the server checks them like any answer.
  - **Starters** (`Classes\Starters`, files in `modules/form-builder/starters/`): Refraction > Builder > **Start from a ready-made form** makes a Form page from the starter's elements and settings, saves it once (which makes the collection) and opens it in the editor. **Taxi and tour booking** (`taxi-booking.php`) has three steps:
    - **Your trip**: the service (airport, corporate, golf, wedding, minibus, tour), airport direction and flight, the tour (hours as the choice's number), minibus hire length, company and account, pickup with place suggestions, up to 5 stops, drop-off, pickup date and time (2 hours notice, 15-minute steps), and an optional return.
    - **Passengers and vehicle**: passengers, suitcases and carry-on with minus and plus buttons; vehicle cards (saloon, executive, estate, wheelchair accessible, 6, 8 and 16 seats) offered only when they seat everyone (minibus hire offers minibuses only); for tours, car (£55 an hour) or minibus (£65 an hour).
    - **Your details**: name, email, mobile, notes, payment to the driver (cash or card), the **Price** total (tour hours x hourly rate; Isle of Skye £600 by car or £700 by minibus; transfers "we confirm the fare"), the Summary, terms, and Send my booking.
    - Reference prefix `IT`, an email to the customer and to the site's admin address, red `#E20A17` form colors and £. Put it on each service and tour page with Form Canvas and prefill the service (and tour).
  - Check: `node scripts/check-booking-form.mjs --site DIR --port N`; pure logic in `php scripts/test-form-builder.php`.

  - **Putting it on the Inverness Taxis pages**: one Form Canvas per page, with **Answers filled in on this page**:

    | Page | service | tour |
    |---|---|---|
    | /services/airport-transfers/ | airport | |
    | /services/corporate-service/ | corporate | |
    | /services/golf-transfers/ | golf | |
    | /services/wedding-cars/ | wedding | |
    | /services/minibus-service/ | minibus | |
    | /inverness-tours/loch-ness-urquhart-castle-tour/ | tour | loch-ness-urquhart-castle |
    | /inverness-tours/culloden-clava-cawdor-tour/ | tour | culloden-clava-cawdor |
    | /inverness-tours/dunrobin-castle-northern-highlands-tour/ | tour | dunrobin-northern-highlands |
    | /inverness-tours/isle-of-skye-full-day-tour/ | tour | isle-of-skye |
    | /inverness-tours/short-loch-ness-tour/ | tour | short-loch-ness |

    A "Book now" button elsewhere can link to the booking page with `?fill_service=golf` (and `&fill_tour=...`).

## Events in the New form wizard, event forms grouped (0.109.0)

- Filters for other modules: `refraction/form_builder/wizard_kinds` (extra kinds shown in the wizard, key => [ title,
  text, icon ]), `refraction/form_builder/wizard_make` (return a URL to go to after making that kind elsewhere; '' to
  let the Builder make a form), `refraction/form_builder/collection_groups` (slug => group) and
  `refraction/form_builder/collection_group_headings` (group => [ title, text with links ]). The Events module uses
  them for **Events** (an event type) and the **Event forms** group; see `docs/refraction/events.md`.
- `data-rf-show-if` takes several rules joined by commas, all of which must hold (`kind!=starter:*,kind!=events`).

## Dynamic Tags, choice prices, field currency, required text (0.122.0)

- **Dynamic Tags.** `Field_Settings::add_control()` turns Dynamic Tags on for every TEXT, TEXTAREA, NUMBER, URL, MEDIA
  and WYSIWYG setting of the form widgets (Choice details rows too). Settings read as code stay typed
  (`typed_controls()`: field key, formula, the Total's field list, phone pattern, opening hours, closed dates, custom
  symbol). The widgets read `get_settings_for_display()`, so the tags are worked out when the Form page is saved (the
  collection) and, for the words a visitor reads (label, description, help, placeholder, default, Total's text,
  required mark, choice names), again on every page view (`Field_Widget::with_live_text()`). Keys, choice values and
  prices stay the saved ones, so what is checked and counted on submit matches the stored form.
- **Choice prices.** Choice details (Radio / Checkbox) show for every Look, List included, and each row has a Price.
  `Schema::clean_field()` keeps it in `option_extras[value].price` and, unless `value|Label|number` gave one, as the
  option's `number`, which formulas already count. `priced` marks a field with prices (`data-rfb-priced` on the page).
  Show the prices (`choice_prices`, on by default) writes the price inside the choice's name
  (`.rfb-opt-price`, so the Summary reads "Car Tours £55.00"); Style > Choices > Price colours it.
- **Total amount > Works out.** "A formula" (as before) or "The prices of the picked choices" (`sum_prices`, with
  `sum_keys` from Choice fields to add up; empty: every priced field). `Schema::sum_prices()` and `sumPrices()` in
  `frontend.js` add the picked choices' prices; nothing picked gives no price (the Total's text). Rules still win.
- **Currency per field.** Amount, Total amount and Choice fields have Currency: the form's (Form settings > Currency) or
  a symbol of their own (`Money::symbols()`, or Other). Stored as the field's `currency`; `Money::for_field()` swaps the
  symbol and keeps the form's position and separators, on the page, in records, emails and when an amount is parsed.
- **Currency in Edit Mode.** The preview draws each field from the Form settings saved when the editor opened, so a
  changed Currency did not show until the page was saved and opened again. Amounts
  that follow the form carry `data-rfb-cur`; in the editor `refreshEditor()` (`frontend.js`) reads Form settings from
  the editor's page settings model as they are now and writes the symbol, its side and the separators again on every
  change and after every field is drawn. Totals are worked out over the whole preview as choices are picked.
- **Required mark.** Every field with Required (and Choice cards) has Required mark: text such as "(Required)"
  written after the label (`data-rfb-mark`, `content: attr(data-rfb-mark)`); empty keeps `*`. Style > Label > Required
  mark has its color, typography and space before.

Check: `scripts/check-form-prices.mjs`.

## Address field, form-field Display Conditions, Choice picture size (0.123.0)

- **Address field** (`rfb-field-address`, type `address`). A text box with a combobox list under it: the addresses
  that match what is typed. The plugin stays offline, so the addresses are the site owner's own: Addresses (one per
  line) and/or a .txt / .csv file from the Media Library (up to 50,000 lines; CSV cells joined with ", "). Classes\Address
  holds the matching (every word typed starts a word of the address; those starting with what was typed first, then
  shorter), shared with `searchAddresses()` in `frontend.js`. A list of 300 or fewer goes with the page and is
  searched in the browser; a longer one (or a file) is searched by the site: `admin-ajax.php?action=refraction_fb_address&collection=&field=&q=`
  (`Shortcodes::address_search`, only for an Address field of a form that takes submissions, at most the field's
  "Suggestions shown"). Keys: arrows move (`aria-activedescendant`), Enter or a click picks, Escape closes. Only
  addresses from the list: the browser refuses another address before sending, the server checks again
  (`Address::allows`). Style > Suggestions styles the list; in the editor the list stays open under the box, in the
  flow, while it is styled (Show the list in the editor).
- **Display Conditions > Form field's answer** (`form_field`). Field (the Form page's fields, filled by
  `assets/js/editor/display-fields.js` from the page as it is now: a field's own key, else the key the page already
  gave it (`rfbFieldKeys` in the document config), else one made from its label), Answer (the Form Builder's
  comparisons) and Value. The server cannot know an answer, so `Module::plan()` works out the other conditions first
  ("all" with one false, or "any" with one true, settles it) and otherwise prints the element with `data-rfb-cond`
  (the Form Builder's own rule format); the form's script shows or hides it as the visitor answers, and a container
  whose elements are all hidden closes up. In the editor every element stays visible with its badge (Form pages have
  no "Show elements with conditions" setting: they used to hide such elements in the editor; fixed).
- **Choice > Image cards**, Style > Choices: Card width (cards of that width, as many as fit), Picture width, Picture
  height (instead of Picture shape), Picture fit (crop, whole picture, stretch), Space around the picture, Picture
  corners (CSS variables `--rfb-ch-card-cols`, `--rfb-pic-*`).

Check: `scripts/check-address-conditions.mjs`.

## Conditions everywhere, unavailable choices, Total amount, stepper look (0.124.0)

- **Conditional visibility on every element of a Form page** (`Classes\Element_Conditions`). Widgets (through their
  common controls) and containers get Advanced > Conditional visibility with the fields' own controls
  (`rfb_el_cond_*`; fields keep `cond_*`, built by the same `Element_Conditions::controls()`). The editor shows the
  section on Form pages only, and not on widgets that have the field one (`display-fields.js`). On the site the element
  carries `data-rfb-cond` and the form's script shows, hides or disables it. `Editor_Forms::collect()` passes the
  rules of the elements around a field (and Display Conditions made only of form fields' answers) to the field as
  `guards`; `Schema::is_shown()` checks them on submit, so a required field inside a hidden element is not asked for.
- **Disabled when**: a third action for field and element rules. The element stays in view, greyed
  (`.rfb-is-disabled`), its inputs off; on submit it counts as not answered.
- **Not available when** (Choice details: field key, condition, default "is greater than", value, text while not
  available). Cleaned into `option_extras[value].off`; the label carries `data-rfb-off`; the script greys the choice
  (`.is-off`), shows the text in place of the price, disables it and lets go of it when picked; the server refuses it
  ("This choice is not available for your answers.").
- **Total amount** (renamed from Total): with no formula, or Works out > Add up the picked prices and amounts, it adds
  the picked choices' prices, the picked choice cards and the Amount fields (`Schema::counts_in_total()`,
  `data-rfb-priced`). It is shown, never typed.
- **Number > Buttons look**: Grey buttons, full width (`.rfb-count--boxed`); Style > Minus and plus buttons sets
  colors, button width, height, widest and sign size (`--rfb-step-*`, `--rfb-count-max`).
- **Image cards**: Style > Choices > Picture and card size is its own group; a long name and its price wrap inside the
  card.

Check: `scripts/check-form-conditions.mjs`.

## Text that changes with the answers, real addresses, focus ring (0.125.0)

- **Changes with the answers** (`Classes\Answer_Text`). Heading, Text Editor, Button, Alert, Icon Box, Image Box, Icon
  List, Image and Icon get a Content section after their first one (shown on Form pages only): rows of When field
  (the form's fields, filled by `display-fields.js`), Answer, Value, and what to show (title, description, text, an
  Icon List item's text, a picture, an icon). On the site the rows ride after the widget's content as
  `<template data-rfb-swap>` (texts through `wp_kses_post`, pictures as URLs, icons as their HTML); `applyConditions()`
  swaps the parts (`swapContent()`): the first row whose answer matches wins, by value or by the choice's name; none
  restores the widget's own content. These widgets draw their editor preview themselves, so in Edit Mode
  `previewSwaps()` reads the rows from the widget's settings and shows the row set in "Show in the editor" (0: the
  widget as set).
- **Address > Suggestions come from > Real addresses (OpenStreetMap)**. Owner-requested exception to "offline" (see
  CLAUDE.md): off by default, chosen per field. `Address::lookup()` asks Photon (`photon.komoot.io/api`) from the
  site's server through `admin-ajax.php?action=refraction_fb_address`, with Near (latitude, longitude) as a bias
  and Only in these countries as a filter, labels each place as name, house number and street, district, town,
  county, postcode (`Address::labels()`), and keeps each answer for a week (transients). The field's own addresses
  that match come first. In the editor the lookup is tried with the field's settings (editors only, nonce). "Only
  addresses from the list" asks the lookup again on submit.
  At most 120 new outside lookups per connection in ten minutes (`Address::ONLINE_TRIES`); answers already kept do not count.
- **Style > Input > Focus > Focus ring**: the form's ring, None (`--rfb-focus-ring: none`, border back to the box's
  own), or My own color and width.

Check: `scripts/check-answer-text.mjs`.

## More changes with the answers (0.126.0)

- **AND / OR.** Every row (widgets' and Choice fields') has And another field: No, AND (both match) or OR (either
  one). `Answer_Text::condition_controls()` / `condition_of()` give `{ match: all | any, rules }`; `rowMatches()` in
  `frontend.js` checks it, by value or by the choice's name.
- **Choice fields** (Radio / Checkbox): Content > Changes with the answers (`rfb_choice_swaps`): the choice to change
  (name, value or place in the list) and its Name, Picture, Icon, Line of text, Badge or Price. Cleaned into the
  field's `swaps` (`Schema::choice_swaps()`); the wrapper carries them as `data-rfb-choice-swaps` and `swapChoice()`
  changes one choice at a time (parts it did not have are added and taken away). For each choice the first matching
  row wins. `Schema::totals()` counts the changed price (`with_swaps()`, matching a choice by value or name), so the
  stored total is the one shown. Show in the editor previews a row (server side, `Schema::apply_swap()`).
- **Price** (`rfb-price`): another price, written in the form's currency. **Amount** (`rfb-field-currency`): another
  amount put in the box, only while the visitor has not typed in it.
- **Icon List**: rows with Item to change 0 make a new list (each matching row an item with its text and icon, the
  list's own icon when empty; `swapList()`); 1, 2... change one item as before.

Check: `scripts/check-answer-text.mjs` (extended).

## Hidden fields in rules, empty choice target, Icon List items (0.127.0)

- **Hidden fields**: printed as a bare `<input data-rfb-key>`, so `fieldValue()` read them as empty (it looked for
  inputs inside the keyed element). It now reads the element itself when it is the input.
- **Then change the choice left empty**: `Schema::choice_swaps()` used to skip the row (no choice found), so nothing,
  price included, changed. Empty now means the choice named by the row's own "is" rule on this field, else every
  choice.
- **Icon List rows** have Then show: A new list (Items) or A change to one item (Item number, Text, Icon). Items is a
  list control inside the row (`Controls\Control_List_Items`, `rfb_list_items`, `assets/js/editor/list-items.js`):
  each item a text (**bold**) and its own icon from the editor's icon library (empty: the list's own icon), added,
  removed and moved. The matching rows' items make the list, in row order (`swapList()`); rows made in 0.126.0 (one
  item each) still work.

## Records on a page: Records Dashboard (0.129.0)

A collection's records can be worked with on any page, by people who are signed in: the **Records** widgets (Sidebar
Panel, Records Table, Record Details) list them with search, status and date filters, show one record's details in an
Off-Canvas and change its status. See [records-dashboard.md](records-dashboard.md). `Records::query()` now also takes
`from` / `to` (`Y-m-d`) for the day a record was made.

## Dropdown prices, number field on a choice, Tool Tip, Itemization (0.153.0)

- **Dropdown prices.** Dropdown > Content > **Choice prices** gives each choice a price (rows name the choice by label
  or value, or follow the order), counted by Total amount (adds up / `{key}` in a formula) and Itemization. **Show the
  prices** writes it after the name in the list ("Five Bedroom — $264.00"); off, only the names show and the price
  still counts. Currency: the form's, or the field's own. Each `<option>` carries `data-rfb-n` (the price) and
  `data-rfb-label` (the plain name).
- **A number field on a choice.** Choices (many) > Choice details > **Number field (how many)** (and **Highest
  number**, 10 by default) puts − 0 + under the choice. More than 0 ticks the choice, 0 unticks it, ticking it makes it
  1; the price counts once for each (Total amount, Itemization, Summary "Inside the fridge × 3"). The count is sent as
  `values[key__qty][choice]`; the server keeps it between 1 and the highest and stores the choice once per count
  (`["fridge","fridge","fridge"]`), so rules ("contains") and exports keep working; `Schema::display()` reads
  "Inside the fridge × 3" and `number_of()` counts each one.
- **Tool Tip** (every field widget except Hidden, and Choice cards). Content > **Tool Tip**: paragraphs (one empty to
  start: no tooltip until it has words; **Add Paragraph** for more), **Tooltip trigger text** (shown instead of the
  icon, underlined), **Trigger icon** (none, one you choose, or the info icon), **Tooltip position** (Auto: above, or
  below when there is no room; Left / Right fall back to above or below on a phone). Style > **Tool Tip**: background,
  text color, typography, widest, corners, padding, trigger color and icon size. A choice has its own **Tooltip** in
  Choice details: an i in the corner of a tile, card or picture (beside the name in a list; a blank line starts a new
  paragraph). The bubble opens on hover (pointers that hover), on keyboard focus, and on a tap (phones); Escape or a
  tap elsewhere closes it; it is moved sideways to stay on the screen. Clicks on the trigger never tick a choice or
  focus the box. Markup: `span.rfb-tip[data-rfb-tip]` inside the label or legend, with `.rfb-tip-trigger`
  (role button) and `.rfb-tip-bubble` (role tooltip, the trigger's `aria-describedby`); labels read by the Summary
  leave the tooltip out (`labelText()`).
- **Itemization** (`rfb-itemization`, only in a Form page's panel, forms and event types). Lines: **A field's answer**
  (a line for each picked choice with its price, or one line for the field, for example "Extras"; with no key, every
  field with prices in page order; Dropdowns, Choices, Choice cards and amounts), **A number times a rate** (`{n}
  Hour @ ({rate}/hour)`), **A fixed fee** (with a note such as "Included") and **A discount** (a fixed amount or another
  field's number, shown after the subtotal as "-$5.00"). Each line can be bold, and shown at 0. Then **Subtotal**
  (optional) and **Total**. Drawn by `applyItemization()` on every answer; in the editor's preview every line shows
  (a dash while nothing is picked) and follows picks there. Nothing is stored: a Total amount stores the amount.

Check: `scripts/check-form-extras.mjs` (panel, Edit Mode, site, a 390 px touch phone, the stored record).

## Place the parts, Number price and words, hiding the marks, tooltip modes (0.154.0)

- **Place the parts yourself** (Choice (one) and Choices (many), Look: Icon tiles, Cards with text, Image cards; Content, after Choice details): a place for each part of every choice: Picture or icon, Name, Price, Line of text, Badge and (Choices (many)) Number field. The places are top, middle or bottom, each left, center or right, or Hidden; the badge can also stay On the top edge. Defaults when switched on: name top center, price bottom left, picture or icon bottom right, text in the middle, number field bottom center. Stored as `arrange` on the field (`Schema::arrange()`, `Schema::ARRANGE_DEFAULTS`); null keeps the Look's own layout and markup.
  - Markup: the input, then up to three rows `.rfb-arr.rfb-arr-{top|middle|bottom}`, each with `.rfb-arr-cell.is-{left|center|right}`; a cell names its parts in `data-rfb-slot`, so Changes with the answers puts a part the choice did not have in its own place. The price leaves the name; the Summary still reads "Name $25" (`choiceText()`). A hidden name stays for screen readers (`screen-reader-text` right after the input).
  - Rows are wrapping flex lines: the side cells share the room so the center stays centered, and a part that does not fit moves under the one before it (never over it). The corner marks keep clear: the tooltip i and the tile dot reserve room in the top row (both sides alike); on a choice narrower than 150 px (container query) the top row starts under them. The image card's check moves onto the card's top left corner; a card's radio sits in its top left corner.
  - The places are the same on every screen size (they are places in the markup, not CSS).
- **Hide the checkbox or radio circle** (Content, Looks List, Cards with text, Image cards): the old Style > "Hide the radio beside the name" (image cards only), moved and extended, same setting `ch_name_radio_hide`. A list keeps the input for the keyboard (invisible) and shows the picked choice in the accent color and bold; cards and image cards show it by border and color. Tiles have only a dot (Style > Choices > Hide the mark).
- **Number: Words and price** (Content > Words and price): Words beside the number (`affix_text`, "Full Bath"), on its Left or Right (`affix_side`), drawn inside the box (in the minus and plus box too): `span.rfb-input.rfb-num-affix > input.rfb-num-input + span.rfb-num-text`; the number is as wide as its digits (`--rfb-num-ch`, set by the script) and a click on the words types in the number. Price for each (`unit_price`): the field is priced, Total amount "Add up the picked prices" and the Itemization count number × price (`Schema::price_of()`, `priceOf()`); in a formula `{key}` is still the number. Show the price (`unit_price_shown`): "$25.00 each" after the label. The answer reads "2 Full Bath" (Summary, emails, records).
- **Tool Tip: Opens from and Opens on** (every field's Tool Tip; also its choices' own tooltips): Opens from The icon or words, or The whole box (anywhere on the field; for a choice's tooltip, anywhere on that choice). The bubble still points at its icon or words. Opens on Hover (a tap on phones) or Click or tap (stays open until a click elsewhere or Escape). Stored as `tip_on` / `tip_open` on the field; the markup carries `data-rfb-tip-on="box"` and `data-rfb-tip-open="click"`. Whole-box hover is drawn by the script (`is-hover`, `is-focus` from `boxTips()`); a mouse click on a hover-mode box does not pin it, a tap does.
- Check: `node scripts/check-form-arrange.mjs --site DIR --port N --shots DIR` (panel, Edit Mode with a place changed live, the site with the Itemization, Total and the server's total, a 390 px touch phone with no part over another).

## A price for each number, Itemization text lines and hiding its title or total (0.155.0)

- **Number: Price > A price for each number** (Content > Words and price; `price_by` = `table`). **Prices** (`price_table`) is one `number|price` line each (`|`, `:` or `=` between): `1|0`, `2|30`, `3|50`, `4|70`, `5|90`. The price is what the whole answer costs at that number (2 Full Bath costs 30 in all, not 2 × 30). A number between two rows costs the row below it; below the first row it costs 0. **Past the last row** (`price_after`): Keep adding the last step (6 = 110, 7 = 130; the step is the last row's price less the row before, per number) or Stay at the last price. Stored as `unit_prices` (`[[1,0],[2,30],...]`, sorted, at most 100 rows) and `unit_prices_after` (`step` | `stay`); `unit_price` is then null and the field is `priced`. `Schema::table_price()` / `tablePrice()` (frontend.js) are the same rule; `price_of()` uses it, so Total amount "Add up the picked prices", the Itemization ("2 Full Bath $30.00") and the server's total agree. In a formula `{key}` is still the number.
  - The box carries `data-rfb-price-each="0"` (so everything that looks for a priced number still finds it) and `data-rfb-price-table` (`{rows, after}`).
  - **Show the price** writes the price of the number in the box beside the label (`.rfb-unit-price.is-table`, no "each"), drawn by the server for the first number and again by `applyUnitPrices()` on every change, on the site and in Edit Mode (the editor then writes it in the currency set there from `data-rfb-price`).
- **Itemization: Title** and **Total line** switches (`show_title`, `show_total`, both on by default; their text controls show only while on). With the total off the config's `total` is null and no total row is drawn.
- **Itemization line: Text, or a field's answer (no price)** (`source` = `info`). With no field key: the words alone (`.rfb-it-row.is-info.is-text`, the whole line). With a key: the field's name (or the line's Text) and its answer as the Summary reads it (`answerText()`: email, phone, date, address, a choice's name...), `.rfb-it-row.is-info`. Never counted in the subtotal or total. It shows once answered; **Show before it is answered** (`show_empty`) shows a dash until then (Edit Mode always shows it). An answered field counts as something picked, so the box leaves its "Text before anything is picked". A long answer wraps inside the box (phones).
- Check: `node scripts/check-form-price-table.mjs --site DIR --port N --shots DIR` (panel, Edit Mode with the price and lines following the stepper, the title switched on live, save, the site with 7 = $130 and the server's total, a 390 px touch phone with a long email).

## Number field outside the box, placed pictures to the edge, choice height, picture background, the selection mark's look (0.156.0)

- **Number field outside the box** (`qty_outside`, Choices (many), Looks Icon tiles, Cards with text, Image cards; Content, after Place the parts yourself; with or without placed parts). CSS only, from the switch's `selectors`: each `.rfb-check.has-qty` keeps room below it (`margin-bottom`) and its `.rfb-opt-qty` is placed there absolutely, as wide as the choice (`--rfb-qty-out-h`, 36 px; `--rfb-qty-out-gap`, 8 px). The markup does not change, so the count, the tick and what is sent work as before; off by default.
- **A placed picture reaches its side.** In a place (`.rfb-arr-cell`) the picture is as wide as it is drawn (`width: var(--rfb-pic-w, auto)`, `align-self: auto`, the image cards' own `align-self: stretch` no longer applies there), so Bottom right ends at the choice's right padding edge and Bottom left at its left; the image itself leans to that side (`object-position`). Before, the picture box filled its whole place and the image sat inside it, short of the edge.
- **Choice height** (`ch_min_height`, Style > Choices, responsive): the least height of every tile, card or image card.
- **Picture background** (`ch_pic_bg`, image cards, Picture and card size): `--rfb-pic-bg` behind the picture (was always a light grey).
- **Selection mark** (Style > Choices > Selection mark, tiles, cards, image cards): **Color** (`ch_mark_on`, the old Selected > Dot / radio color, moved here: same setting, saved values kept), **Background color** (`--rfb-mark-bg`, empty: the Color), **Rounded corners** (`--rfb-mark-radius`, px or %; empty: the Look's circle, or 6 px for a card's checkbox), **Icon** (`ch_mark_icon`, a library icon; uploaded SVGs are not offered), **Icon padding** (`--rfb-mark-pad`, px) and **Icon color** (`--rfb-mark-icon`, white by default). The icon is stored on the field (`mark_icon`, `Schema::option_icon()`) and drawn as `span.rfb-mark` last in each choice (`has-mark-icon` on the choice), so the name stays right after the input for the Summary; the Look's `::before` mark is then hidden. Tiles and image cards show it on their corner when picked (same place and size settings); cards keep it in the mark column as an empty ring until picked. Hide the mark hides it too.
- Check: `node scripts/check-form-choice-style.mjs --site DIR --port N --shots DIR` (panel, Edit Mode with a change shown at once, the site with the stored count, a 390 px touch phone).

## Choice details section, a price for each number on a choice, Style > Number field, Itemization field list, headings and dividers (0.157.0)

- **Choice details** (`section_choice_details`, Choices one and many): its own Content section after Choices, holding the `option_extras` repeater and then the Tool Tip settings under a `tip_heading` heading (`Field_Settings::register_tooltip_controls( false )` adds them to the open section). Choices no longer get the `section_tooltip` section; other fields keep it.
- **A price for each number on a choice** (checkbox rows with a Number field): `qty_price_by` ('' = the choice's price times the number, `table`), `qty_prices` (number|price lines), `qty_after` (`step` keeps adding the last step, `stay`). `Schema::option_extras()` keeps `qty_prices` (from `price_table()`) and `qty_after`; `number_of()` uses `table_price()` for it; the input carries `data-rfb-qty-prices='{"rows":…,"after":…}'`, read by `choiceAmount()` / `tableAmount()` in frontend.js (Total amount, Itemization).
- **Style > Number field** (`section_style_choice_qty`, checkbox only): every setting is a `--rfb-qty-*` variable on the widget that `.rfb-check .rfb-opt-qty` reads (`-btn-bg`, `-btn-color`, `-btn-hover-bg`, `-btn-hover-color`, `-btn-w`, `-sign`, `-bg`, `-color`, `-border`, `-radius`, `-h`, `-max`); the font is a typography group on `input.rfb-qty-input`.
- **Itemization lines**: `field` is a SELECT that the editor fills with the form's fields (`display-fields.js`, the `[ 'lines', 'field' ]` pair, only for `rfb-itemization`; a saved key no field has now stays listed by its key). `show_text` (Show/Hide; off saves '', so a missing value counts as shown) hides the line's text, `hide_text` in the config. A choices line with `split` each and a Text draws a heading row (`is-head`, not counted) and its picks get `is-pick`; per line: `pick_indent` (`--rfb-it-indent`), `pick_color`, `pick_typography`, `head_color`, `head_typography`. `line_above` gives the line's first row `has-rule` (`--rfb-it-line-rule`, `--rfb-it-line-w`). Rows carry `refraction-repeater-item-{_id}`, so the per-line `{{CURRENT_ITEM}}` styles reach rows drawn by the script, in Edit Mode as on the site.
- Check: `scripts/check-form-choice-extras.mjs` (panel, Edit Mode, site, server total, 390 px phone).

## A choice's own tooltip settings in its row (0.158.0)

- Each Choice details row (`option_extras`) has, under its Tooltip text (`tip`) and shown once there is text: `opt_tip_trigger` (words in place of the icon), `opt_tip_icon` (none, custom, info) with `opt_tip_icon_custom`, `opt_tip_position` (auto, top, bottom, left, right), `opt_tip_on` ('' = as the field's, `trigger`, `box` = the whole choice box) and `opt_tip_open` ('' = as the field's, `hover`, `click`).
- `Schema::option_extras()` keeps them as `tip_trigger`, `tip_icon`, `tip_icon_custom`, `tip_position`, `tip_on`, `tip_open` (reading either name, so a cleaned definition cleans the same again). `Field_Renderer::option_tip()` draws the choice's tooltip with them; what opens it falls back to the field's Tool Tip settings.
- Opens from the whole choice box: pointing anywhere on the choice shows its tooltip; a tap (or a click, on Click or tap) opens it and the choice is still picked as usual (frontend.js `boxTips()`).
- The field's own Tool Tip at the bottom of Choice details is headed "Tool Tip beside the field's name".
- On phones (under 768 px) a tile with its own tooltip starts its name under the corners (34 px), so the dot and the i never cover it.
- Check: `scripts/check-form-choice-extras.mjs`.

## Promo code field, Steps progress design, Number field button height (0.159.0)

- **Promo code** (`modules/form-builder/widgets/field-promo.php`, type `promo`): Content > Codes is a list of codes, each with Takes off (a percentage or a fixed amount), How much, Last day (works to the end of that day, site time zone), Uses allowed (0: no limit) and Lowest total. Content > Texts: the Apply and Remove buttons' words, the applied message (`{code}`, `{discount}`), the not-valid message and "Show in the editor" (the empty field, the first code applied, or a code that is not valid). Codes are kept in capitals; visitors may type them in small letters.
- How it works: Apply (or Enter) asks the site about the one code typed (`Shortcodes::promo_check`, `refraction_fb_promo`, at most 20 tries in 10 minutes per visitor and form); the answer says whether it is good and what it takes off, never the other codes. A good code lowers every Total that adds up prices (one code after another, in page order) and adds a discount line to the Itemization ("Promo code (SAVE10)") unless a Discount line already names the field (then that line shows it). Under its lowest total the code says so and takes nothing off. Typing again or Remove takes the code off. On submit the server checks the code again (`Schema::validate`), takes the same discount in `Schema::totals()` and counts the use (option `refraction_fb_promo_uses`, per form); a used-up or expired code is refused with its message.
- Style > Apply button and message: Button beside the box or under it full width (per device), space between, the Apply button's Button settings (`Form_Buttons::style_controls`, prefix `apply`), the Remove button's color and font, the message's font and colors (applied, not valid), the box's border while applied, space above the message.
- Steps: Layout and progress > "Step title above the fields" (Show / Hide). Style > Progress on top (layout Progress on top): Position (left, center, right, justify; per device; Numbered steps, Ring, Dots), Step names (all, the current one only, none; per device), space between steps and under the progress, the numbers' circle size, font size, corners and space beside the name, colors for to do / current / done (circle, number, name), the names' font, and a box (background, border, corners, padding).
- Choices (many), Style > Number field: Button height (the − and + buttons, centred in the box). Height and Widest now also apply when the Number field sits outside the choice box (narrower than the choice, it is centred under it).
- Checks: `scripts/check-form-promo.mjs`, `scripts/check-form-steps-style.mjs`; tests in `scripts/test-form-builder.php` (promo cleaning, checks, discount, submit totals).

## Itemization: the answer beside a line's text (0.161.0)

- Each Itemization line that is one line for a field (A field's answer with Show "One line for the field") or a number line (A number times a rate) has **Answer beside the text** (`answer`): None (as before), In brackets (`answer`: "Sq ft (3000 - 3499 sq ft)", "Duration (3 hours)") or Times the number (`times`: "Duration (25/hour) × 3"; for a number field or a number line, other fields fall back to brackets). A line for each picked choice has no such setting: each pick is already its answer.
- What the answer is: a Dropdown, Radio, Checkboxes or Choice cards field: the picked choices' names (several joined with ", "); a Number field: the number and **Words after the number** (`answer_words`, "hours"; empty: the field's own words beside its number, "3 Hour", on their side); any other field: its answer as the Summary reads it (`answerText()`). With the line's text hidden, the answer alone without brackets. Nothing chosen: no answer; in Edit Mode "(…)" shows where it goes.
- Drawn by `itemizationLines()` (`answerOf()`) as `dt > span.rfb-it-answer` after the text, before the note; it wraps with the text on a phone. Style > Text: **Answer color** (`--rfb-it-answer`; empty: the line's color) and **Answer** font.
- The config (`Itemization::lines()`) carries `answer` only for the lines that can have it, and `answer_words`.
- Check: `scripts/check-form-itemization-answer.mjs` (panel, Edit Mode at once and its color, the site, a 390 px phone with a long answer).

## Address City, State and Zip boxes; Account field (0.165.0)

- **Address > City, State and Zip boxes** (`address_parts`: City, State / Province, Postal / Zip code, Country; none by
  default). Each chosen part is its own field right after the Address (`Editor_Forms::collect` asks the widget's
  `part_fields()`), under a key made from the Address's (`pickup_city`, `pickup_state`...; the Address keeps them in
  `address_keys`), so each is its own answer, its own records table column (Boxes as columns in the records table, on by
  default), CSV column, rule target and email line. The boxes are drawn by the Address widget (`after_field()`) in a
  `.rfb-addr-group` with it; each has its label and placeholder, and is required when the address is (Boxes required
  too). Picking a suggestion fills them and keeps only the street in the address box: Real addresses (OpenStreetMap)
  give every part (`Address::places()`: the place's name with number and street, city, state, postcode, country; a town
  found by its name is its own city), and a line of the owner's list gives them when written
  `Address | City | State | Zip | Country` (shown with commas, `Address::split_line()`). With boxes, "Only addresses
  from the list" takes the street of a listed address. The suggestion request answers `places` beside `items`.
- Style > City, State and Zip boxes: each box's share of the row per device (50% / 25% / 25% on computers and tablets;
  city on its own line and state and zip side by side on phones), the spaces, labels, and the boxes' height, font,
  colors, border, corners and padding (empty: as Style > Input).
- **Account** (`modules/form-builder/widgets/field-account.php`, type `account`, `Classes\Account`): tabs Guest Booking /
  Create an account / Sign in (choose which, which opens first, and "Show in the editor", including "a visitor signed
  in already"). Create an account asks Password and Confirm Password (at least Shortest password, 8 by default; the
  browser checks the two match); Sign in asks the password, with a "Forgot your password?" link to WordPress's own page.
  The email is the form's Email field (Email field key, or the first one); the name its first Name field.
- On submit (`Shortcodes::submit` → `Account::check()` then `apply()`): a taken email ("Sign in instead"), a short or
  different password, or a wrong password (at most 10 tries in 10 minutes per connection) stop the form on the field.
  Then the WordPress user is made (the site's role for new users unless that role can edit posts, then subscriber;
  the office gets WordPress's new-user note) or the visitor is signed in, and the booking is saved. The record keeps
  only the choice (guest, register, signin, or member for someone signed in before): the passwords are posted as
  `rfb_account[key][...]`, outside the form's values, and never saved. The boxes of the tabs not chosen are disabled,
  so they are not sent or checked. Only at the top level of a form (never inside a Group, Repeater or card).
- Style > Account tabs: side by side or one under another (per device), the bar's color, space and corners, the tabs'
  height, corners, font and Normal / Hover / Chosen colors (green bar, light green chosen tab by default). Style >
  Account boxes: space under the tabs, password boxes side by side or one under another (one under another on phones),
  labels, texts and the link. The password boxes take Style > Input.
- Check: `scripts/check-form-account-address.mjs`; tests in `scripts/test-form-builder.php`.

## Account: Sign in on the form, the visitor's details, default keys (0.166.0)

- **Sign in tab**: Username / Email Address, Password, the "Forgot your password?" link, a **Sign in** button (Form_Buttons
  settings, prefix `signin`: type, size, icon (an arrow on the right by default), ID; Style > Sign in: typography,
  colors, background, border, corners, padding, hover animation) and a status line, in a `.rfb-account-signin-box`
  (Style > Sign in: width 440 px, full width on phones; alignment, centered by default; spaces; link side; button full
  width or as its text; message color). The button (or Enter in the boxes) posts to
  `admin-ajax.php?action=refraction_fb_signin&collection=…` (`Shortcodes::signin()`: the form's own nonce, the same
  10-tries-in-10-minutes limit as on submit, `wp_authenticate` with a username or an email). The page does not reload,
  so every step keeps what was filled in. The tabs then give way to "You are signed in as …", the answer becomes
  `member`, and `refreshToken( form, true )` fetches a nonce for the signed-in visitor (the page's nonce was the signed
  out one's, and `wp_create_nonce` in the sign-in answer itself would not see the new session cookie yet). Pressing
  Submit on the Sign in tab without the button still signs in on the server (the Username box, else the form's email).
- **Details** (`Account::ROLES`, `PART_ROLES`, `role_of()`, `detail_fields()`): firstname, lastname, email, phone,
  address, city, state, zip_code. A field holds one by type (Email, Phone, Address, a Name field for first + last, the
  Address's City / State / Zip boxes) or, for a Text field, by its key or label (aliases: first_name, given_name,
  surname, mobile, town, province, county, postcode, postal_code, "Zip Code / Postal Code"...). The first field of each
  counts (not inside a Repeater or a choice card). `Account::details()` reads WordPress's names and email, then
  `rfb_phone`, `rfb_address`, `rfb_city`, `rfb_state`, `rfb_zip_code`, falling back to WooCommerce's `billing_*`.
- **Fill in their details** and **Lock the filled details** (both on): after signing in, and on page load for a visitor
  who comes signed in (`details` in the field's `data-rfb-account`; not in the editor), `fillDetails()` in frontend.js
  puts the account's values in (sending `input`/`change`) and makes those boxes `readonly` (class `is-rfb-locked`; not
  disabled, so they are sent). A detail the account lacks stays as typed and open. On submit a signed-in visitor's
  locked fields take the account's values (`Account::locked_values()`), so editing the page changes nothing; after the
  record is saved `Account::remember()` keeps what the booking said on the account (phone, address, city, state, zip;
  first and last name only when the account has none).
- **Default keys**: a new field without its own key gets the detail it holds as its key (`Account::key_hint()` in
  `Editor_Forms`' key assigner: own key, then the key it was saved with, then the hint, then the label), so "First
  Name" is `firstname`, Email `email`, "Postal / Zip code" `zip_code`. An Address keyed `address` gives its boxes
  `city`, `state`, `zip_code`, `country`; other Addresses `pickup_city`... (`key_hint` on the part fields). Fields keep
  the keys they were saved with.
- Check: `scripts/check-form-account-signin.mjs`; tests in `scripts/test-form-builder.php`.

## Steps and fields reviewed (0.200.0)

- **A step only for some answers**: in a step's row, "Show only for some answers" with a Field key, a condition and a
  value (`step_if`, `step_if_field`, `step_if_op`, `step_if_value`). `Editor_Forms::step_rule()` cleans it (never for the
  last step: it holds Submit). On the server it is one more guard of every field in the step, so a left-out step's
  required fields are not asked for. On the page the step's content is wrapped in `.rfb-step-if[data-rfb-cond]`;
  `initSteps()` treats a step whose wrapper is hidden as skipped: Next, Back, the progress, the sidebar, the accordion
  and "Step 1/6" leave it out. Edit Mode keeps the step in view, with a line that says when it shows.
- **Long text**: Lines tall, Grow while typing, Tallest and the characters are one group, "Height and length".
- **Pictures** (choice cards, Image) are printed without the theme's inline size (`Field_Renderer::picture()`).
- **Go on after a choice** (`auto_next`, `goOnByItself()`): one question to pick from on the step, picked with the
  pointer. Arrow keys never go on.
- **Keep the answers after a reload** (`keep_answers`, `initKeep()`): `sessionStorage`, this tab only, until the form is
  sent. Files, signatures and passwords are not kept. The values go back before `setUp()`, so every field starts from
  them as if the server had written them.
- **Messages**: `problems( root )` lists what is wrong (controls by `validity`, signatures, repeaters with too few rows);
  `tell()` writes each message under its field (`.rfb-error-live`, `aria-invalid`, `aria-describedby`) and goes to the
  first; `recheck()` takes it away while the visitor answers. The browser's bubble is not used any more.
- **Arriving at a step** (`arrive()`): the progress comes into view when it is not; the focus goes to the first box, but
  to the step itself on a touch screen or when that box would open a calendar or a list.
- **Setting up**: `setUp( root, form )` prepares the fields of the form, and of a row the visitor adds.
- **Sending**: after the checks pass the form is marked `is-sending`; a second press does nothing.
- **Keys**: a new step's key is `step_<title>`. Before, a step titled "Service" took the key `service`, the field with
  that key became `service_2`, and no rule about `service` matched. Forms saved before keep their keys (their records
  are stored under them): there, use the key shown in the records table.
- New settings: Text and Long text length and count, Long text lines, Choices (many) fewest and most, Rating stars,
  upload drop area, step title tag, alignment and description style. A Rating saved before stays a dropdown on the site
  until its form is saved again; Look: Dropdown keeps it.
- Check: `scripts/check-form-steps-fields.mjs` (parts side by side; `--only checks,saved`).

## Layouts of Number, Dropdown, Time, Date and Country (0.201.0)

Content > **Layout**. A field nobody touched looks and works as before.

| Field | Show as | Its own settings |
|---|---|---|
| Number | box, buttons, slider | minus and plus (also both at the right, small arrows), jump between numbers, the slider's number and ends |
| Dropdown | the browser's list, list with a search box, buttons | |
| Time | clock, dropdown of times, buttons | 12-hour clock, Morning / Afternoon / Evening |
| Date (single) | calendar, row of days, day / month / year | days in the row, order of the lists, first and last year |
| Date (any calendar) | | on the page, as wide as the field, months side by side, weeks from Monday |
| Country | list, buttons | flag, Only these countries, Shown first |

All five: the label's position (above, left, right, per device; at the side it goes above on phones unless the phone has
its own choice), width, space and height; the box's greatest width, its side, the text in it. Buttons: how many in a row and
the space between; Style > Buttons (Days) and Style > Slider.

- `Schema::LOOKS` lists the looks per type; `clean_field()` drops a look the field can not have (buttons for Country need
  Only these countries; the date looks need the single calendar) and fills the limits (`look_limits()`, 40 buttons at most).
- The field's own `<input>` / `<select>` stays in the form, hidden by the script (`rfb-cp-native`), and keeps the answer:
  conditions, totals, the summary, kept answers and sending did not change. `initPick()` draws buttons, days and the
  three lists after it and answers with `input` + `change`; without the script the native box works.
- The server refuses a country that is not offered (`Schema::countries()`); times, limits and closed days as before.
- `scripts/check-form-layouts.mjs` checks all of it, on the site, on a phone and in Edit Mode.

## Number: looks and styling (0.204.0)

"Minus and plus look": in the box, boxed, at the right, arrows, separate, round, pill, line. Style > Input > Border radius rounds the whole box (its corners go to the buttons at its ends through `--rfb-ct-tl/tr/br/bl`); Style > Minus and plus buttons has the buttons' own corners, border, shadow, space and hover border, and the box around them. The number on a choice has the same looks (`qty_look`). Ticket limit and Tickets per person are the same field. The event's booking form (Event Details, Event Button) gets its settings from `Events\Base\Booking_Style`; its minus and plus are always in the markup and hidden until "Minus and plus buttons" is chosen. Date, Date and time and Time have Style > Calendar / Clock. Check: `scripts/check-number-style.mjs`.
