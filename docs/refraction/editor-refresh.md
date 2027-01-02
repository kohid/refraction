# Edit Mode refresh (0.186.0)

A new look and new tools for Edit Mode, built on top of the existing editor without changing how pages are saved.
It lives in one editor-only module, `modules/editor-refresh` (vanilla JS over the editor API, one stylesheet), plus
a change to the top bar's screen-size switcher (`packages/.../breakpoints-switcher.tsx`). Nothing reaches the
published site. Turning the module off (removing `editor-refresh` from `core/modules-manager.php`) brings back the
old Edit Mode, except the switcher's dots and the "beside" panel default.

Released in `0.186.0` on `main`, after six test builds on the branch `claude/editor-ui-refresh` (`0.186.0-ui.1` to `ui.6`).

## What it adds

| Part | Where | What it does |
|---|---|---|
| Screen-size colours | `devices.js` | Every screen size gets a colour from one spectrum (Desktop violet, then blue, teal, green, lime, amber, orange, red down to the smallest phone; Widescreen purple). The colours are CSS variables `--rf-er-c-<device>` on `<html>`; the current one is `--rf-er-dev` on `<body>` with `data-rf-er-device`. |
| No top bar | `topbar.js` | The black top bar is hidden (its React app still runs). Its tools live on the rail: the logo opens the old top bar's menu without Site Settings, which is a rail button (Theme Builder, User Preferences, Keyboard Shortcuts, Help Center, Exit to WordPress); Page settings is a rail button; the screen size is one coloured button with the current size's icon and width, which opens every size in a row beside the rail, each with its icon (arrow keys move, Esc closes); Preview, Publish and the save options (Save draft, Save as template, View page) sit at the foot. Publish presses the hidden top bar's own button and copies its label and whether it can be pressed. |
| Switcher | top bar (React) | (Hidden with the top bar; kept for when the module is off.) The size being edited shows its icon and width; the others are coloured dots. |
| Page frame | `chrome.js drawFrame()` | No padding around the page. The frame wears the current size's colour (drawn inside its edge). A bar under the page shows the size and the width the page is laid out at, live while the window or frame is resized ("Desktop · 1392 px", then the widths a change reaches), followed by the breadcrumb. |
| Elements and Structure tabs, with locks (0.230.0) | `tabs.js`, `dock.js` | One row of tabs (`.rf-er-tabs`, fixed over the panel's place) above Elements, Structure and an element's settings, with the only ×. Each tab has a lock, kept in the browser (`localStorage` `refraction-panel-locks`). Structure locked: the settings open behind it and it stays. Elements locked: the filter `panel/selection/opens-settings` (selection manager) keeps the settings from opening at all, because both are pages of the same panel. Asked for by name they always open: the foot button `.rf-er-edit`, or "Edit ..." in the right-click menu (action `panel/settings-requested`). Page Settings, Site Settings and History keep their own head, no tabs. Guard: `scripts/check-panel-lock.mjs`. |
| One panel at a time | `dock.js` | The panel is docked at the right edge, beside the page, whatever was stored. Structure opens in the panel's place (the panel hides); any panel page opening (a rail button, choosing an element, also in Structure) closes Structure; after a click on a name in Structure it waits for a second one, because a double-click renames. The panel's × only hides the panel (no preview mode); a rail button or choosing an element brings it back, and pressing the lit rail button again hides it. The sliding arrow, the dock buttons, the header's menu and Widgets buttons and the second close button are hidden. Leaving Site Settings from the rail closes it first (its close button is gone). |
| Desktop canvas that fits | `chrome.js fitCanvas()` | The Desktop canvas must lay out at least at the desktop breakpoint; when the space is narrower (small window, Structure open) it is drawn smaller instead of being cut off on the right. |
| Rail | `chrome.js drawRail()` | A dark icon rail on the left, full height: the logo menu, Add, Structure, Site Settings, Page settings, Templates, History, Search, Ask Claude (when present); the screen-size button; Preview, Publish, save options. Tooltips on hover and focus. |
| Publish at work | `publishing.js` | (0.198.0) While a save runs a line goes round the button, its arrow keeps leaving upwards and a note beside it says "Publishing…" ("Submitting…", "Saving draft…"); then green with a tick, "Published"; a refused save turns it red, "Not saved". It hooks `document/save/save` (before, after, catch), so Ctrl + S, the save options and Site Settings show it too; the timed autosave stays quiet. animejs (`refraction-anime`, registered here because the editor page does not run `Frontend::register_scripts()`); reduced motion keeps the colours, icons and note only. |
| Breadcrumb | `chrome.js drawCrumbs()` | Page › parents › selected element under the canvas; click a step to select it. |
| Panel look | `_panel-look.scss` | (0.204.0) See "The panel's look" below. Segmented Content / Style / Advanced tabs, each with a count of changed settings. |
| Find a setting | `panel.js drawFinder()` | A search box under the tabs ("/" focuses it). Lists matching settings with their tab and section; Enter opens the tab and section, scrolls to the setting and flashes it. |
| Section summaries | `panel.js summary()` | A closed section says what is set in it ("46 px, Start") and carries a dot when something in it changed. |
| Small groups and sections | core `regions/panel/pages/section-size.js` (the rule and its numbers), `editor.js` | (0.204.0, owner's request: "why is Duotone an accordion?") Settings are counted in rows. A group of 6 rows or fewer is always shown, under its heading (`rf-group-title`). A section of 4 rows or fewer is always open (`rf-section-small`: no arrow), up to 24 rows of them in a tab; not when a switch in it makes it long, and not the extras that are off until wanted (`isExtra()`: Reveal animation, Grain, Shape Mask...). Groups are counted with the element's own values when the section opens, and keep their kind while it is open. `scripts/test-section-size.mjs` (the rule), `scripts/check-panel-groups.mjs` (every widget in the real panel: nothing under 200 px behind an arrow). |
| Tall groups in a section | core `regions/panel/pages/editor.js groupSection()`, `_controls.scss` | (0.186.0-ui.3, for every editor) The tall groups (7 rows or more) of a long section (12 settings or more) are framed boxes: a thin arrow at the right end, as on the sections (0.204.0; before it a filled caret stood before the name), an "N set" count of the group's changed settings, and the open group's settings inside its frame. One group open at a time; the count follows changes. A section registered with `'groups' => false` stays one plain list, its headings shown as headings: Advanced > Layout of widgets and containers (0.198.0, owner's request). |
| Changed mark | `panel.js drawControls()` | A changed setting's title carries a mark. |
| Responsive device icon | `panel.js drawDots()` | Responsive settings show the device icon of the size being edited (Desktop, Laptop, Tablet, Phone; `devices.js iconOf()`), darker when that size has its own value, instead of the core device buttons. Coloured dots were replaced by the icons at the owner's say in 0.196.0. Click for the sizes popover: every size with its device icon, its value or "from Desktop", a reset per size; clicking a row switches to that size. The canvas frame label shows the icon too. When not on Desktop, titles are tinted with the size's colour (mixed with the text colour, so they stay readable in every theme). |
| Advanced effects | `panel.js drawFxHead()` | On Advanced, unused closed sections wait as two-across chips under "Add an effect", below the sections in use. |
| One search (Ctrl/Cmd K) | `palette.js` | Add a widget (after the selected one, inside a selected container, or in a new container), jump to a setting of the selected element, or run a command. Also works with focus in the canvas. |
| Structure | `dock.js`, `index.js`, `editor.scss` | Structure opens at the right edge in the panel's place, full height. Any way of opening Structure puts it there. |
| Site Settings menu | `chrome.js drawSiteMenu()` | Global Colors shows the swatches, Global Fonts shows "Aa" samples; group titles in sentence case. |
| Panel beside | `editor-preferences/model.php`, `dock.js` | `panel_position` defaults to "beside"; "float" lays the panel over the page's right side at the page's full width. |

## The panel's look (0.204.0)

Asked for by the owner: different from Elementor, easier to read, and right in every Refraction theme.

- **One layer of colours, `--rf-p-*`** (ground, ink, dim, line, field, pill, accent, rail, ok, bad...). Automatic's values are
  in `theme-light.scss` / `theme-dark.scss`; the five themes' values come from their own `--rf-*` in `ui-theme-bridge.css`.
  `_panel-look.scss` derives every editor variable (`--e-a-*`) from them, so all seven looks share one mapping. **Never
  write a colour in the editor's stylesheets: use a `--rf-p-*` one.**
- **Rows**: name at the left, field at the right in one column (`--rf-p-col`), 30 px high (`--rf-p-row`), 16 px from the
  edges (`--rf-p-pad`). Long fields (text, link, media, lists) stand under their name.
- **Fields** are filled, without a border; the unit is inside the number. Four-sided settings show a small picture of
  the side in each field, with the side's name as its `title`.
- **Values in words**: `panel.js drawValue()` writes `data-rf-val` on colour, typography, shadow, stroke and filter
  fields. A site colour or font shows its own name (`values.js siteStyle()`, asked for once).
- **Choices and state tabs** are a track with the chosen one raised; Contrast uses black on white with real borders.
- **Text editor and code box**: the code box picks its dark colours by the panel's real background (`controls/code.js`).
- Width 320 px from 1200 px wide screens up, 280 px below.

## Not built yet

- A visual margin/padding box (drag the sides of a box diagram).
- On/off switches on the effect chips.

## Check

`node scripts/check-panel-design.mjs --site DIR --port N [--themes a,b] [--only scene,scene] [--shots DIR]` opens 20 parts of
the editor in each look and measures every visible word (4.5 : 1) and icon (3 : 1) against what is really behind it, that
Publish wears the theme's colour, that no number is cut off and that the panel stands at the right. Run it after any
change to the editor's styles; split the themes over several test sites to finish sooner.

`node scripts/check-editor-refresh.mjs --site DIR --port N [--shots DIR]` makes a page with a container, a heading
(responsive alignment and size, a margin) and a text block, then checks every part above in the browser at 1440 px
and 1100 px (and 1300 px for the live width), writes screenshots 1 to 10, and deletes the page.
