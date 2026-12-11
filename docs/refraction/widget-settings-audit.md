# Widget settings audit

A whole-plugin check that our widgets' settings take effect, on the site and in Edit Mode: every style setting has
something to style, a manual colour and a Global Color both reach the element (hover included), container padding
applies (the Container's own and Site Settings), and an entrance animation reveals each widget. The tools are in
`scripts/audit-settings/`. First run: 0.177.2 (results below).

## Running it

On a test site with the build to audit (`scripts/setup-menu-test-site.sh`, server on its own port), from an empty
work folder (the tools write their JSON there):

1. A page with every widget at its default settings, as `{"elements": [...]}` (`draft.json`). The live audit used
   the MCP `save_draft` of all 88 `refraction-*` widgets, one container each; nested widgets need their child
   containers.
2. `DRAFT=draft.json OUT=$PWD/controls.json php wp-cli.phar --path=SITE/wordpress --exec='define("REST_REQUEST", true);' eval-file .../dump.php`
   lists every setting with a CSS selector (desktop copies; common Advanced settings once, on the Container), whether
   it shows at the default settings, and creates the page. `REST_REQUEST` matters: outside the editor and REST,
   style controls are loaded without their selectors (`Performance::should_optimize_controls()`).
3. `node .../match.cjs site` and `node .../match.cjs editor`: every selector against the rendered page and the editor
   preview (`results-*.json`).
4. `python3 .../build-pages.py draft.json`, then `php wp-cli.phar ... eval-file .../make-pages.php > pages.txt`:
   page A (every colour its own manual value, the first container's padding 37/41/43/47), page B (every colour the
   Global "audit01", #7A1FD3), page C (Fade In Up on every widget), plus Site Settings container padding 23/29/31/19.
5. `node .../colors.cjs A site`, `B site`, `A editor`, `B editor`; `node .../anim.cjs`; `node .../pad.cjs`.
6. `UNDO=1 php wp-cli.phar ... eval-file .../make-pages.php` takes the test colour and padding out of Site Settings
   (other checks measure widths with the default padding).

`BASE` sets the site URL (default `http://127.0.0.1:8791`).

## Reading the results

- **No target at the defaults** is normal for parts that only show with content or a state: buttons and icons left
  empty, form messages, the second button, drag/next-slide/focus states, records widgets outside a dashboard, a
  section that only shows in another mode (Sidebar Panel's popup settings). Look for a setting that shows in the
  panel at the defaults and styles an element that never exists.
- A manual colour "losing" to another of the widget's colours is usually the test, not the widget: normal vs hover
  on an element that was not hovered, the active step beating hover (by design), one carousel dot (always active),
  a colour that is the first stop of a default gradient (Ring Diagram hub).
- Hover rules are checked by hovering each matching element; scroll it into view first in the editor.
- Entrance animations: widgets in the first screen at load get `rf-intro-skip` (First Screen module) and are shown
  without animation, by design.
- A boxed container's top and bottom padding sit on its `.e-con-inner`; measure there.

## Results (0.177.2, test site; findings confirmed on letscleanit.wtshappening.co.uk)

- 89 element types (88 widgets + Container), 7,782 selector rules, 1,486 shown at the defaults: no selector the
  browser rejects, none that works on the site but not in Edit Mode.
- 666 colour settings shown at the defaults: all offer Global Colors; every one with a target applies as a manual
  colour and as a Global Color, on the site and in Edit Mode, hover included.
- Entrance animation: every widget that renders is revealed after scrolling (desktop and 390 px), no script errors.
- Container padding: the Container's own padding and Site Settings padding apply, in the 15 nested widgets too.
- Fixed: repeater items without an id (defaults, pages made by Ask Claude/MCP) shared one style rule (Phone
  Showcase's cards piled up past the phone); a Timed Slides slide container ignored its own right padding.
