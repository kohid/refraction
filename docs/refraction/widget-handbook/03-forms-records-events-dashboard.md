# Widget handbook 3: Form Builder, Records Dashboard, Events, Dashboard widgets

# Widget families review: Form Builder, Records Dashboard, Events, Dashboard Widgets

I read the docs you listed, the readme changelog, the base classes and each module's `Module::get_widgets()`. I did not read any elementor-pro folder. Nothing was run in a browser, so every statement is from code and docs.

## 1. Architecture per module

### 1.1 Form Builder (`/home/user/refraction/modules/form-builder`)

**What it is.** A Form page is the document type `rfb-form` (`Documents\Form_Document`, a `refraction_library` post). Saving it turns its elements into a "collection", the stored form definition. The site prints the editor page inside the form. Records are private posts of type `refraction_fb_record`.

**Base classes (`base/`)**
- `Form_Field` (interface): one method, `raw_field(): array`. It returns the field as the Builder sees it, before `Schema::clean_field()` cleans it.
- `Field_Settings` (trait), used by every Form Builder widget:
  - It overrides `add_control()` so text, textarea, number, url, media and wysiwyg controls get Dynamic Tags on by default. Controls read as code are exempt (`typed_controls()`: `field_key`, `total_formula`, `total_fields`, `phone_pattern`, `time_min`, `time_max`, `unavailable`, `currency_custom`, `address_near`, `address_country`).
  - `get_categories()` returns `refraction-form-fields`.
  - `show_in_panel()` is true only on a Form page (`Form_Document`) or when no document is known.
  - It registers the Tool Tip, the conditional-visibility section (`Element_Conditions::controls( $this, 'cond_', 'section_conditions' )`) and the Advanced > "Records table" section (`field_key`, `in_table`, `show_public`, `add_filter`).
  - `shared_raw()` holds the common part of a field.
- `Field_Widget` (abstract, extends `Widget_Base`, implements `Form_Field`): one small class per type.
  - Name is `rfb-field-<field_type>`. It comes from `Field_Widget::PREFIX` plus the type, so `currency` gives `rfb-field-currency` and `url` gives `rfb-field-url`.
  - Title is `Schema::types()[type]`.
  - `features()` returns a list of keys that switch Content settings on:
    - `placeholder`, `default`, `required`, `options`, `limits`, `per`, `parts`, `source`, `upload`, `pad`
    - `date_limits`, `time_limits`, `stepper`, `unit`, `suggestions`, `input`
  - `has_widget_inner_wrapper()` is false.
  - Script and style depend on `refraction-form-builder-front`. Date, Time and Datetime also load `flatpickr`.
- `Nested_Field` (abstract, extends `Widget_Nested_Base`): base for Group and Repeater. It holds one container with `.rfb-nested-body` where fields are dropped. It has its own Box and Title styles.

**How a field widget registers**
1. Add the class name to `Module::get_widgets()` in `modules/form-builder/module.php:194`. The autoloader maps `Field_Foo_Bar` to `widgets/field-foo-bar.php`.
2. The category `refraction-form-fields` ("Form Builder") is added at `module.php:69`. `Form_Document::get_editor_panel_categories()` puts `refraction-event-fields` first, then `refraction-form-fields`.
3. The widget must be registered in the Form Builder `Schema` (type, palette, cleaning and validation). `Schema::palette()` groups the types: layout, content, basic, choice, advanced.

**How values are stored**
- On `refraction/document/after_save`, `Editor_Forms::sync()` reads the saved `_refraction_data`. It must not use `get_elements_data()`, because that causes an endless save loop (lessons.md:157).
- `Editor_Forms::collect()` walks the tree and calls `raw_field()` on every `rfb-field-*` widget.
  - Containers and the editor's own widgets only arrange. Group and Repeater children become `children`. Steps becomes step-break markers. Each Choice cards item becomes a free `card` Group.
  - A widget can opt out with `is_field(): bool`. The Event button of kind `submit` or `book` does this.
  - A widget can add extra fields with `part_fields()`. The Address City, State and Zip boxes do this.
- Each field gets a key once. The order is: its own Field key, then the key it was saved with, then `Account::key_hint()`, then one made from its label. Keys are stored per element id in `_rfb_field_keys`, and a number is added on a clash.
- `Collections::save()` writes the option `refraction_form_builder_collections`. The page id is kept in `refraction_fb_editor_forms`.
- Records are `refraction_fb_record` posts: JSON values, one meta key per plain top-level field for sorting and filtering, status, and `_rfb_reference`.
- Amounts are stored as plain decimals. A Choices (many) pick of 3 is stored as `[x,x,x]`.
- Passwords are posted outside `values[...]` and never saved.
- The server never trusts a posted Total. It recomputes it in `Schema::validate()` and `totals()`.

**Template and builder limits**
- All Form Builder widgets show in the panel only on a Form page: `Field_Settings::show_in_panel()`, also used by Submit, Steps, Badge, Price, Summary and Itemization.
- `Form_Canvas` is the opposite. It shows on every page except a Form page.
- Event fields and Itemization also work on event-type forms, which are Form pages.
- The Builder adds Conditional visibility to every element on a Form page (`Element_Conditions`).
- Text that changes with answers (`Answer_Text`) is added to core widgets on Form pages only.

**Editor preview**
- Field widgets render on the server. `render()` builds the field from the current settings: `raw_field()`, then `Schema::clean_field()`, then `Field_Renderer`.
  - On the site it takes the collection's cleaned field from `Editor_Forms::rendering()` and `with_live_text()`.
  - `rfb_choice_swap_preview` shows a chosen "changes with the answers" row in the editor.
- Widgets with `content_template` JS previews: Steps, Badge, Group, Repeater, Choice cards. Itemization is drawn by `applyItemization()` and fields by `enhance()`.
- Steps layouts, progress looks, currency and Itemization follow settings changes live. The script runs on `frontend/element_ready` (`previewSteps()`, `refreshEditor()`, `previewSwaps()`).
- Editor-side JS is `form-builder-editor`. It registers the nested element types and fills field lists (`display-fields.js`, `list-items.js`).

**Front-end scripts**
- `assets/js/frontend.js` is registered as `refraction-form-builder-front`. It handles: validation, steps, conditions, totals, itemization, pickers, country list, address, tooltips, promo, account tabs and sign-in.
- It is registered in `scripts/vite/shared/entries.mjs` as `form-builder-frontend`, `form-builder-editor`, `form-builder-admin` and `form-builder-wizard`.
- Styles are `assets/scss/front.scss` (`--rfb-*` variables, `.rfb-*` classes).
- The Form Builder JS is not in `elements-handlers-manager.js`. It uses its own script.

### 1.2 Records Dashboard (`/home/user/refraction/modules/records-dashboard`)

**Base class: `base/record-field.php`.**
- `Record_Field` extends `Widget_Base`. Name is `refraction-record-field-<type with dashes>`, so `choice_set` gives `choice-set`. Category is `refraction-record-fields`.
- A subclass supplies `static field_type()`, `get_title()` and `get_icon()`. It may override:
  - `kind()`: default is `Field_View::KINDS[type]`.
  - `looks()`: the "Show it as" options; the first is the default.
  - `field_types()`: `[]` means no Field select.
  - `needs_field()`, `default_label()`, `has_button()`.
  - `register_kind_controls()` and `config()`.
- Whole-record widgets use their own `kind()` values (`status`, `actions`, `tracker`, `reference`, `sum`, `items`). Their names are overridden by hand, for example `refraction-record-status`.

**Registration**
- The module lists classes in `Module::FIELD_WIDGETS`, and `get_widgets()` returns Sidebar_Panel, Records_Table, Record_Details plus those. There are 3 + 32 widgets.
- Categories: `refraction-records` and `refraction-record-fields`.
- `show_in_panel()` returns `Pages::editing( Dashboard::class )`. The Dashboard template type belongs to `modules/dashboard-pages`. Pages built earlier keep working.
- Handlers are hard-listed in `assets/dev/js/frontend/elements-handlers-manager.js:61-76`. A new type must be added there too, or it never runs.

**How values and data flow**
- Nothing is stored by the widgets. They read the Form Builder record chosen by:
  - a Records Table row (event `refraction:record-select` `{collection,id}`),
  - `?record=ID`,
  - or the newest record in Edit Mode.
- One admin-ajax action, `refraction_records`, is for signed-in users only. Each request carries a nonce and the widget settings as drawn, signed with an HMAC (`Records_View::sign/verify`). The access level is rechecked on every request.
- Operations: `rows`, `csv`, `record`, `status`, `field`, `input`, `save`.
- HTML comes from `Field_View::html()` and `Records_View`. The same code draws the first page, the editor preview and the AJAX answers.
- Edit and save go through `Field_Input` and `Record_Editor::apply()`. That calls `Schema::validate()` and recomputes Totals.
- Widgets talk by document events, with the record as `detail.id` and the sender as `detail.source`:
  - `refraction:record-select`
  - `refraction:record-changed`
  - `refraction:record-edit`
  - `refraction:record-collect`
  - `refraction:record-errors`
- A button look is drawn once with placeholders (`Field_View::BUTTON_HREF` and `BUTTON_TEXT`) into a `<template class="rf-rf__button">`. `fill_buttons()` and `fillButtons()` clone it per record.

**Editor preview**
- Server render only (no `content_template` on the Record widgets). It shows the newest record, or a placeholder "choose a collection and a field" in Edit Mode.
- `assets/js/editor/collection-fields.js` narrows field selects to the chosen collection (`window.refractionRecordsFields`).

**Front-end**
- `handlers/record-field.js` is shared by all record-field types, Reference, Sub Total, Total Amount, Itemization and Booking Status.
- `record-actions.js` is shared by Actions and Status. Others: `records-table.js`, `record-details.js`, `sidebar-panel.js`.
- Style handle: `widget-records-dashboard`.

### 1.3 Events (`/home/user/refraction/modules/events`)

**Two groups of widgets**
- Event content widgets, category `refraction-events`. They are plain `Widget_Base` classes and show anywhere.
  - They use the `widget-events` style.
  - Event Calendar and Event Gallery have handlers registered in `elements-handlers-manager.js:77-78`.
- Event form fields, category `refraction-event-fields`.
  - Each is `class Event_Field_X extends Field_<Type>` (a Form Builder widget) with `use Base\Event_Field;` (a trait).
  - The trait supplies:
    - name `rfb-field-event-<role>`, title and keywords;
    - the fixed key `event_<role>` via `event_raw()`;
    - `always_required()`, true for Title and Start.
  - They get all Form Builder Content, Style and Advanced settings, and show only on a Form page (`Field_Settings::show_in_panel`).
  - A form with an `event_start` field is an event type.
  - The Event button has a fixed name `rfb-field-event-button` whatever its kind.

**Storage**
- Event details are post meta `_rfe_<key>` (`Event_Data::FIELDS`). Dates are stored as site wall-clock `Y-m-d H:i` text.
- The post type is `refraction_event`. Taxonomies are `refraction_event_cat` and `refraction_event_type`.
- `Event_Types::make_event()` runs on `refraction/form_builder/submitted`. It maps the submitted answers `event_*` to meta, categories, picture, description, and `_rfe_record` / `_rfe_event`.
- Bookings are `refraction_booking` posts (`Classes\Bookings`).

**Preview**
- Server render. Event widgets without a chosen event show the newest event in the editor.
- Dynamic tags use `refraction/dynamic_tags/context_post_id`.
- Event Gallery uses `render_type => 'template'`.

**Calendar**
- The first view is printed with the page. Moving around calls `GET /wp-json/refraction/v1/events/calendar` (public, published events only). The newest request wins.
- The popup card sits in `<body>` as `.rf-cal-pop[data-for]`.

### 1.4 Dashboard Widgets (`/home/user/refraction/modules/dashboard-widgets`)

- Plain `Widget_Base` classes, category `refraction-dashboard` ("Dashboard"). They are not gated to any template.
- `Module::register_assets()` registers style `refraction-dashboard` and script `refraction-dashboard`. The editor gets `refraction-dashboard-editor`, which names the Data Table's per-column fields from headings.
- `Classes\Card_Controls` (trait, shared by Chart and Data Table) provides the Content > Card section. The card markup is `.rf-dash` > `.rf-dash__head` + `.rf-dash__body`.
- `Classes\Pure_Dashboard` holds the pure logic: number parsing, pasted tables, axis scale, formats, line paths. It is tested by `php scripts/test-dashboard.php` without WordPress.
- Everything is drawn on the server: HTML placed in percent, one SVG path for lines, SVG circles for pie and donut. There is no chart library and no outside request.
- Handlers: `assets/js/dashboard.js` scans on `frontend/element_ready/<widget>.default` hooks. It does the tooltip, sort, search, pager, draw-in and count-up.
  - It uses its own `prefers-reduced-motion` check and `IntersectionObserver`.
  - It does not import `animejs` (grep found no use). The Animation rule says animejs; check before adding new motion.
- Dynamic Tag `Site_Statistic` (`tags/site-statistic.php`, Site group).
- The Chart has a "Reveal animation" section with `rf_reveal_part`. Chart "Draw in when shown" and Stat Card count-up default to off (changelog 0.17x).
- **In Refraction Pro (0.4.0, `/home/user/refraction-pro/modules/dashboard-widgets`)** a new widget extends `Base\Dash_Widget`: write `body()`, `allowed()` and the controls; the card, looks, colors, numbers and draw-in come with it. Marks take their color from `--tone*` and their length from `--draw`, so a new layout works in every look and with animejs. Script: one handler, `assets/js/frontend/handlers/dash.js`.

## 2. Every widget

### 2.1 Form Builder (`rfb-*`, category Form Builder)

| slug | title | what it does | notable settings / Refraction behaviour |
|---|---|---|---|
| `rfb-field-text` | Text | single line | features: placeholder, default, required, suggestions (datalist from own list); Icon in the box; 0.200.0: Fewest / Most characters, Show the count (`chars_*`) |
| `rfb-field-address` | Address | text with a combobox of the owner's own addresses (list or .txt/.csv) | optional "Real addresses (OpenStreetMap)" (Photon, off by default, per field, owner-approved exception); City, State and Zip boxes become separate fields through `part_fields()`; "Only addresses from the list" is checked on submit |
| `rfb-field-textarea` | Long text | multi-line | Grow while typing (`autogrow`), Tallest; 0.200.0: Lines tall (`text_rows`), Fewest / Most characters, Show the count |
| `rfb-field-name` | Name | prefix, first, middle, last | `parts`; Icons for first and last box; per-part widths per device |
| `rfb-field-number` | Number | number | limits, minus/plus stepper (boxed look), words beside the number, price for each or a price table; Price counted by Total and Itemization; 0.201.0 Layout: box, buttons, slider; jump; minus/plus also right or arrows (`Schema::LOOKS`, `initPick`), label and box position ; 0.204.0 looks separate, round, pill, line; Input > Border radius rounds the whole box; buttons and the box around them fully styled (form-builder.md, "Number: looks and styling") |
| `rfb-field-currency` | Amount | money box | currency symbol beside box (opt-in), per-field currency, limits, price period (`per`); live thousands and decimals |
| `rfb-field-email` | Email | email | Icon in the box |
| `rfb-field-phone` | Phone | phone | `phone_format` national or international, `phone_pattern` (`#` = digit); without a pattern the script refuses what the server refuses (0.200.0) |
| `rfb-field-url` | Website | link | placeholder, default, required; `example.com` becomes `https://example.com`, in the script and in `Schema::with_scheme()` (0.200.0) |
| `rfb-field-country` | Country | country list | flag SVG (flag-icons) and searchable list (`initCountry`), stored as the ISO code; 0.201.0 Layout: list or buttons; Only these countries, Shown first (`Schema::LOOKS`, `initPick`), label and box position |
| `rfb-field-date` | Date | date | flatpickr calendar; booking calendar types single, range (stay), flight, multiple; notice hours, bookable days ahead, closed weekdays, no past days, unavailable dates; the server re-validates (`validate_booking`); 0.201.0 Layout: calendar (months, Monday, full width), row of days, day/month/year (`Schema::LOOKS`, `initPick`), label and box position |
| `rfb-field-time` | Time | time | clock picker; From, Until, Minutes between choices; 0.201.0 Layout: clock, dropdown, buttons; 12-hour clock; day parts (`Schema::LOOKS`, `initPick`), label and box position |
| `rfb-field-datetime` | Date and time | both | combines the date and time limits |
| `rfb-field-select` | Dropdown | dropdown | per-choice Price (Choice prices) shown or hidden in the list; `value|Label|number` lines; 0.201.0 Layout: browser's list, search box, buttons (`Schema::LOOKS`, `initPick`), label and box position |
| `rfb-field-radio` | Choice (one) | radio group | Looks list, segmented, pill, tiles, cards, images; Choice details; Place the parts yourself; Not available when; Changes with the answers |
| `rfb-field-checkbox` | Choices (many) | checkbox group | same plus a Number field (how many) per choice, price per number table, quantity stored as `key__qty`; 0.200.0: Fewest / Most choices (`picks_min`, `picks_max`; at the most the others are held) |
| `rfb-field-choice_set` | Choice cards | nested cards (Widget_Nested_Base) | a card repeater, each card has its own container; pick several; cards become free `card` Groups; title and price written by the server |
| `rfb-field-toggle` | Yes / No | switch | default, required; a required one is checked by the browser and shows the mark (0.200.0) |
| `rfb-field-rating` | Rating | stars | features: required, input; 0.200.0: Look Stars (default: five radios, `.rfb-stars`) or Dropdown; Style > Stars |
| `rfb-field-hidden` | Hidden field | fixed value, URL param, page URL, referrer, user id/email, date | no tooltip; never use it for anything that must be trusted |
| `rfb-field-total` | Total amount | computed amount | formula (parser mirrored in PHP and JS, no `eval`), "Other formulas when...", or "Add up the picked prices" (`sum_prices`, `sum_keys`); never typed; server recomputes |
| `rfb-field-promo` | Promo code | Apply and Remove buttons | codes kept server-side, one code checked per AJAX call (rate limited); lowers Totals and adds an Itemization discount line; the server checks again on submit |
| `rfb-field-payment` | Payment (Pro 0.7.0) | how to pay, and the button that sends the form | card (Whop), GCash with the owner's QR code, or there; rows, tiles or a button for each way; the button shows the live amount (`applyPayment()`, mirrors `Schema::amount_due()`); a way not set up shows only in Edit Mode; replaces the form's own Payment settings; counts as a Submit button |
| `rfb-field-account` | Account | Guest / Create account / Sign in tabs | creates a WP user or signs in; AJAX sign-in without page reload; fills and locks details (`readonly`); top level only; passwords never saved |
| `rfb-field-file` | File upload | uploads | allowed types, size, number; private folder, admin-only download; not inside a Repeater; 0.200.0: Look Drop area (`file_look`, `initDrop()`): files add up, each listed with its size and Remove; Style > Drop area |
| `rfb-field-signature` | Signature | canvas pad | PNG decoded strictly on the server; needs JS; not in a Repeater |
| `rfb-field-group` | Group | nested container (`Nested_Field`) | answers stored under the group; label tag |
| `rfb-field-repeater` | Repeater | nested rows | min and max rows; Add and Remove buttons use `Form_Buttons`; the `__INDEX__` template; no uploads inside; a row added by the visitor is set up like the first (`setUp( row, form )`, 0.200.0); the fewest rows are checked in the page |
| `rfb-steps` | Steps | nested widget: one container per step | layouts top, sidebar, accordion; 10 progress looks; Back, Next and Submit buttons (`Form_Buttons`); step transitions (animation); sidebar on phones options; 0.200.0: per step "Show only for some answers" (`step_if*`, `Editor_Forms::step_rule()`), Go on after a choice, Keep the answers after a reload, title HTML Tag, alignment and description style |
| `rfb-badge` | Badge | pill text | in a card shows nothing special; styles only |
| `rfb-price` | Price | a price in the form's currency | in a Choice card shows the card's price and period; else its own amount |
| `rfb-summary` | Summary | answers so far | filled by the script; leaves out hidden fields, uploads, tooltips; stores nothing |
| `rfb-itemization` | Itemization | receipt lines | lines: field answer, number times rate, fixed fee, discount, text or answer (no price); Subtotal and Total; per-line styles through `{{CURRENT_ITEM}}`; stores nothing |
| `rfb-submit` | Submit button | send button | `Form_Buttons` settings; an Animated Button can take its role |
| `rfb-form-canvas` | Form Canvas | shows any collection's form on any page | hidden on Form pages; form colors on the page; prefill; "Show the message after sending"; never in element cache |

### 2.2 Events

| slug | title | what it does | notable settings |
|---|---|---|---|
| `refraction-event-calendar` | Event Calendar | list, month and day views, search, month picker, preview card with Add to calendar | REST calendar route; categories and types filter; per-day count; style colors |
| `refraction-booking-calendar` | Booking Calendar (Pro 0.5.0) | spaces booked by the hour: weekday and weekend price, after-hours, people, no double booking | 4 layouts; page or popup (`#book`); details step (card, GCash or there; `show_step` shows it in Edit Mode) or a form; inside a Form page it is a field of that form (Pro 0.7.0); settings shared with `rfb-field-space` through `Base\Space_Calendar` |
| `rfb-field-space` | Space and time (Pro 0.5.0) | the same calendar as a form field | key and value `space\|date\|start\|end\|people`; a Total counts it |
| `refraction-events-list` | Events List | next or past events as cards or rows | count, categories, types, "The archive being shown" |
| `refraction-event-details` | Event Details | date, time, venue (map link), price, organizer, tickets, Add to calendar `<details>`, pay, "N left" | on an event page it shows that event, else the one picked; Book now form (`Bookings`) ; Style > Booking form (4 sections, `Base\Booking_Style`) and minus/plus for Tickets, 0.204.0 |
| `refraction-event-button` | Event Button | tickets, payment, map, event page, add-to-calendar button | shows only when the event has that link; text from the form ; Style > Booking form as Event Details, 0.204.0 |
| `refraction-event-gallery` | Event Gallery | grid or main picture with thumbnails, lightbox | `render_type=template`; falls back to the featured image |
| `rfb-field-event-title` | Event name | event title (Text) | key `event_title`, always required |
| `rfb-field-event-start` | Start date and time | Datetime | key `event_start`, always required; makes the form an event type |
| `rfb-field-event-end` | End date and time | Datetime | empty end = start |
| `rfb-field-event-all-day` | All day | Toggle | |
| `rfb-field-event-category` | Category | Select (or checkboxes) | choices re-read on every use through `refraction/form_builder/definition` |
| `rfb-field-event-venue` | Venue | Text | |
| `rfb-field-event-address` | Address | Textarea | |
| `rfb-field-event-price` | Price | Text | |
| `rfb-field-event-ticket-limit` | Ticket limit | Number | inherits every look and style of Number (0.204.0) |
| `rfb-field-event-tickets-per-person` | Tickets per person | Number | inherits every look and style of Number (0.204.0) |
| `rfb-field-event-total-amount` | Total amount | Amount | uses the form's currency; Payment = this total |
| `rfb-field-event-organizer` | Organizer | Text | |
| `rfb-field-event-image` | Event image | File | copied into the media library as the featured image |
| `rfb-field-event-gallery` | Image gallery | File (2 to 10) | copied into the media library as the gallery |
| `rfb-field-event-description` | Description | Textarea | becomes content and excerpt |
| `rfb-field-event-button` | Event button (tickets, payment, submit) | extends `Field_Website` | `button_kind` ticket, payment, book, submit. Only ticket and payment are fields (`is_field()`). Submit prints a hand-written `.rfb-submit` button and Book now only prints a hint in Edit Mode |

### 2.3 Records Dashboard (editor panel only while a Dashboard template is edited)

| slug | title | what it does | notable settings |
|---|---|---|---|
| `refraction-sidebar-panel` | Sidebar Panel | nested: body, header, footer containers | Placement docked, floating, in the page or popup; folds into a drawer on small screens; hides and shows on a record choice; Popup settings through the `Popup_Controls` trait; animejs motion |
| `refraction-records-table` | Records Table | table of a collection's records | columns repeater (text, reference, person, journey, badge, amount, date, choices); search, status and date filters; CSV export; drag headings; cards under 768 px; buttons through parts `tbtn` and `xbtn` |
| `refraction-record-details` | Record Details | the chosen record in sections | sections: field, heading, journey, person with Call and Email, status buttons, divider; own class prefix `rf-rdt` |
| `refraction-record-actions` | Confirm Booking and Edit | Confirm, Edit, Save, Cancel | Edit turns Record field widgets into inputs; Save validates with `Schema` rules; parts `cbtn`, `ebtn`, `vbtn`, `xbtn`; hook `refraction/records_dashboard/record_saved` |
| `refraction-record-status` | Record Status | change the status | looks: buttons, dropdown, one "Mark as" button, badge; own status list (adds new statuses to the collection on page save); parts `stbtn` and `sbtn`; hook `status_changed` |
| `refraction-record-booking-status` | Current Booking Status | tracker or badge | across on desktop, down on phones; "Statuses that end it" |
| `refraction-record-reference` | Reference Number | `_rfb_reference` | text, badge or code box, Copy; "give it one now" |
| `refraction-record-sub-total` | Sub Total | priced lines added up | kind `sum` |
| `refraction-record-total-amount` | Total Amount | Total field, or the lines less discount | `Record_Prices::total()` |
| `refraction-record-itemization` | Itemization | priced lines, Subtotal, Discount, Total | fields choosable |
| `refraction-record-field-text` | Text | shows a text field | Words before and after |
| `refraction-record-field-address` | Address | | kind text |
| `refraction-record-field-textarea` | Long text | | looks: keep line breaks, or one paragraph |
| `refraction-record-field-name` | Name | | kind text |
| `refraction-record-field-number` | Number | | looks: as the form writes it, number only (decimals), line with price |
| `refraction-record-field-currency` | Amount | | kind money, in the collection's currency |
| `refraction-record-field-email` | Email | | link, button (Button part `btn`) or text |
| `refraction-record-field-phone` | Phone | | same looks as Email |
| `refraction-record-field-url` | Website | | same looks as Email |
| `refraction-record-field-country` | Country | | kind text |
| `refraction-record-field-date` | Date | | site format or custom format |
| `refraction-record-field-time` | Time | | same |
| `refraction-record-field-datetime` | Date and time | | same |
| `refraction-record-field-select` | Dropdown | | looks: text, badge, line with price; price, choice description and badge |
| `refraction-record-field-radio` | Choice (one) | | same as Dropdown |
| `refraction-record-field-checkbox` | Choices (many) | | looks: commas, list, badges, receipt lines; optional sum |
| `refraction-record-field-choice-set` | Choice cards | | same as Choices (many) |
| `refraction-record-field-toggle` | Yes / No | | text or badge, own Yes and No words |
| `refraction-record-field-rating` | Rating | | stars or "4 / 5" |
| `refraction-record-field-file` | File upload | | line or list; download links for administrators only |
| `refraction-record-field-signature` | Signature | | picture for administrators, else "Signed" |
| `refraction-record-field-hidden` | Hidden | | kind text |
| `refraction-record-field-total` | Total | | hidden from the panel (`show_in_panel` false); kept for pages that hold it; Total Amount replaces it |
| `refraction-record-field-promo` | Promo code | | adds "What it takes off": percent, amount or both, with its own style |
| `refraction-record-field-account` | Account | | kind text |

### 2.4 Dashboard Widgets

| slug | title | what it does | notable settings |
|---|---|---|---|
| `refraction-chart` | Chart | bars, horizontal bars, line, area, pie, donut | data typed in, pasted CSV, or this site (posts, comments, users, form submissions per month); Dynamic Tags on values; accessible table inside the figure; tooltip; "Draw in when shown" off by default |
| `refraction-data-table` | Data Table | sortable, searchable, paged table | column types text, number, badge, progress, date, link; rows typed, pasted, cell by cell, or latest posts; Refraction Pro 0.8.0: also bookings, spaces, events and form entries (`Live_Table`, own column lists, who may see them); phones scroll or become cards |
| `refraction-stat-card` | Stat Card | icon, label, count-up value, change badge, sparkline | six colors, three layouts, Down Is Good; the count-up is off by default |

Only in Refraction Pro (0.4.0), described in `docs/refraction/dashboard-widgets.md`: `refraction-dash-goal`, `-breakdown`, `-heatmap`, `-board`, `-schedule`, `-feed`, `-actions`, `-welcome`, `-checklist`.

## 3. Shared parts reused, and what is left out

**Reused (Button part through `Part_Controls` and `Part_Render`)**
- Record field widgets Email, Phone, Website: prefix `btn`, with `text` and `link` excluded.
- Record Actions: `cbtn`, `ebtn`, `vbtn`, `xbtn`, via `Record_Actions::button_parts()`.
- Record Status: `stbtn` and `sbtn`.
- Records Table: `tbtn` and `xbtn`, style only.
- Record buttons that a script draws later: drawn once with placeholders into a `<template>`, or through `Records_View::part_button()` using `Part_Render::markup()`, then turned into a `<button>` (lessons.md:145, 154).
- Parts use `global_defaults => false`, so the kit's global colors do not override a part's own look until cleared.
- All five buttons keep the Button's icon, size, type and Hover Animation.

**Left out or not converted** (docs/refraction/shared-parts.md, "Still to convert", plus code)
- **Form Builder buttons** (Submit, Steps Back/Next/Submit, Repeater Add/Remove, Promo Apply, Account Sign in): all built with `Classes\Form_Buttons` (`form-buttons.php`), a hand-made copy of the Button settings (Type, Size, Icon, Hover Animation, Typography and so on). `shared-parts.md` still lists this as "replace with parts and migrate". Do not copy it for new work.
- **Event Button, Event form field button, and the Event form's Submit**: no parts (zero `Part_Controls` uses in `modules/events`). `Event_Field_Button` prints its own `.rfb-submit` markup.
- **Headings, texts and containers**: Form Builder, Records and Dashboard widgets do not use the Heading, Text Editor or Container parts. Titles and boxes are hand-written controls (for example the card title in `Card_Controls`, and `Nested_Field` box styles).
- **Dashboard Widgets**: no parts at all.
- The Button part is not drawn for Itemization and Summary, because they have no button.

**Why things were left out**
- In Records, the Edit and other record-changing buttons need the same markup after an AJAX call without a widget, so they are a template, not a rendered part.
- Elsewhere the docs give no reason beyond "still to convert". Lessons.md:273-277 warns not to exclude a core setting because it is awkward, because Refraction additions then look forgotten.

## 4. Rules and pitfalls

**Project rules that apply to every widget in these families (CLAUDE.md)**
- Read `docs/refraction/widget-settings-map.md` and `lessons.md` before changing a widget. Regenerate the map and fix new "Possible duplicates" afterwards.
- Phones first-class: breakpoint is 768 px and below; test tablets at 820 and 1024, phones at 390. Nothing wider than the screen, no hover-only features, `tablet_default` and `mobile_default` where it matters. The widget's check must screenshot the phone view.
- Edit Mode must show each setting at once (the "Common sense rule"). This is why Steps, Itemization and Currency have `content_template` and refresh scripts.
- Animation uses animejs through `refraction-anime` and respects reduced motion.
- After changing a widget: `.claude/skills/verify-widgets/SKILL.md` (collisions, `check-edit-and-site.mjs` at 1280 and 390, the widget's check, look at screenshots).
- Add a lesson to `lessons.md` in the same commit as the fix.

**Pitfalls from lessons.md and code comments**
- A widget limited to one document type is only hidden from the panel, not unregistered. Pages that already use it keep rendering (lessons 144). A check that built such a widget on a normal page must open the right document type.
- Never call `$document->get_elements_data()` from `refraction/document/after_save` (lessons 157). Read `$data['elements']`.
- CSS class prefixes must be unique per widget (lessons 164): Ring Diagram's `.rf-rd__inner` hid Record Details, so Record Details uses `rf-rdt`. Run `node scripts/check-css-collisions.mjs`.
- `has_widget_inner_wrapper()` defaults to true. These widgets return false. New scripts and styles must not need `.refraction-widget-container` (lessons 207).
- A widget method that reads settings, such as `is_dynamic_content()`, also runs on the type instance with no settings (lessons 132). The Event Button handles it with `is_type_instance()`.
- Records widgets must follow the signed config: the script can only repeat what the server signed, and access is rechecked each call. Do not trust anything the browser sends.
- A shared helper must not use a class the core widgets style. `Icons::svg()` used `refraction-icon` and got a grey 50px icon; it is `rf-svg-icon` now (lessons 160).
- Record Total, Sub Total and similar widgets: "Show the prices" is a form look, not whether an answer costs something. `Record_Prices::choices()` shows a Choice details price regardless (lessons 161).
- A Total with no `sum_keys` adds up only fields marked `priced`. Tests and seeds need `sum_keys` or `priced` (lessons 168).
- A checkbox choice picked 3 times is stored as `[x,x,x]` but posted as one choice plus `key__qty`. Anything that re-validates stored answers must turn the list back (lessons 167).
- Form tooltips sit inside `<label>` or `<legend>`. Only spans there, and `preventDefault()` on clicks (lessons 76). A number input inside a choice label does not tick the choice (lessons 77).
- A SWITCHER with `default => 'yes'` saves `''` when switched off. Read `$row['x'] ?? 'yes'` for repeater rows saved before the switch existed (lessons 122).
- A control `condition` on an `x_tablet` key raises PHP warnings (lessons 234). A responsive SELECT cannot use `''` as a real choice (lessons 233).
- Moving controls into another section breaks older checks that click the old section id. Grep `scripts/` in the same change (lessons 123).
- A Content tab's HEADING controls split the section into closed accordions (lessons 79, 116, 124). New settings after a heading land closed. Give them their own heading with `classes => 'rf-panel-category'`. A check must open the group by its `.rf-acc__head` text.
- A color picked from the kit's globals is saved as `__globals__`. Read it in PHP with `Core\Utils\Color_Value::of()` (lessons 158).
- A part that excludes a Button setting must also drop the conditions on it (lessons 156).
- Default keys for new fields are a hint after the saved key, never forced, or columns of forms with records rename (lessons 142).
- After sign-in over AJAX, a nonce made in that same answer is wrong. Fetch a fresh one (`refreshToken( form, true )`, lessons 140).
- Cached shapes: a cache whose stored shape changes needs a new name (`rfb_osm2_`, lessons 98).
- Memory: no non-static closures in `register_controls()` (lessons 72). Each element's settings cost about 1 MB (lessons 73).
- `php scripts/test-form-builder.php` runs without WordPress. Each WordPress function the classes call needs a stub at its top (lessons 115).
- Sorting and filtering work on plain top-level fields only; Group and Repeater children, uploads and signatures inside a Repeater are not supported. Conditions cannot read an upload.
- Form pages must not be fully page-cached (nonce and time token per load); `frontend.js` refreshes a stale token after five minutes.
- Open-source rule: no Metronic code or assets (the admin look is written from scratch, and `--rfb-*` are own variables).
- Offline rule: Real Address lookup (Photon) and Google Maps marker lookup are the only owner-approved outbound exceptions in this area. Events and Dashboard widgets make no outside requests.

**Phone behaviour**
- Form fields: under 640 px every field is full width (width table in `Schema::WIDTH_PERCENT`). Choice cards go one under another and image cards two to a row. Name parts, City/State/Zip and Account password boxes have per-device widths (city on its own line on phones).
- Steps: the sidebar layout becomes a row under 768 px. Style > "Sidebar on phones" offers `rfb-sm-scroll`, `wrap`, `fit` and `numbers`. The Steps preview and site both honor it.
- Tooltips: Hover on pointer devices, a tap on phones. Left and Right fall back above or below. A tile with its own tooltip starts its name under the corners under 768 px.
- Choice fields use plain `fr` grid tracks, never percentages, because a percentage reserved a tile per row of height in a phone-width editor (form-builder.md, 0.92.0).
- Records Table: below 768 px each row is a card with its heading. Cell choices have "+N more".
- Record field Label: above on phones (`mobile_default => 'column'`). Booking Status direction: down on phones (`mobile_default => 'column'`). Record actions wrap.
- Sidebar Panel folds into a drawer (Menu button) on chosen screen sizes.
- Data Table: sideways scroll or cards on phones; a check also asserts no horizontal scroll at 390 px.
- Touch: `check-edit-and-site.mjs` runs a `hasTouch` phone context for record presets and requires 36 px touch targets.

**Skeleton and `is-loading` hooks**
- The skeleton module (`modules/skeleton`, docs/refraction/skeleton.md) watches the `is-loading` class with one page-level MutationObserver. After a delay (200 ms by default) it adds `rf-sk-root` to the widget root and `rf-sk-on`, `aria-busy` and `inert` to the changing part.

  | Widget | Root | Part |
  |---|---|---|
  | Records Table | `.rf-rt` | `.rf-rt__scroll` |
  | Record Details | `.rf-rdt` | `.rf-rdt__inner` |
  | Record fields | `.rf-rf` | `.rf-rf__inner` |
  | Event Calendar | `.rf-cal` | `.rf-cal-month`, `.rf-cal-agenda` |

- All Record widgets (field widgets, status, actions, details) add and remove `is-loading` on `this.root` in their handlers: `record-field.js:228`, `record-actions.js:127/163`, `record-details.js:52`, `records-table.js:124`. Event Calendar does so in `event-calendar.js:73`.
- Records SCSS has its own `is-loading` fade rules, and the Event Calendar has a spinner. The skeleton switches both off while it shows.
- A new widget that fetches content should set `is-loading` on its root and name its root and part class pair for the skeleton stylesheet. The skeleton table also has to list the pair (`modules/skeleton`, not read in detail).
- Form Builder and Dashboard widgets do not use `is-loading`. Skeleton explicitly leaves out form submissions, address lookups and complete widgets. Dashboard widgets draw on the server, with nothing fetched afterwards.

## 5. How to add a new field or record widget

### A. A new Form Builder field type
1. **Schema first** (`modules/form-builder/classes/schema.php`). Add the type to `palette()` (and thus `types()`), and teach `clean_field()`, `validate()` and `Field_Renderer` to draw and check it. Keep the Builder rules in `Schema` (`allowed_in`, `is_scalar_type`, `ICON_TYPES` for "Icon in the box"). The type decides what the records table, CSV and rules can do.
2. **Widget class**: create `modules/form-builder/widgets/field-<name>.php` as `class Field_<Name> extends Field_Widget` (the file name follows the class name with `_` as `-`).
   - Implement `field_type(): string` and `get_icon()`.
   - Override `features()` to pick Content settings (placeholder, default, required, options, limits, per, parts, source, upload, pad, date_limits, time_limits, stepper, unit, suggestions, input).
   - Use `register_extra_controls()` for any more Content controls, or `register_style_controls()` for Style. Do not hand-write label, input, tooltip or conditions; they come from the base.
   - Map new settings in `raw_field()` (call `parent::raw_field()` and add keys). Make sure `Schema::clean_field()` accepts them.
   - If the widget saves more than one answer, add `part_fields()` and draw extras in `after_field()` (Address pattern, lessons 96).
   - If it is not always a field, add `is_field()` (Event button pattern).
3. **Register** the class in `Module::get_widgets()` (`modules/form-builder/module.php:194`). It appears in the Form Builder panel category on Form pages only.
4. **Front-end behaviour**: put the JS in `assets/js/frontend.js` (it is the one registered script, `refraction-form-builder-front`). Run enhancements in `enhance()`, so they also run on the editor's `frontend/element_ready/global`. Add any editor refresh (`refreshEditor()`, `previewSteps()`, `previewSwaps()`) so every setting shows in Edit Mode at once. Style in `assets/scss/front.scss` with `--rfb-*` variables.
5. **Buttons**: for any button in the field, do not copy `Form_Buttons` again. Use `Part_Controls::add( $this, 'button', 'prefix', [...], [ 'global_defaults' => false, 'exclude' => [...] ] )` and `Part_Render` (as the Records widgets do), and migrate old names with `settings_renames()`.
6. **Dynamic Tags and secrets**: the trait gives Dynamic Tags automatically. If a control is read as code, add it to `typed_controls()`. Keep secrets outside `values[...]`. Compute prices and totals on the server, never from a posted value.
7. **Phone**: check at 390 px (the 640 px full-width rule, touch targets, no hover-only controls) and at tablet.
8. **Tests and docs**:
   - Add stubs and cases to `scripts/test-form-builder.php` and write a `scripts/check-form-*.mjs` (panel, Edit Mode, site, 390 px phone, stored record). Follow `check-form-extras.mjs`.
   - Update `docs/refraction/form-builder.md` and the readme changelog, regenerate `widget-settings-map.md`, add a lesson, then run `check-css-collisions.mjs`.
9. **Event field**: for a new event detail, create `Event_Field_X extends Field_<Type>` with `use Base\Event_Field;`, implement `role()` and `event_title()`, optionally `always_required()`, add it to `Events\Module::get_widgets()`, and teach `Event_Types::make_event()` and `Event_Data::FIELDS` the new key (plus the page settings, admin box, tags and Event Details row as needed).

### B. A matching Record field widget (show a Form Builder field in a Dashboard)
1. **Class**: `modules/records-dashboard/widgets/record-field-<name>.php` as `class Record_Field_<Name> extends Record_Field`. Implement `protected static function field_type(): string`, `get_title()` and `get_icon()`. For a type with special options, override `register_kind_controls()`, `looks()` or `config()` and add the option to the config (Promo pattern).
2. **Kind mapping**: add the type to `Field_View::KINDS` in `classes/field-view.php`. Pick an existing kind (text, textarea, email, phone, url, number, money, rating, date, choice, choices, toggle, file, signature) or write a new kind's code in `Field_View::html()` and its `register_style_controls()` branches.
3. **Register**: add the class name to `Module::FIELD_WIDGETS` (`modules/records-dashboard/module.php:31`). Also add its dash-name to the type list in `assets/dev/js/frontend/elements-handlers-manager.js:65` (for example `'choice-set'`), or the handler never loads.
4. **Edit support** (optional): `Classes\Field_Input` draws the input for Confirm Booking and Edit; `Record_Editor::apply()` revalidates with `Schema::validate()`. Files, signatures, choice cards and Totals stay as read-only.
5. **Buttons**: a button look must use the Button part drawn once into a `<template>` with the placeholders, then filled per record. Do not hand-write markup.
6. **Gate**: `show_in_panel()` already returns `Pages::editing( Dashboard::class )`. Keep it, or an unrelated page offers a widget that cannot work.
7. **Loading**: keep adding and removing `is-loading` in the handler so Skeleton and the table's fade keep working.
8. **Phone and Edit Mode**: the widget must show the newest record in Edit Mode with no `content_template`. Check at 390 px.
9. **Checks**: extend `scripts/check-dashboard-pages.mjs` (every look on the site and in Edit Mode), and run `node scripts/check-edit-and-site.mjs --site DIR --port N --preset records` and `--preset record-edit`, `check-records-dashboard.mjs` (on a clean site), `php scripts/test-record-prices.php` and `test-record-editor.php`. Also update `docs/refraction/records-dashboard.md`.

### C. A new Dashboard Widgets widget (Chart, Table, Stat Card family)
- Add the class to `Module::get_widgets()` in `modules/dashboard-widgets/module.php`. Use category `refraction-dashboard` and depend on style and script `refraction-dashboard`.
- Reuse `Card_Controls` for the card, and `Pure_Dashboard` for pure logic (so `scripts/test-dashboard.php` can test it).
- Extend `dashboard.js` for client-side behaviour through a `frontend/element_ready/<name>.default` hook. Respect reduced motion; prefer the shared `refraction-anime` for motion, as the rules say.
- Keep it server-drawn with no outside request. Test with `check-dashboard.mjs` at 390 px, with no sideways scroll.
- If you add a button to a new widget, use a Button part, not new hand-written button controls.

## Essential files to read
- `/home/user/refraction/modules/form-builder/base/field-widget.php`, `field-settings.php`, `nested-field.php`
- `/home/user/refraction/modules/form-builder/classes/editor-forms.php`, `schema.php`, `field-renderer.php`
- `/home/user/refraction/modules/form-builder/module.php`
- `/home/user/refraction/modules/records-dashboard/base/record-field.php`, `module.php`, `classes/field-view.php`, `records-view.php`
- `/home/user/refraction/modules/events/base/event-field.php`, `module.php`, `classes/event-types.php`
- `/home/user/refraction/modules/dashboard-widgets/module.php`, `classes/card-controls.php`
- `/home/user/refraction/assets/dev/js/frontend/elements-handlers-manager.js` (lines 58-78)
- `/home/user/refraction/docs/refraction/` : `form-builder.md`, `records-dashboard.md`, `dashboard-pages.md`, `events.md`, `dashboard-widgets.md`, `shared-parts.md`, `skeleton.md`, `lessons.md`
