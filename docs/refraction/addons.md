# Add-ons and Refraction Pro (0.204.0)

Refraction > Add-ons (`modules/addons`) turns whole parts of Refraction on and off for a site.

| Add-on | Modules | Needs |
|---|---|---|
| Form Builder (`form-builder`) | `form-builder`, `records-dashboard`, `dashboard-pages` | |
| Event Builder (`events`) | `events` | Form Builder |
| Dashboard And User Profile (`accounts`) | `user-profile`, `dashboard-widgets`, `dashboard-pages` | |

The simple Form widget and Submissions (`modules/forms`) are not an add-on.

## How it works

- `Classes\Registry` holds the list (filter `refraction/addons`), the option `refraction_addons_off` (ids that are
  off) and `modules_off()`, which `Core\Modules_Manager` asks before it loads modules.
- An add-on is **available** when the class of each of its modules can be loaded. A plugin that brings the code only
  has to register an autoloader for `Refraction\Modules\...` before `init`: Refraction's own autoloader passes on
  what it has no file for. Without the code the row has no switch, and names Refraction Pro.
- Turning one on turns on what it needs; turning one off turns off what needs it. The rewrite rules and the CSS cache
  are made again. Nothing is deleted.
- **Pages** (`Classes\Missing_Widgets`): in the editor a widget without code is a `refraction-missing-widget` that
  carries the whole element; a save puts the element back. Visitors see nothing in its place.
- **Notice**: with forms, records, events or bookings on the site and no code for them, administrators are told on the
  Dashboard, Plugins and Refraction screens that they are kept and what brings them back.
- The link "Get Refraction Pro" shows once the filter `refraction/addons/pro_url` gives an address.

Check: `node scripts/check-addons.mjs --site DIR --port N`.

- Refraction Pro shows its license above the list, on the action `refraction/addons/before_list`.
- **Another plugin needed** (0.221.3): an add-on with `needs_plugin` (`Registry::woocommerce()`: name, file, slug,
  active) has no switch while that plugin is off. Its row says "Needs WooCommerce" with a button to activate or install
  it (for people who may), the notice says how many pages wait for it, and in Edit Mode its widgets, and Refraction's own
  `woo-` widgets, say "This widget needs WooCommerce". Nothing is deleted; it is on again when the plugin is.

## Refraction Pro

The second plugin is in the private repository `kohid/refraction-pro` since 0.204.0-foundation.19, with all three
add-ons, the demo (3 new entries for each add-on) and licenses that the site checks itself. When a license ends,
everything keeps working and only updates stop. Its own `docs/how-it-works.md` has the details; none of its license or
demo code belongs here.

- **The six modules change there, not here.** This repository's copies of `form-builder`, `records-dashboard`,
  `dashboard-pages`, `events`, `user-profile` and `dashboard-widgets` are frozen. With both plugins active the site uses
  Refraction Pro's, and nothing is limited while Refraction still has them built in.
- **Removing them here comes last**, on the owner's word: after Refraction Pro runs on the owner's own sites, so that no
  booking stops. Refraction Pro's `scripts/strip-refraction.mjs` lists every file that goes; the checks pass on a site
  stripped with it. Existing sites then see the notice and keep their data until Refraction Pro is installed.
- Still to come: the website that sells licenses, and with it Refraction Pro's update check.
