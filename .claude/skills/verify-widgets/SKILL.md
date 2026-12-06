---
name: verify-widgets
description: Use when about to say a Refraction widget change is done, fixed or ready to release, or when a widget looks empty, hidden or unstyled in Edit Mode (empty-widget icon) or on the published site while its own check passes.
---

# Verify widgets in Edit Mode and on the site

## Core principle

A widget is done only when a **saved** page shows it correctly in the editor and on the site, at desktop and phone
width, next to the other widgets of its family. A widget's own `check-*.mjs` adds widgets live in the editor (the
AJAX render path) with only its own CSS involved, so it can pass while a saved page is broken: another widget's
stylesheet uses the same class name, or the editor marks the widget empty.

## Steps (all of them, every time)

1. **Build and install** the new zip on a test site (`node scripts/build-release.mjs`, then
   `wp plugin install dist/refraction.zip --force --activate`). Checks against an old install prove nothing.
2. **Class collisions** (no site needed):
   `node scripts/check-css-collisions.mjs`
   Fails when two widget stylesheets style the same `rf-` class. Rename the newer widget's prefix; do not add it
   to ALLOWED/SHARED unless the sharing is deliberate (one widget built on the other).
3. **Saved page, Edit Mode + site**:
   `node scripts/check-edit-and-site.mjs --preset <family> --site <dir> --port <n>`
   No preset for the family you changed? Add one first (elements with an `expect` selector for each widget's
   own visible content, seed data, and `siteReady` for what a visitor does first).
4. **The widget's own check** (`scripts/check-<widget>.mjs`), which covers its settings, editor preview of
   each setting and the phone view.
5. **Look at the screenshots** the checks write (`--shots`, default `/tmp/edit-and-site-<preset>`) with the Read
   tool: desktop, phone and editor. A green check with a wrong-looking screenshot is not done.
6. Report what ran and what passed or failed, with the numbers, before saying done.

## Quick reference

| Symptom | Likely cause | Check that catches it |
|---|---|---|
| Empty-widget icon in the editor on a saved page | Another widget's CSS hides a shared class name | check-css-collisions, check-edit-and-site |
| Setting works on the site, not in the editor | `content_template` lacks the data / the script skips edit mode | widget check (editor part), check-edit-and-site |
| Fine live, broken after reload | Live AJAX render path differs from the preview page | check-edit-and-site |
| Fine at 1280, broken on a phone | Missing tablet/mobile defaults, overflow | check-edit-and-site (390 px), widget check |

## Common mistakes

- An `expect` selector that matches hidden markup or nothing: the check counts the first **visible** match, so
  choose content the widget shows by default (Record Details: `.rf-rdt-item.is-field`, not a badge it does not
  draw by default).
- Running checks on a site where earlier checks duplicated seed data (`/tmp/rf-dash-site` doubles bookings for
  check-records-dashboard); use a clean site.
- Saying done from `php -l` or a single passing check.
