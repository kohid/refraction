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

## Refraction Pro: decided by the owner, not built yet

1. One second plugin, in a private repository, with all three add-ons. It stays GPL, as it builds on GPL code.
2. **Demo**: Pro without a license works in full and records 3 entries.
3. **License**: a website built with Refraction will sell and check licenses. When one ends, everything keeps working
   and only updates stop.
4. **Existing sites** see the notice and keep their data until Pro is installed. The owner's sites get Pro first.
