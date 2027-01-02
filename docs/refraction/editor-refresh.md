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
| No top bar | `topbar.js` | The black top bar is hidden (its React app still runs). Its tools live on the left side: the logo opens the old top bar's menu without Site Settings (Theme Builder, User Preferences, Keyboard Shortcuts, Help Center, Exit to WordPress); Preview, Publish and the save options sit at the foot. Publish presses the hidden top bar's own button and copies its label and whether it can be pressed. The screen sizes are a row at the bottom edge (`.rf-er-sizebar`), each with its icon and width; arrow keys move along it. |
| Switcher | top bar (React) | (Hidden with the top bar; kept for when the module is off.) The size being edited shows its icon and width; the others are coloured dots. |
| Page frame | `devices.js paint()` | The page fills the screen; the frame wears the current size's colour (drawn inside its edge). |
| The four sides (0.231.0) | `sides.js`, `tabs.js` | Asked for by the owner with drawings: the page fills the editor and the tools wait behind its edges (`button.rf-er-edge[data-side]`). **Left**: logo menu, Structure, Site Settings, Page Settings, History; below them the chosen one; at the foot Templates, Search, Preview, Publish. **Right**: Elements and Settings (of the chosen element). **Bottom**: screen sizes. **Top**: the type and the name of what is being edited, nothing else. A side opens when the pointer rests on its edge, by keyboard (Tab to the edge, Enter; Esc goes back to it) or by touch, and when something in it is asked for by name; it goes when the pointer leaves, a click lands on the page or a widget is dragged onto it, but not while something in it is in use (typing, a popup, a held button). Choosing an element does not open the right side: its edge lights up. See "How the sides work". Guard: `scripts/check-panel-sides.mjs`. |
| Desktop canvas that fits | `chrome.js fitCanvas()` | The Desktop canvas must lay out at least at the desktop breakpoint; when the space is narrower (small window, Structure open) it is drawn smaller instead of being cut off on the right. |
| Left side's buttons | `chrome.js drawRail()` | `.rf-er-rail__head` and `.rf-er-rail__foot`. Tooltips on hover and focus. |
| Publish at work | `publishing.js` | (0.198.0) While a save runs a line goes round the button, its arrow keeps leaving upwards and a note above it says "Publishing…" ("Submitting…", "Saving draft…"); then green with a tick, "Published"; a refused save turns it red, "Not saved". It hooks `document/save/save` (before, after, catch), so Ctrl + S, the save options and Site Settings show it too; the timed autosave stays quiet. animejs (`refraction-anime`, registered here because the editor page does not run `Frontend::register_scripts()`); reduced motion keeps the colours, icons and note only. |
| Page's name | `chrome.js drawPageName()` | The top edge says the type of what is being edited (Page, Post, Header, Popup...) and its name, nothing else (the owner's choice: no breadcrumb, no screen size there). It stays the page's in Site Settings. Pressing it opens Page Settings. |
| Panel look | `_panel-look.scss` | (0.204.0) See "The panel's look" below. Segmented Content / Style / Advanced tabs, each with a count of changed settings. |
| Find a setting | `panel.js drawFinder()` | A search box under the tabs ("/" focuses it). Lists matching settings with their tab and section; Enter opens the tab and section, scrolls to the setting and flashes it. |
| Section summaries | `panel.js summary()` | A closed section says what is set in it ("46 px, Start") and carries a dot when something in it changed. |
| Small groups and sections | core `regions/panel/pages/section-size.js` (the rule and its numbers), `editor.js` | (0.204.0, owner's request: "why is Duotone an accordion?") Settings are counted in rows. A group of 6 rows or fewer is always shown, under its heading (`rf-group-title`). A section of 4 rows or fewer is always open (`rf-section-small`: no arrow), up to 24 rows of them in a tab; not when a switch in it makes it long, and not the extras that are off until wanted (`isExtra()`: Reveal animation, Grain, Shape Mask...). Groups are counted with the element's own values when the section opens, and keep their kind while it is open. `scripts/test-section-size.mjs` (the rule), `scripts/check-panel-groups.mjs` (every widget in the real panel: nothing under 200 px behind an arrow). |
| Tall groups in a section | core `regions/panel/pages/editor.js groupSection()`, `_controls.scss` | (0.186.0-ui.3, for every editor) The tall groups (7 rows or more) of a long section (12 settings or more) are framed boxes: a thin arrow at the right end, as on the sections (0.204.0; before it a filled caret stood before the name), an "N set" count of the group's changed settings, and the open group's settings inside its frame. One group open at a time; the count follows changes. A section registered with `'groups' => false` stays one plain list, its headings shown as headings: Advanced > Layout of widgets and containers (0.198.0, owner's request). |
| Changed mark | `panel.js drawControls()` | A changed setting's title carries a mark. |
| Responsive device icon | `panel.js drawDots()` | Responsive settings show the device icon of the size being edited (Desktop, Laptop, Tablet, Phone; `devices.js iconOf()`), darker when that size has its own value, instead of the core device buttons. Coloured dots were replaced by the icons at the owner's say in 0.196.0. Click for the sizes popover: every size with its device icon, its value or "from Desktop", a reset per size; clicking a row switches to that size. The canvas frame label shows the icon too. When not on Desktop, titles are tinted with the size's colour (mixed with the text colour, so they stay readable in every theme). |
| Advanced effects | `panel.js drawFxHead()` | On Advanced, unused closed sections wait as two-across chips under "Add an effect", below the sections in use. |
| One search (Ctrl/Cmd K) | `palette.js` | Add a widget (after the selected one, inside a selected container, or in a new container), jump to a setting of the selected element, or run a command. Also works with focus in the canvas. |
| Site Settings menu | `chrome.js drawSiteMenu()` | Global Colors shows the swatches, Global Fonts shows "Aa" samples; group titles in sentence case. |

## How the sides work (0.231.0)

- `#refraction-panel` is one region whose page follows the `$e` route: `panel/elements` and `panel/editor` show it at the
  right, every other page (Page Settings, Site Settings, History, preferences) at the left (`rf-er-at-left`). Structure
  is at the left too.
- State: `refraction-sides` (pins), `refraction-panel-locks` (the Elements lock) and `refraction-sides-seen` (both sides
  show themselves once, on the first visit), all in the browser's `localStorage`.
- **Pin**: the side stays and stands beside the page instead of over it, as the panel did before 0.231.0.
- **Lock** on Elements: choosing an element keeps the list of widgets (filter `panel/selection/opens-settings`);
  "Edit ..." in the right-click menu still opens the settings (action `panel/settings-requested`).
- In Site Settings there is nothing to add or edit, so the right edge is off.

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

## Insert/edit link (0.232.0)

WordPress draws the link box and Link options outside the panel, for its own wide editor. `wysiwyg-toolbars.js`
(`assets/dev/js/editor/utils`) wraps the toolbar's `reposition`: at most as wide as the editor, inside it, arrow at the
words (`--rf-mce-arrow`); Escape in it stays in it. `_panel-look.scss` gives both the panel's tokens, and they are in
`POPUPS` (`sides.js`), so a floating panel stays open. Check: `scripts/check-text-link.mjs`.

## Not built yet

- A visual margin/padding box (drag the sides of a box diagram).
- On/off switches on the effect chips.

## Check

`node scripts/check-panel-design.mjs --site DIR --port N [--themes a,b] [--only scene,scene] [--shots DIR]` opens 20 parts of
the editor in each look and measures every visible word (4.5 : 1) and icon (3 : 1) against what is really behind it, that
Publish wears the theme's colour, that no number is cut off and that the panel stands at the right. Run it after any
change to the editor's styles; split the themes over several test sites to finish sooner.

`node scripts/check-panel-sides.mjs --site DIR --port N` checks the four sides with a mouse, the keyboard and on a tablet.
The other checks work in the panel all the time: `setup-menu-test-site.sh` puts a small mu-plugin in the test site that
pins the right side unless the check sets `refraction-sides` itself.

`node scripts/check-editor-refresh.mjs --site DIR --port N [--shots DIR]` makes a page with a container, a heading
(responsive alignment and size, a margin) and a text block, then checks every part above in the browser at 1440 px
and 1100 px, writes screenshots 1 to 10, and deletes the page.
