# Dashboard and User Profile pages (0.168.0)

Module `modules/dashboard-pages`. Two Theme Builder template types that are whole pages of the site, for signed-in
visitors only:

- **Dashboard** (`dashboard`, `Documents\Dashboard`): built with the Records widgets (Sidebar Panel, Records Table,
  Record Details) and the Record field widgets. Default layout: only this template (canvas).
- **User Profile** (`user-profile`, `Documents\User_Profile`): the visitor's own page; the Visitor Info dynamic tag
  shows their name, email, phone, address, city, state and zip code. Default layout: with the site's header and footer.

Both are `Library_Document`s (`Documents\Site_Page`), so they appear in the New Template dialog by themselves, and the
module adds their Theme Builder tabs (`refraction/theme_builder/admin_tabs`, `conditions => false`: they are not
placed by display conditions) and glyphs. Settings > Page (in the editor) chooses the layout (`rf_page_layout`:
canvas or header-footer).

## Settings > Reading

Section "Dashboard and User Profile" (`#refraction-site-pages`, `Classes\Settings`), in the `reading` settings group:

| Option | Meaning |
| --- | --- |
| `refraction_dashboard_page` / `refraction_profile_page` | The page that shows each (0 none) |
| `refraction_dashboard_template` / `refraction_profile_template` | The template (0: the newest published of its type) |
| `refraction_dashboard_access` | `logged` (default), `editors`, `admins`: who may open the Dashboard |

The Pages list marks them "Dashboard Page" and "User Profile Page".

## On the site (`Classes\Pages`)

On the chosen page, when it has a published template: signed-out visitors go to `auth_redirect()` (and come back);
a visitor the Dashboard access refuses goes to the User Profile page (or home). The page's own content is replaced:
`template_include` (priority 99) gives the page-templates module's canvas or header-footer file with a print callback
that prints `get_builder_content_for_display( template )`, and the template's CSS is enqueued in the head. The
editor's preview of the template itself also uses its layout. The page is not cached (`nocache_headers()`).

## Widgets only in the Dashboard builder

`Pages::editing( Dashboard::class )` in `show_in_panel()`: true while a Dashboard is edited, and when no document is
edited (lists of every widget). Pages built before 0.168.0 with these widgets keep working; they are only not offered.

The Record field widgets are documented in `records-dashboard.md`.

## Check

`node scripts/check-dashboard-pages.mjs --site DIR --port N` (admin tabs and dialog, Settings > Reading, redirects,
canvas and header-footer pages, Visitor Info, the panel per document type, every look of the Record fields on the site
and in Edit Mode, phone 390 px).

The widgets made for the User Profile page are in `docs/refraction/user-profile.md` (0.204.0).
