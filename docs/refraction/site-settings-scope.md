# Site Settings: what Buttons, Images and Typography reach; the floating panel (0.40.0)

- **Buttons** (`core/kits/documents/tabs/theme-style-buttons.php`): `{{WRAPPER}} :where(.refraction-widget-button) .refraction-button`
  (and `:hover`, `:focus`; `:where()` keeps the weight the rules always had, so precedence is unchanged). It used to reach every `button`, `input[type=button|submit]` and `.refraction-button` of the
  site, so menu toggles, sub menu arrows, carousel arrows and close buttons took the button colors and padding. Other
  widgets' buttons are styled in their own Style tab.
- **Images** (`theme-style-images.php`): `{{WRAPPER}} :where(.refraction-widget-image) img` instead of every `img` (logos, icons,
  galleries, carousels).
- **Typography > Use as the default** (kit setting `theme_typography_default`, `Kits\Manager::is_theme_typography_default()`):
  on, `is_custom_typography_enabled()` and (since 0.178.2) `is_custom_colors_enabled()` are false, so widgets' typography
  and colour controls no longer get the Global Fonts and Global Colors as their default CSS (the same as Settings >
  Disable Default Colors and Fonts, but per kit and from Site Settings) and their text follows Typography's body
  colour and font, link and H1–H6 styles. Before 0.178.2 only the fonts stepped aside, so the Body Text Color never
  reached a Heading or Text Editor (each kept its default Global Color). Buttons then follow Site Settings > Buttons. A widget's own typography (or a Global Font chosen on it) still
  wins. Read from the saved kit meta (the kit's controls ask while they are being made). Saving the kit clears the CSS
  files, so pages pick it up.
- **Floating panel** (`assets/dev/scss/editor/panel/panel.scss`, `_wrapper.scss`, `_devices.scss`): `#refraction-panel` is
  absolutely positioned in `#refraction-editor-wrapper` with a shadow, over the preview, as the Ask Claude panel is on
  the right; `--e-preview-width` is the full width (less a docked Structure panel). Preview mode (the arrow on its edge)
  slides it away as before; resizing it still works. Applies to every editor (pages, templates, forms, events).

Check: `node scripts/check-site-settings.mjs --site DIR --port N`.

## Panel position (0.42.1)

Editor Preferences > Panel > **Position** (`panel_position`): *Float over the page* (default, the above) or *Beside the
page*: `body.refraction-panel--beside` puts the panel back in the layout (`position: relative`, no shadow) and the
preview takes what is left (`--e-preview-width: calc(100% - panel width)`), so the page's left side is never under the
panel. Set live by the editor preferences manager (`onPanelPositionChanged`).

## Fields and Global Colors in Edit Mode (0.204.0-foundation.10)

- The words in the panel's colour and font fields (`data-rf-val`, `modules/editor-refresh/assets/js/panel.js`,
  `drawValues()`) are drawn in Site Settings too, and in rows of a list. A Global Colors row writes its own hex.
- The editor's list of Global Colors and Fonts (`$e.components.get( 'globals' ).getGlobalData()`) is what the globe lists and the
  CSS of every bound setting read (`getSelectorGlobalValue()`): **an id missing from it draws nothing**. It comes with the
  page (`refraction.config.globals.items`), belongs to one browser tab (`TabStorage`), and
  `core/kits/assets/js/globals/kit-globals.js` keeps it in step with Site Settings while that is open. Leaving without
  saving takes the changes back; saving keeps the list and refreshes it when the server answers.

Check: `node scripts/check-global-colors-editor.mjs --site DIR --port N`.

## Buttons as the default, and what a new site starts with (0.204.0-foundation.12)

- **Buttons > Use as the default** (kit setting `theme_buttons_default`, `Kits\Manager::THEME_BUTTONS_DEFAULT`). A Button's own
  defaults (Accent color and font, `.refraction-widget-button .refraction-button`) weigh the same as the kit's rules, so which
  one won depended on the order of the stylesheets: the kit's last on some themes, first on others and in Edit Mode. The
  Buttons rules now have a second selector, `html {{WRAPPER}}:where(.rf-theme-buttons) :where(.refraction-widget-button) .refraction-button`:
  one step heavier than the defaults, lighter than a Button's Type and than what it is given itself. Hover hangs in `:where(:hover)`, so it does not
  outweigh a Button's own color either.
- The class `rf-theme-buttons` is on the page while the setting is on: `Manager::add_body_class()` on the site and in the
  preview, `hooks/ui/document/elements/settings/update-buttons-default.js` at once in Edit Mode.
- Edit Mode writes a default color nobody chose onto each widget, as heavy as a chosen one (the site has one light rule for
  all). For a Button that rule only counts without the class (`isButtonDefault()` in `controls-css-parser.js`).
- With it on, Typography's Link color and font leave Buttons alone (`a:where(:not(.rf-theme-buttons .refraction-button))`).
- **A brand-new site** starts with `core/kits/starter-settings.php`, saved in its first kit on activation: this switch on, and
  darker system colors (Primary `#17708F`, Secondary `#54595F`, Text `#666B70`, Accent `#1F7F39`; each at least 4.5:1 on white and
  on `#F5F5F5`, and under white text). The controls' defaults are the old ones, so no existing site changes. A site that has
  pages with `_refraction_data` does not get them, and `Importer::import_kit()` takes them out before it brings another
  builder's site settings over (`Starter_Settings::without()`).

Checks: `php scripts/test-kit-starter.php`, `... eval-file scripts/check-starter-kit.php`, `check-site-settings.mjs`.
