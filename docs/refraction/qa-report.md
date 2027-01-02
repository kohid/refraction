# QA of the whole plugin (December 2026, 0.204.0-foundation.11)

What was run: the browser checks (`scripts/check-*.mjs`), the PHP logic tests, the audits, jest, an accessibility scan
(axe-core) of every widget at 1280 and 390 px, a read of the code for security, `composer audit` and `npm audit`, and a
look at the live site from outside. Test sites run WordPress on SQLite, on one busy machine, so their times are slow.

## Good

- The core works: every widget renders at desktop and phone width with no page or script error, and none is wider than
  the phone's screen.
- Forms, records, events, popups, Theme Builder, Loop Builder, nested widgets, the migration from Elementor, Ask Claude
  and the updater pass their checks from start to end. WooCommerce passes on a classic and a block theme.
- Security: nonces, permission checks, prepared queries, rate limits and upload checks are in place where they were
  looked for. `composer audit` has no advisories. No outside hosts beyond the ones CLAUDE.md allows.
- The editor's panel reads well in light and dark, and shows what was changed.
- The converted live home page has no script errors, one main heading, alt attributes on every image, and fits a phone.

## Found and fixed in foundation.11

| Problem | Cause |
|---|---|
| Searching records for one word ("Smith") found nothing | the word was taken for a booking reference |
| Double-clicking a name in Structure did not rename it | the first click closed Structure |
| The "Check out Global Fonts / Colors" tips covered the settings | made for a panel on the left |
| "Show the popup again" was hidden (Sidebar Panel, Edit Mode) | under the new screen size label |
| Animated Button design pictures looked faded | the panel's new look |
| Tabs, Accordion, Floating Bar, Data Table, Stat Card, Summary, Itemization, Build Scene, audio player, Nav Menu arrow | wrong or missing names and roles for screen readers, small touch area |
| One visitor could send any number of address lookups outside | no limit per connection; now 120 in ten minutes |
| DOMPurify 3.3.0 had published advisories | updated to 3.5.2 |

About 30 check scripts still expected older behaviour and were brought up to date.

## Bad, or to decide (most important first)

Points 2 to 5 were taken up in 0.204.0-foundation.12: see `site-settings-scope.md`, `image-optimizer.md` and `lessons.md`. Still open from
them: two browser tabs can overwrite each other's new Global Color; colord, react-router, zod, showdown and the build tools keep
advisories that have no fix without a new major version.

1. **The live site answers "500" for 30 to 65 seconds about every five minutes.** Every WordPress request fails
   then; plain files keep working. It is the web server's own error page, so PHP is stopped before WordPress can say why.
   The rhythm points at a scheduled job or a hosting limit. Which one cannot be seen from outside: it needs the host's PHP
   error log at those minutes and the list of WordPress scheduled events.
2. **Default colors fail contrast** (inherited from Elementor): Primary `#6EC1E4` on white 2.0:1, white on Accent
   `#61CE70` 2.0:1, Text `#7A7A7A` 4.3:1. 4.5:1 is needed. New sites start with them; changing them is the owner's decision.
3. **Weight**: 6876 files, 121 MB unpacked, about 32 MB as a zip (the Solar icons are over 20 MB of it). The live home page is 5.3 MB
   in 100 requests, with 1.5 s to the first byte; no page cache was seen.
4. **Libraries used only to build, or inherited in the editor**: `npm audit` lists 86 packages with advisories, 5 critical.
   Storybook (critical) is a development tool. The inherited editor packages do ship axios, tiptap, markdown-it and the MCP
   SDK. They need a planned update with the whole editor retested.
5. **Site Settings**: a Button's default Accent color wins over Site Settings > Buttons unless "Use as the default" is on;
   the Link color there can override a Button's text; two browser tabs can overwrite each other's new Global Color.
6. **An Application Password can open a full browser session** for its account through `open_editor` (single use, two
   minutes). Private uploads rely on `.htaccess`; on nginx only their random names protect them. The form's "create an
   account" tells whether an email is already registered.
7. **Form fields outside a form look like plain browser inputs**, and several nested widgets show nothing until filled.
8. Device Showcase dots are 8 px (20 by 32 to touch). 18 settings gaps are listed in `shared-parts-coverage.md`.
9. Code upkeep: 294 style warnings in `modules/`, 15 old jest tests for removed features.
10. Once, in a very full page, the console showed "Cannot read properties of undefined (reading 'canvas')": WordPress's
    text toolbar starting for a text setting already closed again while the page was still loading. Nothing breaks.

## Checks that need something

- `check-answer-text.mjs` needs `photon.komoot.io`, blocked on the test machine.
- `check-panel-dock.mjs` tests docking left and floating, removed in 0.186.0. It went in 0.231.0.
- `check-product-viewer.mjs`, `check-copy-paste.mjs`, `check-live-background.mjs` and `check-editor-speed.mjs` need a quiet machine:
  run them alone.
- Not covered: a real phone, a real screen reader, Safari and Firefox, a site with many visitors.
