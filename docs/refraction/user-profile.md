# User Profile widgets (0.204.0)

Widgets for a "my account" page on any kind of site, `modules/user-profile`, on unless the Dashboard And User Profile add-on (Refraction Pro, `addons.md`) is turned off, in their own **User Profile**
group of the Elements panel. They work without Form Builder, Event Builder and WooCommerce, on any page and in the
User Profile template, and show what those hold when they are on.

| Widget | What it is |
| --- | --- |
| Profile Header `refraction-profile-header` | Photo they can change (initials without one), name or greeting, details, two buttons; row, centered, cover picture |
| Profile Details `refraction-profile-details` | Their details, changed on the same page. Fields are rows; 14 starting lists by kind of business |
| Profile Completion `refraction-profile-completion` | What is filled in and what is left, as pieces, a bar or a ring, each step linking to its box |
| My Activity `refraction-profile-activity` | Event bookings, Form Builder records, WooCommerce orders, messages, comments, newest first |
| Account Menu `refraction-profile-menu` | Photo and name with a menu, a list or a row; a sign-in button when not signed in |
| Security And Privacy `refraction-profile-security` | Change the password, sign out other devices, ask for or erase their data |
| Member Card `refraction-profile-card` | Name, number, plan and a Code 128 barcode |

## Why these

- Editing happens where the details are read, not on another page; the form names what is wrong at each box.
- Fields a person can not change (a plan, a practitioner) are the team's: **Who can change it: Only our team**.
- Privacy and security are in plain sight, and newsletter frequency is a choice, not all or nothing.
- The most used things (bookings, orders) are a widget of their own, to put first.

## Data

- `Classes\Fields`: the account's own details (name, email, website, about: the user; phone and address: the Form
  Builder's `rfb_*` meta, read from WooCommerce's `billing_*` when empty) and added fields in `_rfp_<name>` meta. A field
  with no name of its own is saved under its row's id (`f_<_id>`).
- Added fields of all pages are kept in the option `refraction_profile_fields` (post id => fields), written when a page
  is saved, so the team's screen, the Header, the Card and the exporter know them.
- The team changes them on Users > (person) > Profile page.
- Photo: `_rfpx_photo`, a 512 px square in `uploads/refraction-profile`, shown as the WordPress avatar everywhere.
- The privacy exporter and eraser cover all of it.

## Rules (do not loosen)

- The script never names a person: everything is about `wp_get_current_user()`.
- The field list travels with the form, signed (`Fields::sign()`); a staff field is refused even when another page
  has a field of the same name that is not staff.
- My Activity lists only what carries the person's **user id**, never what has their email address: anyone can type
  another person's address into a form.
- A new email address counts after the link sent to it is opened by the signed-in person (one day, five an hour).
- A photo is recognised by its content, limited to 8 MB and 8000 px, and written again.
- Changing the password asks for the current one (eight tries in ten minutes) and signs out other devices.
- Export and erase are WordPress's own requests: the person confirms by email, the site's team handles them in Tools.
- A page with a signed-in person's details sets `DONOTCACHEPAGE`.

## Edit Mode

Shows the account of who builds the page, and example rows in My Activity when they have none. "Show the form in Edit
Mode", "Open in Edit Mode", "Show it in Edit Mode" (empty list, not signed in) let each state be designed. Nothing is
saved from the editor. "Use these fields" (`assets/js/editor.js`, lists in `classes/presets.php`) is one undo step.

Check: `scripts/check-user-profile.mjs`; `check-edit-and-site.mjs --preset profile`.

## User Details: one widget for each piece of information

The seven widgets above are ready-made blocks. The User Details group (`refraction-user-*`) is for a page with its own
design: every detail is a widget, with ten layouts, four color styles, alignment, sizes, colors and fonts, and a photo in
eight shapes. They work on any page, header or template, for the signed-in person only.

- **Changing.** Put one Edit Profile Button on the page: it opens the form of every detail where it stands, and Save
  sends them in one request (`forms[i][config|sig]`, `Fields::verify_all()`); one wrong answer and nothing is saved.
  Or give a widget its own pencil. A field that two widgets have is asked once. Name opens first and last name; Address
  opens its parts. On the site the button is hidden when the page has nothing to change.
- **New fields.** User Field makes one (type, list, help, who can change it, name in the database) or shows a known one.
  Birthday, Company and Job Title save as `birthday`, `company`, `job_title`, the names the business lists use.
  `Fields::remember()` finds them in the saved page, where settings left as they started are missing: `of_widget()`
  fills those in.
- **After a save** the page sends back each widget's signed view (`views[i][config|sig]`) and gets it drawn again. A view
  is no list of fields: `verify_all()` refuses it as one.
- **Cover.** `_rfpx_cover`, at most 1600 x 640, beside the photo, with the same limits, export and erase.
- **Edit Mode** shows an example where the person building the page has no answer; the site never does.
- **Not signed in**: nothing, unless the widget is set to show a line and a link.

Check: `scripts/check-user-details.mjs`; `check-edit-and-site.mjs --preset user-details`.
