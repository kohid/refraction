# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Working rule (set by the owner)

Always use the installed skills whenever one applies to the task, and invoke it before starting the work. Do not skip a skill because the task looks small. Examples that apply here:

- Bugs or unexpected behaviour: `superpowers:systematic-debugging` (root cause before any fix).
- Adding or changing behaviour: `superpowers:brainstorming`, then `superpowers:test-driven-development`.
- Before saying work is done, fixed or ready to release: `superpowers:verification-before-completion`.
- Before saying a widget change is done: the project skill `verify-widgets` (`.claude/skills/verify-widgets/SKILL.md`): CSS collisions, a saved page in Edit Mode and on the site (desktop + phone), the widget's check, and a look at the screenshots.
- Larger multi-step work: `superpowers:writing-plans` / `superpowers:executing-plans`, and `feature-dev:feature-dev`.
- UI work: `frontend-design:frontend-design`; WordPress/PHP/JS full-stack work: `anthropic-skills:fullstack-developer`.
- Reviews: `code-review`, `simplify`, `security-review`.

Always collaborate with all three of `feature-dev:feature-dev`, `frontend-design:frontend-design` and `anthropic-skills:fullstack-developer` on every feature or change, invoking them before starting; do not wait for the task to look big enough.

Do this without being reminded, on every request, however small: invoke `frontend-design:frontend-design` and `anthropic-skills:fullstack-developer` (and `feature-dev:feature-dev` for features) before starting the work.

**Read before changing a widget, and keep the notes (set by the owner):** before changing any widget, read its entry in `docs/refraction/widget-settings-map.md` (every widget's settings by tab and section, generated) so nothing is added twice or on the wrong tab, and read `docs/refraction/lessons.md`. Start from `docs/refraction/widget-handbook/README.md`: it gives the reading order (widget-features, the handbook file for the widget's family, the generated `widget-catalog.md` with each widget's files, parts, handler and checks, the settings map, the parts coverage, lessons), and the handbook entry is updated in the same commit as the widget. Regenerate the catalog (`... eval-file scripts/catalog-widgets.php docs/refraction/widget-catalog.md`) when widgets are added or removed. Also read `docs/refraction/widget-features.md` (what Refraction added to the core widgets and to every widget): a widget that reuses or imitates a core widget carries ALL of it, Refraction's additions included (Content Text once shipped without Icon List's Icon View and Icon Animation). Run `scripts/check-part-coverage.php` (same `eval-file` way) after any `Part_Controls` change: it fails on a core setting left out without a written reason and lists the PENDING gaps in `docs/refraction/shared-parts-coverage.md`; never add an exclude or a pending entry to make it pass without the owner's say. After changing controls, regenerate the map (`php -d memory_limit=2G /tmp/rsite-dl/wpcli.phar --path=SITE/wordpress --allow-root eval-file scripts/map-widget-settings.php docs/refraction/widget-settings-map.md` on a test site with the new build) and fix new "Possible duplicates". Whenever something new is learned (a pitfall, a workaround, a rule), add it to `lessons.md` in the same commit, so it never has to be found again.

**Shared parts rule (set by the owner):** a widget's button, heading, description/text and box are the core Button, Heading, Text Editor and Container: give them the core widget's settings with `Includes\Widgets\Parts\Part_Controls` and draw them with `Part_Render` (Pro widgets: `button_part()` / `render_button_part()`), never hand-written copies, so a change to the core widget reaches every widget. Migrate old settings with `settings_renames()`. Plan and progress: `docs/refraction/shared-parts.md`.

**Mobile view rule (set by the owner, never needs repeating): every widget is built for phones first-class.** Each new or changed widget must look and work right on a phone (390 px) and a tablet without being asked: layouts that reflow (per-device settings with sensible `tablet_default` / `mobile_default`), sizes that fit the screen, touch that works (tap, swipe where it makes sense, no hover-only features), nothing wider than the screen. Its `check-*.mjs` checks the phone view (layout, no horizontal overflow, touch) and screenshots it.

**Plain containers rule (set by the owner): the containers a widget puts in by itself (default items, a new item, Heading/Footer roles) start plain**: no background, border, corners, shadow, padding, hover or reveal/entrance animation; only layout. People design them with their own skills. `scripts/check-plain-containers.php` (same `eval-file` way) guards it.

**Animation rule (set by the owner): animations use animejs**, through the shared `refraction-anime` script (`import { animate, ... } from 'animejs'` is mapped to it; list `refraction-anime` as a script dependency). See `docs/refraction/settings-tabs.md`. Animations respect reduced motion.

**Releases**: the foundation line (`0.152.0-foundation.1` to `.10`) was merged into `main` as 0.152.0 at the owner's say. Work goes on `main` again (unless the owner starts a new line): Claude bumps the version (`0.152.x`/`0.153.0`), runs the checks and pushes; the cloud session cannot push tags (GitHub answers 403), so Claude gives the owner the one tag command (`git fetch origin && git tag vX.Y.Z origin/main && git push origin vX.Y.Z`), then confirms the GitHub release has `refraction.zip`. Foundation builds are offered newer main releases (`Updater::newest_in_channel()`).

**Converted sites rule (set by the owner): know where a site comes from.** Live sites may be moved from Elementor (converted) or built with Refraction (native). Refraction tells them apart (`Migration\Classes\Site_Origin`, reported by the MCP `get_site` as `origin`). Before fixing a live problem, read it; on a converted site reproduce with the page's own saved elements (`get_page`) and the site's other plugins and settings, check the fix on both kinds of site, and look at the live page (site and Edit Mode through `open_editor`) before saying done. See `docs/refraction/migration.md`.

**Common sense rule (set by the owner): what you set in the panel must show in Edit Mode.** Every setting that changes how something looks (a layout, a progress style, a button style, an icon, a look) must show in the page builder's editor preview as soon as it is chosen, not only on the published site. When a widget's look is built by a front-end script (Steps layouts, Back/Next buttons, pickers), the editor preview must build it too (`content_template` carrying the same data, plus the script running on `frontend/element_ready`). Check every new setting in the editor preview in the browser, and add that to the feature's `check-*.mjs`. A setting that only works on the site is not finished.

The owner has also said: do not stop to ask what to do next; decide, build and verify, and report. Features requested so far: the whole Elementor free + Pro feature set, rebranded as Refraction (see `docs/refraction/pro-roadmap.md`).

## What this is

Refraction is a GPL-3.0-or-later WordPress page-builder plugin (PHP 7.4+, WordPress 6.8+), a rebrand of Elementor 4.4.0 (attribution in `NOTICE`, `license.txt` and the plugin header: keep them). It works offline. The only allowed outbound call is the update check against this repo's GitHub releases (`includes/updater.php`); Forms webhooks and user-configured embeds are user-initiated, and so is the Form Builder Address field's "Real addresses (OpenStreetMap)" lookup (owner-requested in 0.125.0, off by default, chosen per field; the site's server asks photon.komoot.io, see `docs/refraction/form-builder.md`), and so is the Google Maps widget's marker address lookup (owner-requested in 0.182.0: the site's server asks nominatim.openstreetmap.org, then photon.komoot.io, only when someone types a marker address in the editor; the point is saved in the page, see `docs/refraction/map-markers.md`), and so is Ask Claude (`modules/ask-claude`, owner-approved exception): it calls Anthropic's API only when someone presses Generate, with the site's own key (see `docs/refraction/ask-claude.md`). Never reintroduce Elementor remote services, telemetry, upsell/Pro-gating, or the Atomic Editor. Pro-style features are built in as always-on modules, written from scratch; never copy code from any commercial or tampered Elementor Pro source (do not read `kohid/elementor`'s `elementor-pro` folder).

Identifiers: namespace `Refraction\`, constants `REFRACTION_*`, hooks `refraction/...`, text domain `refraction`, CSS `refraction-`, icon font `rficon-`, JS global `refraction*`. Saved data keys use `refraction`/`_refraction_*` (old Elementor keys are not migrated).

## Commands

Toolchain: Node per `.nvmrc`, npm **11.12.1** (the lock file is generated with it; `npm ci` fails on other majors), PHP with Composer. No WordPress or MySQL in the container: tests use a SQLite test site.

- `npm ci --ignore-scripts && composer install --no-dev --optimize-autoloader` – dependencies.
- `node scripts/build-release.mjs` – full build (composer, turbo packages, styles, scripts, assemble `build/`) and zip to `dist/refraction.zip` (~5 min). `--skip-build` repackages only (use after readme/PHP-only edits); `--tag vX.Y.Z` verifies the tag matches the version. It refuses mismatched versions: `refraction.php` (header + `REFRACTION_VERSION`), `readme.txt` Stable tag, `package.json` and the two root fields of `package-lock.json` must agree.
- PHP lint: `find . -name '*.php' -not -path './vendor*' -not -path './node_modules*' | xargs -n100 php -l | grep -v 'No syntax errors'` (prints nothing when clean).
- Test site: `PORT=8777 bash scripts/setup-menu-test-site.sh /tmp/some-site` builds WordPress + SQLite drop-in and installs `dist/refraction.zip`; start it with `PHP_CLI_SERVER_WORKERS=4 nohup php -S 127.0.0.1:8777 -t /tmp/some-site/wordpress &` (the setup script's own server dies with the shell call). Use a distinct site dir and port per working copy.
- Browser checks (Playwright + Chromium from `/opt/pw-browsers`; never run `playwright install`), each takes `--site DIR --port N`: `scripts/check-admin-menu.mjs`, `check-admin-ui.mjs` (needs plain permalinks), `check-updater.mjs` (fake GitHub on its own port), `check-branding.mjs` (no visible "Elementor" text/requests), `check-theme-builder.mjs` and the per-module `check-<module>.mjs`. Static: `node scripts/check-brand-static.mjs`. Pure-logic PHP tests: `php scripts/test-<module>.php`.
- Run one check: `node scripts/check-theme-builder.mjs --site /tmp/s --port 8777`. The check scripts install themes from wordpress.org (`wp theme install`); they cache downloads in `/tmp/rsite-dl`.
- `npm run lint` (eslint), `npm run test:jest`/`test:packages`/`test:node`: ~11 older jest suites fail for pre-existing reasons (removed telemetry module); phpunit/playwright suites need Docker and are not runnable here. Do not trust them as the only verification.
- Rename script `scripts/rename-to-refraction.mjs` is idempotent: run it after merging code that may contain upstream names.
- Do not `pkill -f "php -S"` inside a command containing that text (it kills your own shell); free ports by PID.

## Architecture

- **Bootstrap**: `refraction.php` → `includes/plugin.php` singleton builds the manager graph (documents, kits, elements/widgets/controls, files/CSS, editor, frontend, template library). Class → file mapping is by convention in `includes/autoloader.php`: `Refraction\Modules\Foo\Module` lives in `modules/foo/module.php`; underscores become dashes, `Foo_Bar` → `foo-bar.php`. Renaming a class means renaming its file.
- **Modules**: `core/modules-manager.php` lists module names (one per line); each is `modules/<name>/module.php` extending `Core\Base\Module`. Feature modules are always on. Hooks to know: `refraction/widgets/register`, `refraction/controls/register`, `refraction/documents/register`, `refraction/editor/localize_settings`.
- **Documents and templates**: saved templates are the `refraction_library` CPT with a template-type meta; document classes live in `core/document-types/` and module `documents/` folders. Theme Builder (`modules/theme-builder`) adds Header/Footer/Single/Archive/Search/404 types, a **conditions engine** (rules like `include/singular/post/123`, stored in post meta `_refraction_conditions` and mirrored in an option that Floating Elements also reads), a resolver (most specific wins, excludes win, ties by modified date), and theme integration (classic: `get_header`/`get_footer` + `template_include`; block themes: `pre_render_block` for header/footer template parts). Preview Settings render the editor preview against real content.
- **Admin menu**: `core/admin/editor-one-menu/refraction-one-menu-manager.php` registers the top-level `refraction-home` menu; submenu items come from registered menu-item classes (`Menu_Data_Provider`). A wrongly hidden or excluded slug disappears silently; `scripts/check-admin-menu.mjs` is the guard.
- **JS**: editor/frontend source is in `assets/dev/js`, module JS in `modules/<name>/assets/js`, React packages in `packages/` (turbo workspaces `@refraction/*`; third-party `@elementor/ui`/`icons` remain as dependencies). Every new JS/SCSS file must be registered in `scripts/vite/shared/entries.mjs` / `scripts/vite/plugins/scss-build.mjs` or it will not reach the zip. `scripts/vite/plugins/brand-ui.mjs` patches a logo inside `@elementor/ui` by matching its code.
- **Release**: `.github/workflows/release.yml` runs on a pushed `v*` tag (or manually with a tag input), builds the zip and publishes `refraction.zip` + checksum to a GitHub release; the in-plugin updater reads `releases/latest` and needs that asset. Branches never auto-release. The same release also carries `just-refraction.zip`, the companion theme from `themes/just-refraction` (built by `scripts/build-theme.mjs`, kept out of the plugin zip; see `docs/refraction/just-refraction-theme.md`).
- **Docs**: `docs/refraction/` holds the roadmap, per-module docs, audits and leftover lists (`parity-audit.md`, `branding-status.md`, `*-leftovers.md`). Update them with the code.

## Ask Claude through Claude Code

When asked to watch or build Ask Claude requests (or on `/ask-claude-watch`), follow `.claude/commands/ask-claude-watch.md`: keep a Monitor on `node scripts/claude/ask-claude-queue.mjs watch` against `REFRACTION_REST_URL`, and for each request `start`, read the `brief`, write the `{"elements", "summary"}` answer to a file, send it with `result` (fix and resend when refused) or `decline` with a note. It runs on the owner's Claude plan, with no API credit (details: `docs/refraction/ask-claude.md`, "Claude Code").

## Building pages over MCP

Refraction is an MCP server (`refraction/v1/mcp`, see `docs/refraction/ask-claude.md`, "MCP server"). When asked to build or restyle a page to match a reference, work in a loop instead of one answer: study the reference (for a Pinterest pin, its video through the pin JSON), `get_format`, `list_widgets`, `get_widget_controls`, `list_media`/`upload_media`, then `save_draft`, open the preview link in Playwright at desktop and phone widths, compare with the reference frames side by side, and save again until it matches; then `propose_to_page`. Without an MCP connection use `node scripts/claude/refraction-mcp.mjs`.

## Pitfalls seen in this repo

- A passing `php -l` or direct-URL smoke test is not verification: the menu, tabs and "Edit with Refraction" entry points broke without either failing. Check real admin and editor flows in the browser.
- Settings tabs not switching on one real site was never reproduced locally; suspect asset optimisation/caching plugins (LiteSpeed) before changing code.
- Hard-link or share `node_modules` between working copies (`cp -al`); workspace symlinks must resolve inside each copy.
- Shared files that every module edits and that conflict on merge: `core/modules-manager.php`, `readme.txt` changelog, `scripts/vite/shared/entries.mjs`, `assets/dev/js/frontend/elements-handlers-manager.js`.
