# Refraction > Site Settings (0.226.0)

Every control of the kit (Site Settings in the editor) on a dashboard screen, saved in the same place: the active kit's
`_refraction_page_settings`. The editor's Site Settings stay; "Open in the editor" goes there.

## Files

- `modules/site-settings/module.php`: registers the menu entry, the REST routes and the samples page.
- `classes/store.php`: reads the kit's controls by tab and saves changes. Only controls of the kit's own tabs are accepted
  (a document also has `post_title`, `post_status`...: refused). `classes/values.php`: cleans one value by control type.
- `classes/preview-css.php`: the CSS of values not saved yet, made by the plugin's own CSS engine (`extends Post`).
- `classes/samples.php` + `views/samples.php`: `/?refraction-style-samples=1`, one of everything the settings style, in
  the site's own theme, only for people who may change Site Settings. `refraction-bare` shows a page without the admin bar.
- `assets/js`: `model` (what is saved, changed, shown), `inputs` (one input per control type), `fields` (label, follow a
  global, reset, per device), `preview`, `app`. `assets/scss/site-settings.scss`: the `--rfa-*` admin colors.

## Rules

- A new kit control appears here by itself. A new control **type** needs an input in `inputs.js` and a rule in
  `values.php`; `scripts/test-site-settings.php` tests the rules.
- Needs `edit_theme_options`. Two people: the last one to press Save wins, per setting, since only changes are sent.
- The samples stand for what is built with Refraction, so the Just Refraction theme's reading style is not loaded there.

Check: `scripts/check-site-settings-screen.mjs --site DIR --port N`.
