# Tabbed Menu (0.210.0)

One widget (`refraction-tabbed-menu`, module `modules/tabbed-menu`) for a menu button that opens a panel of tabs, each
with its links, and submenus beside the panel. It replaces an HTML widget for the button, Tabs, an Icon List per submenu
and a script that placed each submenu by hand. Free and always on.

## How it is made in the panel

- **One list** (`items`): each row is a tab (`tab`), a link in the tab above it (`link`) or a link under the link above it
  (`sub`). The order is the structure, so dragging a row moves it to another tab. Rows step in by what they belong to.
- A tab can take its links from a **WordPress menu** (all levels), with rows of its own after them.
- One tab only: no tabs are drawn, so it is also a plain menu button.
- **Opening**: behind its button or always on the page, which tab opens first, the panel's side, what is on the button
  (two, three or uneven lines that become a cross, own icons, or only text), and what Edit Mode shows.
- The button is the core **Button** part (`opn_`): Content > Menu Button, Style > Menu Button. Size, lines and the look
  while open are in Style > Menu Button: Size And Lines.

## What it does by itself

- **The page they are on** (`Classes\Menu_Tree::mark()`): its link is marked (`aria-current`), the links above it too, and
  its tab opens. A page that is not in the menu marks the nearest page above it. Compared by address, so it is the same for
  typed links and WordPress menus; the widget is never kept in the element cache.
- **Submenus**: beside the panel on the side with room, level with their link and never off the screen. Without room on
  either side, or when the panel is taller than the screen, they open under their link and the panel scrolls. Levels below
  the first are drawn inside their submenu.
- **Pointer**: a submenu opens at once, stays 300 ms after the pointer leaves (Stay Open For) and gives way to another
  after 90 ms, so the way to it may cross other links.
- **Tapping** a link with a submenu opens it first; a second tap goes to its page (or: the arrow opens it).
- **Keyboard**: Enter on the button and on an arrow, arrow keys, Home and End for tabs, Escape closes the submenu, then the
  panel. Leaving it with Tab closes it.
- A header that hides while scrolling stays while the menu is open (`aria-expanded`).

## Files and checks

`classes/menu-tree.php` (rows and menus to a tree, the current page; no WordPress in it), `classes/controls.php`,
`widgets/tabbed-menu.php`, `assets/js/frontend/handlers/tabbed-menu.js`, `assets/scss/frontend.scss`.

- `php scripts/test-tabbed-menu.php`
- `node scripts/check-tabbed-menu.mjs --site DIR --port N --part site|phone|header|editor` (side by side, a site each)
- `node scripts/check-edit-and-site.mjs --preset menus`
