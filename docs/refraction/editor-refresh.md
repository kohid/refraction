# Edit Mode refresh (test build, branch `claude/editor-ui-refresh`)

A new look and new tools for Edit Mode, built on top of the existing editor without changing how pages are saved.
It lives in one editor-only module, `modules/editor-refresh` (vanilla JS over the editor API, one stylesheet), plus
a change to the top bar's screen-size switcher (`packages/.../breakpoints-switcher.tsx`). Nothing reaches the
published site. Turning the module off (removing `editor-refresh` from `core/modules-manager.php`) brings back the
old Edit Mode, except the switcher's dots and the "beside" panel default.

Test build version: `0.186.0-ui.1`. `main` is untouched.

## What it adds

| Part | Where | What it does |
|---|---|---|
| Screen-size colours | `devices.js` | Every screen size gets a colour from one spectrum (Desktop violet, then blue, teal, green, lime, amber, orange, red down to the smallest phone; Widescreen purple). The colours are CSS variables `--rf-er-c-<device>` on `<html>`; the current one is `--rf-er-dev` on `<body>` with `data-rf-er-device`. |
| Switcher | top bar (React) | The size being edited shows its icon and width; the others are coloured dots. Still MUI Tabs (role, labels and `aria-selected` as before). |
| Page frame | `chrome.js drawFrame()` | The canvas wears the current size's colour, with a label naming the widths it covers ("Mobile, 481 to 768 px"). |
| Desktop canvas that fits | `chrome.js fitCanvas()` | The Desktop canvas must lay out at least at the desktop breakpoint; when the space is narrower (small window, Structure open) it is drawn smaller instead of being cut off on the right. |
| Rail | `chrome.js drawRail()` | A dark icon rail on the left: Add, Structure, Site Settings, Templates, History, Search, Ask Claude (when present); Shortcuts and Preferences at the foot. Tooltips on hover and focus. |
| Breadcrumb | `chrome.js drawCrumbs()` | Page › parents › selected element under the canvas; click a step to select it. |
| Panel skin | `editor.scss` | Segmented Content / Style / Advanced tabs, each with a count of changed settings. |
| Find a setting | `panel.js drawFinder()` | A search box under the tabs ("/" focuses it). Lists matching settings with their tab and section; Enter opens the tab and section, scrolls to the setting and flashes it. |
| Section summaries | `panel.js summary()` | A closed section says what is set in it ("46 px, Start") and carries a dot when something in it changed. |
| Changed mark | `panel.js drawControls()` | A changed setting's title carries a mark. |
| Responsive dots | `panel.js drawDots()` | Responsive settings show one dot per size with its own value instead of the device buttons. Click for the sizes popover: every size with its value or "from Desktop", a reset per size; clicking a row switches to that size. When not on Desktop, titles take the size's colour. |
| Advanced effects | `panel.js drawFxHead()` | On Advanced, unused closed sections wait as two-across chips under "Add an effect", below the sections in use. |
| One search (Ctrl/Cmd K) | `palette.js` | Add a widget (after the selected one, inside a selected container, or in a new container), jump to a setting of the selected element, or run a command. Also works with focus in the canvas. |
| Docked Structure | `index.js`, `editor.scss` | Structure opens as a column between the rail and the panel; the panel and canvas move over, so clicking an element shows its settings beside the tree. Any way of opening Structure docks it. |
| Site Settings menu | `chrome.js drawSiteMenu()` | Global Colors shows the swatches, Global Fonts shows "Aa" samples; group titles in sentence case. |
| Panel beside | `editor-preferences/model.php` | `panel_position` defaults to "beside" (the canvas starts after the panel). Users who chose "float" keep it. |

## Not built yet

- A visual margin/padding box (drag the sides of a box diagram).
- On/off switches on the effect chips.

## Check

`node scripts/check-editor-refresh.mjs --site DIR --port N [--shots DIR]` makes a page with a container, a heading
(responsive alignment and size, a margin) and a text block, then checks every part above in the browser at 1440 px
and 1100 px, writes screenshots 1 to 10, and deletes the page.
