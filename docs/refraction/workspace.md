# The workspace: Refraction in the WordPress dashboard (0.204.0)

Every Refraction screen in wp-admin sits in one frame. The frame is the corner of the Refraction mark: a top edge and a
side edge meet at the logo, the bars of the spectrum run down the side as the menu's markers, and the screen is the
white space inside. Inside there are no cards: hairlines and space keep things apart, one accent marks what to press.

## Files

| What | Where |
|---|---|
| Frame, assets, finder list, New | `modules/editor-one/components/workspace.php` |
| Home | `modules/editor-one/components/home.php` (called by `Settings::display_home_screen()`) |
| Menu groups and order | `modules/editor-one/classes/workspace-menu.php` |
| Pages drawn small | `modules/editor-one/classes/page-map.php` |
| Behaviour | `modules/editor-one/assets/js/workspace.js` (entry `refraction-workspace`) |
| Frame, Home, Settings layout | `modules/editor-one/assets/scss/workspace.scss` |
| Colours (`--rfa-*`), fields, tables, notices | `assets/ui-theme/ui-admin-design.css` |
| Check | `scripts/check-workspace.mjs` |

`Workspace::is_active()` says where the frame shows: every screen of the Refraction menu and every screen
`ui_theme->has_admin_design()` names (bookings, categories), never the block editor. The body gets the class `rfws`.

## How it works

- **Menu.** `Workspace_Menu::groups()` sorts the entries the current user may open, for the frame and for the WordPress
  submenu alike. An entry no group names goes under "More". Filters: `refraction/workspace/menu_groups`,
  `refraction/workspace/menu_parents` (a screen without an entry lights up another one).
- **WordPress menu.** Folded on these screens (`folded` is added by PHP, so nothing jumps). Opening it there is kept in
  the WordPress user setting `rfmenu`. WordPress's button also writes its own `mfold`, which counts for the whole
  dashboard: `workspace.js` puts that back.
- **Finder.** `/` or a click. The list (screens, New, tabs and settings of Settings and Tools, the last 100 pages) is
  asked for once, by AJAX, when the finder is first used. A setting is opened by its tab's `#tab-ID`, then marked.
  Settings are listed only for `manage_options`, pages only when the person may edit them.
- **New.** Links; `#new` on a screen presses that screen's own `[data-rf-wizard-open]` (New form, New event). Filter
  `refraction/workspace/new_links`.
- **Home.** Pages by last change with a map each; the parts of the site with the template in use and where; the latest
  submissions and the Builder's collections. A line on top only when the site is hidden from visitors or search
  engines, or a Refraction update waits.
- **Page maps.** An SVG from the saved elements: containers with their own colours (Global Colors included), headings,
  text, pictures and buttons as shapes. At most 220 shapes, nothing over 3 MB is read, only checked `#rrggbb` values and
  numbers reach the markup.
- **Narrow screens.** Below 960 px the side edge is a drawer: focus goes in, Escape and a tap outside close it.

## Adding a screen

Register its menu item as before (`Menu_Data_Provider`), add its slug to a group, and print a `.wrap` with an `h1`.
Colours come from `--rfa-*`. Add the screen to `PAGES` in the check.

0.226.0 added Site Settings (`site-settings-screen.md`) and Claude (`ask-claude.md`) to the "This site" group.
